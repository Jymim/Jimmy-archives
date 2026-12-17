// Server only. Worksheets: students (no login) get the worksheet PDF and send their copy back into the admin's Drive.
// When the admin opens a worksheet, the server seals a "ticket" (Drive permission + target folder + source file, 12 hours)
// that only this server can read. It is kept in the public worksheets/{id} doc; the server checks open == true on every request.
import { seal, open, google } from './driveAuth'

const PROJECT = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID
const API_KEY = process.env.NEXT_PUBLIC_FIREBASE_API_KEY
const TICKET_KEY = 'worksheet-ticket'
export const MAX_BYTES = 4_300_000 // Vercel takes at most 4.5 MB per request
export const BIG_BYTES = 50_000_000 // bigger copies go straight into Drive (see api/worksheet/upload)

export function makeTicket({ refresh, ws, folder, srcs }) {
  return seal(JSON.stringify({ r: refresh, ws, f: folder, s: srcs, exp: Date.now() + 12 * 3600 * 1000 }), TICKET_KEY)
}

// worksheets/{id} read through Firestore's public REST API (the doc is public-read)
async function readWs(id) {
  if (!/^[\w-]{1,60}$/.test(id || '')) return null
  const r = await fetch(`https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/worksheets/${id}?key=${API_KEY}`, { cache: 'no-store' })
  if (!r.ok) return null
  const v = x => x == null ? null : 'stringValue' in x ? x.stringValue : 'booleanValue' in x ? x.booleanValue : 'integerValue' in x ? Number(x.integerValue)
    : 'doubleValue' in x ? x.doubleValue : 'arrayValue' in x ? (x.arrayValue.values || []).map(v) : 'mapValue' in x ? obj(x.mapValue.fields) : null
  const obj = f => Object.fromEntries(Object.entries(f || {}).map(([k, x]) => [k, v(x)]))
  return obj((await r.json()).fields)
}

// worksheet files of a session (older sessions had one file in src/base)
export const srcsOf = ws => Array.isArray(ws.srcs) && ws.srcs.length ? ws.srcs : [{ id: ws.src, base: ws.base, title: ws.title }]
// → { ws, t (ticket contents), token } or { error, status }
export async function wsAccess(id) {
  const ws = await readWs(id)
  if (!ws) return { error: 'not_found', status: 404 }
  if (!ws.open || !ws.ticket) return { error: 'closed', status: 410 }
  let t
  try { t = JSON.parse(open(ws.ticket, TICKET_KEY)) } catch { return { error: 'bad_ticket', status: 410 } }
  if (t.ws !== id || t.exp < Date.now()) return { error: 'closed', status: 410 }
  const { ok, j } = await google({ refresh_token: t.r, grant_type: 'refresh_token' })
  if (!ok || !j.access_token) return { error: 'drive', status: 502 }
  return { ws, t, token: j.access_token }
}

// file name safe for Drive and readable: no slashes or odd characters, at most 40 characters
export const cleanName = s => String(s || '').replace(/[\u0000-\u001f\\/:*?"<>|]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40)
export function bkkTime() {
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Bangkok', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date())
  return p.find(x => x.type === 'hour').value + p.find(x => x.type === 'minute').value
}

export async function driveUpload(token, { name, folder, bytes, props }) {
  const b = 'ja' + Math.random().toString(36).slice(2)
  const meta = JSON.stringify({ name, parents: [folder], mimeType: 'application/pdf', appProperties: props })
  const body = Buffer.concat([
    Buffer.from(`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${b}\r\nContent-Type: application/pdf\r\n\r\n`),
    Buffer.from(bytes), Buffer.from(`\r\n--${b}--`),
  ])
  const r = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name', {
    method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': `multipart/related; boundary=${b}` }, body,
  })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j?.error?.message || `Drive ${r.status}`)
  return j
}
