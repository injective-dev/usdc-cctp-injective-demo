---
name: cctp-injective
description: >
  Use Circle's Cross-Chain Transfer Protocol (CCTP) v2 to burn and mint native USDC between
  Injective EVM Testnet and Ethereum Sepolia. Use when building dApps, scripts, or agents that
  need to transfer USDC across these chains. Covers: contract addresses, depositForBurn parameters
  (critical minFinalityThreshold and maxFee values), Circle Iris API attestation polling, and
  receiveMessage on the destination chain. Handles both directions: Injective→Sepolia and
  Sepolia→Injective. Includes common failure modes (insufficient_fee, long finality waits).
---

# CCTP on Injective — Developer Guide

Circle's CCTP v2 lets you burn native USDC on one chain and mint it on another.
The flow is always: **Approve → depositForBurn → poll Iris API → receiveMessage**.

## Contract Addresses

Both directions use the **same CREATE2-deployed addresses** across chains.
See [references/contracts.md](references/contracts.md) for full tables.

Quick reference:

| | Injective EVM Testnet (domain 29) | Ethereum Sepolia (domain 0) |
|---|---|---|
| USDC | `0x0C382e685bbeeFE5d3d9C29e29E341fEE8E84C5d` | `0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238` |
| TokenMessengerV2 | `0x8FE6B999Dc680CcFDD5Bf7EB0974218be2542DAA` | `0x8FE6B999Dc680CcFDD5Bf7EB0974218be2542DAA` |
| MessageTransmitterV2 | `0xE737e5cEBEEBa77EFE34D4aa090756590b1CE275` | `0xE737e5cEBEEBa77EFE34D4aa090756590b1CE275` |

## Step 1 — Approve + depositForBurn

```ts
import { parseUnits, padHex } from 'viem'

// 1. Approve TokenMessengerV2 to spend USDC
await approve(TOKEN_MESSENGER_V2, amount)

// 2. Burn USDC and emit a cross-chain message
await tokenMessenger.depositForBurn(
  amount,                        // uint256 — parseUnits('1.0', 6)
  destinationDomain,             // uint32  — 0 = Sepolia, 29 = Injective
  padHex(recipient, { size: 32 }), // bytes32 — recipient on destination
  sourceUSDC,                    // address — USDC on source chain
  '0x000...000',                 // bytes32 — destinationCaller (0 = anyone can relay)
  maxFee,                        // uint256 — ⚠️ see critical note below
  minFinalityThreshold           // uint32  — ⚠️ see critical note below
)
```

### ⚠️ Critical: minFinalityThreshold + maxFee interaction

This is the most common source of bugs:

| Source chain | minFinalityThreshold | maxFee | Result |
|---|---|---|---|
| Injective | `2000` (FINALIZED) | `0n` | ✅ Works, ~few seconds |
| Sepolia | `2000` (FINALIZED) | `0n` | ⚠️ Works but waits **13–15 min** for L1 finality |
| Sepolia | `1` (fast) | `0n` | ❌ **Stuck forever** — `delayReason: "insufficient_fee"` |
| Sepolia | `1` (fast) | `1000n` | ✅ Works, ~1–2 min (0.001 USDC fee deducted from minted amount) |

**Rule**: fast finality (`minFinalityThreshold < 2000`) requires `maxFee > 0` on Ethereum chains.

Recommended values:

```ts
// Injective → Sepolia
const minFinalityThreshold = 2000   // FINALIZED, free
const maxFee = 0n

// Sepolia → Injective (fast, small relay fee)
const minFinalityThreshold = 1
const maxFee = 1000n   // 0.001 USDC — deducted from minted amount on destination
```

## Step 2 — Poll Circle Iris API (Sandbox)

```ts
// sourceDomain = domain of the chain where depositForBurn was called
// 29 for Injective, 0 for Sepolia
const url = `https://iris-api-sandbox.circle.com/v2/messages/${sourceDomain}?transactionHash=${burnTxHash}`
const { messages } = await fetch(url).then(r => r.json())

// messages[0].status:
//   "pending_confirmations" → still waiting, poll again in 15s
//   "complete"              → ready to mint
// messages[0].message      → bytes to pass to receiveMessage
// messages[0].attestation  → signature to pass to receiveMessage
```

Poll every 15 seconds until `status === 'complete'`.

## Step 3 — receiveMessage on destination

```ts
// Call on the DESTINATION chain's MessageTransmitterV2
await messageTransmitter.receiveMessage(
  messages[0].message,      // bytes
  messages[0].attestation   // bytes
)
```

## Common Failures

See [references/troubleshooting.md](references/troubleshooting.md) for full details.

| Symptom | Cause | Fix |
|---|---|---|
| `delayReason: "insufficient_fee"` | fast mode with `maxFee=0` | Set `maxFee ≥ 1000n` for Sepolia source |
| Waiting >15 min, no attestation | `minFinalityThreshold=2000` on ETH source | Use `minFinalityThreshold=1` + `maxFee=1000n` |
| `status` stuck at `pending_confirmations` | Either finality wait or insufficient_fee | Check `delayReason` field in API response |

## Networks

```
Injective EVM Testnet
  Chain ID : 1439
  RPC      : https://k8s.testnet.json-rpc.injective.network/
  Explorer : https://testnet.blockscout.injective.network

Ethereum Sepolia
  Chain ID : 11155111
  RPC      : https://rpc.sepolia.org (or any public Sepolia RPC)
  Explorer : https://sepolia.etherscan.io
```
