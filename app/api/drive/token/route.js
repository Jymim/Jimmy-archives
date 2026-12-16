import { serverReady, json, whoIs, open, google } from '@/lib/server/driveAuth'

export const dynamic = 'force-dynamic'

// POST { blob, idToken }: a fresh 1-hour Drive pass, no tap needed
export async function POST(req) {
  if (!serverReady()) return json({ error: 'not_configured' }, 501)
  const { blob, idToken } = await req.json().catch(() => ({}))
  const uid = await whoIs(idToken)
  if (!uid) return json({ error: 'not_signed_in' }, 401)
  let refresh
  try { refresh = open(blob, uid); } catch { return json({ error: 'unlinked' }, 410); }
  const { ok, j } = await google({ refresh_token: refresh, grant_type: 'refresh_token' })
  if (!ok) return json({ error: j.error === 'invalid_grant' ? 'unlinked' : (j.error || 'google_error') }, j.error === 'invalid_grant' ? 410 : 502)
  return json({ access_token: j.access_token, expires_in: j.expires_in || 3600 })
}
