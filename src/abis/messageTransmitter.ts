/**
 * MessageTransmitterV2 ABI (CCTP v2)
 * Same contract address across all chains (CREATE2): 0xE737e5cEBEEBa77EFE34D4aa090756590b1CE275
 *
 * receiveFinalizedMessage — call when minFinalityThreshold >= 2000 (FINALITY_THRESHOLD_FINALIZED)
 * receiveUnfinalizedMessage — call for fast transfers with fee deduction (threshold < 2000)
 *
 * Since our depositForBurn uses minFinalityThreshold=2000, use receiveFinalizedMessage.
 */
export const messageTransmitterAbi = [
  {
    type: 'function',
    name: 'receiveFinalizedMessage',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'message',     type: 'bytes' },
      { name: 'attestation', type: 'bytes' },
    ],
    outputs: [{ name: 'success', type: 'bool' }],
  },
  {
    type: 'function',
    name: 'receiveUnfinalizedMessage',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'message',     type: 'bytes' },
      { name: 'attestation', type: 'bytes' },
    ],
    outputs: [{ name: 'success', type: 'bool' }],
  },
  {
    type: 'function',
    name: 'localDomain',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ name: '', type: 'uint32' }],
  },
] as const
