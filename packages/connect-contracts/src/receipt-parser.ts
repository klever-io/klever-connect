/**
 * Smart Contract Receipt Parser
 *
 * Parsers for extracting data from smart contract transaction receipts.
 */

/**
 * Transaction receipt read by the receipt parsers.
 *
 * Structural, and wider than `ITransactionResponse` from `@klever/connect-provider`,
 * so the result of `provider.waitForTransaction()` or `tx.wait()` can be passed as is.
 */
export interface TransactionReceipt {
  hash: string
  status: string
  contract?: Array<{
    type?: number
    typeString?: string
    parameter?: object
  }>
  receipts?: Array<{
    type?: number
    typeString?: string
    [key: string]: unknown
  }>
  data?: string[]
  logs?: unknown
}

/**
 * Parsed smart contract deployment receipt
 */
export interface DeployReceiptData {
  /** Deployed contract address */
  contractAddress: string
  /** Contract owner address */
  owner: string
  /** VM Type (0 = WASM) */
  vmType: number
  /** Raw receipt for additional data */
  raw: TransactionReceipt
}

/**
 * Parsed smart contract call receipt
 */
export interface CallReceiptData {
  /** Contract address that was called */
  contractAddress: string
  /** Function name (if available in data) */
  functionName?: string
  /** Return data from contract (base64 encoded) */
  returnData?: string[]
  /** Decoded return values (if decoder provided) */
  decodedResults?: unknown[]
  /** Raw receipt for additional data */
  raw: TransactionReceipt
}

/**
 * Receipt parser error
 */
export class ContractReceiptError extends Error {
  constructor(
    message: string,
    public readonly receipt?: TransactionReceipt,
    public readonly receiptType?: string,
  ) {
    super(message)
    this.name = 'ContractReceiptError'
  }
}

/**
 * Parse smart contract deployment receipt to extract contract address
 *
 * Extracts the deployed contract address from a deployment transaction receipt.
 * This function searches for the SmartContract receipt (type 21) which contains
 * the newly deployed contract's address.
 *
 * @param receipt - Transaction receipt from a contract deployment
 * @returns Parsed deployment data including contract address, owner, and VM type
 * @throws ContractReceiptError if no receipts found or SmartContract receipt missing
 * @throws ContractReceiptError if contract address not found in receipt
 *
 * @example Basic deployment parsing
 * ```typescript
 * const factory = new ContractFactory(abi, bytecode, wallet)
 * const contract = await factory.deploy(arg1, arg2)
 *
 * // Wait for deployment
 * const receipt = await provider.waitForTransaction(contract.deployTransaction.hash)
 * if (!receipt) throw new Error('Deployment was not confirmed in time')
 *
 * // Parse to get deployed address
 * const { contractAddress, owner, vmType } = parseDeployReceipt(receipt)
 * console.log('Contract deployed at:', contractAddress)
 * console.log('Owner:', owner)
 * console.log('VM Type:', vmType) // 0 = WASM
 * ```
 *
 * @example Using with ContractFactory
 * ```typescript
 * const factory = new ContractFactory(tokenABI, tokenBytecode, wallet)
 * const deployedToken = await factory.deploy('MyToken', 'MTK', 1000000n)
 *
 * const receipt = await provider.waitForTransaction(deployedToken.deployTransaction.hash)
 * if (!receipt) throw new Error('Deployment was not confirmed in time')
 * const { contractAddress } = parseDeployReceipt(receipt)
 *
 * // Create a new contract instance with the real address
 * const token = factory.attach(contractAddress)
 * await token.transfer(recipient, amount)
 * ```
 *
 * @example Error handling
 * ```typescript
 * try {
 *   const deployData = parseDeployReceipt(receipt)
 *   console.log('Success:', deployData.contractAddress)
 * } catch (error) {
 *   if (error instanceof ContractReceiptError) {
 *     console.error('Failed to parse deployment:', error.message)
 *     console.error('Receipt type:', error.receiptType)
 *   }
 * }
 * ```
 */
export function parseDeployReceipt(receipt: TransactionReceipt): DeployReceiptData {
  if (!receipt.receipts || receipt.receipts.length === 0) {
    throw new ContractReceiptError('No receipts found in deployment transaction', receipt, 'deploy')
  }

  // Find SmartContract (type 21) or SCTrigger (type 25) deploy receipt
  const scReceipt = receipt.receipts.find(
    (r): r is typeof r & Record<string, unknown> =>
      r.type === 21 ||
      r.typeString === 'SmartContract' ||
      r.type === 25 ||
      r.typeString === 'SCTrigger',
  )

  if (!scReceipt) {
    throw new ContractReceiptError('No SmartContract receipt found', receipt, 'deploy')
  }

  // Extract contract address from receipt (SCTrigger uses 'contract', others use 'address')
  const contractAddress =
    scReceipt['contract'] || scReceipt['address'] || scReceipt['contractAddress']

  if (!contractAddress || typeof contractAddress !== 'string') {
    throw new ContractReceiptError(
      'Contract address not found in deployment receipt',
      receipt,
      'deploy',
    )
  }

  // Extract owner from receipt or contract data
  const parameter = receipt.contract?.[0]?.parameter as Record<string, unknown> | undefined
  const owner = (scReceipt['owner'] as string) || (parameter?.['owner'] as string) || ''

  // Extract VM type (default to 0 for WASM)
  const vmType =
    typeof scReceipt['vmType'] === 'number'
      ? scReceipt['vmType']
      : typeof scReceipt['vm'] === 'number'
        ? scReceipt['vm']
        : 0

  return {
    contractAddress,
    owner,
    vmType,
    raw: receipt,
  }
}

/**
 * Parse smart contract call receipt to extract return data
 *
 * Extracts return data and metadata from a contract function call transaction receipt.
 * This includes the contract address, function name (if available), and return data
 * (base64-encoded strings).
 *
 * @param receipt - Transaction receipt from a contract function call
 * @returns Parsed call data including contract address, function name, and return data
 *
 * @example Basic call receipt parsing
 * ```typescript
 * const contract = new Contract(address, abi, wallet)
 * const tx = await contract.getValue()
 *
 * const receipt = await provider.waitForTransaction(tx.hash)
 * if (!receipt) throw new Error('Transaction was not confirmed in time')
 * const callData = parseCallReceipt(receipt)
 *
 * console.log('Contract address:', callData.contractAddress)
 * console.log('Function called:', callData.functionName)
 * console.log('Return data:', callData.returnData) // Array of base64 strings
 * ```
 *
 * @example Parsing return data with decoder
 * ```typescript
 * const tx = await contract.calculateSum(10, 20)
 * const receipt = await provider.waitForTransaction(tx.hash)
 * if (!receipt) throw new Error('Transaction was not confirmed in time')
 *
 * const callData = parseCallReceipt(receipt)
 *
 * if (callData.returnData) {
 *   // Decode the return data using ABIDecoder
 *   const decoder = new ABIDecoder(abi)
 *   const results = decoder.decodeFunctionResults(
 *     callData.functionName || 'calculateSum',
 *     callData.returnData
 *   )
 *   console.log('Sum:', results[0])
 * }
 * ```
 *
 * @example Extracting function name from transaction data
 * ```typescript
 * const callData = parseCallReceipt(receipt)
 *
 * console.log('Function:', callData.functionName)
 * // The function name is extracted from the transaction data field
 * // Format: functionName@arg1@arg2...
 * ```
 */
export function parseCallReceipt(receipt: TransactionReceipt): CallReceiptData {
  // Extract contract address from contract data
  const parameter = receipt.contract?.[0]?.parameter as Record<string, unknown> | undefined
  const contractAddress =
    (parameter?.['address'] as string) || (parameter?.['scAddress'] as string) || ''

  // Extract function name from data field (format: functionName@arg1@arg2)
  let functionName: string | undefined
  if (receipt.data && receipt.data.length > 0 && receipt.data[0]) {
    const parts = receipt.data[0].split('@')
    functionName = parts[0]
  }

  // Find SmartContract receipt for return data
  const scReceipt = receipt.receipts?.find(
    (r): r is typeof r & Record<string, unknown> =>
      r.type === 21 || r.typeString === 'SmartContract',
  )

  // Extract return data (array of base64 strings)
  const returnData = scReceipt?.['returnData']
    ? Array.isArray(scReceipt['returnData'])
      ? (scReceipt['returnData'] as string[])
      : [scReceipt['returnData'] as string]
    : undefined

  const result: CallReceiptData = {
    contractAddress,
    raw: receipt,
  }

  if (functionName !== undefined) {
    result.functionName = functionName
  }

  if (returnData !== undefined) {
    result.returnData = returnData
  }

  return result
}

/**
 * Receipt parser utilities for smart contracts
 *
 * @example
 * ```ts
 * import { parseReceipt } from '@klever/connect-contracts'
 *
 * // Parse deployment receipt
 * const factory = new ContractFactory(abi, bytecode, signer)
 * const contract = await factory.deploy()
 * const receipt = await provider.waitForTransaction(contract.deployTransaction.hash)
 * if (!receipt) throw new Error('Deployment was not confirmed in time')
 * const { contractAddress } = parseReceipt.deploy(receipt)
 * console.log(`Contract deployed at: ${contractAddress}`)
 *
 * // Parse call receipt
 * const tx = await contract.myFunction(arg1, arg2)
 * const callReceipt = await provider.waitForTransaction(tx.hash)
 * if (!callReceipt) throw new Error('Transaction was not confirmed in time')
 * const { returnData } = parseReceipt.call(callReceipt)
 * console.log('Return data:', returnData)
 * ```
 */
export const parseReceipt = {
  deploy: parseDeployReceipt,
  call: parseCallReceipt,
}

// Re-export error
export { ContractReceiptError as ParseError }
