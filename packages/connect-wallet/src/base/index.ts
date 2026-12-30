import { WalletError, isValidAddress } from '@klever/connect-core'
import type { KleverAddress } from '@klever/connect-core'
import type {
  TransactionSubmitResult,
  IProvider,
  TransferRequest,
  ContractRequestData,
} from '@klever/connect-provider'
import type { Transaction } from '@klever/connect-transactions'
import { TransactionBuilder } from '@klever/connect-transactions'
import { verifySignature, SignatureImpl } from '@klever/connect-crypto'
import type { Signature } from '@klever/connect-crypto'
import { hexDecode, base64Decode, base64Encode } from '@klever/connect-encoding'

import type { Wallet, WalletEvent, WalletEventHandler, WalletTransactionOptions } from '../types'
import type { TransactionHash } from '@klever/connect-core'

let warnedLegacyCallData = false

/**
 * Call data passed the way extension mode read it before `txData` existed:
 * `function` and `args` on a smart contract, sent as one entry
 * `function@args`, or `data` (base64 entries) on any other contract. Returns
 * the contract without those fields and the data as `txData`, or undefined
 * when the contract carries none. An empty `data` counts as none.
 *
 * `data` is always read as base64: most plain text is refused, but text that is
 * also valid base64, such as `memo`, is sent as the bytes it decodes to.
 *
 * @deprecated Pass `txData` to `sendTransaction()`. Removed in the next major.
 */
function legacyCallData(
  contract: ContractRequestData,
): { contract: ContractRequestData; txData: string[] } | undefined {
  const fields = contract as ContractRequestData & {
    function?: unknown
    args?: unknown
    data?: unknown
  }
  let txData: string[]
  let rest: object
  if (contract.contractType === 63) {
    const { function: name, args, ...others } = fields
    if (name === undefined) return undefined
    if (typeof name !== 'string' || (args !== undefined && !Array.isArray(args))) {
      throw new WalletError('function must be a string and args an array')
    }
    const call = Array.isArray(args) && args.length > 0 ? `${name}@${args.join('@')}` : name
    txData = [base64Encode(new TextEncoder().encode(call))]
    rest = others
  } else {
    const { data, ...others } = fields
    if (!data || (Array.isArray(data) && data.length === 0)) return undefined
    txData = (Array.isArray(data) ? data : [data]) as string[]
    rest = others
  }
  if (!warnedLegacyCallData) {
    warnedLegacyCallData = true
    console.warn(
      'Passing function/args or data on the contract to sendTransaction() is deprecated; pass txData instead',
    )
  }
  return { contract: rest as ContractRequestData, txData }
}

/**
 * Abstract base wallet implementation providing common functionality
 *
 * BaseWallet implements the core wallet interface and provides shared functionality
 * for all wallet types. It handles:
 * - Provider management
 * - Event system (connect, disconnect, accountChanged)
 * - Balance and nonce queries
 * - Transaction broadcasting
 * - Message verification
 *
 * **Design Pattern:**
 * This class follows the Template Method pattern, where concrete implementations
 * (NodeWallet, BrowserWallet) provide specific implementations for:
 * - connect() - How to establish wallet connection
 * - disconnect() - How to clean up connection
 * - signMessage() - How to sign arbitrary messages
 * - signTransaction() - How to sign blockchain transactions
 *
 * **Common Functionality:**
 * All wallets inherit these capabilities:
 * - getBalance() - Query wallet balance
 * - getNonce() - Get transaction nonce
 * - verifyMessage() - Verify message signatures
 * - broadcastTransaction() - Send signed transactions to blockchain
 * - Event handling (on/off/emit)
 *
 * **Do Not Instantiate Directly:**
 * This is an abstract class. Use concrete implementations:
 * - NodeWallet for server-side Node.js applications
 * - BrowserWallet for browser/dApp applications
 *
 * @example
 * ```typescript
 * // Don't do this (abstract class):
 * // const wallet = new BaseWallet(provider) // ❌ Error
 *
 * // Do this instead:
 * import { NodeWallet } from '@klever/connect-wallet'
 * const wallet = new NodeWallet(provider, privateKey) // ✅ Correct
 * ```
 */
export abstract class BaseWallet implements Wallet {
  protected _provider: IProvider
  protected _address: string = ''
  protected _publicKey: string = ''
  protected _connected: boolean = false
  protected _events: Map<WalletEvent, Set<WalletEventHandler>> = new Map()

  constructor(provider: IProvider) {
    this._provider = provider
  }

  /** Wallet address (bech32 format) */
  get address(): string {
    return this._address
  }

  /** Public key (hex format) */
  get publicKey(): string {
    return this._publicKey
  }

  /** Provider instance for blockchain queries */
  get provider(): IProvider {
    return this._provider
  }

  /** Connect to the wallet */
  abstract connect(): Promise<void>

  /** Disconnect from the wallet */
  abstract disconnect(clearPrivateKey?: boolean): Promise<void>

  /** Sign a message with the wallet's private key */
  abstract signMessage(message: string | Uint8Array): Promise<Signature>

  /** Sign a transaction with the wallet's private key */
  abstract signTransaction(unsignedTx: Transaction): Promise<Transaction>

  /**
   * Verify a message signature
   * @param message - The message that was signed (string or bytes)
   * @param signature - The signature to verify (Signature object, hex string, or base64 string)
   * @returns true if signature is valid, false otherwise
   *
   * @example
   * ```typescript
   * const message = "Hello, Klever!"
   * const signature = await wallet.signMessage(message)
   *
   * // Verify with Signature object
   * const isValid = await wallet.verifyMessage(message, signature)
   *
   * // Or verify with hex string
   * const isValidHex = await wallet.verifyMessage(message, signature.toHex())
   *
   * // Or verify with base64 string
   * const isValidBase64 = await wallet.verifyMessage(message, signature.toBase64())
   * console.log('Signature valid:', isValid)
   * ```
   */
  async verifyMessage(
    message: string | Uint8Array,
    signature: Signature | string,
  ): Promise<boolean> {
    if (!this._publicKey) {
      throw new WalletError('Wallet not connected or public key not available')
    }

    try {
      const messageBytes = typeof message === 'string' ? new TextEncoder().encode(message) : message

      // Handle Signature object or string (hex/base64)
      let signatureBytes: Uint8Array
      if (typeof signature === 'string') {
        // Try hex first, fallback to base64
        try {
          signatureBytes = hexDecode(signature)
        } catch {
          // If hex fails, try base64
          signatureBytes = SignatureImpl.fromBase64(signature).bytes
        }
      } else {
        signatureBytes = signature.bytes
      }

      const publicKeyBytes = hexDecode(this._publicKey)

      return await verifySignature(messageBytes, signatureBytes, publicKeyBytes)
    } catch {
      // If there's any error (invalid format, etc.), return false
      return false
    }
  }

  /**
   * Check if wallet is connected
   * @returns true if connected, false otherwise
   */
  isConnected(): boolean {
    return this._connected
  }

  /**
   * Get wallet balance
   * @returns Balance in smallest units (KLV has 6 decimals)
   */
  async getBalance(): Promise<bigint> {
    if (!this._connected || !this._address) {
      throw new WalletError('Wallet not connected')
    }

    if (!isValidAddress(this._address)) {
      throw new WalletError('Invalid wallet address')
    }

    const account = await this._provider.getAccount(this._address as KleverAddress)
    return account.balance
  }

  /**
   * Get current nonce for the wallet
   * Used for transaction ordering
   * @returns Current nonce value
   */
  async getNonce(): Promise<number> {
    if (!this._connected || !this._address) {
      throw new WalletError('Wallet not connected')
    }

    if (!isValidAddress(this._address)) {
      throw new WalletError('Invalid wallet address')
    }

    const account = await this._provider.getAccount(this._address as KleverAddress)
    return account.nonce
  }

  /**
   * Broadcast a single signed transaction to the network
   * Default implementation uses the provider's sendRawTransaction method
   */
  async broadcastTransaction(tx: Transaction): Promise<TransactionHash> {
    if (!this._connected) {
      throw new WalletError('Wallet not connected')
    }

    if (!tx.isSigned()) {
      throw new WalletError('Transaction must be signed before broadcasting')
    }

    return this._provider.sendRawTransaction(tx.toJSON())
  }

  /**
   * Broadcast multiple signed transactions to the network in a single batch
   * Default implementation uses the provider's sendRawTransactions method
   */
  async broadcastTransactions(txs: Transaction[]): Promise<TransactionHash[]> {
    if (!this._connected) {
      throw new WalletError('Wallet not connected')
    }

    const submit = txs.map((tx) => {
      if (!tx.isSigned()) {
        throw new WalletError('All transactions must be signed before broadcasting')
      }
      return tx.toJSON()
    })

    return this._provider.sendRawTransactions(submit)
  }

  /**
   * Build an unsigned transaction through the provider, the same way in every wallet
   * and mode. The node fills in the nonce (unless given), fees, chain ID and version.
   *
   * @param contracts - Contract requests, each with its contractType
   * @param txData - Transaction data, each entry base64-encoded, as the node reads it,
   *   e.g. `base64Encode(new TextEncoder().encode('func@hexArg'))`. Entries reach the
   *   node as these exact bytes. A smart contract invoke needs its call data here.
   * @param options - Nonce, KDA fee asset ID and permission ID
   * @returns Unsigned transaction ready to be signed
   * @throws {WalletError} If the wallet is not connected, a txData entry is not base64,
   *   an invoke has no call data, or the build fails
   */
  async buildTransaction(
    contracts: ContractRequestData[],
    txData?: string[],
    options?: WalletTransactionOptions,
  ): Promise<Transaction> {
    if (!this._connected) {
      throw new WalletError('Wallet not connected')
    }

    try {
      const builder = new TransactionBuilder(this._provider)
      for (const contract of contracts) {
        builder.addContract(contract)
      }
      builder.sender(this._address)

      if (options?.nonce !== undefined) builder.nonce(options.nonce)
      if (options?.permissionId !== undefined) builder.permissionId(options.permissionId)
      // 'KLV', in any case, pays in KLV: the builder refuses it as a KDA fee, and the
      // node would look 'klv' up as an asset
      if (options?.kdaFee && options.kdaFee.toUpperCase() !== 'KLV') {
        builder.kdaFee({ kda: options.kdaFee })
      }

      const data = txData?.map((entry, i) => {
        try {
          return base64Decode(entry)
        } catch {
          throw new WalletError(`txData[${i}] must be base64`)
        }
      })
      // The node builds an invoke without a function name, and the call then fails
      // on chain with its fees spent
      const invoke = contracts.some(
        (c) => c.contractType === 63 && (c as { scType?: unknown }).scType === 0,
      )
      if (invoke && !data?.[0]?.length) {
        throw new WalletError('A smart contract invoke needs its call data in txData')
      }
      // An empty list sends no data, as leaving txData out does
      if (data?.length) builder.data(data)

      return await builder.build()
    } catch (error) {
      throw new WalletError(
        `Failed to build transaction: ${error instanceof Error ? error.message : 'Unknown error'}`,
      )
    }
  }

  /**
   * Send a transaction with any contract type: builds it with `buildTransaction()`,
   * signs it with `signTransaction()` and broadcasts it with `broadcastTransaction()`
   *
   * @param contract - Contract request with its contractType
   * @param txData - Transaction data, as `buildTransaction()` takes it
   * @param options - Nonce, KDA fee asset ID and permission ID
   * @throws {WalletError} What the build or the signing threw, as it is; any other
   *   error, such as a failed broadcast, as "Failed to send transaction: …"
   */
  async sendTransaction(
    contract: ContractRequestData,
    txData?: string[],
    options?: WalletTransactionOptions,
  ): Promise<TransactionSubmitResult> {
    if (!this._connected) {
      throw new WalletError('Wallet not connected')
    }

    try {
      const legacy = legacyCallData(contract)
      if (legacy && txData) {
        throw new WalletError('Pass the call data in txData or on the contract, not both')
      }
      const unsignedTx = await this.buildTransaction(
        [legacy?.contract ?? contract],
        txData ?? legacy?.txData,
        options,
      )
      const signedTx = await this.signTransaction(unsignedTx)
      const hash = await this.broadcastTransaction(signedTx)

      return {
        hash,
        status: 'pending',
      }
    } catch (error) {
      // Already says which step failed
      if (error instanceof WalletError) throw error
      throw new WalletError(
        `Failed to send transaction: ${error instanceof Error ? error.message : 'Unknown error'}`,
      )
    }
  }

  /**
   * Transfer tokens to another address
   * Convenience method that uses sendTransaction internally
   */
  async transfer(params: TransferRequest): Promise<TransactionSubmitResult> {
    return this.sendTransaction({ contractType: 0, ...params })
  }

  /**
   * Register an event handler
   * @param event - Event name ('connect', 'disconnect', 'accountChanged')
   * @param handler - Event handler function
   */
  on(event: WalletEvent, handler: WalletEventHandler): void {
    const handlers = this._events.get(event) ?? new Set()
    handlers.add(handler)
    this._events.set(event, handlers)
  }

  /**
   * Unregister an event handler
   * @param event - Event name
   * @param handler - Event handler function to remove
   */
  off(event: WalletEvent, handler: WalletEventHandler): void {
    const handlers = this._events.get(event)
    if (handlers) {
      handlers.delete(handler)
    }
  }

  /**
   * Remove all event listeners for a specific event or all events
   * @param event - Optional event name. If not provided, removes all listeners for all events
   */
  removeAllListeners(event?: WalletEvent): void {
    if (event) {
      this._events.delete(event)
    } else {
      this._events.clear()
    }
  }

  protected emit(event: WalletEvent, data?: unknown): void {
    const handlers = this._events.get(event)
    if (handlers) {
      handlers.forEach((handler) => handler(data))
    }
  }
}
