import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useKlever } from '../context'
import {
  useClaim,
  useFreeze,
  useTransaction,
  useTransfer,
  useUnfreeze,
} from '../hooks/use-transaction'

// The package has no renderer. The hook only needs these two to be called once.
vi.mock('react', () => ({
  useState: (initial: unknown) => [initial, vi.fn()],
  useCallback: (fn: unknown) => fn,
}))
vi.mock('../context', () => ({ useKlever: vi.fn() }))

describe('useTransaction', () => {
  const contract = { contractType: 0 as const, receiver: 'klv1receiver', amount: 1 }
  const txData = ['bWVtbw==']
  const options = { nonce: 7, kdaFee: 'KFI', permissionId: 2 }
  const wallet = { address: 'klv1sender', signTransaction: vi.fn(), broadcastTransaction: vi.fn() }

  const useWallet = (value: object) =>
    vi.mocked(useKlever).mockReturnValue({ wallet: value, provider: {} } as never)

  beforeEach(() => vi.clearAllMocks())

  it('should pass txData and options on to the wallet', async () => {
    const sendTransaction = vi.fn().mockResolvedValue({ hash: 'tx-hash', status: 'pending' })
    useWallet({ ...wallet, sendTransaction })

    const result = await useTransaction().sendTransaction(contract, txData, options)

    expect(sendTransaction).toHaveBeenCalledWith(contract, txData, options)
    expect(result.hash).toBe('tx-hash')
  })

  const receiver = 'klv1receiver'
  it.each([
    ['sendKLV', () => useTransaction().sendKLV(receiver, 1n), { contractType: 0, receiver }],
    ['sendKDA', () => useTransaction().sendKDA(receiver, 1n, 'KFI'), { kda: 'KFI', receiver }],
    ['transfer', () => useTransfer().transfer({ receiver, amount: 1n }), { contractType: 0 }],
    ['freeze', () => useFreeze().freeze({ amount: 1n, kda: 'KLV' }), { contractType: 4 }],
    ['unfreeze', () => useUnfreeze().unfreeze({ kda: 'KLV' }), { contractType: 5 }],
    ['claim', () => useClaim().claim({ claimType: 0 }), { contractType: 9, claimType: 0 }],
  ])('should send the contract of %s', async (_, send, expected) => {
    const sendTransaction = vi.fn().mockResolvedValue({ hash: 'tx-hash', status: 'pending' })
    useWallet({ ...wallet, sendTransaction })

    await send()

    expect(sendTransaction.mock.calls[0]?.[0]).toMatchObject(expected)
  })

  it.each([
    ['txData', txData, undefined],
    ['options', undefined, options],
  ])('should refuse %s for a wallet without sendTransaction()', async (_, data, txOptions) => {
    useWallet(wallet)
    const onError = vi.fn()

    await expect(
      useTransaction({ onError }).sendTransaction(contract, data, txOptions),
    ).rejects.toThrow('txData and options cannot be sent')
    expect(onError).toHaveBeenCalledOnce()
    expect(wallet.signTransaction).not.toHaveBeenCalled()
  })
})
