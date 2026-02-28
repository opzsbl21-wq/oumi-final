'use client'
import { useState, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import Link from 'next/link'

export default function RegisterPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [form, setForm] = useState({ full_name: '', email: '', password: '', phone: '', referral_code: '' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [upline, setUpline] = useState<{ full_name: string; agent_rank: string } | null>(null)

  useEffect(() => {
    const ref = searchParams.get('ref')
    if (ref) setForm(f => ({ ...f, referral_code: ref.toUpperCase() }))
  }, [searchParams])

  useEffect(() => {
    if (form.referral_code.length >= 8) validateRefCode(form.referral_code)
    else setUpline(null)
  }, [form.referral_code])

  async function validateRefCode(code: string) {
    const { data } = await supabase.from('profiles').select('full_name, agent_rank').eq('referral_code', code).single()
    setUpline(data)
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')

    // 1. Create auth user
    const { data: auth, error: authErr } = await supabase.auth.signUp({
      email: form.email,
      password: form.password,
      options: { data: { full_name: form.full_name } }
    })
    if (authErr || !auth.user) { setError(authErr?.message || 'Error'); setLoading(false); return }

    // 2. Get parent id from referral code
    let parent_id = null
    if (form.referral_code) {
      const { data: parent } = await supabase.from('profiles').select('id').eq('referral_code', form.referral_code).single()
      parent_id = parent?.id || null
    }

    // 3. Create profile
    const { error: profileErr } = await supabase.from('profiles').insert({
      id: auth.user.id,
      full_name: form.full_name,
      email: form.email,
      phone: form.phone || null,
      parent_id,
      agent_rank: 'member',
    })

    if (profileErr) { setError(profileErr.message); setLoading(false); return }
    router.push('/dashboard')
  }

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm(f => ({ ...f, [k]: e.target.value }))

  const inputStyle = { width: '100%', padding: '10px 14px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10, fontSize: 14, color: 'white' }
  const labelStyle = { fontSize: 11, color: '#64748b', textTransform: 'uppercase' as const, letterSpacing: '0.1em', display: 'block', marginBottom: 6 }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#07090D', padding: 16 }}>
      <div style={{ width: '100%', maxWidth: 420 }}>
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div style={{ width: 52, height: 52, background: 'linear-gradient(135deg,#C9A84C,#F0DC8A)', borderRadius: 14, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 24, fontWeight: 900, color: 'black', marginBottom: 12 }}>O</div>
          <div style={{ fontSize: 20, fontWeight: 900, letterSpacing: '0.1em', background: 'linear-gradient(135deg,#C9A84C,#F0DC8A)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>OUMI BAND</div>
          <div style={{ fontSize: 11, color: '#64748b', letterSpacing: '0.2em', marginTop: 4 }}>ສະໝັກເປັນຕົວແທນ</div>
        </div>

        <form onSubmit={handleRegister} style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 20, padding: 28 }}>
          {error && <div style={{ background: 'rgba(255,107,107,0.12)', border: '1px solid rgba(255,107,107,0.3)', borderRadius: 10, padding: '10px 14px', marginBottom: 16, fontSize: 13, color: '#ff6b6b' }}>{error}</div>}

          <div style={{ display: 'grid', gap: 14 }}>
            <div><label style={labelStyle}>ຊື່ ນາມສະກຸນ</label><input value={form.full_name} onChange={set('full_name')} required placeholder="ທ້າວ / ນາງ ..." style={inputStyle} /></div>
            <div><label style={labelStyle}>Email</label><input type="email" value={form.email} onChange={set('email')} required placeholder="your@email.com" style={inputStyle} /></div>
            <div><label style={labelStyle}>Password</label><input type="password" value={form.password} onChange={set('password')} required placeholder="ຢ່າງໜ້ອຍ 6 ຕົວ" style={inputStyle} /></div>
            <div><label style={labelStyle}>ເບີໂທ</label><input value={form.phone} onChange={set('phone')} placeholder="020-xxxx-xxxx" style={inputStyle} /></div>
            <div>
              <label style={labelStyle}>ລະຫັດຕົວແທນ (Referral Code)</label>
              <input value={form.referral_code} onChange={set('referral_code')} placeholder="OUMI1234" style={{ ...inputStyle, textTransform: 'uppercase' }} />
              {upline && (
                <div style={{ marginTop: 6, padding: '8px 12px', background: 'rgba(201,168,76,0.1)', border: '1px solid rgba(201,168,76,0.3)', borderRadius: 8, fontSize: 12, color: '#C9A84C' }}>
                  ✓ Upline: {upline.full_name} ({upline.agent_rank})
                </div>
              )}
            </div>
          </div>

          <button type="submit" disabled={loading}
            style={{ width: '100%', marginTop: 24, padding: '12px', background: loading ? 'rgba(201,168,76,0.5)' : 'linear-gradient(135deg,#C9A84C,#F0DC8A)', border: 'none', borderRadius: 12, fontSize: 14, fontWeight: 900, color: 'black', cursor: loading ? 'not-allowed' : 'pointer' }}>
            {loading ? 'ກຳລັງສ້າງບັນຊີ...' : 'ສ້າງບັນຊີ'}
          </button>

          <p style={{ textAlign: 'center', marginTop: 16, fontSize: 13, color: '#64748b' }}>
            ມີບັນຊີແລ້ວ?{' '}
            <Link href="/login" style={{ color: '#C9A84C', textDecoration: 'none', fontWeight: 700 }}>ເຂົ້າສູ່ລະບົບ</Link>
          </p>
        </form>
      </div>
    </div>
  )
}
