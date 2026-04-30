import { useState } from 'react'
import { useAccount } from 'wagmi'
import { Header } from './components/Header'
import { ConnectWallet } from './components/ConnectWallet'
import { Dashboard } from './components/Dashboard'
import { CCTPTransfer } from './components/CCTPTransfer'
import { HowItWorks } from './components/HowItWorks'

type Tab = 'dashboard' | 'transfer' | 'how'

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: '🏠' },
  { id: 'transfer', label: 'CCTP Transfer', icon: '🔥' },
  { id: 'how', label: 'How It Works', icon: '📖' },
]

export default function App() {
  const { isConnected } = useAccount()
  const [tab, setTab] = useState<Tab>('dashboard')

  return (
    <div className="min-h-screen" style={{ background: '#0A0A0F' }}>
      <Header />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        {!isConnected ? (
          <ConnectWallet />
        ) : (
          <>
            {/* Tab Bar */}
            <div className="flex gap-2 mb-6 p-1 rounded-2xl w-fit" style={{ background: '#111118', border: '1px solid rgba(108,99,255,0.1)' }}>
              {TABS.map(t => (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    tab === t.id
                      ? 'bg-[rgba(108,99,255,0.15)] text-[#A78BFA] border border-[rgba(108,99,255,0.35)]'
                      : 'text-[#A0A0B8] hover:text-white hover:bg-[rgba(108,99,255,0.05)]'
                  }`}
                >
                  <span>{t.icon}</span>
                  <span>{t.label}</span>
                </button>
              ))}
            </div>

            {/* Tab content */}
            <div key={tab}>
              {tab === 'dashboard' && <Dashboard />}
              {tab === 'transfer' && <CCTPTransfer />}
              {tab === 'how' && <HowItWorks />}
            </div>
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="mt-16 border-t border-[rgba(108,99,255,0.1)] py-8 px-4">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-[#A0A0B8] text-sm">
            Built by{' '}
            <a href="https://x.com/NinjaLabsHQ" target="_blank" rel="noopener noreferrer" className="text-[#A78BFA] hover:text-white transition-colors">
              Ninja Labs HQ
            </a>
            {' '}· USDC CCTP Demo for Injective EVM Testnet
          </div>
          <div className="flex items-center gap-4 text-xs text-[#A0A0B8]">
            <a href="https://developers.circle.com/cctp" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">Circle CCTP Docs</a>
            <span>·</span>
            <a href="https://docs.injective.network/developers-defi/usdc-stablecoin" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">Injective USDC Docs</a>
            <span>·</span>
            <a href="https://github.com/Ninja-Labs-Devs/USDC-CCTP-Template" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">GitHub</a>
          </div>
        </div>
      </footer>
    </div>
  )
}
