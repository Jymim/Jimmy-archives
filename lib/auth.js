import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

export async function isAdmin() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return false
  const { data: p } = await supabase.from('profiles').select('role, active').eq('id', user.id).single()
  return !!p && p.role === 'admin' && p.active !== false
}
// Only the Logbook admin may manage content. Same accounts as the Logbook (profiles.role = 'admin').
export async function requireAdmin() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const { data: profile } = await supabase.from('profiles').select('role, active').eq('id', user.id).single()
  if (!profile || profile.role !== 'admin' || profile.active === false) redirect('/login?error=admin')
  return user
}
