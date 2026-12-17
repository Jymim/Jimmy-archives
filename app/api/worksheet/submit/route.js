import { json } from '@/lib/server/driveAuth'
import { wsAccess, srcsOf, cleanName, bkkTime, driveUpload, MAX_BYTES } from '@/lib/server/worksheet'

export const dynamic = 'force-dynamic'

// POST form { ws, f (which worksheet, from 0), name, kind, file }: saves the student's copy as "<worksheet>-(<name>)-<HHMM>.pdf" in the worksheet folder.
// Every send is a new file; the original worksheet is never changed.
export async function POST(req) {
  let form
  try { form = await req.formData() } catch { return json({ error: 'too_big' }, 413) }
  const id = String(form.get('ws') || ''), name = cleanName(form.get('name')), kind = form.get('kind') === 'person' ? 'person' : 'group'
  const file = form.get('file')
  if (!name) return json({ error: 'no_name' }, 400)
  if (!file || typeof file.arrayBuffer !== 'function') return json({ error: 'no_file' }, 400)
  if (file.size > MAX_BYTES) return json({ error: 'too_big' }, 413)
  const bytes = new Uint8Array(await file.arrayBuffer())
  if (String.fromCharCode(...bytes.slice(0, 5)) !== '%PDF-') return json({ error: 'not_pdf' }, 400)
  const a = await wsAccess(id)
  if (a.error) return json({ error: a.error }, a.status)
  if (a.ws.mode === 'group' && kind !== 'group' || a.ws.mode === 'person' && kind !== 'person') return json({ error: 'kind' }, 400)
  const fi = Number(form.get('f') || 0), src = srcsOf(a.ws)[fi]
  if (!Number.isInteger(fi) || !src || fi >= [].concat(a.t.s).length) return json({ error: 'no_file' }, 400)
  const fname = `${cleanName(src.base) || 'worksheet'}-(${name})-${bkkTime()}.pdf`
  try {
    const f = await driveUpload(a.token, { name: fname, folder: a.t.f, bytes, props: { ws: id, who: name.slice(0, 30), kind, f: String(fi) } })
    return json({ id: f.id, name: f.name })
  } catch (e) { return json({ error: 'drive', detail: e.message }, 502) }
}
