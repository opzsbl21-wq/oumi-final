'use client'
import { useEffect, useState } from 'react'
import { supabase, fmtKip, RANK_CONFIG } from '@/lib/supabase'
import type { Profile, Order, WalletLedger } from '@/lib/supabase'
import Link from 'next/link'

export default function DashboardPage() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [orders, setOrders] = useState<Order[]>([])
  const [ledger, setLedger] = useState<WalletLedger[]>([])
  const [teamCount, setTeamCount] = useState(0)
  const [copied, setCopied] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) return
      const uid = session.user.id

      const [{ data: prof }, { data: ords }, { data: led }, { count }] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', uid).single(),
        supabase.from('orders').select('*').eq('agent_id', uid).order('created_at', { ascending: false }).limit(5),
        supabase.from('wallet_ledger').select('*').eq('profile_id', uid).order('created_at', { ascending: false }).limit(5),
        supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('parent_id', uid),
      ])

      if (prof) setProfile(prof)
      if (ords) setOrders(ords)
      if (led) setLedger(led)
      setTeamCount(count || 0)
      setLoading(false)
    }
    load()
  }, [])

  function copyLink() {
    if (!profile) return
    navigator.clipboard.writeText(`${window.location.origin}/register?ref=${profile.referral_code}`)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  if (loading || !profile) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 300 }}>
      <div style={{ color: '#64748b' }}>ກຳລັງໂຫຼດ...</div>
    </div>
  )

  const rc = RANK_CONFIG[profile.agent_rank]
  const refLink = `${typeof window !== 'undefined' ? window.location.origin : ''}/register?ref=${profile.referral_code}`

  const STATUS_LABEL: Record<string, { label: string; color: string; bg: string }> = {
    pending:   { label: 'ລໍຖ້າ',    color: '#ffa502', bg: 'rgba(255,165,2,0.12)'   },
    confirmed: { label: 'ຢືນຢັນ',   color: '#3498db', bg: 'rgba(52,152,219,0.12)' },
    packing:   { label: 'ຫໍ່ຂອງ',   color: '#a29bfe', bg: 'rgba(162,155,254,0.12)' },
    shipped:   { label: 'ສົ່ງແລ້ວ', color: '#74b9ff', bg: 'rgba(116,185,255,0.12)' },
    delivered: { label: 'ຮັບແລ້ວ',  color: '#00b894', bg: 'rgba(0,184,148,0.12)'  },
    cancelled: { label: 'ຍົກເລີກ',  color: '#ff7675', bg: 'rgba(255,118,117,0.12)' },
  }

  return (
    <div className="fade-up" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

      {/* KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
        {[
          { label: 'ຍອດສະສົມ',   value: fmtKip(profile.total_sales),   color: '#C9A84C' },
          { label: 'Wallet',      value: fmtKip(profile.wallet_balance), color: '#00b894' },
          { label: 'Points',      value: `${profile.points.toLocaleString()} pts`, color: '#a29bfe' },
          { label: 'ທີມ',         value: `${teamCount} ຄົນ`,              color: '#74b9ff' },
        ].map((kpi, i) => (
          <div key={i} className="glass hover-lift" style={{ borderRadius: 16, padding: 16 }}>
            <div style={{ fontSize: 10, color: '#64748b', marginBottom: 8 }}>{kpi.label}</div>
            <div style={{ fontSize: 18, fontWeight: 900, color: kpi.color }}>{kpi.value}</div>
          </div>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>

        {/* Agent Card */}
        <div>
          <div style={{ fontSize: 10, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 8 }}>Agent Card</div>
          {/* Card visual */}
          <div style={{ position: 'relative', borderRadius: 16, overflow: 'hidden', aspectRatio: '16/9', background: 'linear-gradient(135deg,#07090D,#0f1118)' }}>
            <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3, background: `linear-gradient(90deg,transparent,${rc.color},#F0DC8A,${rc.color},transparent)` }} />
            <div style={{ position: 'absolute', right: -40, top: -40, width: 180, height: 180, borderRadius: '50%', background: `radial-gradient(circle,${rc.bg},transparent)` }} />
            <div style={{ position: 'relative', height: '100%', padding: 20, display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div style={{ fontSize: 8, color: '#475569', letterSpacing: '0.2em', textTransform: 'uppercase' }}>Official Agent</div>
                  <div style={{ fontSize: 18, fontWeight: 900, letterSpacing: '0.1em', color: rc.color }}>OUMI BAND</div>
                </div>
                <div style={{ padding: '4px 10px', background: rc.bg, border: `1px solid ${rc.border}`, borderRadius: 99, fontSize: 9, fontWeight: 900, color: rc.color, textTransform: 'uppercase', letterSpacing: '0.1em' }}>
                  {profile.agent_rank}
                </div>
              </div>
              <div style={{ flex: 1 }} />
              <div style={{ marginBottom: 8 }}>
                <div style={{ fontSize: 7, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.15em' }}>Agent Name</div>
                <div style={{ fontSize: 16, fontWeight: 700, color: 'white' }}>{profile.full_name}</div>
              </div>
              <div style={{ height: 2, background: 'rgba(255,255,255,0.06)', borderRadius: 99, marginBottom: 10 }}>
                <div style={{ height: '100%', width: `${Math.min((profile.points / 6000) * 100, 100)}%`, background: `linear-gradient(90deg,${rc.color},#F0DC8A)`, borderRadius: 99 }} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                <div>
                  <div style={{ fontSize: 7, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.2em', marginBottom: 2 }}>Referral Code</div>
                  <div style={{ fontSize: 16, fontWeight: 900, letterSpacing: '0.3em', color: rc.color }}>{profile.referral_code}</div>
                </div>
                <div style={{ textAlign: 'right', fontSize: 8, color: '#475569' }}>
                  <div>oumibrand.com/register</div>
                  <div style={{ color: rc.color }}>?ref={profile.referral_code}</div>
                </div>
              </div>
            </div>
          </div>
          <button style={{ width: '100%', marginTop: 8, padding: '10px', background: 'linear-gradient(135deg,#C9A84C,#F0DC8A)', border: 'none', borderRadius: 12, fontWeight: 900, color: 'black', cursor: 'pointer', fontSize: 13 }}>
            ⬇ ດາວໂຫຼດ Agent Card
          </button>
        </div>

        {/* Referral Link + Wallet */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="glass" style={{ borderRadius: 16, padding: 16 }}>
            <div style={{ fontSize: 10, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 10 }}>Personal Sales Link</div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 10, padding: '8px 12px', marginBottom: 8 }}>
              <span style={{ flex: 1, fontSize: 10, color: '#C9A84C', fontFamily: 'monospace', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{refLink}</span>
              <button onClick={copyLink} style={{ shrink: 0, background: 'rgba(201,168,76,0.15)', border: '1px solid rgba(201,168,76,0.3)', borderRadius: 8, padding: '4px 10px', fontSize: 10, color: '#C9A84C', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                {copied ? '✓ ຄັດ!' : 'ຄັດລອກ'}
              </button>
            </div>
            <p style={{ fontSize: 10, color: '#475569', lineHeight: 1.6 }}>
              ລູກຄ້າສັ່ງຜ່ານລິ້ງ → Commission ເຂົ້າ Wallet ອັດຕະໂນມັດ
            </p>
          </div>

          <div className="glass-gold" style={{ borderRadius: 16, padding: 16, flex: 1 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#C9A84C' }}>Wallet</div>
              <Link href="/dashboard/wallet" style={{ fontSize: 10, color: '#64748b', textDecoration: 'none' }}>ທັງໝົດ →</Link>
            </div>
            <div style={{ fontSize: 22, fontWeight: 900, background: 'linear-gradient(135deg,#C9A84C,#F0DC8A)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', marginBottom: 12 }}>
              {fmtKip(profile.wallet_balance)}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {ledger.slice(0, 3).map((l, i) => (
                <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11 }}>
                  <span style={{ color: '#475569', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', paddingRight: 8 }}>
                    {l.type === 'commission' ? '💰' : l.type === 'override' ? '🔗' : l.type === 'withdrawal' ? '↑' : '🎁'} {l.description || l.type}
                  </span>
                  <span style={{ fontWeight: 700, color: l.amount > 0 ? '#00b894' : '#ff7675', whiteSpace: 'nowrap' }}>
                    {l.amount > 0 ? '+' : ''}{fmtKip(Math.abs(l.amount))}
                  </span>
                </div>
              ))}
              {ledger.length === 0 && <div style={{ fontSize: 11, color: '#475569' }}>ຍັງບໍ່ມີລາຍການ</div>}
            </div>
          </div>
        </div>
      </div>

      {/* Recent Orders */}
      <div className="glass" style={{ borderRadius: 16, overflow: 'hidden' }}>
        <div style={{ padding: '14px 20px', borderBottom: '1px solid rgba(255,255,255,0.06)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ fontSize: 13, fontWeight: 700 }}>ອໍເດີຫຼ້າສຸດ</h3>
          <Link href="/dashboard/orders" style={{ fontSize: 11, color: '#C9A84C', textDecoration: 'none' }}>ທັງໝົດ →</Link>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: 'rgba(255,255,255,0.02)' }}>
                {['ໝາຍເລກ', 'ລູກຄ້າ', 'ປະເພດ', 'ສະຖານະ', 'ຈຳນວນ'].map(h => (
                  <th key={h} style={{ textAlign: 'left', padding: '10px 16px', fontSize: 9, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.08em', whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {orders.map((o, i) => {
                const s = STATUS_LABEL[o.status] || STATUS_LABEL.pending
                return (
                  <tr key={i} style={{ borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                    <td style={{ padding: '12px 16px', fontSize: 11, fontFamily: 'monospace', color: '#cbd5e1' }}>{o.order_no}</td>
                    <td style={{ padding: '12px 16px', fontSize: 12, color: '#94a3b8' }}>{o.receiver_name}</td>
                    <td style={{ padding: '12px 16px' }}>
                      <span style={{ fontSize: 9, padding: '3px 8px', borderRadius: 6, fontWeight: 700, background: o.order_type === 'dropship' ? 'rgba(162,155,254,0.15)' : 'rgba(116,185,255,0.15)', color: o.order_type === 'dropship' ? '#a29bfe' : '#74b9ff' }}>
                        {o.order_type === 'dropship' ? 'DROP' : 'STOCK'}
                      </span>
                    </td>
                    <td style={{ padding: '12px 16px' }}>
                      <span style={{ fontSize: 10, padding: '3px 10px', borderRadius: 99, fontWeight: 700, background: s.bg, color: s.color }}>{s.label}</span>
                    </td>
                    <td style={{ padding: '12px 16px', fontSize: 13, fontWeight: 900, color: 'white', textAlign: 'right' }}>{fmtKip(o.total)}</td>
                  </tr>
                )
              })}
              {orders.length === 0 && (
                <tr><td colSpan={5} style={{ padding: 24, textAlign: 'center', fontSize: 13, color: '#475569' }}>ຍັງບໍ່ມີອໍເດີ</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
