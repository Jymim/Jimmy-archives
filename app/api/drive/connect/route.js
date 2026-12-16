import { serverReady, json, whoIs, seal, google } from '@/lib/server/driveAuth'

export const dynamic = 'force-dynamic'

// GET: is the one-time link set up on Vercel?
export async function GET() { return json({ ready: serverReady() }); }

// POST { code, idToken }: swap Google's one-time code for a lasting link
export async function POST(req) {
  if (!serverReady()) return json({ error: 'not_configured' }, 501)
  const { code, idToken } = await req.json().catch(() => ({}))
  const uid = await whoIs(idToken)
  if (!uid) return json({ error: 'not_signed_in' }, 401)
  if (!code) return json({ error: 'no_code' }, 400)
  const { ok, j } = await google({ code, grant_type: 'authorization_code', redirect_uri: 'postmessage' })
  if (!ok) return json({ error: j.error || 'google_error', detail: j.error_description || '' }, 400)
  if (!j.refresh_token) return json({ error: 'no_refresh_token' }, 400)
  return json({ blob: seal(j.refresh_token, uid), access_token: j.access_token, expires_in: j.expires_in || 3600, scope: j.scope || '' })
}
