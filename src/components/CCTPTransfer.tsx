import { useState, useEffect, useCallback } from 'react'
import {
  useAccount, useWriteContract, useWaitForTransactionReceipt, useSwitchChain, useChainId,
} from 'wagmi'
import { sepolia } from 'wagmi/chains'
import { parseUnits, padHex, isAddress } from 'viem'
import { CONTRACTS, SEPOLIA_CONTRACTS, SEPOLIA_DESTINATION_DOMAIN, injectiveEVMTestnet } from '../wagmi'
import { erc20Abi } from '../abis/erc20'
import { tokenMessengerAbi } from '../abis/tokenMessenger'
import { messageTransmitterAbi } from '../abis/messageTransmitter'
import { useUSDCBalance, useUSDCAllowance } from '../hooks/useUSDCBalance'
import { useAttestation } from '../hooks/useAttestation'

type Step = 1 | 2 | 3

function StepIndicator({ current, step, label }: { current: Step; step: Step; label: string }) {
  const done = current > step
  const active = current === step
  return (
    <div className="flex items-center gap-2">
      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-all ${
        done   ? 'bg-green-500/20 text-green-400 border border-green-500/30'
             : active ? 'bg-[#6C63FF]/20 text-[#A78BFA] border border-[#6C63FF]/40'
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

function TxHashLink({ hash, label, chainId }: { hash: string; label: string; chainId?: number }) {
  const explorer = chainId === sepolia.id
    ? `https://sepolia.etherscan.io/tx/${hash}`
    : `${injectiveEVMTestnet.blockExplorers.default.url}/tx/${hash}`
  return (
    <a href={explorer} target="_blank" rel="noopener noreferrer"
      className="inline-flex items-center gap-1.5 text-xs text-[#A78BFA] hover:text-white transition-colors font-mono">
      {label}: {hash.slice(0, 10)}...{hash.slice(-8)}
      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
        <polyline points="15,3 21,3 21,9" /><line x1="10" y1="14" x2="21" y2="3" />
      </svg>
    </a>
  )
}

export function CCTPTransfer() {
  const { address } = useAccount()
  const chainId = useChainId()
  const { switchChain, isPending: isSwitching } = useSwitchChain()
  const [step, setStep] = useState<Step>(1)

  // Form state
  const [amount, setAmount]           = useState('')
  const [destAddress, setDestAddress] = useState('')
  const [burnTxHash, setBurnTxHash]   = useState('')
  const [isPolling, setIsPolling]     = useState(false)

  // ── Write contracts ────────────────────────────────────────────────────────
  const { writeContract: writeApprove, data: approveTxHash, isPending: approvePending } = useWriteContract()
  const { writeContract: writeBurn,    data: burnTxHashData, isPending: burnPending }    = useWriteContract()
  const { writeContract: writeMint,    data: mintTxHash,    isPending: mintPending }     = useWriteContract()

  const { isLoading: approveConfirming, isSuccess: approveConfirmed } =
    useWaitForTransactionReceipt({ hash: approveTxHash })
  const { isLoading: burnConfirming, isSuccess: burnConfirmed } =
    useWaitForTransactionReceipt({ hash: burnTxHashData })
  const { isLoading: mintConfirming, isSuccess: mintConfirmed } =
    useWaitForTransactionReceipt({ hash: mintTxHash, chainId: sepolia.id })

  const { formatted: usdcBalance } = useUSDCBalance(address)
  const { allowance } = useUSDCAllowance(address, CONTRACTS.TOKEN_MESSENGER_V2)

  const {
    status: attStatus, message: attMessage, attestation,
    error: attError, fetchAttestation, reset: resetAtt,
  } = useAttestation()

  const amountParsed       = amount ? parseUnits(amount, 6) : 0n
  const hasEnoughAllowance = allowance !== undefined && allowance >= amountParsed && amountParsed > 0n
  const isOnSepolia        = chainId === sepolia.id
  const isOnInjective      = chainId === injectiveEVMTestnet.id

  // ── Handlers ───────────────────────────────────────────────────────────────
  const handleApprove = () => {
    if (!amountParsed) return
    writeApprove({
      address: CONTRACTS.USDC, abi: erc20Abi, functionName: 'approve',
      args: [CONTRACTS.TOKEN_MESSENGER_V2, amountParsed],
      chainId: injectiveEVMTestnet.id,
    })
  }

  const handleBurn = () => {
    if (!amountParsed || !destAddress || !isAddress(destAddress)) return
    writeBurn({
      address: CONTRACTS.TOKEN_MESSENGER_V2, abi: tokenMessengerAbi, functionName: 'depositForBurn',
      args: [
        amountParsed,
        SEPOLIA_DESTINATION_DOMAIN,
        padHex(destAddress as `0x${string}`, { size: 32 }),
        CONTRACTS.USDC,
        '0x0000000000000000000000000000000000000000000000000000000000000000', // destinationCaller=0: anyone can relay
        0n,    // maxFee: 0 valid since minFee==0 on testnet
        2000,  // minFinalityThreshold: FINALITY_THRESHOLD_FINALIZED
      ],
      chainId: injectiveEVMTestnet.id,
    })
  }

  const handleSwitchAndMint = async () => {
    if (!attMessage || !attestation) return
    if (!isOnSepolia) {
      switchChain({ chainId: sepolia.id })
      return
    }
    writeMint({
      address: SEPOLIA_CONTRACTS.MESSAGE_TRANSMITTER_V2,
      abi: messageTransmitterAbi,
      functionName: 'receiveFinalizedMessage',
      args: [attMessage as `0x${string}`, attestation as `0x${string}`],
      chainId: sepolia.id,
    })
  }

  // ── Effects ────────────────────────────────────────────────────────────────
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

  useEffect(() => {
    if (!isPolling) return
    doFetch()
    const interval = setInterval(doFetch, 15_000)
    return () => clearInterval(interval)
  }, [isPolling, doFetch])

  useEffect(() => {
    if (attStatus === 'complete' || attStatus === 'error') setIsPolling(false)
  }, [attStatus])

  // Auto-advance to step 3 when attestation is ready
  useEffect(() => {
    if (attStatus === 'complete' && step === 2) setStep(3)
  }, [attStatus, step])

  const isFormValid = amount && Number(amount) > 0 && destAddress && isAddress(destAddress)

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6 animate-slide-up">
      {/* Step navigator */}
      <div className="card p-5">
        <div className="flex flex-col sm:flex-row gap-4 sm:gap-0 sm:items-center justify-between">
          <StepIndicator current={step} step={1} label="Burn USDC on Injective" />
          <div className="hidden sm:block h-px flex-1 mx-4" style={{ background: 'linear-gradient(to right, rgba(108,99,255,0.3), rgba(108,99,255,0.1))' }} />
          <StepIndicator current={step} step={2} label="Get Attestation" />
          <div className="hidden sm:block h-px flex-1 mx-4" style={{ background: 'linear-gradient(to right, rgba(108,99,255,0.1), rgba(108,99,255,0.3))' }} />
          <StepIndicator current={step} step={3} label="Mint USDC on Sepolia" />
        </div>
      </div>

      {/* ── Step 1: Burn ───────────────────────────────────────────────────── */}
      {step === 1 && (
        <div className="card p-6 space-y-5">
          <div>
            <h3 className="text-base font-semibold mb-1">Step 1 — Burn USDC on Injective</h3>
            <p className="text-[#A0A0B8] text-sm">
              Approve the TokenMessenger to spend your USDC, then initiate the cross-chain burn to Ethereum Sepolia.
            </p>
          </div>

          {/* Destination info banner */}
          <div className="flex items-center gap-3 px-4 py-3 rounded-xl"
            style={{ background: 'rgba(108,99,255,0.06)', border: '1px solid rgba(108,99,255,0.15)' }}>
            <div className="text-xl">🎯</div>
            <div>
              <div className="text-xs font-medium text-[#A78BFA]">Destination Chain</div>
              <div className="text-sm font-semibold text-white">Ethereum Sepolia</div>
              <div className="text-xs text-[#A0A0B8]">Circle CCTP domain 0</div>
            </div>
            <div className="ml-auto text-right">
              <div className="text-xs text-[#A0A0B8]">MessageTransmitterV2</div>
              <div className="text-xs font-mono text-[#A78BFA]">{SEPOLIA_CONTRACTS.MESSAGE_TRANSMITTER_V2.slice(0,10)}...</div>
            </div>
          </div>

          {/* Amount */}
          <div>
            <label className="block text-xs font-medium text-[#A0A0B8] mb-2">Amount (USDC)</label>
            <div className="relative">
              <input className="input-field pr-24" placeholder="0.00" type="number" min="0"
                value={amount} onChange={e => setAmount(e.target.value)} />
              <button className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#A78BFA] font-medium hover:text-white transition-colors"
                onClick={() => usdcBalance && setAmount(usdcBalance)}>MAX</button>
            </div>
            <div className="text-xs text-[#A0A0B8] mt-1">
              Balance: <span className="text-white">{usdcBalance ?? '—'} USDC</span>
            </div>
          </div>

          {/* Recipient on Sepolia */}
          <div>
            <label className="block text-xs font-medium text-[#A0A0B8] mb-2">
              Recipient Address <span className="text-[#6C63FF]">(on Ethereum Sepolia)</span>
            </label>
            <input className="input-field" placeholder="0x..." value={destAddress}
              onChange={e => setDestAddress(e.target.value)} />
            {destAddress && !isAddress(destAddress) && (
              <div className="text-xs text-red-400 mt-1">Invalid address</div>
            )}
            <div className="text-xs text-[#A0A0B8] mt-1">
              💡 Tip: use your own address to receive USDC on Sepolia
            </div>
          </div>

          {/* Buttons */}
          <div className="flex flex-col sm:flex-row gap-3">
            <button className="btn-secondary flex-1 justify-center" onClick={handleApprove}
              disabled={!isFormValid || approvePending || approveConfirming || hasEnoughAllowance}>
              {approvePending || approveConfirming ? (
                <><span className="w-4 h-4 border-2 border-[#A78BFA]/30 border-t-[#A78BFA] rounded-full animate-spin" />
                  {approvePending ? 'Approving...' : 'Confirming...'}</>
              ) : hasEnoughAllowance ? (
                <><span className="text-green-400">✓</span> Approved</>
              ) : <><span>🔓</span> Approve USDC</>}
            </button>
            <button className="btn-primary flex-1 justify-center" onClick={handleBurn}
              disabled={!isFormValid || !hasEnoughAllowance || burnPending || burnConfirming}>
              {burnPending || burnConfirming ? (
                <><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  {burnPending ? 'Burning...' : 'Confirming...'}</>
              ) : <><span>🔥</span> Burn &amp; Send to Sepolia</>}
            </button>
          </div>

          <div className="space-y-1">
            {approveTxHash && <TxHashLink hash={approveTxHash} label="Approve TX" chainId={injectiveEVMTestnet.id} />}
            {burnTxHashData && <TxHashLink hash={burnTxHashData} label="Burn TX" chainId={injectiveEVMTestnet.id} />}
          </div>
          {burnConfirmed && (
            <div className="p-3 rounded-xl" style={{ background: 'rgba(34,197,94,0.06)', border: '1px solid rgba(34,197,94,0.2)' }}>
              <p className="text-green-400 text-sm font-medium">✓ Burn confirmed! Proceeding to attestation...</p>
            </div>
          )}
        </div>
      )}

      {/* ── Step 2: Attestation ────────────────────────────────────────────── */}
      {step === 2 && (
        <div className="card p-6 space-y-5">
          <div>
            <h3 className="text-base font-semibold mb-1">Step 2 — Get Circle Attestation</h3>
            <p className="text-[#A0A0B8] text-sm">
              Poll Circle's Iris API to wait for the attestation signature. Usually takes 1–5 minutes.
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#A0A0B8] mb-2">Burn Transaction Hash</label>
            <input className="input-field font-mono" placeholder="0x..." value={burnTxHash}
              onChange={e => setBurnTxHash(e.target.value)} />
          </div>

          {attStatus !== 'idle' && (
            <div className={`p-4 rounded-xl border ${
              attStatus === 'complete' ? 'border-green-500/20'
              : attStatus === 'error'  ? 'border-red-500/20'
              : 'border-[rgba(108,99,255,0.15)]'
            }`} style={{
              background: attStatus === 'complete' ? 'rgba(34,197,94,0.06)'
                : attStatus === 'error' ? 'rgba(239,68,68,0.06)'
                : 'rgba(108,99,255,0.06)',
            }}>
              <div className="flex items-center gap-2 mb-2">
                {attStatus === 'fetching' && (
                  <span className="w-4 h-4 border-2 border-[#A78BFA]/30 border-t-[#A78BFA] rounded-full animate-spin" />
                )}
                <span className={`text-sm font-medium ${
                  attStatus === 'complete' ? 'text-green-400'
                  : attStatus === 'error'  ? 'text-red-400' : 'text-[#A78BFA]'
                }`}>
                  {attStatus === 'fetching'              && 'Fetching attestation...'}
                  {attStatus === 'pending_confirmations' && '⏳ Waiting for confirmations... (auto-polling every 15s)'}
                  {attStatus === 'complete'              && '✓ Attestation received! Redirecting to Step 3...'}
                  {attStatus === 'error'                 && `Error: ${attError}`}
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
            <button className="btn-secondary"
              onClick={() => { resetAtt(); setIsPolling(false); setStep(1) }}>← Back</button>
            {attStatus !== 'complete' ? (
              <button className="btn-primary flex-1 justify-center"
                onClick={() => setIsPolling(true)} disabled={!burnTxHash || isPolling}>
                {isPolling
                  ? <><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Polling...</>
                  : <><span>📡</span> Fetch Attestation</>}
              </button>
            ) : (
              <button className="btn-primary flex-1 justify-center" onClick={() => setStep(3)}>
                Next: Mint on Sepolia →
              </button>
            )}
          </div>
        </div>
      )}

      {/* ── Step 3: Mint on Sepolia ────────────────────────────────────────── */}
      {step === 3 && (
        <div className="card p-6 space-y-5">
          <div>
            <h3 className="text-base font-semibold mb-1">Step 3 — Mint USDC on Ethereum Sepolia</h3>
            <p className="text-[#A0A0B8] text-sm">
              Switch to Ethereum Sepolia and call{' '}
              <code className="text-[#A78BFA] font-mono bg-[rgba(108,99,255,0.1)] px-1 rounded">receiveFinalizedMessage</code>{' '}
              on Circle's MessageTransmitterV2 to mint your USDC.
            </p>
          </div>

          {/* Contract info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3 rounded-xl" style={{ background: 'rgba(108,99,255,0.06)', border: '1px solid rgba(108,99,255,0.12)' }}>
              <div className="text-xs text-[#A0A0B8] mb-1">MessageTransmitterV2 (Sepolia)</div>
              <div className="font-mono text-xs text-[#A78BFA]">{SEPOLIA_CONTRACTS.MESSAGE_TRANSMITTER_V2}</div>
            </div>
            <div className="p-3 rounded-xl" style={{ background: 'rgba(108,99,255,0.06)', border: '1px solid rgba(108,99,255,0.12)' }}>
              <div className="text-xs text-[#A0A0B8] mb-1">Network</div>
              <div className="text-sm font-semibold text-white">Ethereum Sepolia</div>
              <div className="text-xs text-[#A0A0B8]">Chain ID 11155111 · CCTP domain 0</div>
            </div>
          </div>

          {/* Attestation preview (collapsed) */}
          {attMessage && (
            <details className="group">
              <summary className="text-xs font-medium text-[#A0A0B8] cursor-pointer hover:text-white transition-colors flex items-center gap-1">
                <span className="group-open:rotate-90 transition-transform inline-block">▶</span>
                View attestation data
              </summary>
              <div className="mt-2 space-y-2">
                <div>
                  <div className="text-xs text-[#A0A0B8] mb-1">message:</div>
                  <div className="font-mono text-xs text-white bg-[#0A0A0F] p-2 rounded-lg break-all border border-[rgba(108,99,255,0.1)]">{attMessage}</div>
                </div>
                <div>
                  <div className="text-xs text-[#A0A0B8] mb-1">attestation:</div>
                  <div className="font-mono text-xs text-white bg-[#0A0A0F] p-2 rounded-lg break-all border border-[rgba(108,99,255,0.1)]">{attestation}</div>
                </div>
              </div>
            </details>
          )}

          {/* Network status */}
          <div className={`flex items-center gap-3 p-3 rounded-xl ${
            isOnSepolia
              ? 'border border-green-500/20'
              : 'border border-yellow-500/20'
          }`} style={{
            background: isOnSepolia ? 'rgba(34,197,94,0.06)' : 'rgba(234,179,8,0.06)',
          }}>
            <span className={`w-2.5 h-2.5 rounded-full ${isOnSepolia ? 'bg-green-400' : 'bg-yellow-400'} animate-pulse`} />
            <span className={`text-sm font-medium ${isOnSepolia ? 'text-green-400' : 'text-yellow-300'}`}>
              {isOnSepolia
                ? '✓ Connected to Ethereum Sepolia — ready to mint'
                : 'Not on Sepolia — click button below to switch network first'}
            </span>
          </div>

          {/* Mint result */}
          {mintConfirmed && mintTxHash && (
            <div className="p-4 rounded-xl space-y-2" style={{ background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.25)' }}>
              <p className="text-green-400 font-semibold">🎉 USDC minted successfully on Sepolia!</p>
              <TxHashLink hash={mintTxHash} label="Mint TX" chainId={sepolia.id} />
              <p className="text-xs text-[#A0A0B8]">
                Check your USDC balance on Sepolia:{' '}
                <span className="font-mono text-[#A78BFA]">{SEPOLIA_CONTRACTS.USDC}</span>
              </p>
            </div>
          )}

          {/* Action buttons */}
          <div className="flex flex-col sm:flex-row gap-3">
            <button className="btn-secondary" onClick={() => setStep(2)}>← Back</button>

            {!mintConfirmed ? (
              <button
                className="btn-primary flex-1 justify-center"
                onClick={handleSwitchAndMint}
                disabled={!attMessage || !attestation || mintPending || mintConfirming || isSwitching}
              >
                {isSwitching ? (
                  <><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Switching to Sepolia...</>
                ) : mintPending ? (
                  <><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Sending tx...</>
                ) : mintConfirming ? (
                  <><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Confirming mint...</>
                ) : isOnSepolia ? (
                  <><span>✨</span> Mint USDC on Sepolia</>
                ) : (
                  <><span>🔀</span> Switch to Sepolia &amp; Mint</>
                )}
              </button>
            ) : (
              <button className="btn-primary flex-1 justify-center"
                onClick={() => { setStep(1); setAmount(''); setDestAddress(''); setBurnTxHash(''); resetAtt(); setIsPolling(false); }}>
                🔄 Start New Transfer
              </button>
            )}
          </div>

          {/* ABI reference */}
          <div className="card p-4 mt-2">
            <div className="text-xs font-semibold mb-2 text-[#A0A0B8] uppercase tracking-wider">ABI Reference</div>
            <div className="bg-[#0A0A0F] border border-[rgba(108,99,255,0.1)] rounded-xl p-3 font-mono text-xs text-[#A0A0B8] overflow-x-auto">
              <pre>{`// MessageTransmitterV2 (same addr on all chains)
// ${SEPOLIA_CONTRACTS.MESSAGE_TRANSMITTER_V2}
receiveFinalizedMessage(
  bytes message,      // from Circle Iris API
  bytes attestation   // from Circle Iris API
) → bool success

// Use when minFinalityThreshold >= 2000 (FINALITY_THRESHOLD_FINALIZED)
// Our depositForBurn used minFinalityThreshold=2000 ✓`}</pre>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
