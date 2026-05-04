# CCTP Troubleshooting

## `delayReason: "insufficient_fee"` — Transaction stuck indefinitely

**Symptom**: Circle Iris API returns `status: "pending_confirmations"` with `delayReason: "insufficient_fee"` and never advances to `"complete"`, no matter how long you wait.

**Cause**: You called `depositForBurn` with `maxFee = 0` while using a low `minFinalityThreshold` (fast finality mode). Fast mode uses Circle's relayer network, which requires a non-zero fee. Without it, the relayer silently ignores the message.

**How to confirm**:
```bash
curl "https://iris-api-sandbox.circle.com/v2/messages/0?transactionHash=YOUR_TX_HASH"
# Look for: "delayReason": "insufficient_fee"
```

**Fix for affected transaction**: None — the stuck transaction cannot be recovered. You must burn again with correct parameters.

**Fix for future transactions**:
```ts
// Sepolia → Injective (fast mode)
const minFinalityThreshold = 1
const maxFee = 1000n   // 0.001 USDC — charged from minted amount on destination
```

---

## Attestation takes 13–15 minutes (Ethereum source)

**Symptom**: `status: "pending_confirmations"` with `delayReason: null`, waiting >10 minutes.

**Cause**: `minFinalityThreshold: 2000` (FINALITY_THRESHOLD_FINALIZED) on Ethereum source means Circle waits for L1 finalized block (~2 epochs = ~13 min on Sepolia, ~15 min on mainnet).

**Fix**: Use `minFinalityThreshold: 1` with `maxFee: 1000n` (see above). The affected tx will eventually complete (~15 min total from burn time) — just keep polling.

---

## Attestation takes forever (Injective source)

**Symptom**: Long wait even with `minFinalityThreshold: 2000` from Injective.

**Note**: This is rare. Injective has ~3s finality, so 2000 is fine. If you see delays, check:
1. Did you use the correct source domain (`29` for Injective)?
2. Is the burn tx confirmed on-chain? Check https://testnet.blockscout.injective.network
3. Is Circle's sandbox API degraded? Check https://status.circle.com

---

## `receiveMessage` reverts on destination

Common reasons:

| Error | Likely Cause |
|---|---|
| `Message already processed` | The tx was already relayed — check destination USDC balance |
| `Invalid attestation` | Used wrong `message` or `attestation` bytes — copy them verbatim from Iris API |
| `Invalid source domain` | The `message` was signed for a different domain |
| `Nonce already used` | Duplicate relay attempt — message was already minted |

---

## MetaMask doesn't pop up

**Cause**: Using `metaMask()` connector (MetaMask SDK) instead of the injected connector.

**Fix**: Use `injected({ target: 'metaMask' })` from `wagmi/connectors` to directly interface with `window.ethereum`.

---

## Wrong network after wallet connect

**Cause**: `useChainId()` returns the currently connected chain, not the required chain.

**Fix**: Check `chainId === requiredChainId` before each contract write. Use `useSwitchChain()` to prompt the user to switch. Always pass an explicit `chainId` to `writeContract()` to prevent silent wrong-chain writes.

---

## USDC balance shows 0 but faucet claims success

**Cause**: Reading balance on the wrong chain (e.g., reading Injective USDC balance when you're on Sepolia, or vice versa).

**Fix**: Make sure `useReadContract` is called with the correct `chainId` and USDC contract address for the chain you want. Injective USDC ≠ Sepolia USDC — they're different token addresses.
