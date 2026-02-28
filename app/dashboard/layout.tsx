'use client'
import { useEffect, useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import Link from 'next/link'
import { supabase, RANK_CONFIG, fmtKip } from '@/lib/supabase'
import type { Profile } from '@/lib/supabase'

const NAV = [
  { href: '/dashboard',          icon: '⬡', label: 'Dashboard'  },
  { href: '/dashboard/orders',   icon: '◈', label: 'ອໍເດີ'       },
  { href: '/dashboard/products', icon: '◉', label: 'ສິນຄ້າ'      },
  { href: '/dashboard/team',     icon: '◎', label: 'ທີມ'         },
  { href: '/dashboard/wallet',   icon: '◇', label: 'ກະເປົ໋າ'     },
  { href: '/dashboard/assets',   icon: '⬢', label: 'Asset Kit'   },
  { href: '/dashboard/lms',      icon: '▷', label: 'Courses'     },
  { href: '/dashboard/rewards',  icon: '★', label: 'ລາງວັນ'      },
]

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const [profile, setProfile] = useState<Profile | null>(null)
  const [sideOpen, setSideOpen] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) { router.push('/login'); return }
      supabase.from('profiles').select('*').eq('id', session.user.id).single()
        .then(({ data }) => { if (data) setProfile(data) })
    })
  }, [router])

  async function logout() {
    await supabase.auth.signOut()
    router.push('/login')
  }

  if (!profile) return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#07090D' }}>
      <div style={{ textAlign: 'center' }}>
        <div style={{ width: 40, height: 40, background: 'linear-gradient(135deg,#C9A84C,#F0DC8A)', borderRadius: 10, margin: '0 auto 12px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, color: 'black' }}>O</div>
        <div style={{ color: '#64748b', fontSize: 13 }}>ກຳລັງໂຫຼດ...</div>
      </div>
    </div>
  )

  const rc = RANK_CONFIG[profile.agent_rank]

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#07090D' }}>
      {/* Mobile overlay */}
      {sideOpen && <div onClick={() => setSideOpen(false)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex: 30 }} />}

      {/* SIDEBAR */}
      <aside style={{
        position: 'fixed', left: 0, top: 0, bottom: 0, width: 220, zIndex: 40,
        background: '#080a0e', borderRight: '1px solid rgba(255,255,255,0.06)',
        display: 'flex', flexDirection: 'column', padding: '20px 0',
        transform: sideOpen ? 'translateX(0)' : undefined,
        transition: 'transform 0.3s ease',
      }}>
        {/* Logo */}
        <div style={{ padding: '0 20px', marginBottom: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 32, height: 32, background: 'linear-gradient(135deg,#C9A84C,#F0DC8A)', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, color: 'black', fontSize: 14 }}>O</div>
            <div>
              <div style={{ fontSize: 13, fontWeight: 900, letterSpacing: '0.1em', background: 'linear-gradient(135deg,#C9A84C,#F0DC8A)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>OUMI BAND</div>
              <div style={{ fontSize: 9, color: '#475569', letterSpacing: '0.15em' }}>AGENT PORTAL</div>
            </div>
          </div>
        </div>

        {/* Rank card */}
        <div style={{ margin: '0 12px 20px', padding: 12, background: 'rgba(201,168,76,0.07)', border: '1px solid rgba(201,168,76,0.2)', borderRadius: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <span style={{ fontSize: 9, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.1em' }}>ລະດັບ</span>
            <span style={{ fontSize: 9, fontWeight: 900, color: rc.color, textTransform: 'uppercase', letterSpacing: '0.1em' }}>{profile.agent_rank}</span>
          </div>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'white', marginBottom: 8, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{profile.full_name}</div>
          <div style={{ height: 3, background: 'rgba(255,255,255,0.08)', borderRadius: 99, marginBottom: 4 }}>
            <div style={{ height: '100%', width: `${Math.min((profile.points / 6000) * 100, 100)}%`, background: 'linear-gradient(90deg,#C9A84C,#F0DC8A)', borderRadius: 99 }} />
          </div>
          <div style={{ fontSize: 9, color: '#475569' }}>{profile.points.toLocaleString()} / 6,000 pts</div>
        </div>

        {/* Nav */}
        <nav style={{ flex: 1, padding: '0 8px', overflowY: 'auto' }}>
          {NAV.map(item => {
            const active = pathname === item.href
            return (
              <Link key={item.href} href={item.href} onClick={() => setSideOpen(false)}
                style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 12, marginBottom: 2, fontSize: 13, fontWeight: 600, textDecoration: 'none', transition: 'all 0.15s',
                  color: active ? '#F0DC8A' : '#64748b',
                  background: active ? 'rgba(201,168,76,0.1)' : 'transparent',
                  borderLeft: active ? '2px solid #C9A84C' : '2px solid transparent',
                }}>
                <span style={{ width: 16, textAlign: 'center', fontSize: 14 }}>{item.icon}</span>
                {item.label}
              </Link>
            )
          })}
        </nav>

        {/* Wallet + Logout */}
        <div style={{ padding: '0 12px 12px' }}>
          <div style={{ padding: 12, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 12, marginBottom: 8 }}>
            <div style={{ fontSize: 9, color: '#64748b', marginBottom: 4 }}>Wallet</div>
            <div style={{ fontSize: 13, fontWeight: 900, background: 'linear-gradient(135deg,#C9A84C,#F0DC8A)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
              {fmtKip(profile.wallet_balance)}
            </div>
          </div>
          <button onClick={logout} style={{ width: '100%', padding: '8px', background: 'transparent', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 10, fontSize: 12, color: '#64748b', cursor: 'pointer' }}>
            ອອກຈາກລະບົບ
          </button>
        </div>
      </aside>

      {/* MAIN */}
      <div style={{ flex: 1, marginLeft: 220, display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
        {/* Top bar */}
        <header style={{ position: 'sticky', top: 0, zIndex: 20, height: 52, padding: '0 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'rgba(7,9,13,0.85)', backdropFilter: 'blur(12px)', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
          <button onClick={() => setSideOpen(!sideOpen)} style={{ background: 'none', border: 'none', color: '#64748b', fontSize: 18, cursor: 'pointer', display: 'none' }}>☰</button>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'white' }}>
            {NAV.find(n => n.href === pathname)?.label || 'Dashboard'}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 12px', background: rc.bg, border: `1px solid ${rc.border}`, borderRadius: 99 }}>
              <div style={{ width: 6, height: 6, borderRadius: '50%', background: rc.color }} />
              <span style={{ fontSize: 10, fontWeight: 900, color: rc.color, textTransform: 'uppercase', letterSpacing: '0.1em' }}>{profile.agent_rank}</span>
            </div>
            <div style={{ fontSize: 11, color: '#64748b' }}>{profile.full_name.split(' ')[0]}</div>
          </div>
        </header>

        <main style={{ flex: 1, padding: 24, overflowY: 'auto' }}>
          {children}
        </main>
      </div>
    </div>
  )
}
