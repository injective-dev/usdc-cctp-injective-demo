import { createConfig, http } from 'wagmi'
import { injected } from 'wagmi/connectors'

// Injective EVM Testnet chain definition
// Reference: https://docs.injective.network/developers-evm/network-information#injective-evm-testnet
export const injectiveEVMTestnet = {
  id: 1439,
  name: 'Injective EVM Testnet',
  nativeCurrency: {
    decimals: 18,
    name: 'Injective',
    symbol: 'INJ',
  },
  rpcUrls: {
    default: { http: ['https://k8s.testnet.json-rpc.injective.network/'] },
    public: { http: ['https://k8s.testnet.json-rpc.injective.network/'] },
  },
  blockExplorers: {
    default: {
      name: 'Blockscout',
      url: 'https://testnet.blockscout.injective.network',
    },
  },
  testnet: true,
} as const

// Contract addresses on Injective EVM Testnet
export const CONTRACTS = {
  USDC: '0x0C382e685bbeeFE5d3d9C29e29E341fEE8E84C5d' as `0x${string}`,
  TOKEN_MESSENGER_V2: '0x8FE6B999Dc680CcFDD5Bf7EB0974218be2542DAA' as `0x${string}`,
  MESSAGE_TRANSMITTER_V2: '0xE737e5cEBEEBa77EFE34D4aa090756590b1CE275' as `0x${string}`,
} as const

// CCTP Domain IDs
export const CCTP_DOMAINS = [
  { id: 0, name: 'Ethereum Sepolia', chainId: 11155111 },
  { id: 1, name: 'Avalanche Fuji', chainId: 43113 },
  { id: 3, name: 'Arbitrum Sepolia', chainId: 421614 },
  { id: 6, name: 'Base Sepolia', chainId: 84532 },
  { id: 7, name: 'OP Sepolia', chainId: 11155420 },
] as const

// Injective's CCTP source domain ID as registered with Circle's Iris API
// Verified: domain 29 returns valid attestations on iris-api-sandbox.circle.com
// Reference: https://developers.circle.com/cctp/docs/supported-domains
export const INJECTIVE_SOURCE_DOMAIN = 29

// Circle Attestation API (sandbox)
export const CIRCLE_ATTESTATION_API = 'https://iris-api-sandbox.circle.com/v2/messages'

export const wagmiConfig = createConfig({
  chains: [injectiveEVMTestnet],
  // Use injected() to directly interface with MetaMask browser extension (window.ethereum)
  // This triggers the native MetaMask popup immediately on click
  connectors: [
    injected({ target: 'metaMask' }),
  ],
  transports: {
    [injectiveEVMTestnet.id]: http('https://k8s.testnet.json-rpc.injective.network/'),
  },
})
