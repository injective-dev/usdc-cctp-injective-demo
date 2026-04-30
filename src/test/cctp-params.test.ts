/**
 * Test Suite 1: CCTP Transfer Parameter Validation
 *
 * Tests the core parameter preparation logic used in the depositForBurn call:
 *   - USDC amount parsing (6 decimals)
 *   - mintRecipient address padding to bytes32
 *   - Destination domain validation
 *   - Contract address format validity
 */

import { describe, it, expect } from 'vitest'
import { parseUnits, formatUnits, padHex, isAddress, isHex } from 'viem'
import { CONTRACTS, CCTP_DOMAINS, INJECTIVE_SOURCE_DOMAIN } from '../wagmi'

// ─────────────────────────────────────────────
// Helper: replicates the exact logic in CCTPTransfer.tsx
// ─────────────────────────────────────────────
function prepareDepositForBurnArgs(
  amountStr: string,
  recipientAddress: string,
  destinationDomain: number,
) {
  if (!isAddress(recipientAddress)) {
    throw new Error(`Invalid recipient address: ${recipientAddress}`)
  }
  if (Number(amountStr) <= 0) {
    throw new Error('Amount must be greater than 0')
  }

  const amount = parseUnits(amountStr, 6)                              // USDC has 6 decimals
  const mintRecipient = padHex(recipientAddress as `0x${string}`, { size: 32 }) // bytes32
  const burnToken = CONTRACTS.USDC

  return { amount, destinationDomain, mintRecipient, burnToken }
}

// ─────────────────────────────────────────────
describe('CCTP Parameter Preparation', () => {

  // ── 1. USDC amount parsing ──────────────────
  describe('USDC Amount Parsing (6 decimals)', () => {
    it('converts "1.00" USDC to 1_000_000n', () => {
      const amount = parseUnits('1.00', 6)
      expect(amount).toBe(1_000_000n)
    })

    it('converts "0.5" USDC to 500_000n', () => {
      const amount = parseUnits('0.5', 6)
      expect(amount).toBe(500_000n)
    })

    it('converts "100" USDC to 100_000_000n', () => {
      const amount = parseUnits('100', 6)
      expect(amount).toBe(100_000_000n)
    })

    it('round-trips correctly: parseUnits → formatUnits = original', () => {
      const original = '42.5'
      const raw = parseUnits(original, 6)
      const back = formatUnits(raw, 6)
      expect(back).toBe(original)
    })
  })

  // ── 2. mintRecipient address padding to bytes32 ─────
  describe('mintRecipient bytes32 Padding', () => {
    const RECIPIENT = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045'

    it('pads a 20-byte address to a 32-byte hex string', () => {
      const padded = padHex(RECIPIENT as `0x${string}`, { size: 32 })
      // 0x prefix + 64 hex chars = 66 chars total
      expect(padded.length).toBe(66)
    })

    it('padded value is a valid hex string', () => {
      const padded = padHex(RECIPIENT as `0x${string}`, { size: 32 })
      expect(isHex(padded)).toBe(true)
    })

    it('pads with leading zeros (address occupies last 20 bytes)', () => {
      const padded = padHex(RECIPIENT as `0x${string}`, { size: 32 })
      // First 24 hex chars after "0x" should be zeros (12 zero bytes)
      const zeroPadding = padded.slice(2, 26)
      expect(zeroPadding).toBe('000000000000000000000000')
    })

    it('preserves the original address in the last 20 bytes', () => {
      const padded = padHex(RECIPIENT as `0x${string}`, { size: 32 })
      const recoveredAddress = '0x' + padded.slice(-40)
      expect(recoveredAddress.toLowerCase()).toBe(RECIPIENT.toLowerCase())
    })
  })

  // ── 3. Full prepareDepositForBurnArgs integration ───
  describe('prepareDepositForBurnArgs()', () => {
    const VALID_ADDRESS = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045'

    it('returns correct args for a standard transfer', () => {
      const args = prepareDepositForBurnArgs('10.00', VALID_ADDRESS, 0)

      expect(args.amount).toBe(10_000_000n)
      expect(args.destinationDomain).toBe(0)
      expect(args.burnToken).toBe(CONTRACTS.USDC)
      expect(args.mintRecipient.length).toBe(66)
    })

    it('throws on invalid recipient address', () => {
      expect(() =>
        prepareDepositForBurnArgs('1.00', 'not-an-address', 0)
      ).toThrow('Invalid recipient address')
    })

    it('throws when amount is zero', () => {
      expect(() =>
        prepareDepositForBurnArgs('0', VALID_ADDRESS, 0)
      ).toThrow('Amount must be greater than 0')
    })
  })

  // ── 4. Contract address sanity checks ──────
  describe('Contract Addresses', () => {
    it('USDC address is a valid EVM address', () => {
      expect(isAddress(CONTRACTS.USDC)).toBe(true)
    })

    it('TokenMessengerV2 address is a valid EVM address', () => {
      expect(isAddress(CONTRACTS.TOKEN_MESSENGER_V2)).toBe(true)
    })

    it('all CCTP_DOMAINS have numeric domain IDs', () => {
      for (const domain of CCTP_DOMAINS) {
        expect(typeof domain.id).toBe('number')
        expect(domain.id).toBeGreaterThanOrEqual(0)
      }
    })

    it('Injective source domain is a non-negative integer', () => {
      expect(typeof INJECTIVE_SOURCE_DOMAIN).toBe('number')
      expect(INJECTIVE_SOURCE_DOMAIN).toBeGreaterThanOrEqual(0)
    })
  })
})
