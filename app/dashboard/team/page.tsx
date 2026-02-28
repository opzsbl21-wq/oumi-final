// ============================================================
// app/dashboard/team/page.tsx
// ============================================================
'use client'
import { useEffect, useState } from 'react'
import { supabase, fmtKip, RANK_CONFIG } from '@/lib/supabase'
import type { Profile } from '@/lib/supabase'

export function TeamPage() {
  const [team, setTeam] = useState<Profile[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) return
      // Get direct downline (depth 1)
      const { data } = await supabase.from('profiles').select('*').eq('parent_id', session.user.id).order('total_sales', { ascending: false })
      if (data) setTeam(data)
      setLoading(false)
    }
    load()
  }, [])

  return (
    <div className="fade-up" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 12 }}>
        {[
          { label: 'ທີມທັງໝົດ', value: `${team.length} ຄົນ`, color: '#74b9ff' },
          { label: 'ຍອດທີມ', value: fmtKip(team.reduce((s, m) => s + m.total_sales, 0)), color: '#C9A84C' },
          { label: 'Override/ເດືອນ', value: fmtKip(team.reduce((s, m) => s + m.total_sales * 0.03, 0)), color: '#00b894' },
        ].map((s, i) => (
          <div key={i} className="glass" style={{ borderRadius: 14, padding: 14 }}>
            <div style={{ fontSize: 10, color: '#64748b', marginBottom: 6 }}>{s.label}</div>
            <div style={{ fontSize: 16, fontWeight: 900, color: s.color }}>{s.value}</div>
          </div>
        ))}
      </div>

      <div className="glass" style={{ borderRadius: 16, overflow: 'hidden' }}>
        <div style={{ padding: '14px 20px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
          <h3 style={{ fontSize: 13, fontWeight: 700 }}>ທີມ Downline</h3>
        </div>
        {loading ? <div style={{ padding: 24, color: '#64748b', textAlign: 'center' }}>ກຳລັງໂຫຼດ...</div> : (
          <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {team.length === 0 ? (
              <div style={{ color: '#475569', fontSize: 13, textAlign: 'center', padding: 24 }}>ຍັງບໍ່ມີທີມ — ແຊ Referral Link ຂອງທ່ານໃຫ້ຄົນສະໝັກ</div>
            ) : team.map((m, i) => {
              const rc = RANK_CONFIG[m.agent_rank]
              return (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 12 }}>
                  <div style={{ width: 36, height: 36, borderRadius: '50%', background: rc.bg, border: `1px solid ${rc.border}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, fontWeight: 700, color: rc.color }}>
                    {m.full_name.charAt(0)}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: 'white', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.full_name}</div>
                    <div style={{ fontSize: 10, color: '#64748b' }}>{m.phone || m.email}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: 'white' }}>{fmtKip(m.total_sales)}</div>
                    <div style={{ padding: '2px 8px', background: rc.bg, border: `1px solid ${rc.border}`, borderRadius: 99, fontSize: 8, fontWeight: 900, color: rc.color, textTransform: 'uppercase', letterSpacing: '0.1em', marginTop: 3, display: 'inline-block' }}>{m.agent_rank}</div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Commission Rules */}
      <div className="glass" style={{ borderRadius: 16, padding: 18 }}>
        <h3 style={{ fontSize: 13, fontWeight: 700, marginBottom: 14 }}>ກົດ Commission & Override</h3>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
          <thead>
            <tr>
              {['Rank', 'Self %', 'Override %', 'Depth', 'Min/ເດືອນ'].map(h => (
                <th key={h} style={{ textAlign: 'left', padding: '6px 12px', fontSize: 9, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[
              { rank: 'platinum', self: '7%', ov: '4%', depth: '3 ຊັ້ນ', min: '5M ກີບ' },
              { rank: 'gold',     self: '5%', ov: '3%', depth: '2 ຊັ້ນ', min: '2M ກີບ' },
              { rank: 'silver',   self: '3%', ov: '1%', depth: '1 ຊັ້ນ', min: '800K ກີບ' },
              { rank: 'bronze',   self: '1%', ov: '—',  depth: '—',     min: '200K ກີບ' },
            ].map((r, i) => {
              const rc = RANK_CONFIG[r.rank as any]
              return (
                <tr key={i} style={{ borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                  <td style={{ padding: '10px 12px' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '3px 10px', background: rc.bg, border: `1px solid ${rc.border}`, borderRadius: 99, fontSize: 9, fontWeight: 900, color: rc.color, textTransform: 'uppercase' }}>{r.rank}</span>
                  </td>
                  <td style={{ padding: '10px 12px', color: '#00b894', fontWeight: 700 }}>{r.self}</td>
                  <td style={{ padding: '10px 12px', color: '#74b9ff' }}>{r.ov}</td>
                  <td style={{ padding: '10px 12px', color: '#64748b' }}>{r.depth}</td>
                  <td style={{ padding: '10px 12px', color: '#64748b' }}>{r.min}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default TeamPage
