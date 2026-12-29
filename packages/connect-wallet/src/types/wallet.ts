import type { TransactionHash } from '@klever/connect-core'
import type {
  Network,
  IProvider,
  TransactionSubmitResult,
  ContractRequestData,
  TransferRequest,
} from '@klever/connect-provider'
import type { Transaction } from '@klever/connect-transactions'
import type { Signature, Keystore, EncryptOptions } from '@klever/connect-crypto'

// Re-export for convenience (single source of truth is @klever/connect-provider)
export type { TransferRequest }

export interface WalletConfig {
  privateKey?: string
  pemContent?: string
  pemPassword?: string
  network?: Network
  provider?: IProvider
}

/** Transaction-level options for `buildTransaction()` and `sendTransaction()` */
export interface WalletTransactionOptions {
  /** Nonce to build with; fetched from the node when left out */
  nonce?: number
  /** Asset ID to pay the fees in; left out, or 'KLV' in any case, pays them in KLV */
  kdaFee?: string
  /** Permission ID of the account permission that signs */
  permissionId?: number
}

export interface Wallet {
  readonly address: string
  readonly publicKey?: string
  readonly provider?: IProvider

  // Connection management
  connect(): Promise<void>
  disconnect(clearPrivateKey?: boolean): Promise<void>
  isConnected(): boolean

  // Signing
  signMessage(message: string | Uint8Array): Promise<Signature>
  signTransaction(tx: Transaction): Promise<Transaction>

  // Transactions
  transfer(params: TransferRequest): Promise<TransactionSubmitResult>
  /**
   * Build an unsigned transaction through the provider
   * @param contracts - Contract requests, each with its contractType
   * @param txData - Transaction data, each entry base64-encoded, e.g. a smart contract call
   *   `function@hexArg@hexArg`
   * @param options - Nonce, KDA fee and permission ID
   */
  buildTransaction?(
    contracts: ContractRequestData[],
    txData?: string[],
    options?: WalletTransactionOptions,
  ): Promise<Transaction>
  /**
   * Build, sign and broadcast a transaction
   * @param contract - Complete contract request with contractType and parameters
   * @param txData - Transaction data, as `buildTransaction()` takes it
   * @param options - Nonce, KDA fee and permission ID
   * @example
   * ```typescript
   * await wallet.sendTransaction({
   *   contractType: 0,  // Transfer
   *   receiver: 'klv1...',
   *   amount: 1000000
   * })
   * ```
   */
  sendTransaction?(
    contract: ContractRequestData,
    txData?: string[],
    options?: WalletTransactionOptions,
  ): Promise<TransactionSubmitResult>

  broadcastTransaction?(tx: Transaction): Promise<TransactionHash>
  broadcastTransactions?(txs: Transaction[]): Promise<TransactionHash[]>

  // Account info
  getBalance(): Promise<bigint>
  getNonce(): Promise<number>

  // Keystore encryption
  /**
   * Encrypts the wallet's private key to a keystore format
   * @param password - The password to encrypt the keystore
   * @param options - Optional scrypt parameters for encryption strength
   * @returns A promise that resolves to the encrypted keystore object
   */
  encrypt?(password: string, options?: EncryptOptions): Promise<Keystore>

  // Events
  on(event: WalletEvent, handler: WalletEventHandler): void
  off(event: WalletEvent, handler: WalletEventHandler): void
  removeAllListeners(event?: WalletEvent): void
}

export type WalletEvent = 'connect' | 'disconnect' | 'accountChanged'

export type WalletEventHandler = (data: unknown) => void

export interface WalletFactory {
  createWallet(config?: WalletConfig): Promise<Wallet>
}
