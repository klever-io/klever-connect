import { describe, expectTypeOf, test } from 'vitest'
import { createTransactionHash } from '@klever/connect-core'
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

  test('a receipt built by hand, in the shape accepted before, still compiles', () => {
    const handBuilt = {
      hash: createTransactionHash('a'.repeat(64)),
      status: 'success',
      contract: [{ type: 63, parameter: { address: 'klv1contract', owner: 'klv1owner' } }],
      receipts: [{ type: 21, typeString: 'SmartContract', address: 'klv1contract', vmType: 0 }],
      data: ['bet@00@32'],
      logs: undefined,
    }

    expectTypeOf(parseDeployReceipt).toBeCallableWith(handBuilt)
    expectTypeOf(parseCallReceipt).toBeCallableWith(handBuilt)
    expectTypeOf(ContractFactory.getDeployedAddress).toBeCallableWith(handBuilt)
  })

  test('an object literal with extra keys in receipts and parameter, passed directly', () => {
    // A direct call checks the literal for excess properties, which a variable does not
    expectTypeOf(
      parseDeployReceipt({
        hash: 'mock-deploy-hash',
        status: 'success',
        contract: [{ parameter: { owner: 'klv1owner' } }],
        receipts: [{ type: 21, typeString: 'SmartContract', address: 'klv1contract', vmType: 0 }],
      }).contractAddress,
    ).toBeString()
  })
})
