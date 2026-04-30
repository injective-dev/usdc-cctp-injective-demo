/**
 * MessageTransmitterV2 ABI (CCTP v2)
 * Contract: 0xE737e5cEBEEBa77EFE34D4aa090756590b1CE275 (Injective EVM Testnet)
 *
 * receiveMessage - Called on the DESTINATION chain to mint USDC.
 * Requires the message bytes and Circle's attestation signature.
 */
export const messageTransmitterAbi = [
  {
    type: 'function',
    name: 'receiveMessage',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'message', type: 'bytes' },
      { name: 'attestation', type: 'bytes' },
    ],
    outputs: [{ name: 'success', type: 'bool' }],
  },
  {
    type: 'function',
    name: 'usedNonces',
    stateMutability: 'view',
    inputs: [{ name: 'nonce', type: 'bytes32' }],
    outputs: [{ name: '', type: 'uint256' }],
  },
  {
    type: 'event',
    name: 'MessageReceived',
    inputs: [
      { name: 'caller', type: 'address', indexed: true },
      { name: 'sourceDomain', type: 'uint32', indexed: false },
      { name: 'nonce', type: 'bytes32', indexed: true },
      { name: 'sender', type: 'bytes32', indexed: false },
      { name: 'messageBody', type: 'bytes', indexed: false },
    ],
  },
] as const
