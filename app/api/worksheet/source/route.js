import { json } from '@/lib/server/driveAuth'
import { wsAccess, srcsOf } from '@/lib/server/worksheet'

export const dynamic = 'force-dynamic'

// GET ?ws=ID&f=N: worksheet number N (from 0) for a student's phone (only while the worksheet is open)
// &dl=1: as a download (to write on it in another app such as GoodNotes and upload it back)
export async function GET(req) {
  const q = new URL(req.url).searchParams
  const a = await wsAccess(q.get('ws'))
  if (a.error) return json({ error: a.error }, a.status)
  const ids = [].concat(a.t.s), f = Number(q.get('f') || 0)
  if (!Number.isInteger(f) || f < 0 || f >= ids.length) return json({ error: 'no_file' }, 404)
  const r = await fetch(`https://www.googleapis.com/drive/v3/files/${ids[f]}?alt=media`, { headers: { Authorization: `Bearer ${a.token}` } })
  if (!r.ok) return json({ error: 'source' }, 502)
  const h = { 'Content-Type': 'application/pdf', 'Cache-Control': 'private, max-age=600' }
  if (q.get('dl')) {
    const src = srcsOf(a.ws)[f], nm = String(src?.title || src?.base || 'worksheet').replace(/[\u0000-\u001f\\/:*?"<>|]/g, ' ').trim().replace(/(\.pdf)?$/i, '.pdf')
    h['Content-Disposition'] = `attachment; filename="worksheet.pdf"; filename*=UTF-8''${encodeURIComponent(nm)}`
  }
  return new Response(r.body, { headers: h })
}
