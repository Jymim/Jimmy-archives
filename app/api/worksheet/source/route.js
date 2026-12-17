import { json } from '@/lib/server/driveAuth'
import { wsAccess } from '@/lib/server/worksheet'

export const dynamic = 'force-dynamic'

// GET ?ws=ID&f=N: worksheet number N (from 0) for a student's phone (only while the worksheet is open)
export async function GET(req) {
  const q = new URL(req.url).searchParams
  const a = await wsAccess(q.get('ws'))
  if (a.error) return json({ error: a.error }, a.status)
  const ids = [].concat(a.t.s), f = Number(q.get('f') || 0)
  if (!Number.isInteger(f) || f < 0 || f >= ids.length) return json({ error: 'no_file' }, 404)
  const r = await fetch(`https://www.googleapis.com/drive/v3/files/${ids[f]}?alt=media`, { headers: { Authorization: `Bearer ${a.token}` } })
  if (!r.ok) return json({ error: 'source' }, 502)
  return new Response(r.body, { headers: { 'Content-Type': 'application/pdf', 'Cache-Control': 'private, max-age=600' } })
}
