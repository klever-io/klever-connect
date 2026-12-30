/* eslint-disable @typescript-eslint/unbound-method */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { BrowserWallet } from '../browser'
import type { KleverWeb, KleverHub } from '../types/browser-types'
import type { IProvider } from '@klever/connect-provider'
import { Transaction } from '@klever/connect-transactions'

// Mock dependencies
vi.mock('@klever/connect-core', async () => {
  const actual = await vi.importActual('@klever/connect-core')
  return {
    ...actual,
    isBrowser: vi.fn(() => true),
  }
})

const KLV_CHAIN_CODE = 38
const LEGACY_KLV_CHAIN_CODE = 1
const TRX_CHAIN_CODE = 1
const KLEVER_ADDRESS = 'klv1fpwjz234gy8aaae3gx0e8q9f52vymzzn3z5q0s5h60pvktzx0n0qwvtux5'
const TRON_ADDRESS = 'TLyqzVGLV1srkB7dToTAEqgDSfPtXRJZYH'
const ACCOUNT_CHANGE_DEBOUNCE_MS = 100

describe('BrowserWallet', () => {
  let mockProvider: IProvider
  let mockKleverWeb: KleverWeb
  let mockKleverHub: KleverHub
  let originalWindow: typeof global.window

  beforeEach(() => {
    // Save original window
    originalWindow = global.window

    // Mock provider
    mockProvider = {
      getBalance: vi.fn(),
      getNonce: vi.fn().mockResolvedValue(1),
      sendRawTransaction: vi.fn(),
      getTransaction: vi.fn(),
      buildTransaction: vi.fn(),
      sendRawTransactions: vi.fn(),
      getAccount: vi.fn(),
      getNetwork: vi.fn().mockReturnValue({ chainId: '108' }),
    } as unknown as IProvider

    // Mock KleverHub
    mockKleverHub = {
      initialize: vi.fn().mockResolvedValue(undefined),
      onAccountChanged: vi.fn(),
      disconnect: vi.fn().mockResolvedValue(undefined),
    }

    // Mock KleverWeb
    mockKleverWeb = {
      address: 'klv1test',
      provider: {},
      createAccount: vi.fn().mockResolvedValue({
        privateKey: 'test-private-key',
        address: 'klv1new',
      }),
      getAccount: vi.fn().mockResolvedValue({
        address: 'klv1test',
        balance: 1000000,
        nonce: 5,
      }),
      parsePemFileData: vi.fn().mockResolvedValue({
        privateKey: 'pem-private-key',
        address: 'klv1pem',
      }),
      broadcastTransactions: vi.fn().mockResolvedValue({
        data: { txsHashes: ['tx-hash-123'] },
        error: '',
      }),
      signTransaction: vi.fn().mockImplementation((txJson) => {
        // Extension receives JSON and returns JSON with Signature added
        const result = {
          ...txJson,
          Signature: [Buffer.from(new Uint8Array(64)).toString('base64')],
        }
        return Promise.resolve(result)
      }),
      setWalletAddress: vi.fn().mockResolvedValue(undefined),
      setPrivateKey: vi.fn().mockResolvedValue(undefined),
      getWalletAddress: vi.fn().mockReturnValue('klv1test'),
      getProvider: vi.fn().mockReturnValue({}),
      signMessage: vi.fn().mockResolvedValue('a'.repeat(128)) /* 64 bytes = 128 hex chars */,
      validateSignature: vi.fn().mockResolvedValue({
        isValid: true,
        signer: 'klv1test',
      }),
      buildTransaction: vi.fn().mockResolvedValue(
        new Transaction({
          RawData: {
            Sender: new Uint8Array(32),
            Nonce: 1,
            Contract: [],
          },
        }),
      ),
    }

    // Setup global window with mocks
    global.window = {
      ...originalWindow,
      kleverWeb: mockKleverWeb,
      kleverHub: mockKleverHub,
    } as unknown as Window & typeof globalThis
  })

  afterEach(() => {
    global.window = originalWindow
    vi.clearAllMocks()
    vi.useRealTimers()
  })

  describe('Constructor', () => {
    it('should create instance in extension mode by default', () => {
      const wallet = new BrowserWallet(mockProvider)
      expect(wallet).toBeDefined()
    })

    it('should create instance in private key mode when privateKey provided', () => {
      const wallet = new BrowserWallet(mockProvider, {
        privateKey: 'a'.repeat(64),
      })
      expect(wallet).toBeDefined()
    })

    it('should create instance in PEM mode when pemContent provided', () => {
      const wallet = new BrowserWallet(mockProvider, {
        pemContent: '-----BEGIN PRIVATE KEY-----\ntest\n-----END PRIVATE KEY-----',
      })
      expect(wallet).toBeDefined()
    })

    it('should throw error if not in browser environment', async () => {
      const { isBrowser } = await import('@klever/connect-core')
      vi.mocked(isBrowser).mockReturnValueOnce(false)

      expect(() => new BrowserWallet(mockProvider)).toThrow(
        'BrowserWallet can only be used in browser environment',
      )
    })
  })

  describe('Extension Mode - Connect/Disconnect', () => {
    it('should connect successfully with extension', async () => {
      const wallet = new BrowserWallet(mockProvider)
      const connectSpy = vi.fn()
      wallet.on('connect', connectSpy)

      await wallet.connect()

      expect(wallet.isConnected()).toBe(true)
      expect(wallet.address).toBe('klv1test')
      expect(mockKleverHub.initialize).toHaveBeenCalled()
      expect(connectSpy).toHaveBeenCalledWith({ address: 'klv1test' })
    })

    it('should throw error if extension not found', async () => {
      global.window.kleverWeb = undefined

      const wallet = new BrowserWallet(mockProvider)

      await expect(wallet.connect()).rejects.toThrow('Klever Extension not found')
    })

    it('should throw error if no wallet address in extension', async () => {
      mockKleverWeb.getWalletAddress = vi.fn().mockReturnValue('')

      const wallet = new BrowserWallet(mockProvider)

      await expect(wallet.connect()).rejects.toThrow('No wallet address set in Klever Extension')
    })

    it('should disconnect successfully', async () => {
      const wallet = new BrowserWallet(mockProvider)
      await wallet.connect()

      const disconnectSpy = vi.fn()
      wallet.on('disconnect', disconnectSpy)

      await wallet.disconnect()

      expect(wallet.isConnected()).toBe(false)
      expect(wallet.address).toBe('')
      expect(mockKleverHub.disconnect).toHaveBeenCalled()
      expect(disconnectSpy).toHaveBeenCalled()
    })

    it('should handle account changes', async () => {
      const wallet = new BrowserWallet(mockProvider)
      await wallet.connect()

      const accountChangedSpy = vi.fn()
      wallet.on('accountChanged', accountChangedSpy)

      // Simulate account change
      const onAccountChangedCallback = vi.mocked(mockKleverHub.onAccountChanged).mock.calls[0][0]
      onAccountChangedCallback({ chain: 'KLV', address: 'klv1new' })

      // Wait for debounce
      await new Promise((resolve) => setTimeout(resolve, 150))

      expect(accountChangedSpy).toHaveBeenCalledWith({
        address: 'klv1new',
        chain: 'KLV',
      })
    })

    it('should disconnect when different chain selected', async () => {
      const wallet = new BrowserWallet(mockProvider)
      await wallet.connect()

      const disconnectSpy = vi.fn()
      wallet.on('disconnect', disconnectSpy)

      // Simulate chain change
      const onAccountChangedCallback = vi.mocked(mockKleverHub.onAccountChanged).mock.calls[0][0]
      onAccountChangedCallback({ chain: 'ETH', address: 'eth-address' })

      // Wait for debounce
      await new Promise((resolve) => setTimeout(resolve, 150))

      expect(wallet.isConnected()).toBe(false)
      expect(disconnectSpy).toHaveBeenCalled()
    })

    it.each([
      ['current extensions', KLV_CHAIN_CODE],
      ['extensions released before the chain renumbering', LEGACY_KLV_CHAIN_CODE],
    ])(
      'should treat a Klever address with the numeric KLV code from %s as an account change',
      async (_extensions, chain) => {
        const wallet = new BrowserWallet(mockProvider)
        await wallet.connect()
        vi.useFakeTimers()

        const accountChangedSpy = vi.fn()
        const disconnectSpy = vi.fn()
        wallet.on('accountChanged', accountChangedSpy)
        wallet.on('disconnect', disconnectSpy)

        const onAccountChangedCallback = vi.mocked(mockKleverHub.onAccountChanged).mock.calls[0][0]
        onAccountChangedCallback({ chain, address: KLEVER_ADDRESS })

        vi.advanceTimersByTime(ACCOUNT_CHANGE_DEBOUNCE_MS)

        expect(disconnectSpy).not.toHaveBeenCalled()
        expect(accountChangedSpy).toHaveBeenCalledWith({ address: KLEVER_ADDRESS, chain })
        expect(wallet.isConnected()).toBe(true)
        expect(wallet.address).toBe(KLEVER_ADDRESS)
      },
    )

    it('should disconnect when the numeric TRX code comes with a Tron address', async () => {
      const wallet = new BrowserWallet(mockProvider)
      await wallet.connect()
      vi.useFakeTimers()

      const accountChangedSpy = vi.fn()
      const disconnectSpy = vi.fn()
      wallet.on('accountChanged', accountChangedSpy)
      wallet.on('disconnect', disconnectSpy)

      const onAccountChangedCallback = vi.mocked(mockKleverHub.onAccountChanged).mock.calls[0][0]
      onAccountChangedCallback({ chain: TRX_CHAIN_CODE, address: TRON_ADDRESS })

      vi.advanceTimersByTime(ACCOUNT_CHANGE_DEBOUNCE_MS)

      expect(accountChangedSpy).not.toHaveBeenCalled()
      expect(disconnectSpy).toHaveBeenCalled()
      expect(wallet.isConnected()).toBe(false)
      expect(wallet.address).toBe('')
    })

    it.each([undefined, null])(
      'should disconnect when the chain is %s even with a Klever address',
      async (chain) => {
        const wallet = new BrowserWallet(mockProvider)
        await wallet.connect()
        vi.useFakeTimers()

        const accountChangedSpy = vi.fn()
        const disconnectSpy = vi.fn()
        wallet.on('accountChanged', accountChangedSpy)
        wallet.on('disconnect', disconnectSpy)

        const onAccountChangedCallback = vi.mocked(mockKleverHub.onAccountChanged).mock.calls[0][0]
        onAccountChangedCallback({ chain: chain as unknown as number, address: KLEVER_ADDRESS })

        vi.advanceTimersByTime(ACCOUNT_CHANGE_DEBOUNCE_MS)

        expect(accountChangedSpy).not.toHaveBeenCalled()
        expect(disconnectSpy).toHaveBeenCalled()
        expect(wallet.isConnected()).toBe(false)
      },
    )
  })

  describe('Extension Mode - Signing', () => {
    it('should sign message using extension', async () => {
      const wallet = new BrowserWallet(mockProvider)
      await wallet.connect()

      const signature = await wallet.signMessage('test message')

      expect(signature).toBeDefined()
      expect(signature.hex).toBe('a'.repeat(128))
      expect(signature.bytes.length).toBe(64)
      expect(mockKleverWeb.signMessage).toHaveBeenCalledWith('test message')
    })

    it('should sign message with Uint8Array using extension', async () => {
      const wallet = new BrowserWallet(mockProvider)
      await wallet.connect()

      const messageBytes = new Uint8Array([1, 2, 3])
      await wallet.signMessage(messageBytes)

      expect(mockKleverWeb.signMessage).toHaveBeenCalledWith('010203')
    })

    it('should sign transaction using extension', async () => {
      const wallet = new BrowserWallet(mockProvider)
      await wallet.connect()

      const unsignedTx = new Transaction({
        RawData: {
          Sender: new Uint8Array(32),
          Nonce: 1,
          Contract: [],
        },
      })

      const signedTx = await wallet.signTransaction(unsignedTx)

      expect(signedTx).toBeDefined()
      expect(signedTx.isSigned()).toBe(true)
      // Extension receives JSON, not Transaction object
      expect(mockKleverWeb.signTransaction).toHaveBeenCalledWith(unsignedTx.toJSON())
    })

    it('should throw error when signing without connection', async () => {
      const wallet = new BrowserWallet(mockProvider)

      await expect(wallet.signMessage('test')).rejects.toThrow('Wallet not connected')
    })
  })

  describe('Extension Mode - Transactions', () => {
    const transfer = { contractType: 0 as const, receiver: KLEVER_ADDRESS, amount: 1000000 }

    // The extension builds nothing: the provider builds, the extension only signs
    const connectExtensionWallet = async (): Promise<BrowserWallet> => {
      vi.mocked(mockKleverWeb.getWalletAddress).mockReturnValue(KLEVER_ADDRESS)
      vi.mocked(mockProvider.buildTransaction).mockResolvedValue({
        result: { RawData: { Sender: new Uint8Array(32), Nonce: 1, Contract: [] } },
        txHash: '',
      })
      vi.mocked(mockProvider.sendRawTransaction).mockResolvedValue('tx-hash' as never)
      const wallet = new BrowserWallet(mockProvider)
      await wallet.connect()
      return wallet
    }

    const buildRequest = () => vi.mocked(mockProvider.buildTransaction).mock.calls[0]?.[0]

    it('should build through the provider and return a Transaction', async () => {
      const wallet = await connectExtensionWallet()

      const tx = await wallet.buildTransaction([transfer])

      expect(tx).toBeInstanceOf(Transaction)
      expect(buildRequest()?.sender).toBe(KLEVER_ADDRESS)
      expect(mockKleverWeb.buildTransaction).not.toHaveBeenCalled()
    })

    it('should broadcast through the provider', async () => {
      const wallet = await connectExtensionWallet()
      vi.mocked(mockProvider.sendRawTransactions).mockResolvedValue(['tx-hash-1'] as never)
      const signedTx = new Transaction({
        RawData: { Sender: new Uint8Array(32), Nonce: 1, Contract: [] },
        Signature: [new Uint8Array(64)],
      })

      const hashes = await wallet.broadcastTransactions([signedTx])

      expect(hashes).toEqual(['tx-hash-1'])
      expect(mockKleverWeb.broadcastTransactions).not.toHaveBeenCalled()
    })

    it('should build a transfer and sign it with the extension', async () => {
      const wallet = await connectExtensionWallet()

      const tx = await wallet.buildTransfer(KLEVER_ADDRESS, 1000000, 'KDA-TOKEN')

      expect(tx.isSigned()).toBe(true)
      expect(mockKleverWeb.signTransaction).toHaveBeenCalled()
      expect(buildRequest()?.contracts).toEqual([
        { contractType: 0, receiver: KLEVER_ADDRESS, amount: 1000000, kda: 'KDA-TOKEN' },
      ])
    })

    it('should send every field of a vote, which the extension path used to drop', async () => {
      const wallet = await connectExtensionWallet()

      const result = await wallet.sendTransaction({
        contractType: 14,
        proposalId: 5,
        type: 1,
        amount: 1000,
      })

      expect(result.hash).toBe('tx-hash')
      expect(buildRequest()?.contracts).toEqual([
        { contractType: 14, proposalId: 5, type: 1, amount: 1000 },
      ])
      expect(mockKleverWeb.signTransaction).toHaveBeenCalled()
      expect(mockProvider.sendRawTransaction).toHaveBeenCalled()
    })

    it.each([
      ['a bigint', 1000000n],
      ['a decimal string', '1000000'],
    ])('should send %s amount as a number', async (_, amount) => {
      const wallet = await connectExtensionWallet()

      await wallet.sendTransaction({ ...transfer, amount })

      expect(buildRequest()?.contracts[0]).toMatchObject({ amount: 1000000 })
    })

    it.each([
      ['devnet', '10001'],
      ['localnet', '420420'],
    ])('should refuse a provider on %s before building', async (_, chainId) => {
      const wallet = await connectExtensionWallet()
      vi.mocked(mockProvider.getNetwork).mockReturnValue({ chainId } as never)

      await expect(wallet.buildTransaction([transfer])).rejects.toThrow(
        `signs only mainnet (108) and testnet (109) transactions; the provider is on chain ${chainId}`,
      )
      expect(mockProvider.buildTransaction).not.toHaveBeenCalled()
    })

    it('should build on testnet', async () => {
      const wallet = await connectExtensionWallet()
      vi.mocked(mockProvider.getNetwork).mockReturnValue({ chainId: '109' } as never)

      await wallet.buildTransaction([transfer])

      expect(mockProvider.buildTransaction).toHaveBeenCalled()
    })

    it('should send no data for an empty txData, as for none', async () => {
      const wallet = await connectExtensionWallet()

      await wallet.buildTransaction([transfer], [])

      expect(buildRequest()).not.toHaveProperty('data')
    })

    it.each(['KLV', 'klv', 'Klv'])('should pay the fees in KLV for kdaFee %s', async (kdaFee) => {
      const wallet = await connectExtensionWallet()

      await wallet.buildTransaction([transfer], undefined, { kdaFee })

      expect(buildRequest()).not.toHaveProperty('kdaFee')
    })

    it('should send txData, the KDA fee, the nonce and the permission ID', async () => {
      const wallet = await connectExtensionWallet()

      await wallet.sendTransaction(transfer, ['bWVtbw=='], {
        kdaFee: 'KFI',
        nonce: 7,
        permissionId: 2,
      })

      expect(buildRequest()).toMatchObject({
        data: ['bWVtbw=='],
        kdaFee: 'KFI',
        nonce: 7,
        permissionId: 2,
      })
    })
  })

  describe('Call data on the contract (deprecated)', () => {
    const SC_ADDRESS = 'klv1qqqqqqqqqqqqqpgqga892hrrdfchslux3k2fhg4fkzmma3wv60dq77ccga'
    const invoke = { contractType: 63 as const, scType: 0 as const, address: SC_ADDRESS as never }

    const connect = async (mode: 'extension' | 'privateKey'): Promise<BrowserWallet> => {
      vi.mocked(mockKleverWeb.getWalletAddress).mockReturnValue(KLEVER_ADDRESS)
      vi.mocked(mockProvider.buildTransaction).mockResolvedValue({
        result: { RawData: { Sender: new Uint8Array(32), Nonce: 1, Contract: [] } },
        txHash: '',
      })
      vi.mocked(mockProvider.sendRawTransaction).mockResolvedValue('tx-hash' as never)
      if (mode === 'privateKey') global.window.kleverWeb = undefined
      const wallet =
        mode === 'privateKey'
          ? new BrowserWallet(mockProvider, { privateKey: 'a'.repeat(64) })
          : new BrowserWallet(mockProvider)
      await wallet.connect()
      return wallet
    }

    const buildRequest = () => vi.mocked(mockProvider.buildTransaction).mock.calls[0]?.[0]

    it.each(['extension', 'privateKey'] as const)(
      'should send function and args as the call data in %s mode',
      async (mode) => {
        const wallet = await connect(mode)

        await wallet.sendTransaction({ ...invoke, function: 'add', args: ['2a'] } as never)

        // base64 of 'add@2a'
        expect(buildRequest()?.data).toEqual(['YWRkQDJh'])
        expect(buildRequest()?.contracts[0]).not.toHaveProperty('function')
        expect(buildRequest()?.contracts[0]).not.toHaveProperty('args')
      },
    )

    it('should send data on another contract as base64 txData', async () => {
      const wallet = await connect('extension')

      await wallet.sendTransaction({
        contractType: 0,
        receiver: KLEVER_ADDRESS,
        amount: 1,
        data: ['bWVtbw=='],
      } as never)

      expect(buildRequest()?.data).toEqual(['bWVtbw=='])
      expect(buildRequest()?.contracts[0]).not.toHaveProperty('data')
    })

    it.each([
      ['string', 'extension', ''],
      ['string', 'privateKey', ''],
      ['array', 'extension', []],
      ['array', 'privateKey', []],
    ] as const)(
      'should send no data for an empty data %s on the contract in %s mode',
      async (_, mode, data) => {
        const wallet = await connect(mode)

        await wallet.sendTransaction({
          contractType: 0,
          receiver: KLEVER_ADDRESS,
          amount: 1,
          data,
        } as never)

        expect(buildRequest()).not.toHaveProperty('data')
      },
    )

    it.each(['extension', 'privateKey'] as const)(
      'should send txData next to an empty data array in %s mode',
      async (mode) => {
        const wallet = await connect(mode)

        await wallet.sendTransaction(
          { contractType: 0, receiver: KLEVER_ADDRESS, amount: 1, data: [] } as never,
          ['bWVtbw=='],
        )

        expect(buildRequest()?.data).toEqual(['bWVtbw=='])
      },
    )

    it('should refuse call data both on the contract and in txData', async () => {
      const wallet = await connect('extension')

      await expect(
        wallet.sendTransaction({ ...invoke, function: 'add' } as never, ['YWRk']),
      ).rejects.toThrow('not both')
      expect(mockProvider.buildTransaction).not.toHaveBeenCalled()
    })

    it('should warn once that it is deprecated', async () => {
      vi.resetModules()
      const { BrowserWallet: FreshWallet } = await import('../browser')
      vi.mocked(mockKleverWeb.getWalletAddress).mockReturnValue(KLEVER_ADDRESS)
      vi.mocked(mockProvider.buildTransaction).mockResolvedValue({
        result: { RawData: { Sender: new Uint8Array(32), Nonce: 1, Contract: [] } },
        txHash: '',
      })
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const wallet = new FreshWallet(mockProvider)
      await wallet.connect()

      await wallet.sendTransaction({ ...invoke, function: 'add' } as never)
      await wallet.sendTransaction({ ...invoke, function: 'add' } as never)

      expect(warn).toHaveBeenCalledTimes(1)
      warn.mockRestore()
    })

    it.each(['extension', 'privateKey'] as const)(
      'should refuse an invoke without call data before building in %s mode',
      async (mode) => {
        const wallet = await connect(mode)

        await expect(wallet.sendTransaction(invoke)).rejects.toThrow(
          'A smart contract invoke needs its call data in txData',
        )
        expect(mockProvider.buildTransaction).not.toHaveBeenCalled()
      },
    )
  })

  describe('Extension Mode - Extension-Only Methods', () => {
    it('should create account', async () => {
      const wallet = new BrowserWallet(mockProvider)
      await wallet.connect()

      const account = await wallet.createAccount()

      expect(account.privateKey).toBe('test-private-key')
      expect(account.address).toBe('klv1new')
      expect(mockKleverWeb.createAccount).toHaveBeenCalled()
    })

    it('should get account info', async () => {
      const wallet = new BrowserWallet(mockProvider)
      await wallet.connect()

      const account = await wallet.getAccount()

      expect(account.address).toBe('klv1test')
      expect(account.balance).toBe(1000000)
      expect(account.nonce).toBe(5)
      expect(mockKleverWeb.getAccount).toHaveBeenCalled()
    })

    it('should parse PEM file data', async () => {
      const wallet = new BrowserWallet(mockProvider)
      await wallet.connect()

      const pemResult = await wallet.parsePemFileData('pem-content')

      expect(pemResult.privateKey).toBe('pem-private-key')
      expect(pemResult.address).toBe('klv1pem')
      expect(mockKleverWeb.parsePemFileData).toHaveBeenCalledWith('pem-content')
    })

    it('should set wallet address', async () => {
      const wallet = new BrowserWallet(mockProvider)
      await wallet.connect()

      await wallet.setWalletAddress('klv1newaddress')

      expect(wallet.address).toBe('klv1newaddress')
      expect(mockKleverWeb.setWalletAddress).toHaveBeenCalledWith('klv1newaddress')
    })

    it('should set private key', async () => {
      const wallet = new BrowserWallet(mockProvider)
      await wallet.connect()

      await wallet.setPrivateKey('new-private-key')

      expect(mockKleverWeb.setPrivateKey).toHaveBeenCalledWith('new-private-key')
    })

    it('should validate signature', async () => {
      const wallet = new BrowserWallet(mockProvider)
      await wallet.connect()

      const result = await wallet.validateSignature('test message', 'test-signature', 'klv1test')

      expect(result.isValid).toBe(true)
      expect(result.signer).toBe('klv1test')
      expect(mockKleverWeb.validateSignature).toHaveBeenCalledWith(
        'test message',
        'test-signature',
        'klv1test',
      )
    })

    it('should throw error for extension-only methods without extension', async () => {
      global.window.kleverWeb = undefined
      const wallet = new BrowserWallet(mockProvider, { privateKey: 'a'.repeat(64) })
      await wallet.connect()

      // These methods are extension-only (no provider fallback)
      await expect(wallet.createAccount()).rejects.toThrow('KleverWeb extension not available')
      await expect(wallet.parsePemFileData('pem')).rejects.toThrow(
        'KleverWeb extension not available',
      )
      await expect(wallet.setWalletAddress('klv1test')).rejects.toThrow(
        'KleverWeb extension not available',
      )
      await expect(wallet.setPrivateKey('key')).rejects.toThrow('KleverWeb extension not available')
      await expect(wallet.validateSignature('msg', 'sig', 'addr')).rejects.toThrow(
        'KleverWeb extension not available',
      )
    })
  })

  describe('Extension Mode - Provider Management', () => {
    it('should get extension provider', async () => {
      const wallet = new BrowserWallet(mockProvider)
      await wallet.connect()

      const provider = wallet.getExtensionProvider()

      expect(provider).toBeDefined()
      expect(mockKleverWeb.getProvider).toHaveBeenCalled()
    })

    it('should return empty object if no extension', () => {
      global.window.kleverWeb = undefined
      const wallet = new BrowserWallet(mockProvider, { privateKey: 'a'.repeat(64) })

      const provider = wallet.getExtensionProvider()

      expect(provider).toEqual({})
    })

    it('should update provider', async () => {
      const wallet = new BrowserWallet(mockProvider)
      await wallet.connect()

      const newProvider = { api: 'https://api.testnet.klever.finance' }
      wallet.updateProvider(newProvider)

      expect(mockKleverWeb.provider).toBe(newProvider)
    })

    it('should return early when updating NetworkURI without extension', () => {
      global.window.kleverWeb = undefined
      const wallet = new BrowserWallet(mockProvider, { privateKey: 'a'.repeat(64) })

      // NetworkURI requires extension to be available - should return early without error
      const networkConfig = { api: 'https://api.testnet.klever.finance' }
      expect(() => wallet.updateProvider(networkConfig)).not.toThrow()
    })
  })

  describe('Private Key Mode', () => {
    it('should connect in private key mode', async () => {
      global.window.kleverWeb = undefined
      const wallet = new BrowserWallet(mockProvider, {
        privateKey: 'a'.repeat(64),
      })

      await wallet.connect()

      expect(wallet.isConnected()).toBe(true)
      expect(wallet.address).toBeDefined()
    })

    it('should sign message in private key mode', async () => {
      global.window.kleverWeb = undefined
      const wallet = new BrowserWallet(mockProvider, {
        privateKey: 'a'.repeat(64),
      })
      await wallet.connect()

      const signature = await wallet.signMessage('test message')

      expect(signature).toBeDefined()
      expect(signature.bytes).toBeDefined()
      expect(signature.bytes.length).toBe(64)
      expect(signature.hex).toBeDefined()
    })

    it('should sign transaction in private key mode', async () => {
      global.window.kleverWeb = undefined
      const wallet = new BrowserWallet(mockProvider, {
        privateKey: 'a'.repeat(64),
      })
      await wallet.connect()

      const unsignedTx = new Transaction({
        RawData: {
          Sender: new Uint8Array(32),
          Nonce: 1,
          Contract: [],
        },
      })

      const signedTx = await wallet.signTransaction(unsignedTx)

      expect(signedTx.isSigned()).toBe(true)
    })

    it('should use base implementation for sendTransaction in private key mode', async () => {
      global.window.kleverWeb = undefined
      ;(mockProvider.sendRawTransaction as ReturnType<typeof vi.fn>).mockResolvedValue('tx-hash')

      const wallet = new BrowserWallet(mockProvider, {
        privateKey: 'a'.repeat(64),
      })
      await wallet.connect()

      // Mock buildTransaction for TransactionBuilder
      ;(mockProvider.buildTransaction as ReturnType<typeof vi.fn>).mockResolvedValue({
        result: {
          RawData: {
            Sender: new Uint8Array(32),
            Nonce: 1,
            Contract: [],
          },
        },
      })

      const result = await wallet.sendTransaction({
        contractType: 0,
        receiver: 'klv1fpwjz234gy8aaae3gx0e8q9f52vymzzn3z5q0s5h60pvktzx0n0qwvtux5',
        amount: 1000000,
      })

      expect(result.hash).toBe('tx-hash')
      expect(mockProvider.sendRawTransaction).toHaveBeenCalled()
    })

    it('should build transaction in private key mode', async () => {
      global.window.kleverWeb = undefined
      ;(mockProvider.buildTransaction as ReturnType<typeof vi.fn>).mockResolvedValue({
        result: {
          RawData: {
            Sender: new Uint8Array(32),
            Nonce: 1,
            Contract: [],
          },
        },
      })

      const wallet = new BrowserWallet(mockProvider, {
        privateKey: 'a'.repeat(64),
      })
      await wallet.connect()
      ;(mockProvider.getNonce as ReturnType<typeof vi.fn>).mockResolvedValue(5)

      const tx = await wallet.buildTransaction([
        {
          contractType: 0,
          receiver: 'klv1fpwjz234gy8aaae3gx0e8q9f52vymzzn3z5q0s5h60pvktzx0n0qwvtux5',
          amount: 1000000,
        },
      ])

      expect(tx).toBeDefined()
      expect(mockProvider.buildTransaction).toHaveBeenCalled()
    })

    it('should build on any chain in private key mode, since no extension signs', async () => {
      global.window.kleverWeb = undefined
      vi.mocked(mockProvider.getNetwork).mockReturnValue({ chainId: '420420' } as never)
      vi.mocked(mockProvider.buildTransaction).mockResolvedValue({
        result: { RawData: { Sender: new Uint8Array(32), Nonce: 1, Contract: [] } },
        txHash: '',
      })
      const wallet = new BrowserWallet(mockProvider, { privateKey: 'a'.repeat(64) })
      await wallet.connect()

      await wallet.buildTransaction([
        { contractType: 0, receiver: KLEVER_ADDRESS, amount: 1000000 },
      ])

      expect(mockProvider.buildTransaction).toHaveBeenCalled()
    })

    describe('buildTransaction txData and kdaFee', () => {
      const transfer = { contractType: 0 as const, receiver: KLEVER_ADDRESS, amount: 1000000 }

      const connectPrivateKeyWallet = async (): Promise<BrowserWallet> => {
        global.window.kleverWeb = undefined
        ;(mockProvider.buildTransaction as ReturnType<typeof vi.fn>).mockResolvedValue({
          result: { RawData: { Sender: new Uint8Array(32), Nonce: 1, Contract: [] } },
        })
        const wallet = new BrowserWallet(mockProvider, { privateKey: 'a'.repeat(64) })
        await wallet.connect()
        return wallet
      }

      it('should send txData as is and the kdaFee to the node, as extension mode does', async () => {
        const wallet = await connectPrivateKeyWallet()
        // base64 of 'memo' and of the call 'add@2a', the form extension mode takes and sends
        const txData = ['bWVtbw==', 'YWRkQDJh']

        await wallet.buildTransaction([transfer], txData, { kdaFee: 'KFI' })

        const request = vi.mocked(mockProvider.buildTransaction).mock.calls[0]?.[0]
        expect(request?.data).toEqual(txData)
        expect(request?.kdaFee).toBe('KFI')
      })

      it.each([
        ['none is given', undefined],
        ['the kdaFee is KLV, the default the node falls back to', { kdaFee: 'KLV' }],
      ])('should send neither data nor kdaFee when %s', async (_, options) => {
        const wallet = await connectPrivateKeyWallet()

        await wallet.buildTransaction([transfer], undefined, options)

        const request = vi.mocked(mockProvider.buildTransaction).mock.calls[0]?.[0]
        expect(request).not.toHaveProperty('data')
        expect(request).not.toHaveProperty('kdaFee')
      })

      it('should keep a leading byte order mark, as extension mode sends it', async () => {
        const wallet = await connectPrivateKeyWallet()
        // base64 of EF BB BF 'memo': a decoder that drops the BOM would send other bytes
        const txData = ['77u/bWVtbw==']

        await wallet.buildTransaction([transfer], txData)

        const request = vi.mocked(mockProvider.buildTransaction).mock.calls[0]?.[0]
        expect(request?.data).toEqual(txData)
      })

      it('should send bytes that are not UTF-8 text unchanged', async () => {
        const wallet = await connectPrivateKeyWallet()
        // base64 of 99 E8 9E, which is not UTF-8 text
        const txData = ['memo']

        await wallet.buildTransaction([transfer], txData)

        const request = vi.mocked(mockProvider.buildTransaction).mock.calls[0]?.[0]
        expect(request?.data).toEqual(txData)
      })

      it('should refuse a txData entry that is base64 without its padding rather than alter it', async () => {
        const wallet = await connectPrivateKeyWallet()

        // A lenient decoder reads 'memo' from it; the node's Go decoder refuses it too
        await expect(wallet.buildTransaction([transfer], ['bWVtbw==', 'bWVtbw'])).rejects.toThrow(
          'Failed to build transaction: txData[1] must be base64',
        )
        expect(mockProvider.buildTransaction).not.toHaveBeenCalled()
      })
    })

    it('should broadcast transactions in private key mode', async () => {
      global.window.kleverWeb = undefined
      // Mock the sendRawTransactions method
      ;(mockProvider.sendRawTransactions as ReturnType<typeof vi.fn>).mockResolvedValue([
        'tx-hash-1',
      ])

      const wallet = new BrowserWallet(mockProvider, {
        privateKey: 'a'.repeat(64),
      })
      await wallet.connect()

      const signedTx = new Transaction({
        RawData: {
          Sender: new Uint8Array(32),
          Nonce: 1,
          Contract: [],
        },
        Signature: [new Uint8Array(64)],
      })

      const hashes = await wallet.broadcastTransactions([signedTx])

      expect(hashes).toEqual(['tx-hash-1'])
      expect(mockProvider.sendRawTransactions).toHaveBeenCalledWith([expect.any(Object)])
    })

    it('should get account in private key mode using provider', async () => {
      global.window.kleverWeb = undefined
      ;(mockProvider.getAccount as ReturnType<typeof vi.fn>).mockResolvedValue({
        address: 'klv1test',
        balance: BigInt(1000000),
        nonce: 5,
      })

      const wallet = new BrowserWallet(mockProvider, {
        privateKey: 'a'.repeat(64),
      })
      await wallet.connect()

      const account = await wallet.getAccount()

      expect(account.address).toBe('klv1test')
      expect(account.balance).toBe(1000000)
      expect(account.nonce).toBe(5)
      expect(mockProvider.getAccount).toHaveBeenCalled()
    })
  })

  describe('Error Handling', () => {
    it('should handle extension errors gracefully', async () => {
      mockKleverWeb.signMessage = vi.fn().mockRejectedValue(new Error('Extension error'))

      const wallet = new BrowserWallet(mockProvider)
      await wallet.connect()

      await expect(wallet.signMessage('test')).rejects.toThrow('Failed to sign message')
    })

    it('should handle broadcast errors', async () => {
      vi.mocked(mockKleverWeb.getWalletAddress).mockReturnValue(KLEVER_ADDRESS)
      vi.mocked(mockProvider.buildTransaction).mockResolvedValue({
        result: { RawData: { Sender: new Uint8Array(32), Nonce: 1, Contract: [] } },
        txHash: '',
      })
      vi.mocked(mockProvider.sendRawTransaction).mockRejectedValue(new Error('Broadcast failed'))

      const wallet = new BrowserWallet(mockProvider)
      await wallet.connect()

      await expect(
        wallet.sendTransaction({
          contractType: 0,
          receiver: KLEVER_ADDRESS,
          amount: 1000,
        }),
      ).rejects.toThrow(/^Failed to send transaction: Broadcast failed$/)
    })
  })

  describe('Event Emitters', () => {
    it('should emit connect event', async () => {
      const wallet = new BrowserWallet(mockProvider)
      const connectHandler = vi.fn()
      wallet.on('connect', connectHandler)

      await wallet.connect()

      expect(connectHandler).toHaveBeenCalledWith({ address: 'klv1test' })
    })

    it('should emit disconnect event', async () => {
      const wallet = new BrowserWallet(mockProvider)
      await wallet.connect()

      const disconnectHandler = vi.fn()
      wallet.on('disconnect', disconnectHandler)

      await wallet.disconnect()

      expect(disconnectHandler).toHaveBeenCalled()
    })

    it('should remove event listeners', async () => {
      const wallet = new BrowserWallet(mockProvider)
      const handler = vi.fn()

      wallet.on('connect', handler)
      wallet.off('connect', handler)

      await wallet.connect()

      expect(handler).not.toHaveBeenCalled()
    })

    it('should remove all listeners', async () => {
      const wallet = new BrowserWallet(mockProvider)
      const handler1 = vi.fn()
      const handler2 = vi.fn()

      wallet.on('connect', handler1)
      wallet.on('disconnect', handler2)

      wallet.removeAllListeners()

      await wallet.connect()
      await wallet.disconnect()

      expect(handler1).not.toHaveBeenCalled()
      expect(handler2).not.toHaveBeenCalled()
    })
  })
})
