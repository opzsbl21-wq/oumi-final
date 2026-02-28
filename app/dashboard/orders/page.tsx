'use client'
import { useEffect, useState } from 'react'
import { supabase, fmtKip } from '@/lib/supabase'
import type { Order } from '@/lib/supabase'

const STATUS_LABEL: Record<string, { label: string; color: string; bg: string }> = {
  pending:   { label: 'ລໍຖ້າ',    color: '#ffa502', bg: 'rgba(255,165,2,0.12)'   },
  confirmed: { label: 'ຢືນຢັນ',   color: '#3498db', bg: 'rgba(52,152,219,0.12)' },
  packing:   { label: 'ຫໍ່ຂອງ',   color: '#a29bfe', bg: 'rgba(162,155,254,0.12)' },
  shipped:   { label: 'ສົ່ງແລ້ວ', color: '#74b9ff', bg: 'rgba(116,185,255,0.12)' },
  delivered: { label: 'ຮັບແລ້ວ',  color: '#00b894', bg: 'rgba(0,184,148,0.12)'  },
  cancelled: { label: 'ຍົກເລີກ',  color: '#ff7675', bg: 'rgba(255,118,117,0.12)' },
}

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all')
  const [showModal, setShowModal] = useState(false)
  const [form, setForm] = useState({ order_type: 'stock', receiver_name: '', receiver_phone: '', receiver_address: '', receiver_province: '', sender_name: '', note: '' })
  const [saving, setSaving] = useState(false)

  useEffect(() => { loadOrders() }, [])

  async function loadOrders() {
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) return
    const { data } = await supabase.from('orders').select('*').eq('agent_id', session.user.id).order('created_at', { ascending: false })
    if (data) setOrders(data)
    setLoading(false)
  }

  async function createOrder(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) return
    const profile = await supabase.from('profiles').select('referral_code').eq('id', session.user.id).single()
    await supabase.from('orders').insert({
      agent_id: session.user.id,
      order_type: form.order_type,
      receiver_name: form.receiver_name,
      receiver_phone: form.receiver_phone,
      receiver_address: form.receiver_address,
      receiver_province: form.receiver_province || null,
      sender_name: form.order_type === 'dropship' ? form.sender_name : null,
      note: form.note || null,
      subtotal: 0, total: 0,
      status: 'pending', payment_status: 'unpaid',
    })
    await loadOrders()
    setShowModal(false)
    setSaving(false)
    setForm({ order_type: 'stock', receiver_name: '', receiver_phone: '', receiver_address: '', receiver_province: '', sender_name: '', note: '' })
  }

  const filtered = orders.filter(o => filter === 'all' ? true : o.status === filter)
  const inp = { width: '100%', padding: '9px 12px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10, fontSize: 13, color: 'white' }
  const lbl = { fontSize: 10, color: '#64748b', textTransform: 'uppercase' as const, letterSpacing: '0.08em', display: 'block', marginBottom: 5 }

  return (
    <div className="fade-up" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        {[['all','ທັງໝົດ'],['pending','ລໍຖ້າ'],['shipped','ກຳລັງສົ່ງ'],['delivered','ສຳເລັດ'],['cancelled','ຍົກ']].map(([v,l]) => (
          <button key={v} onClick={() => setFilter(v)}
            style={{ padding: '6px 14px', borderRadius: 10, fontSize: 12, fontWeight: 600, cursor: 'pointer', border: 'none', background: filter === v ? 'linear-gradient(135deg,#C9A84C,#F0DC8A)' : 'rgba(255,255,255,0.05)', color: filter === v ? 'black' : '#94a3b8' }}>
            {l}
          </button>
        ))}
        <button onClick={() => setShowModal(true)} style={{ marginLeft: 'auto', padding: '7px 16px', background: 'linear-gradient(135deg,#C9A84C,#F0DC8A)', border: 'none', borderRadius: 10, fontWeight: 900, color: 'black', cursor: 'pointer', fontSize: 13 }}>
          + ສ້າງອໍເດີ
        </button>
      </div>

      <div className="glass" style={{ borderRadius: 16, overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: 'rgba(255,255,255,0.03)' }}>
                {['ໝາຍເລກ','ວັນທີ','ລູກຄ້າ','ແຂວງ','ປະເພດ','Tracking','ສະຖານະ','ຈຳນວນ'].map(h => (
                  <th key={h} style={{ textAlign: 'left', padding: '10px 14px', fontSize: 9, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.08em', whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} style={{ padding: 32, textAlign: 'center', color: '#475569' }}>ກຳລັງໂຫຼດ...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={8} style={{ padding: 32, textAlign: 'center', color: '#475569' }}>ຍັງບໍ່ມີອໍເດີ</td></tr>
              ) : filtered.map((o, i) => {
                const s = STATUS_LABEL[o.status] || STATUS_LABEL.pending
                const d = new Date(o.created_at)
                return (
                  <tr key={i} style={{ borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                    <td style={{ padding: '12px 14px', fontSize: 11, fontFamily: 'monospace', color: '#cbd5e1', whiteSpace: 'nowrap' }}>{o.order_no}</td>
                    <td style={{ padding: '12px 14px', fontSize: 11, color: '#475569', whiteSpace: 'nowrap' }}>{d.toLocaleDateString('lo-LA')}</td>
                    <td style={{ padding: '12px 14px', fontSize: 12, color: '#94a3b8' }}>{o.receiver_name}</td>
                    <td style={{ padding: '12px 14px', fontSize: 11, color: '#475569' }}>{o.receiver_province || '—'}</td>
                    <td style={{ padding: '12px 14px' }}>
                      <span style={{ fontSize: 9, padding: '3px 8px', borderRadius: 6, fontWeight: 700, background: o.order_type === 'dropship' ? 'rgba(162,155,254,0.15)' : 'rgba(116,185,255,0.15)', color: o.order_type === 'dropship' ? '#a29bfe' : '#74b9ff' }}>
                        {o.order_type === 'dropship' ? 'DROPSHIP' : 'STOCK'}
                      </span>
                    </td>
                    <td style={{ padding: '12px 14px', fontSize: 11, fontFamily: 'monospace', color: o.tracking_no ? '#00b894' : '#475569' }}>{o.tracking_no || '—'}</td>
                    <td style={{ padding: '12px 14px' }}><span style={{ fontSize: 10, padding: '4px 10px', borderRadius: 99, fontWeight: 700, background: s.bg, color: s.color }}>{s.label}</span></td>
                    <td style={{ padding: '12px 14px', fontWeight: 900, color: 'white', whiteSpace: 'nowrap', textAlign: 'right' }}>{fmtKip(o.total)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* New Order Modal */}
      {showModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(8px)', zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div style={{ background: '#0f1118', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 20, padding: 24, width: '100%', maxWidth: 440, maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h2 style={{ fontSize: 16, fontWeight: 900, background: 'linear-gradient(135deg,#C9A84C,#F0DC8A)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>+ ສ້າງອໍເດີໃໝ່</h2>
              <button onClick={() => setShowModal(false)} style={{ background: 'none', border: 'none', color: '#64748b', fontSize: 20, cursor: 'pointer' }}>✕</button>
            </div>
            <form onSubmit={createOrder} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', gap: 8 }}>
                {[['stock','📦 Stock'],['dropship','🚀 Dropship']].map(([v,l]) => (
                  <button key={v} type="button" onClick={() => setForm(f => ({ ...f, order_type: v }))}
                    style={{ flex: 1, padding: '10px', border: 'none', borderRadius: 10, fontWeight: 700, cursor: 'pointer', fontSize: 13, background: form.order_type === v ? 'linear-gradient(135deg,#C9A84C,#F0DC8A)' : 'rgba(255,255,255,0.06)', color: form.order_type === v ? 'black' : '#94a3b8' }}>
                    {l}
                  </button>
                ))}
              </div>
              {form.order_type === 'dropship' && (
                <div><label style={lbl}>ຊື່ຜູ້ສົ່ງ (ຊື່ແບຣນດ໌ທ່ານ)</label><input value={form.sender_name} onChange={e => setForm(f => ({ ...f, sender_name: e.target.value }))} placeholder="ຊື່ທີ່ລູກຄ້າຈະເຫັນ" style={inp} /></div>
              )}
              <div><label style={lbl}>ຊື່ຜູ້ຮັບ *</label><input required value={form.receiver_name} onChange={e => setForm(f => ({ ...f, receiver_name: e.target.value }))} placeholder="ຊື່ ນາມສະກຸນ ຜູ້ຮັບ" style={inp} /></div>
              <div><label style={lbl}>ເບີໂທຜູ້ຮັບ *</label><input required value={form.receiver_phone} onChange={e => setForm(f => ({ ...f, receiver_phone: e.target.value }))} placeholder="020-xxxx-xxxx" style={inp} /></div>
              <div><label style={lbl}>ທີ່ຢູ່ *</label><textarea required value={form.receiver_address} onChange={e => setForm(f => ({ ...f, receiver_address: e.target.value }))} placeholder="ບ້ານ, ເມືອງ, ແຂວງ" rows={2} style={{ ...inp, resize: 'none' }} /></div>
              <div><label style={lbl}>ແຂວງ</label><input value={form.receiver_province} onChange={e => setForm(f => ({ ...f, receiver_province: e.target.value }))} placeholder="ວຽງຈັນ, ສາວັນນະເຂດ..." style={inp} /></div>
              <div><label style={lbl}>ໝາຍເຫດ</label><input value={form.note} onChange={e => setForm(f => ({ ...f, note: e.target.value }))} placeholder="(ບໍ່ບັງຄັບ)" style={inp} /></div>
              <button type="submit" disabled={saving} style={{ padding: '12px', background: saving ? 'rgba(201,168,76,0.5)' : 'linear-gradient(135deg,#C9A84C,#F0DC8A)', border: 'none', borderRadius: 12, fontWeight: 900, color: 'black', cursor: saving ? 'not-allowed' : 'pointer', fontSize: 14 }}>
                {saving ? 'ກຳລັງບັນທຶກ...' : '✓ ຢືນຢັນອໍເດີ'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
