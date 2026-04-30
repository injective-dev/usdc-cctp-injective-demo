import { useState, useEffect, useCallback } from 'react'
import { useAccount, useWriteContract, useWaitForTransactionReceipt } from 'wagmi'
import { parseUnits, padHex, isAddress } from 'viem'
import { CONTRACTS, CCTP_DOMAINS, injectiveEVMTestnet } from '../wagmi'
import { erc20Abi } from '../abis/erc20'
import { tokenMessengerAbi } from '../abis/tokenMessenger'
import { useUSDCBalance, useUSDCAllowance } from '../hooks/useUSDCBalance'
import { useAttestation } from '../hooks/useAttestation'

type Step = 1 | 2 | 3

function StepIndicator({ current, step, label }: { current: Step; step: Step; label: string }) {
  const done = current > step
  const active = current === step
  return (
    <div className="flex items-center gap-2">
      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-all ${
        done
          ? 'bg-green-500/20 text-green-400 border border-green-500/30'
          : active
          ? 'bg-[#6C63FF]/20 text-[#A78BFA] border border-[#6C63FF]/40'
          : 'bg-[rgba(108,99,255,0.05)] text-[#A0A0B8] border border-[rgba(108,99,255,0.15)]'
      }`}>
        {done ? '✓' : step}
      </div>
      <span className={`text-sm font-medium ${active ? 'text-white' : done ? 'text-green-400' : 'text-[#A0A0B8]'}`}>
        {label}
      </span>
    </div>
  )
}

function TxHashLink({ hash, label }: { hash: string; label: string }) {
  return (
    <a
      href={`${injectiveEVMTestnet.blockExplorers.default.url}/tx/${hash}`}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1.5 text-xs text-[#A78BFA] hover:text-white transition-colors font-mono"
    >
      {label}: {hash.slice(0, 10)}...{hash.slice(-8)}
      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
        <polyline points="15,3 21,3 21,9" />
        <line x1="10" y1="14" x2="21" y2="3" />
      </svg>
    </a>
  )
}

export function CCTPTransfer() {
  const { address } = useAccount()
  const [step, setStep] = useState<Step>(1)

  // Form state
  const [amount, setAmount] = useState('')
  const [destAddress, setDestAddress] = useState('')
  const [destDomain, setDestDomain] = useState<number>(0)
  const [burnTxHash, setBurnTxHash] = useState('')
  const [isPolling, setIsPolling] = useState(false)

  // Wagmi v2 writeContract hooks
  const {
    writeContract: writeApprove,
    data: approveTxHash,
    isPending: approvePending,
  } = useWriteContract()

  const {
    writeContract: writeBurn,
    data: burnTxHashData,
    isPending: burnPending,
  } = useWriteContract()

  const { isLoading: approveConfirming, isSuccess: approveConfirmed } = useWaitForTransactionReceipt({
    hash: approveTxHash,
  })
  const { isLoading: burnConfirming, isSuccess: burnConfirmed } = useWaitForTransactionReceipt({
    hash: burnTxHashData,
  })

  const { formatted: usdcBalance } = useUSDCBalance(address)
  const { allowance } = useUSDCAllowance(address, CONTRACTS.TOKEN_MESSENGER_V2)

  const {
    status: attStatus,
    message: attMessage,
    attestation,
    error: attError,
    fetchAttestation,
    reset: resetAtt,
  } = useAttestation()

  const amountParsed = amount ? parseUnits(amount, 6) : 0n
  const hasEnoughAllowance = allowance !== undefined && allowance >= amountParsed && amountParsed > 0n

  const handleApprove = () => {
    if (!amountParsed) return
    writeApprove({
      address: CONTRACTS.USDC,
      abi: erc20Abi,
      functionName: 'approve',
      args: [CONTRACTS.TOKEN_MESSENGER_V2, amountParsed],
      // Explicitly pin to Injective EVM Testnet — prevents MetaMask from
      // using whatever chain is currently active in the extension
      chainId: injectiveEVMTestnet.id,
    })
  }

  const handleBurn = () => {
    if (!amountParsed || !destAddress || !isAddress(destAddress)) return
    const mintRecipient = padHex(destAddress as `0x${string}`, { size: 32 })
    writeBurn({
      address: CONTRACTS.TOKEN_MESSENGER_V2,
      abi: tokenMessengerAbi,
      functionName: 'depositForBurn',
      args: [
        amountParsed,
        destDomain,
        mintRecipient,
        CONTRACTS.USDC,
        // destinationCaller: bytes32(0) → anyone can call receiveMessage() on destination
        '0x0000000000000000000000000000000000000000000000000000000000000000',
        // maxFee: 0 is valid because TokenMessengerV2.minFee() == 0 on Injective testnet
        0n,
        // minFinalityThreshold: 2000 = FINALITY_THRESHOLD_FINALIZED (from FinalityThresholds.sol)
        2000,
      ],
      // Explicitly pin to Injective EVM Testnet — prevents MetaMask from using wrong chain
      chainId: injectiveEVMTestnet.id,
    })
  }

  // When burn confirmed, move to step 2
  useEffect(() => {
    if (burnConfirmed && burnTxHashData && step === 1) {
      setBurnTxHash(burnTxHashData)
      setStep(2)
    }
  }, [burnConfirmed, burnTxHashData, step])

  const doFetch = useCallback(() => {
    const hash = burnTxHash || burnTxHashData || ''
    if (hash) fetchAttestation(hash)
  }, [burnTxHash, burnTxHashData, fetchAttestation])

  // Polling effect
  useEffect(() => {
    if (!isPolling) return
    doFetch()
    const interval = setInterval(doFetch, 15_000)
    return () => clearInterval(interval)
  }, [isPolling, doFetch])

  // Stop polling when complete OR on error (don't loop forever on errors)
  useEffect(() => {
    if (attStatus === 'complete' || attStatus === 'error') setIsPolling(false)
  }, [attStatus])

  const isFormValid = amount && Number(amount) > 0 && destAddress && isAddress(destAddress)

  return (
    <div className="space-y-6 animate-slide-up">
      {/* Step navigator */}
      <div className="card p-5">
        <div className="flex flex-col sm:flex-row gap-4 sm:gap-0 sm:items-center justify-between">
          <StepIndicator current={step} step={1} label="Burn USDC" />
          <div className="hidden sm:block h-px flex-1 mx-4" style={{ background: 'linear-gradient(to right, rgba(108,99,255,0.3), rgba(108,99,255,0.1))' }} />
          <StepIndicator current={step} step={2} label="Get Attestation" />
          <div className="hidden sm:block h-px flex-1 mx-4" style={{ background: 'linear-gradient(to right, rgba(108,99,255,0.1), rgba(108,99,255,0.3))' }} />
          <StepIndicator current={step} step={3} label="Mint USDC" />
        </div>
      </div>

      {/* Step 1: Burn */}
      {step === 1 && (
        <div className="card p-6 space-y-5">
          <div>
            <h3 className="text-base font-semibold mb-1">Step 1 — Burn USDC on Injective</h3>
            <p className="text-[#A0A0B8] text-sm">
              Approve the TokenMessenger to spend your USDC, then initiate the cross-chain burn.
            </p>
          </div>

          {/* Amount */}
          <div>
            <label className="block text-xs font-medium text-[#A0A0B8] mb-2">Amount (USDC)</label>
            <div className="relative">
              <input
                className="input-field pr-24"
                placeholder="0.00"
                type="number"
                min="0"
                value={amount}
                onChange={e => setAmount(e.target.value)}
              />
              <button
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#A78BFA] font-medium hover:text-white transition-colors"
                onClick={() => usdcBalance && setAmount(usdcBalance)}
              >
                MAX
              </button>
            </div>
            <div className="text-xs text-[#A0A0B8] mt-1">
              Balance: <span className="text-white">{usdcBalance ?? '—'} USDC</span>
            </div>
          </div>

          {/* Destination address */}
          <div>
            <label className="block text-xs font-medium text-[#A0A0B8] mb-2">Recipient Address (on destination chain)</label>
            <input
              className="input-field"
              placeholder="0x..."
              value={destAddress}
              onChange={e => setDestAddress(e.target.value)}
            />
            {destAddress && !isAddress(destAddress) && (
              <div className="text-xs text-red-400 mt-1">Invalid address</div>
            )}
          </div>

          {/* Destination domain */}
          <div>
            <label className="block text-xs font-medium text-[#A0A0B8] mb-2">Destination Chain</label>
            <select
              className="input-field"
              value={destDomain}
              onChange={e => setDestDomain(Number(e.target.value))}
            >
              {CCTP_DOMAINS.map(d => (
                <option key={d.id} value={d.id} style={{ background: '#1A1A24' }}>
                  {d.name} (Domain {d.id})
                </option>
              ))}
            </select>
          </div>

          {/* Approve + Burn buttons */}
          <div className="flex flex-col sm:flex-row gap-3">
            <button
              className="btn-secondary flex-1 justify-center"
              onClick={handleApprove}
              disabled={!isFormValid || approvePending || approveConfirming || hasEnoughAllowance}
            >
              {approvePending || approveConfirming ? (
                <>
                  <span className="w-4 h-4 border-2 border-[#A78BFA]/30 border-t-[#A78BFA] rounded-full animate-spin" />
                  {approvePending ? 'Approving...' : 'Confirming...'}
                </>
              ) : hasEnoughAllowance ? (
                <><span className="text-green-400">✓</span> Approved</>
              ) : (
                <><span>🔓</span> Approve USDC</>
              )}
            </button>

            <button
              className="btn-primary flex-1 justify-center"
              onClick={handleBurn}
              disabled={!isFormValid || !hasEnoughAllowance || burnPending || burnConfirming}
            >
              {burnPending || burnConfirming ? (
                <>
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  {burnPending ? 'Burning...' : 'Confirming...'}
                </>
              ) : (
                <><span>🔥</span> Burn & Send</>
              )}
            </button>
          </div>

          {/* Tx hashes */}
          <div className="space-y-1">
            {approveTxHash && <TxHashLink hash={approveTxHash} label="Approve TX" />}
            {burnTxHashData && <TxHashLink hash={burnTxHashData} label="Burn TX" />}
          </div>

          {burnConfirmed && (
            <div className="p-3 rounded-xl" style={{ background: 'rgba(34,197,94,0.06)', border: '1px solid rgba(34,197,94,0.2)' }}>
              <p className="text-green-400 text-sm font-medium">✓ Burn confirmed! Proceeding to attestation...</p>
            </div>
          )}
        </div>
      )}

      {/* Step 2: Attestation */}
      {step === 2 && (
        <div className="card p-6 space-y-5">
          <div>
            <h3 className="text-base font-semibold mb-1">Step 2 — Get Circle Attestation</h3>
            <p className="text-[#A0A0B8] text-sm">
              Poll Circle's Iris API to wait for the attestation signature. This usually takes 1–5 minutes.
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#A0A0B8] mb-2">Burn Transaction Hash</label>
            <input
              className="input-field font-mono"
              placeholder="0x..."
              value={burnTxHash}
              onChange={e => setBurnTxHash(e.target.value)}
            />
          </div>

          {attStatus !== 'idle' && (
            <div className={`p-4 rounded-xl border ${
              attStatus === 'complete'
                ? 'border-green-500/20'
                : attStatus === 'error'
                ? 'border-red-500/20'
                : 'border-[rgba(108,99,255,0.15)]'
            }`}
            style={{
              background: attStatus === 'complete'
                ? 'rgba(34,197,94,0.06)'
                : attStatus === 'error'
                ? 'rgba(239,68,68,0.06)'
                : 'rgba(108,99,255,0.06)',
            }}>
              <div className="flex items-center gap-2 mb-2">
                {attStatus === 'fetching' && (
                  <span className="w-4 h-4 border-2 border-[#A78BFA]/30 border-t-[#A78BFA] rounded-full animate-spin" />
                )}
                <span className={`text-sm font-medium ${
                  attStatus === 'complete' ? 'text-green-400'
                  : attStatus === 'error' ? 'text-red-400'
                  : 'text-[#A78BFA]'
                }`}>
                  {attStatus === 'fetching' && 'Fetching attestation...'}
                  {attStatus === 'pending_confirmations' && '⏳ Waiting for confirmations... (auto-polling every 15s)'}
                  {attStatus === 'complete' && '✓ Attestation received!'}
                  {attStatus === 'error' && `Error: ${attError}`}
                </span>
              </div>

              {attStatus === 'complete' && attMessage && (
                <div className="space-y-2 mt-3">
                  <div>
                    <div className="text-xs text-[#A0A0B8] mb-1">Message Bytes:</div>
                    <div className="font-mono text-xs text-white bg-[#0A0A0F] p-2 rounded-lg break-all max-h-20 overflow-y-auto border border-[rgba(108,99,255,0.1)]">
                      {attMessage}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[#A0A0B8] mb-1">Attestation Signature:</div>
                    <div className="font-mono text-xs text-white bg-[#0A0A0F] p-2 rounded-lg break-all max-h-20 overflow-y-auto border border-[rgba(108,99,255,0.1)]">
                      {attestation}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="flex gap-3">
            <button
              className="btn-secondary"
              onClick={() => { resetAtt(); setIsPolling(false); setStep(1) }}
            >
              ← Back
            </button>

            {attStatus !== 'complete' ? (
              <button
                className="btn-primary flex-1 justify-center"
                onClick={() => setIsPolling(true)}
                disabled={!burnTxHash || isPolling}
              >
                {isPolling
                  ? <><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Polling...</>
                  : <><span>📡</span> Fetch Attestation</>
                }
              </button>
            ) : (
              <button
                className="btn-primary flex-1 justify-center"
                onClick={() => setStep(3)}
              >
                Next: Mint USDC →
              </button>
            )}
          </div>
        </div>
      )}

      {/* Step 3: Mint on destination */}
      {step === 3 && (
        <div className="card p-6 space-y-5">
          <div>
            <h3 className="text-base font-semibold mb-1">Step 3 — Mint USDC on Destination Chain</h3>
            <p className="text-[#A0A0B8] text-sm">
              Switch to the destination chain and call <code className="text-[#A78BFA] font-mono bg-[rgba(108,99,255,0.1)] px-1 rounded">receiveMessage</code> on the MessageTransmitter contract with the data below.
            </p>
          </div>

          <div className="p-4 rounded-xl" style={{ background: 'rgba(234,179,8,0.06)', border: '1px solid rgba(234,179,8,0.2)' }}>
            <p className="text-yellow-300 text-xs">
              ⚠️ You need to <strong>switch to the destination chain</strong> in MetaMask before calling receiveMessage. Find the destination chain's MessageTransmitter address at{' '}
              <a href="https://developers.circle.com/cctp/references/contract-addresses" target="_blank" rel="noopener noreferrer" className="underline">
                Circle CCTP Contract Addresses
              </a>.
            </p>
          </div>

          <div>
            <div className="text-xs font-medium text-[#A0A0B8] mb-2">receiveMessage() call parameters:</div>
            <div className="bg-[#0A0A0F] border border-[rgba(108,99,255,0.15)] rounded-xl p-4 font-mono text-xs space-y-1 overflow-x-auto">
              <div><span className="text-[#A78BFA]">// MessageTransmitter on destination chain</span></div>
              <div>
                <span className="text-green-400">contract</span>
                <span className="text-white">: </span>
                <span className="text-yellow-300">&lt;destination MessageTransmitter&gt;</span>
              </div>
              <div className="mt-2">
                <span className="text-green-400">function</span>
                <span className="text-white">: receiveMessage(</span>
              </div>
              <div className="pl-4">
                <span className="text-[#A0A0B8]">message</span>
                <span className="text-white">: </span>
                <span className="text-yellow-300 break-all">{attMessage || '// message bytes from step 2'}</span>
                <span className="text-white">,</span>
              </div>
              <div className="pl-4">
                <span className="text-[#A0A0B8]">attestation</span>
                <span className="text-white">: </span>
                <span className="text-yellow-300 break-all">{attestation || '// attestation from step 2'}</span>
              </div>
              <div><span className="text-white">)</span></div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-medium text-[#A0A0B8]">Destination Chain MessageTransmitter:</div>
            {CCTP_DOMAINS.map(d => (
              <div key={d.id} className="flex justify-between text-xs py-1.5 border-b border-[rgba(108,99,255,0.06)] last:border-0">
                <span className="text-[#A0A0B8]">{d.name}</span>
                <a
                  href="https://developers.circle.com/cctp/references/contract-addresses"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#A78BFA] hover:text-white transition-colors"
                >
                  View addresses ↗
                </a>
              </div>
            ))}
          </div>

          <div className="flex gap-3">
            <button className="btn-secondary" onClick={() => setStep(2)}>← Back</button>
            <button
              className="btn-primary flex-1 justify-center"
              onClick={() => { setStep(1); setAmount(''); setDestAddress(''); setBurnTxHash(''); resetAtt(); setIsPolling(false); }}
            >
              🎉 Start New Transfer
            </button>
          </div>
        </div>
      )}

      {/* ABI Reference */}
      <div className="card p-5">
        <div className="text-sm font-semibold mb-3 text-[#A0A0B8] uppercase tracking-wider">
          ABI Reference
        </div>
        <div className="bg-[#0A0A0F] border border-[rgba(108,99,255,0.1)] rounded-xl p-4 font-mono text-xs text-[#A0A0B8] overflow-x-auto">
          <pre>{`// TokenMessengerV2 (CCTP v2) — Injective Testnet
// ${CONTRACTS.TOKEN_MESSENGER_V2}
depositForBurn(
  uint256 amount,               // USDC amount (6 decimals)
  uint32  destinationDomain,    // e.g. 0 = Ethereum Sepolia
  bytes32 mintRecipient,        // padHex(address, { size: 32 })
  address burnToken,            // ${CONTRACTS.USDC}
  bytes32 destinationCaller,    // bytes32(0) = anyone can relay
  uint256 maxFee,               // max fee in USDC; 0 valid when minFee==0
  uint32  minFinalityThreshold  // 2000 = FINALIZED (recommended)
)

// MessageTransmitterV2 — destination chain
receiveMessage(
  bytes message,
  bytes attestation
)`}</pre>
        </div>
      </div>
    </div>
  )
}
