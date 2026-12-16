import { createClient } from '@/lib/supabase/server'
import { adminClient } from '@/lib/supabase/admin'

// Who is asking? Same accounts as the Surgical Logbook (profiles table).
// The study year (4/5/6) is read from the Logbook profile. If your column has another name, add it to YEAR_FIELDS.
const YEAR_FIELDS = ['year', 'study_year', 'class_year', 'student_year']
export async function getViewer() {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { user: null, admin: false, year: null, name: '', role: '' }
    const { data: p } = await adminClient().from('profiles').select('*').eq('id', user.id).maybeSingle()
    let year = null
    for (const k of YEAR_FIELDS) { const n = Number(p?.[k]); if (n >= 1 && n <= 9) { year = n; break } }
    return { user, admin: !!p && p.role === 'admin' && p.active !== false, year, name: p?.full_name || user.email, role: p?.role || '' }
  } catch { return { user: null, admin: false, year: null, name: '', role: '' } }
}
// private: admin only · public: everyone · years: signed-in people whose Logbook year is listed
export function canView(lec, v) {
  if (v.admin) return true
  const vis = visOf(lec)
  if (vis === 'public') return true
  if (vis === 'years') return !!v.user && v.year != null && (lec.years || []).includes(v.year)
  return false
}
export const visOf = l => l.visibility || (l.published ? 'public' : 'private')
