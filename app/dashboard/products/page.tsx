'use client'
import { useEffect, useState } from 'react'
import { supabase, fmtKip, RANK_CONFIG } from '@/lib/supabase'
import type { AgentRank } from '@/lib/supabase'

interface SkuWithProduct {
  id: string; variant_name: string; sku_code: string
  retail_price: number; cost_price: number; image_url: string | null
  products: { name: string; category: string | null }
  inventory: { qty_available: number; qty_total: number } | null
  tier_pricing: { rank: string; price: number }[]
}

export default function ProductsPage() {
  const [skus, setSkus] = useState<SkuWithProduct[]>([])
  const [agentRank, setAgentRank] = useState<AgentRank>('member')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) return
      const [{ data: prof }, { data: skuData }] = await Promise.all([
        supabase.from('profiles').select('agent_rank').eq('id', session.user.id).single(),
        supabase.from('skus').select('*, products(name, category), inventory(qty_available, qty_total), tier_pricing(rank, price)').eq('is_active', true),
      ])
      if (prof) setAgentRank(prof.agent_rank)
      if (skuData) setSkus(skuData as any)
      setLoading(false)
    }
    load()
  }, [])

  function getMyPrice(sku: SkuWithProduct) {
    const tp = sku.tier_pricing.find(t => t.rank === agentRank)
    return tp?.price ?? sku.retail_price
  }

  const rc = RANK_CONFIG[agentRank]

  return (
    <div className="fade-up" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <div style={{ fontSize: 11, color: '#64748b' }}>ລາຄາສຳລັບ Rank:</div>
        <div style={{ padding: '4px 12px', background: rc.bg, border: `1px solid ${rc.border}`, borderRadius: 99, fontSize: 10, fontWeight: 900, color: rc.color, textTransform: 'uppercase', letterSpacing: '0.1em' }}>{agentRank}</div>
      </div>

      {loading ? <div style={{ color: '#64748b', padding: 32 }}>ກຳລັງໂຫຼດ...</div> : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 14 }}>
          {skus.map((sku, i) => {
            const myPrice = getMyPrice(sku)
            const margin = Math.round(((sku.retail_price - myPrice) / sku.retail_price) * 100)
            const profit = sku.retail_price - myPrice
            const qty = sku.inventory?.qty_available ?? 0
            const total = sku.inventory?.qty_total ?? 0
            return (
              <div key={i} className="glass hover-lift" style={{ borderRadius: 16, padding: 18 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 }}>
                  <div style={{ width: 48, height: 48, background: 'rgba(201,168,76,0.1)', border: '1px solid rgba(201,168,76,0.2)', borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22 }}>🧴</div>
                  <span style={{ fontSize: 10, padding: '4px 10px', borderRadius: 8, fontWeight: 700, background: qty > 50 ? 'rgba(0,184,148,0.15)' : qty > 0 ? 'rgba(255,165,2,0.15)' : 'rgba(255,118,117,0.15)', color: qty > 50 ? '#00b894' : qty > 0 ? '#ffa502' : '#ff7675' }}>
                    {qty > 0 ? `${qty} ຊອງ` : 'ໝົດ'}
                  </span>
                </div>
                <div style={{ fontSize: 13, fontWeight: 700, color: 'white', marginBottom: 4 }}>{sku.products?.name}</div>
                <div style={{ fontSize: 11, color: '#64748b', marginBottom: 12 }}>{sku.variant_name} · {sku.sku_code}</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 11 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#64748b' }}>ລາຄາປ່ຽກ</span>
                    <span style={{ color: '#94a3b8' }}>{sku.retail_price.toLocaleString()} ກີບ</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#64748b' }}>ລາຄາຂອງທ່ານ</span>
                    <span style={{ fontWeight: 900, background: 'linear-gradient(135deg,#C9A84C,#F0DC8A)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>{myPrice.toLocaleString()} ກີບ</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#64748b' }}>ກຳໄລ/ຊອງ</span>
                    <span style={{ fontWeight: 700, color: '#00b894' }}>+{profit.toLocaleString()} ({margin}%)</span>
                  </div>
                </div>
                <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: '#64748b', marginBottom: 4 }}>
                    <span>Stock</span><span>{qty} / {total}</span>
                  </div>
                  <div style={{ height: 4, background: 'rgba(255,255,255,0.06)', borderRadius: 99 }}>
                    <div style={{ height: '100%', width: `${total > 0 ? (qty / total) * 100 : 0}%`, background: 'linear-gradient(90deg,#C9A84C,#F0DC8A)', borderRadius: 99 }} />
                  </div>
                </div>
              </div>
            )
          })}
          {skus.length === 0 && <div style={{ color: '#64748b', fontSize: 13 }}>ຍັງບໍ່ມີສິນຄ້າ — Admin ຕ້ອງ add ສິນຄ້າໃນ Supabase ກ່ອນ</div>}
        </div>
      )}

      {/* Tier Pricing Table */}
      <div className="glass" style={{ borderRadius: 16, padding: 18, marginTop: 4 }}>
        <h3 style={{ fontSize: 13, fontWeight: 700, marginBottom: 14 }}>ຕາຕະລາງລາຄາຕາມ Rank</h3>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
            <thead>
              <tr>
                {['Rank', 'Scrub Original', 'Scrub Milk', 'ກຳໄລ'].map(h => (
                  <th key={h} style={{ textAlign: 'left', padding: '8px 14px', fontSize: 9, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(['platinum','gold','silver','bronze'] as AgentRank[]).map(rank => {
                const rc2 = RANK_CONFIG[rank]
                const isMe = rank === agentRank
                return (
                  <tr key={rank} style={{ borderTop: '1px solid rgba(255,255,255,0.05)', background: isMe ? rc2.bg : 'transparent' }}>
                    <td style={{ padding: '10px 14px' }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '3px 10px', background: rc2.bg, border: `1px solid ${rc2.border}`, borderRadius: 99 }}>
                        <div style={{ width: 5, height: 5, borderRadius: '50%', background: rc2.color }} />
                        <span style={{ fontSize: 9, fontWeight: 900, color: rc2.color, textTransform: 'uppercase', letterSpacing: '0.1em' }}>{rank}</span>
                        {isMe && <span style={{ fontSize: 8, color: rc2.color }}> ★ ທ່ານ</span>}
                      </div>
                    </td>
                    <td style={{ padding: '10px 14px', fontWeight: isMe ? 900 : 400, color: isMe ? 'white' : '#64748b' }}>
                      {rank === 'platinum' ? '32,000' : rank === 'gold' ? '35,000' : rank === 'silver' ? '42,000' : '50,000'} ກີບ
                    </td>
                    <td style={{ padding: '10px 14px', fontWeight: isMe ? 900 : 400, color: isMe ? 'white' : '#64748b' }}>
                      {rank === 'platinum' ? '32,000' : rank === 'gold' ? '35,000' : rank === 'silver' ? '42,000' : '50,000'} ກີບ
                    </td>
                    <td style={{ padding: '10px 14px', color: '#00b894', fontWeight: 700 }}>
                      {rank === 'platinum' ? '54%' : rank === 'gold' ? '49%' : rank === 'silver' ? '39%' : '28%'}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
