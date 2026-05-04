# CCTP Contract Reference

## Injective EVM Testnet

| Contract | Address | Explorer |
|---|---|---|
| USDC | `0x0C382e685bbeeFE5d3d9C29e29E341fEE8E84C5d` | [Blockscout](https://testnet.blockscout.injective.network/token/0x0C382e685bbeeFE5d3d9C29e29E341fEE8E84C5d) |
| TokenMessengerV2 | `0x8FE6B999Dc680CcFDD5Bf7EB0974218be2542DAA` | [Blockscout](https://testnet.blockscout.injective.network/address/0x8FE6B999Dc680CcFDD5Bf7EB0974218be2542DAA) |
| MessageTransmitterV2 | `0xE737e5cEBEEBa77EFE34D4aa090756590b1CE275` | [Blockscout](https://testnet.blockscout.injective.network/address/0xE737e5cEBEEBa77EFE34D4aa090756590b1CE275) |

- **CCTP Domain**: `29`
- **Chain ID**: `1439`
- **RPC**: `https://k8s.testnet.json-rpc.injective.network/`
- **WS**: `wss://k8s.testnet.ws.injective.network/`

## Ethereum Sepolia

| Contract | Address | Explorer |
|---|---|---|
| USDC | `0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238` | [Etherscan](https://sepolia.etherscan.io/address/0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238) |
| TokenMessengerV2 | `0x8FE6B999Dc680CcFDD5Bf7EB0974218be2542DAA` | [Etherscan](https://sepolia.etherscan.io/address/0x8FE6B999Dc680CcFDD5Bf7EB0974218be2542DAA) |
| MessageTransmitterV2 | `0xE737e5cEBEEBa77EFE34D4aa090756590b1CE275` | [Etherscan](https://sepolia.etherscan.io/address/0xE737e5cEBEEBa77EFE34D4aa090756590b1CE275) |

- **CCTP Domain**: `0`
- **Chain ID**: `11155111`

> TokenMessengerV2 and MessageTransmitterV2 are deployed at the same address on both chains via CREATE2.

## Circle Iris API

| Endpoint | URL |
|---|---|
| Sandbox (testnet) | `https://iris-api-sandbox.circle.com/v2/messages/{sourceDomain}` |
| Production | `https://iris-api.circle.com/v2/messages/{sourceDomain}` |

Query param: `?transactionHash=0x...`

## CCTP Domain IDs

| Chain | Domain ID |
|---|---|
| Ethereum (mainnet + testnets) | `0` |
| Injective | `29` |
| Avalanche | `1` |
| Optimism | `2` |
| Arbitrum | `3` |
| Base | `6` |
| Polygon | `7` |
| Solana | `5` |

Full list: https://developers.circle.com/cctp/references/supported-domains
