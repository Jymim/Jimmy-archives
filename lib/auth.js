import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

// Only the Logbook admin may manage content. Same accounts as the Logbook (profiles.role = 'admin').
export async function requireAdmin() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const { data: profile } = await supabase.from('profiles').select('role, active').eq('id', user.id).single()
  if (!profile || profile.role !== 'admin' || profile.active === false) redirect('/login?error=' + encodeURIComponent('Admin account required.'))
  return user
}
