'use client'
import { useEffect, useState } from 'react'
import { supabase, fmtKip, RANK_CONFIG, rankLevel } from '@/lib/supabase'
import type { Profile, WalletLedger, AgentRank } from '@/lib/supabase'

// ── WALLET PAGE ───────────────────────────────────────────────
export default function WalletPage() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [ledger, setLedger] = useState<WalletLedger[]>([])
  const [amount, setAmount] = useState('')
  const [loading, setLoading] = useState(true)
  const [msg, setMsg] = useState('')

  useEffect(() => {
    async function load() {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) return
      const [{ data: prof }, { data: led }] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', session.user.id).single(),
        supabase.from('wallet_ledger').select('*').eq('profile_id', session.user.id).order('created_at', { ascending: false }).limit(20),
      ])
      if (prof) setProfile(prof)
      if (led) setLedger(led)
      setLoading(false)
    }
    load()
  }, [])

  async function withdraw() {
    if (!profile || !amount) return
    const n = Number(amount)
    if (n < 50000) { setMsg('ຖອນຂັ້ນຕ່ຳ 50,000 ກີບ'); return }
    if (n > profile.wallet_balance) { setMsg('ຍອດບໍ່ພໍ'); return }
    const { error } = await supabase.rpc('request_withdrawal', { p_profile_id: profile.id, p_amount: n })
    if (error) setMsg('Error: ' + error.message)
    else { setMsg('ສ້ງຄຳຂໍຖອນສຳເລັດ! Admin ຈະໂອນໃຫ້ພາຍໃນ 1-3 ວັນ'); setAmount('') }
  }

  if (loading || !profile) return <div style={{ color: '#64748b', padding: 32 }}>ກຳລັງໂຫຼດ...</div>

  const TYPE_ICON: Record<string, string> = { commission: '💰', override: '🔗', bonus: '🎁', withdrawal: '↑', adjustment: '⚙' }

  return (
    <div className="fade-up" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="glass-gold" style={{ borderRadius: 20, padding: 24 }}>
        <div style={{ fontSize: 10, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 8 }}>Wallet Balance</div>
        <div style={{ fontSize: 36, fontWeight: 900, background: 'linear-gradient(135deg,#C9A84C,#F0DC8A)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', marginBottom: 4 }}>
          {fmtKip(profile.wallet_balance)}
        </div>
        <div style={{ fontSize: 12, color: '#64748b', marginBottom: 20 }}>{profile.wallet_balance.toLocaleString()} ກີບ</div>

        {/* Withdraw */}
        <div style={{ display: 'flex', gap: 10 }}>
          <input type="number" value={amount} onChange={e => setAmount(e.target.value)} placeholder="ຈຳນວນ (ຂັ້ນຕ່ຳ 50,000)"
            style={{ flex: 1, padding: '10px 14px', background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(201,168,76,0.3)', borderRadius: 12, fontSize: 13, color: 'white' }} />
          <button onClick={withdraw}
            style={{ padding: '10px 20px', background: 'linear-gradient(135deg,#C9A84C,#F0DC8A)', border: 'none', borderRadius: 12, fontWeight: 900, color: 'black', cursor: 'pointer', whiteSpace: 'nowrap' }}>
            ຖອນ
          </button>
        </div>
        {msg && <div style={{ marginTop: 8, fontSize: 12, color: msg.includes('Error') ? '#ff7675' : '#00b894' }}>{msg}</div>}
        {profile.bank_name && <div style={{ fontSize: 11, color: '#64748b', marginTop: 8 }}>ໂອນໄປ: {profile.bank_name} — {profile.bank_account}</div>}
      </div>

      <div className="glass" style={{ borderRadius: 16, overflow: 'hidden' }}>
        <div style={{ padding: '14px 20px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
          <h3 style={{ fontSize: 13, fontWeight: 700 }}>ປະຫວັດ Wallet</h3>
        </div>
        <div>
          {ledger.length === 0 ? (
            <div style={{ padding: 24, textAlign: 'center', color: '#475569', fontSize: 13 }}>ຍັງບໍ່ມີລາຍການ</div>
          ) : ledger.map((l, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '14px 20px', borderTop: i > 0 ? '1px solid rgba(255,255,255,0.05)' : undefined }}>
              <div style={{ width: 36, height: 36, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, background: l.amount > 0 ? 'rgba(0,184,148,0.12)' : 'rgba(255,118,117,0.12)' }}>
                {TYPE_ICON[l.type] || '💸'}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 12, color: 'white', marginBottom: 2 }}>{l.description || l.type}</div>
                <div style={{ fontSize: 10, color: '#475569' }}>{new Date(l.created_at).toLocaleDateString('lo-LA')}</div>
              </div>
              <div style={{ fontWeight: 900, fontSize: 14, color: l.amount > 0 ? '#00b894' : '#ff7675' }}>
                {l.amount > 0 ? '+' : ''}{fmtKip(Math.abs(l.amount))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
