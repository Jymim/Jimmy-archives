import { serverReady, json, whoIs, open } from '@/lib/server/driveAuth'
import { makeTicket } from '@/lib/server/worksheet'

export const dynamic = 'force-dynamic'

// POST { idToken, blob, ws, folder, srcs: [Drive file ids] } (admin only): a sealed ticket for worksheets/{ws}
export async function POST(req) {
  if (!serverReady()) return json({ error: 'not_configured' }, 501)
  const { idToken, blob, ws, folder, srcs } = await req.json().catch(() => ({}))
  const uid = await whoIs(idToken)
  if (!uid) return json({ error: 'not_signed_in' }, 401)
  if (!ws || !folder || !Array.isArray(srcs) || !srcs.length || srcs.length > 20 || !srcs.every(x => typeof x === 'string')) return json({ error: 'missing' }, 400)
  let refresh
  try { refresh = open(blob, uid) } catch { return json({ error: 'unlinked' }, 410) }
  return json({ ticket: makeTicket({ refresh, ws, folder, srcs }) })
}
