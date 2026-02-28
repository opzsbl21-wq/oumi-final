'use client'
import { useEffect, useState } from 'react'
import { supabase, RANK_CONFIG, rankLevel } from '@/lib/supabase'
import type { AgentRank } from '@/lib/supabase'

interface Course {
  id: string; title: string; description: string | null; min_rank: string; sort_order: number
}

export default function LmsPage() {
  const [courses, setCourses] = useState<Course[]>([])
  const [agentRank, setAgentRank] = useState<AgentRank>('member')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) return
      const [{ data: prof }, { data: c }] = await Promise.all([
        supabase.from('profiles').select('agent_rank').eq('id', session.user.id).single(),
        supabase.from('courses').select('*').eq('is_published', true).order('sort_order'),
      ])
      if (prof) setAgentRank(prof.agent_rank as AgentRank)
      if (c) setCourses(c)
      setLoading(false)
    }
    load()
  }, [])

  if (loading) return <div style={{ color: '#64748b', padding: 32 }}>ກຳລັງໂຫຼດ...</div>

  return (
    <div className="fade-up" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 14 }}>
      {courses.length === 0 && <div style={{ color: '#475569', fontSize: 13 }}>Admin ຕ້ອງ add courses ກ່ອນ</div>}
      {courses.map((c, i) => {
        const canAccess = rankLevel(agentRank) >= rankLevel(c.min_rank as AgentRank)
        const rc = RANK_CONFIG[c.min_rank as AgentRank] || RANK_CONFIG.member
        return (
          <div key={i} style={{ position: 'relative', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 16, overflow: 'hidden' }}>
            {!canAccess && (
              <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 8, zIndex: 2 }}>
                <div style={{ fontSize: 28 }}>🔒</div>
                <div style={{ fontSize: 11, color: '#94a3b8' }}>ຕ້ອງການ Rank: {c.min_rank}</div>
              </div>
            )}
            <div style={{ height: 3, background: `linear-gradient(90deg, ${rc.color}, transparent)` }} />
            <div style={{ padding: 18 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
                <h3 style={{ fontSize: 13, fontWeight: 700, color: 'white', flex: 1, paddingRight: 8 }}>{c.title}</h3>
                <span style={{ fontSize: 8, padding: '3px 8px', background: rc.bg, border: `1px solid ${rc.border}`, borderRadius: 99, color: rc.color, fontWeight: 900, textTransform: 'uppercase', whiteSpace: 'nowrap' }}>{c.min_rank}</span>
              </div>
              {c.description && <p style={{ fontSize: 11, color: '#64748b', marginBottom: 14, lineHeight: 1.6 }}>{c.description}</p>}
              {canAccess && (
                <button style={{ width: '100%', padding: '9px', background: 'linear-gradient(135deg,#C9A84C,#F0DC8A)', border: 'none', borderRadius: 10, fontWeight: 900, color: 'black', cursor: 'pointer', fontSize: 13 }}>
                  ▷ ເລີ່ມ
                </button>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
