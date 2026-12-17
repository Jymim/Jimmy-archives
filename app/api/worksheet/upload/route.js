import { json } from '@/lib/server/driveAuth'
import { wsAccess, srcsOf, cleanName, bkkTime, BIG_BYTES } from '@/lib/server/worksheet'

export const dynamic = 'force-dynamic'

// Big copies (over 4 MB, e.g. written in GoodNotes) go straight from the student's phone into Drive, not through this
// server (Vercel takes at most 4.5 MB). POST JSON { ws, f, name, kind, size }: checks the worksheet is open, then asks
// Drive for a one-time upload address for exactly this file in the worksheet folder and gives it to the phone.
export async function POST(req) {
  let b
  try { b = await req.json() } catch { return json({ error: 'bad' }, 400) }
  const id = String(b.ws || ''), name = cleanName(b.name), kind = b.kind === 'person' ? 'person' : 'group', size = Number(b.size)
  if (!name) return json({ error: 'no_name' }, 400)
  if (!Number.isInteger(size) || size < 10) return json({ error: 'no_file' }, 400)
  if (size > BIG_BYTES) return json({ error: 'too_big' }, 413)
  const a = await wsAccess(id)
  if (a.error) return json({ error: a.error }, a.status)
  if (a.ws.mode === 'group' && kind !== 'group' || a.ws.mode === 'person' && kind !== 'person') return json({ error: 'kind' }, 400)
  const fi = Number(b.f || 0), src = srcsOf(a.ws)[fi]
  if (!Number.isInteger(fi) || !src || fi >= [].concat(a.t.s).length) return json({ error: 'no_file' }, 400)
  const fname = `${cleanName(src.base) || 'worksheet'}-(${name})-${bkkTime()}.pdf`
  const origin = req.headers.get('origin') || new URL(req.url).origin
  const r = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name', {
    method: 'POST',
    headers: { Authorization: `Bearer ${a.token}`, 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': 'application/pdf', 'X-Upload-Content-Length': String(size), Origin: origin },
    body: JSON.stringify({ name: fname, parents: [a.t.f], mimeType: 'application/pdf', appProperties: { ws: id, who: name.slice(0, 30), kind, f: String(fi) } }),
  })
  const url = r.headers.get('location')
  if (!r.ok || !url) return json({ error: 'drive', detail: await r.text().catch(() => '') }, 502)
  return json({ url, name: fname })
}

// GET ?ws=ID&name=FILE: did the upload arrive? (used when the phone cannot read Drive's reply)
export async function GET(req) {
  const q = new URL(req.url).searchParams, name = String(q.get('name') || '')
  const a = await wsAccess(q.get('ws'))
  if (a.error) return json({ error: a.error }, a.status)
  const ps = new URLSearchParams({ q: `'${a.t.f}' in parents and trashed = false and name = '${name.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`, fields: 'files(id,name)' })
  const r = await fetch(`https://www.googleapis.com/drive/v3/files?${ps}`, { headers: { Authorization: `Bearer ${a.token}` } })
  const j = await r.json().catch(() => ({}))
  const f = j.files?.[0]
  return f ? json({ id: f.id, name: f.name }) : json({ error: 'missing' }, 404)
}
