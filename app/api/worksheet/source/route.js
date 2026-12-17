import { json } from '@/lib/server/driveAuth'
import { wsAccess } from '@/lib/server/worksheet'

export const dynamic = 'force-dynamic'

// GET ?ws=ID: the worksheet PDF for a student's phone (only while the worksheet is open)
export async function GET(req) {
  const id = new URL(req.url).searchParams.get('ws')
  const a = await wsAccess(id)
  if (a.error) return json({ error: a.error }, a.status)
  const r = await fetch(`https://www.googleapis.com/drive/v3/files/${a.t.s}?alt=media`, { headers: { Authorization: `Bearer ${a.token}` } })
  if (!r.ok) return json({ error: 'source' }, 502)
  return new Response(r.body, { headers: { 'Content-Type': 'application/pdf', 'Cache-Control': 'private, max-age=600' } })
}
