// Server only. Keeps Google Drive linked without a tap every hour (same method as WitOp):
// Google's long-lived "refresh token" is encrypted here (AES-256-GCM) and only this server can read it.
import crypto from 'crypto'

const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID
const SECRET = process.env.GOOGLE_CLIENT_SECRET
const API_KEY = process.env.NEXT_PUBLIC_FIREBASE_API_KEY

export const serverReady = () => !!(CLIENT_ID && SECRET && API_KEY)
export function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })
}
// Who is asking: checks the Firebase sign-in (Google only), returns the user's id.
export async function whoIs(idToken) {
  if (!idToken) return null
  const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${API_KEY}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken }),
  })
  if (!r.ok) return null
  const u = (await r.json()).users?.[0]
  if (!u || !(u.providerUserInfo || []).some(p => p.providerId === 'google.com')) return null
  return u.localId || null
}
const keyFor = uid => crypto.createHash('sha256').update(`ja-drive|${SECRET}|${uid}`).digest()
export function seal(text, uid) {
  const iv = crypto.randomBytes(12)
  const c = crypto.createCipheriv('aes-256-gcm', keyFor(uid), iv)
  const enc = Buffer.concat([c.update(text, 'utf8'), c.final()])
  return [iv, c.getAuthTag(), enc].map(b => b.toString('base64url')).join('.')
}
export function open(blob, uid) {
  const [iv, tag, enc] = String(blob || '').split('.').map(s => Buffer.from(s, 'base64url'))
  const d = crypto.createDecipheriv('aes-256-gcm', keyFor(uid), iv)
  d.setAuthTag(tag)
  return Buffer.concat([d.update(enc), d.final()]).toString('utf8')
}
export async function google(params) {
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: CLIENT_ID, client_secret: SECRET, ...params }),
  })
  const j = await r.json().catch(() => ({}))
  return { ok: r.ok, j }
}
