// Re-export ContractType from encoding (source of truth from proto files)
export { ContractType } from '@klever/connect-encoding'

/**
 * Transaction type constants for Klever blockchain operations
 *
 * This object provides developer-friendly shortcuts to transaction types
 * while maintaining compatibility with the underlying proto enum values.
 * Each transaction type represents a specific operation that can be performed on the blockchain.
 *
 * The values are literals so that each constant has its own type, and
 * `{ contractType: TXType.Transfer, ... }` type-checks as a transfer request.
 * `contract-types.test.ts` checks them against the proto enum.
 *
 * @example
 * ```typescript
 * import { TXType } from '@klever/connect-core'
 *
 * // Create a transfer transaction
 * const transferType = TXType.Transfer
 *
 * // Create a delegation transaction
 * const delegateType = TXType.Delegate
 * ```
 */
export const TXType = {
  /**
   * Transfer assets between accounts
   * Used for sending KLV, KFI, or any other fungible tokens
   */
  Transfer: 0,

  /**
   * Create a new asset (token) on the blockchain
   * Allows creation of fungible tokens, NFTs, and other asset types
   */
  CreateAsset: 1,

  /**
   * Create a new validator node
   * Requires minimum self-delegation and validator configuration
   */
  CreateValidator: 2,

  /**
   * Update validator configuration
   * Modify validator settings like commission rate, rewards destination, etc.
   */
  ValidatorConfig: 3,

  /**
   * Freeze assets for staking or other purposes
   * Locks tokens to participate in bucket-based staking
   */
  Freeze: 4,

  /**
   * Unfreeze previously frozen assets
   * Initiates the unbonding period for frozen tokens
   */
  Unfreeze: 5,

  /**
   * Delegate tokens to a validator
   * Stake tokens with a validator to earn rewards
   */
  Delegate: 6,

  /**
   * Undelegate tokens from a validator
   * Remove delegation and start the unbonding period (21 days)
   */
  Undelegate: 7,

  /**
   * Withdraw unbonded tokens
   * Claim tokens after the unbonding period has completed
   */
  Withdraw: 8,

  /**
   * Claim staking rewards
   * Collect accumulated rewards from delegation or validation
   */
  Claim: 9,

  /**
   * Unjail a validator
   * Restore a jailed validator to active status
   */
  Unjail: 10,

  /**
   * Trigger asset-related operations
   * Perform actions like minting, burning, pausing, or wiping assets
   */
  AssetTrigger: 11,

  /**
   * Set or update account name
   * Assign a human-readable name to an account address
   */
  SetAccountName: 12,

  /**
   * Create a governance proposal
   * Submit a proposal for community voting
   */
  Proposal: 13,

  /**
   * Vote on a governance proposal
   * Cast a vote in favor or against a proposal
   */
  Vote: 14,

  /**
   * Configure an Initial Token Offering (ITO)
   * Set up parameters for a token sale
   */
  ConfigITO: 15,

  /**
   * Set ITO pricing information
   * Define price tiers and sale conditions for an ITO
   */
  SetITOPrices: 16,

  /**
   * Buy assets from an ITO or marketplace
   * Purchase tokens or NFTs from available offers
   */
  Buy: 17,

  /**
   * Sell assets on marketplace
   * Create a sell order for assets
   */
  Sell: 18,

  /**
   * Cancel a marketplace order
   * Remove an active buy or sell order
   */
  CancelMarketOrder: 19,

  /**
   * Create a new marketplace
   * Initialize a marketplace for trading assets
   */
  CreateMarketplace: 20,

  /**
   * Configure marketplace settings
   * Update marketplace parameters and rules
   */
  ConfigMarketplace: 21,

  /**
   * Update account permissions
   * Modify account access control and multi-signature settings
   */
  UpdateAccountPermission: 22,

  /**
   * Deposit assets
   * Deposit tokens into a contract or liquidity pool
   */
  Deposit: 23,

  /**
   * Trigger ITO-related operations
   * Perform actions like starting, pausing, or finalizing an ITO
   */
  ITOTrigger: 24,

  /**
   * Smart contract interaction
   * Deploy or invoke smart contract functions
   */
  SmartContract: 63,
} as const

/**
 * Type representing any valid transaction type value
 * Extracted from the TXType constant object
 */
export type TXTypeValue = (typeof TXType)[keyof typeof TXType]

/**
 * Smart contract specific transaction types
 * Distinguishes between contract deployment and invocation
 *
 * @example
 * ```typescript
 * // Deploy a new contract
 * const deployType = SCTXType.SCDeploy
 *
 * // Invoke an existing contract
 * const invokeType = SCTXType.SCInvoke
 * ```
 */
export enum SCTXType {
  /**
   * Invoke a function on an existing smart contract
   * Calls a method on a deployed contract
   */
  SCInvoke = 0,

  /**
   * Deploy a new smart contract
   * Upload and initialize contract code on the blockchain
   */
  SCDeploy = 1,
}
