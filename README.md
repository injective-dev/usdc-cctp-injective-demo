# USDC CCTP Demo — Injective EVM Testnet

> A developer education dApp built by **Ninja Labs HQ** demonstrating how to use Circle's Cross-Chain Transfer Protocol (CCTP) to move USDC natively across blockchains, with Injective EVM Testnet as the source chain.

![Ninja Labs HQ](./ninja-labs-logo.jpg)

---

## What is CCTP?

Circle's **Cross-Chain Transfer Protocol (CCTP)** enables native USDC transfers between blockchains using a **burn-and-mint** mechanism:

1. **Burn** — USDC is burned on the source chain via the `TokenMessenger` contract
2. **Attest** — Circle's attestation service (Iris API) signs the burn message
3. **Mint** — The signed attestation is submitted on the destination chain, which mints native USDC

This is fundamentally different from traditional bridges that wrap tokens. With CCTP, you get **native USDC** on both ends — no bridge risk, no liquidity fragmentation.

---

## Contract Addresses (Injective EVM Testnet)

| Contract | Address |
|---|---|
| USDC | [`0x0C382e685bbeeFE5d3d9C29e29E341fEE8E84C5d`](https://testnet.blockscout.injective.network/token/0x0C382e685bbeeFE5d3d9C29e29E341fEE8E84C5d) |
| TokenMessengerV2 | [`0x8FE6B999Dc680CcFDD5Bf7EB0974218be2542DAA`](https://testnet.blockscout.injective.network/address/0x8FE6B999Dc680CcFDD5Bf7EB0974218be2542DAA) |
| MessageTransmitterV2 | [`0xE737e5cEBEEBa77EFE34D4aa090756590b1CE275`](https://testnet.blockscout.injective.network/address/0xE737e5cEBEEBa77EFE34D4aa090756590b1CE275) |

**Network Details:**
- Chain ID: `1439`
- RPC: `https://k8s.testnet.json-rpc.injective.network/`
- WS: `wss://k8s.testnet.ws.injective.network/`
- Explorer: https://testnet.blockscout.injective.network
- Injective CCTP Domain: `36`

---

## Prerequisites

Before using this dApp, make sure you have:

1. **MetaMask** browser extension installed
2. **Injective EVM Testnet** added to MetaMask (the dApp will prompt you to add it automatically)
3. **Testnet INJ** for gas fees
4. **Testnet USDC** on Injective (from Circle Faucet)

---

## Getting Testnet Tokens

### 1. Get Testnet INJ (for gas)

Visit the **Injective Testnet Faucet**:
👉 https://testnet.faucet.injective.network/

Enter your EVM wallet address and request testnet INJ.

### 2. Get Testnet USDC

Visit the **Circle Faucet**:
👉 https://faucet.circle.com

- Select **"Injective"** as the network (or whichever chain you want USDC on)
- Enter your wallet address
- Request testnet USDC

> **Tip:** If sending USDC *to* Injective from another chain (e.g., Ethereum Sepolia), get USDC on the source chain instead and use CCTP to bridge it in.

---

## Running Locally

### 1. Clone the repository

```bash
git clone https://github.com/Ninja-Labs-Devs/USDC-CCTP-Template.git
cd USDC-CCTP-Template
```

### 2. Install dependencies

```bash
npm install
```

### 3. Start the development server

```bash
npm run dev
```

Open http://localhost:5173 in your browser.

### 4. Build for production

```bash
npm run build
```

---

## How to Use the dApp

### Dashboard Tab

After connecting your wallet, the Dashboard shows:
- Your **USDC balance** on Injective testnet
- Your **INJ balance** (for gas)
- **Contract addresses** with links to Blockscout
- **Quick links** to faucets and tools

### CCTP Transfer Tab

The transfer flow is a 3-step wizard:

#### Step 1 — Burn USDC

1. Enter the **amount** of USDC to transfer (e.g., `1.00`)
2. Enter the **recipient address** on the destination chain
3. Select the **destination chain** (e.g., Ethereum Sepolia)
4. Click **"Approve USDC"** — this lets the TokenMessenger spend your USDC
5. After approval confirms, click **"Burn & Send"**
6. Wait for the burn transaction to confirm (~3-5 seconds on Injective)

#### Step 2 — Get Attestation

1. Your burn transaction hash is auto-filled
2. Click **"Fetch Attestation"** — this polls Circle's Iris API
3. The API will return `pending_confirmations` while Circle waits for enough block confirmations (~1-5 minutes)
4. Auto-polling runs every 15 seconds
5. Once `complete`, you'll see the **message bytes** and **attestation signature**

#### Step 3 — Mint USDC

1. Switch MetaMask to the **destination chain**
2. Call `receiveMessage()` on the destination chain's **MessageTransmitter** contract
3. Pass in the `message` bytes and `attestation` from Step 2
4. USDC is minted to the recipient address!

> Find destination chain MessageTransmitter addresses at: https://developers.circle.com/cctp/references/contract-addresses

### How It Works Tab

A visual explainer of the CCTP burn-and-mint flow.

---

## Architecture

```
src/
├── main.tsx              # App entry point with Wagmi + React Query providers
├── App.tsx               # Root component with tab navigation
├── wagmi.ts              # Chain config, contract addresses, Wagmi setup
├── index.css             # Global styles (Tailwind + custom CSS vars)
│
├── abis/
│   ├── erc20.ts          # ERC20 ABI (balanceOf, approve, allowance)
│   ├── tokenMessenger.ts # CCTP TokenMessengerV2 ABI (depositForBurn)
│   └── messageTransmitter.ts # CCTP MessageTransmitterV2 ABI (receiveMessage)
│
├── components/
│   ├── Header.tsx        # Sticky nav with wallet connect + network badge
│   ├── ConnectWallet.tsx # Landing screen before wallet connected
│   ├── Dashboard.tsx     # Balances, contract refs, quick links
│   ├── CCTPTransfer.tsx  # 3-step CCTP transfer wizard
│   ├── HowItWorks.tsx    # Visual CCTP explainer
│   └── FaucetLinks.tsx   # Quick links to faucets and tools
│
└── hooks/
    ├── useUSDCBalance.ts # Reads USDC + allowance from chain
    └── useAttestation.ts # Polls Circle Iris API for attestation
```

**Tech Stack:**
- [React 18](https://react.dev/) + [Vite](https://vitejs.dev/)
- [Wagmi v2](https://wagmi.sh/) + [Viem](https://viem.sh/) for EVM interactions
- [TailwindCSS](https://tailwindcss.com/) for styling
- [@tanstack/react-query](https://tanstack.com/query) for async state

---

## Key Implementation Notes

### Address Padding (bytes32)

CCTP requires the `mintRecipient` to be a 32-byte value. Use viem's `padHex`:

```ts
import { padHex } from 'viem'

const mintRecipient = padHex(recipientAddress as `0x${string}`, { size: 32 })
```

### USDC Decimals

USDC uses **6 decimal places**. Use `parseUnits` / `formatUnits`:

```ts
import { parseUnits, formatUnits } from 'viem'

const amount = parseUnits('1.00', 6)  // → 1000000n
const display = formatUnits(1000000n, 6)  // → '1.0'
```

### Circle Attestation API (Sandbox)

```
GET https://iris-api-sandbox.circle.com/v2/messages/{sourceDomain}?transactionHash={txHash}
```

Poll this endpoint until `messages[0].status === 'complete'`. The response includes `message` (bytes) and `attestation` (signature).

---

## Resources

| Resource | Link |
|---|---|
| Circle CCTP Docs | https://developers.circle.com/cctp |
| CCTP Contract Addresses | https://developers.circle.com/cctp/references/contract-addresses |
| Injective USDC Docs | https://docs.injective.network/developers-defi/usdc-stablecoin |
| Injective EVM Docs | https://docs.injective.network/developers-evm |
| Blockscout Explorer | https://testnet.blockscout.injective.network |
| Circle Faucet | https://faucet.circle.com |
| Injective Faucet | https://testnet.faucet.injective.network/ |

---

## License

MIT — built by [Ninja Labs HQ](https://x.com/NinjaLabsHQ)
