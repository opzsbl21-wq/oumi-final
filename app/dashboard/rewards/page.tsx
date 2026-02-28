'use client'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import type { Profile } from '@/lib/supabase'

interface Reward { id: string; name: string; description: string | null; points_cost: number; stock: number; image_url: string | null }

export default function RewardsPage() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [rewards, setRewards] = useState<Reward[]>([])
  const [loading, setLoading] = useState(true)
  const [msg, setMsg] = useState<{ id: string; text: string; ok: boolean } | null>(null)

  useEffect(() => {
    async function load() {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) return
      const [{ data: prof }, { data: rew }] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', session.user.id).single(),
        supabase.from('rewards').select('*').eq('is_active', true).order('points_cost'),
      ])
      if (prof) setProfile(prof)
      if (rew) setRewards(rew)
      setLoading(false)
    }
    load()
  }, [])

  async function redeem(reward: Reward) {
    if (!profile) return
    if (profile.points < reward.points_cost) { setMsg({ id: reward.id, text: 'Points ບໍ່ພໍ', ok: false }); return }
    const { error } = await supabase.from('reward_redemptions').insert({ profile_id: profile.id, reward_id: reward.id, points_used: reward.points_cost })
    if (error) { setMsg({ id: reward.id, text: 'Error: ' + error.message, ok: false }); return }
    // Deduct points
    await supabase.from('profiles').update({ points: profile.points - reward.points_cost }).eq('id', profile.id)
    setProfile(p => p ? { ...p, points: p.points - reward.points_cost } : p)
    setMsg({ id: reward.id, text: 'ແລກສຳເລັດ! Admin ຈະຈັດສົ່ງໃຫ້', ok: true })
    setTimeout(() => setMsg(null), 3000)
  }

  if (loading || !profile) return <div style={{ color: '#64748b', padding: 32 }}>ກຳລັງໂຫຼດ...</div>

  return (
    <div className="fade-up" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ background: 'rgba(201,168,76,0.07)', border: '1px solid rgba(201,168,76,0.2)', borderRadius: 16, padding: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <div style={{ fontSize: 10, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 6 }}>Points ສະສົມ</div>
          <div style={{ fontSize: 28, fontWeight: 900, background: 'linear-gradient(135deg,#C9A84C,#F0DC8A)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>{profile.points.toLocaleString()} pts</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: 10, color: '#64748b', marginBottom: 6 }}>ຄວາມຄືບໜ້າ Platinum</div>
          <div style={{ width: 140, height: 6, background: 'rgba(255,255,255,0.06)', borderRadius: 99 }}>
            <div style={{ height: '100%', width: `${Math.min((profile.points / 6000) * 100, 100)}%`, background: 'linear-gradient(90deg,#C9A84C,#F0DC8A)', borderRadius: 99 }} />
          </div>
          <div style={{ fontSize: 10, color: '#64748b', marginTop: 4 }}>{profile.points} / 6,000</div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 14 }}>
        {rewards.length === 0 ? <div style={{ color: '#475569', fontSize: 13 }}>Admin ຕ້ອງ add rewards ກ່ອນ</div> :
        rewards.map((r, i) => {
          const canRedeem = profile.points >= r.points_cost && r.stock > 0
          const m = msg?.id === r.id ? msg : null
          return (
            <div key={i} className="glass hover-lift" style={{ borderRadius: 16, padding: 18 }}>
              <div style={{ width: 52, height: 52, borderRadius: 14, background: 'rgba(255,255,255,0.05)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 26, marginBottom: 12 }}>
                {r.image_url || '🎁'}
              </div>
              <div style={{ fontSize: 13, fontWeight: 700, color: 'white', marginBottom: 4 }}>{r.name}</div>
              {r.description && <div style={{ fontSize: 11, color: '#64748b', marginBottom: 10 }}>{r.description}</div>}
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12, fontSize: 12 }}>
                <span style={{ fontWeight: 900, color: '#C9A84C' }}>{r.points_cost.toLocaleString()} pts</span>
                <span style={{ color: '#64748b' }}>ຄ້າງ {r.stock}</span>
              </div>
              {m && <div style={{ fontSize: 11, color: m.ok ? '#00b894' : '#ff7675', marginBottom: 8 }}>{m.text}</div>}
              <button onClick={() => redeem(r)} disabled={!canRedeem}
                style={{ width: '100%', padding: '9px', border: 'none', borderRadius: 10, fontWeight: 900, cursor: canRedeem ? 'pointer' : 'not-allowed', fontSize: 13, background: canRedeem ? 'linear-gradient(135deg,#C9A84C,#F0DC8A)' : 'rgba(255,255,255,0.05)', color: canRedeem ? 'black' : '#475569' }}>
                {canRedeem ? '🎁 ແລກຮັບ' : r.stock === 0 ? 'ໝົດ' : `ຂາດ ${(r.points_cost - profile.points).toLocaleString()} pts`}
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}
