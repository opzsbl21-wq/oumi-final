'use client'
import { useEffect, useState } from 'react'
import { supabase, RANK_CONFIG, rankLevel } from '@/lib/supabase'
import type { AgentRank } from '@/lib/supabase'

interface Asset {
  id: string; title: string; asset_type: string
  storage_path: string; min_rank: string; download_count: number
}

const ICONS: Record<string, string> = { image: '🖼', video: '▶', caption: '✍', pdf: '📄', template: '🎨' }

export default function AssetsPage() {
  const [assets, setAssets] = useState<Asset[]>([])
  const [agentRank, setAgentRank] = useState<AgentRank>('member')
  const [filter, setFilter] = useState('all')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) return
      const [{ data: prof }, { data: ass }] = await Promise.all([
        supabase.from('profiles').select('agent_rank').eq('id', session.user.id).single(),
        supabase.from('assets').select('*').eq('is_active', true).order('created_at', { ascending: false }),
      ])
      if (prof) setAgentRank(prof.agent_rank as AgentRank)
      if (ass) setAssets(ass)
      setLoading(false)
    }
    load()
  }, [])

  const filtered = assets.filter(a => filter === 'all' || a.asset_type === filter)

  return (
    <div className="fade-up" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {[['all','ທັງໝົດ'],['image','ຮູບ'],['video','ວີດີໂອ'],['caption','ແຄບຊັ່ນ'],['pdf','PDF']].map(([v,l]) => (
          <button key={v} onClick={() => setFilter(v)}
            style={{ padding: '6px 14px', borderRadius: 10, fontSize: 12, fontWeight: 600, cursor: 'pointer', border: 'none',
              background: filter === v ? 'linear-gradient(135deg,#C9A84C,#F0DC8A)' : 'rgba(255,255,255,0.05)',
              color: filter === v ? 'black' : '#94a3b8' }}>
            {l}
          </button>
        ))}
      </div>

      {loading ? <div style={{ color: '#64748b', padding: 32 }}>ກຳລັງໂຫຼດ...</div> : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 12 }}>
          {filtered.length === 0
            ? <div style={{ color: '#475569', fontSize: 13 }}>Admin ຕ້ອງ upload assets ກ່ອນ</div>
            : filtered.map((a, i) => {
              const canAccess = rankLevel(agentRank) >= rankLevel(a.min_rank as AgentRank)
              const rc = RANK_CONFIG[a.min_rank as AgentRank] || RANK_CONFIG.member
              return (
                <div key={i} style={{ position: 'relative', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 14, padding: 16, display: 'flex', gap: 14, alignItems: 'center' }}>
                  {!canAccess && (
                    <div style={{ position: 'absolute', inset: 0, borderRadius: 14, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 6 }}>
                      <div style={{ fontSize: 24 }}>🔒</div>
                      <div style={{ fontSize: 10, color: '#94a3b8' }}>ຕ້ອງການ Rank: {a.min_rank}</div>
                    </div>
                  )}
                  <div style={{ width: 44, height: 44, borderRadius: 10, background: 'rgba(255,255,255,0.05)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 }}>
                    {ICONS[a.asset_type] || '📁'}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: 'white', marginBottom: 4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.title}</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: 8, padding: '2px 8px', background: rc.bg, border: `1px solid ${rc.border}`, borderRadius: 99, color: rc.color, fontWeight: 900, textTransform: 'uppercase' }}>{a.min_rank}</span>
                      <span style={{ fontSize: 10, color: '#475569' }}>{a.download_count} downloads</span>
                    </div>
                  </div>
                  {canAccess && (
                    <button style={{ padding: '6px 12px', background: 'linear-gradient(135deg,#C9A84C,#F0DC8A)', border: 'none', borderRadius: 8, fontSize: 11, fontWeight: 900, color: 'black', cursor: 'pointer' }}>
                      ⬇ ດາວ
                    </button>
                  )}
                </div>
              )
            })
          }
        </div>
      )}
    </div>
  )
}
