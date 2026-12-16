import { describe, expectTypeOf, test } from 'vitest'
import type { ITransactionResponse, KleverProvider } from '@klever/connect-provider'
import { ContractFactory } from '../contract-factory'
import { parseCallReceipt, parseDeployReceipt } from '../receipt-parser'

declare const provider: KleverProvider
declare const deployHash: string

describe('receipt parsers accept what the provider returns', () => {
  test('ITransactionResponse, from waitForTransaction() and tx.wait()', () => {
    expectTypeOf(parseDeployReceipt).toBeCallableWith({} as ITransactionResponse)
    expectTypeOf(parseCallReceipt).toBeCallableWith({} as ITransactionResponse)
    expectTypeOf(ContractFactory.getDeployedAddress).toBeCallableWith({} as ITransactionResponse)
  })

  test('the documented deploy flow compiles with no cast', async () => {
    // waitForTransaction resolves null when it times out
    const receipt = await provider.waitForTransaction(deployHash)
    if (!receipt) throw new Error('Deployment was not confirmed in time')

    expectTypeOf(ContractFactory.getDeployedAddress(receipt)).toBeString()
    expectTypeOf(parseDeployReceipt(receipt).contractAddress).toBeString()
    expectTypeOf(parseCallReceipt(receipt).returnData).toEqualTypeOf<string[] | undefined>()
  })
})
