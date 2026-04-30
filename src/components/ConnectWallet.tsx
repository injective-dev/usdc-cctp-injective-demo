import { useConnect } from 'wagmi'
import ninjaLogo from '../../ninja-labs-logo.jpg'

export function ConnectWallet() {
  const { connect, connectors, isPending } = useConnect()

  const handleConnect = () => {
    const metamask = connectors.find(c => c.id === 'io.metamask')
    if (metamask) connect({ connector: metamask })
  }

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4">
      <div className="text-center animate-fade-in max-w-md w-full">
        {/* Glow orb */}
        <div className="relative mb-10">
          <div
            className="w-32 h-32 mx-auto rounded-full flex items-center justify-center"
            style={{
              background: 'radial-gradient(circle, rgba(108,99,255,0.2) 0%, rgba(108,99,255,0.05) 60%, transparent 100%)',
            }}
          >
            <div
              className="w-20 h-20 rounded-full flex items-center justify-center"
              style={{ background: 'rgba(108,99,255,0.15)', border: '1px solid rgba(108,99,255,0.3)' }}
            >
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#A78BFA" strokeWidth="1.5">
                <path d="M20 12V22H4V12" />
                <path d="M22 7H2v5h20V7z" />
                <path d="M12 22V7" />
                <path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z" />
                <path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z" />
              </svg>
            </div>
          </div>
        </div>

        <img src={ninjaLogo} alt="Ninja Labs HQ" className="h-10 w-auto mx-auto mb-6 opacity-90" />

        <h1 className="text-3xl font-bold mb-3">
          USDC <span className="gradient-text">CCTP</span> Demo
        </h1>
        <p className="text-[#A0A0B8] mb-2 text-base leading-relaxed">
          Learn how to transfer USDC cross-chain using Circle's Cross-Chain Transfer Protocol on Injective EVM Testnet.
        </p>
        <p className="text-[#A0A0B8] mb-10 text-sm leading-relaxed">
          Connect your MetaMask wallet to get started.
        </p>

        <button
          className="btn-primary text-base px-8 py-3.5 w-full max-w-xs mx-auto justify-center"
          onClick={handleConnect}
          disabled={isPending}
        >
          {isPending ? (
            <>
              <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              Connecting...
            </>
          ) : (
            <>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="2" y="7" width="20" height="14" rx="2" />
                <path d="M16 3H8L2 7h20L16 3Z" />
              </svg>
              Connect MetaMask
            </>
          )}
        </button>

        {/* Feature tags */}
        <div className="flex flex-wrap gap-2 justify-center mt-10">
          {['Injective Testnet', 'Circle CCTP v2', 'Cross-chain USDC', 'Open Source'].map(tag => (
            <span key={tag} className="badge-info">{tag}</span>
          ))}
        </div>
      </div>
    </div>
  )
}
