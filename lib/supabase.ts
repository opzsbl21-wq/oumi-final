import { createClientComponentClient } from '@supabase/auth-helpers-nextjs'

export const supabase = createClientComponentClient()

export type AgentRank = 'admin' | 'platinum' | 'gold' | 'silver' | 'bronze' | 'member'
export type OrderStatus = 'pending' | 'confirmed' | 'packing' | 'shipped' | 'delivered' | 'cancelled'

export interface Profile {
  id: string
  full_name: string
  phone: string | null
  email: string
  agent_rank: AgentRank
  referral_code: string
  parent_id: string | null
  points: number
  wallet_balance: number
  total_sales: number
  agent_card_url: string | null
  bank_name: string | null
  bank_account: string | null
  is_active: boolean
  created_at: string
}

export interface Order {
  id: string
  order_no: string
  agent_id: string
  order_type: 'stock' | 'dropship'
  status: OrderStatus
  sender_name: string | null
  receiver_name: string
  receiver_phone: string
  receiver_address: string
  receiver_province: string | null
  subtotal: number
  total: number
  points_earned: number
  tracking_no: string | null
  created_at: string
}

export interface WalletLedger {
  id: string
  profile_id: string
  type: string
  amount: number
  balance_after: number | null
  description: string | null
  created_at: string
}

export const RANK_CONFIG: Record<AgentRank, {
  label: string; color: string; bg: string; border: string; level: number
}> = {
  admin:    { label: 'Admin',    color: '#ff6b6b', bg: 'rgba(255,107,107,0.12)', border: 'rgba(255,107,107,0.35)', level: 99 },
  platinum: { label: 'Platinum', color: '#00cec9', bg: 'rgba(0,206,201,0.12)',   border: 'rgba(0,206,201,0.35)',   level: 4  },
  gold:     { label: 'Gold',     color: '#C9A84C', bg: 'rgba(201,168,76,0.12)',  border: 'rgba(201,168,76,0.35)',  level: 3  },
  silver:   { label: 'Silver',   color: '#b2bec3', bg: 'rgba(178,190,195,0.12)', border: 'rgba(178,190,195,0.35)', level: 2  },
  bronze:   { label: 'Bronze',   color: '#cd7f32', bg: 'rgba(205,127,50,0.12)',  border: 'rgba(205,127,50,0.35)',  level: 1  },
  member:   { label: 'Member',   color: '#636e72', bg: 'rgba(99,110,114,0.12)',  border: 'rgba(99,110,114,0.25)',  level: 0  },
}

export const rankLevel = (r: string): number => RANK_CONFIG[r as AgentRank]?.level ?? 0

export const fmtKip = (n: number): string =>
  n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M ກີບ` :
  n >= 1_000     ? `${(n / 1_000).toFixed(0)}K ກີບ` :
  `${n.toLocaleString()} ກີບ`
