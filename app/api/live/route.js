import { restGet } from '@/lib/fsrest'

export const dynamic = 'force-dynamic'

// GET: the quiz open now, { live, game } (both null when none). Players' phones ask this every few seconds as a second
// way to follow the game. The answer is shared for about a second by every phone, so a full room costs the database
// the same few reads as one phone.
let last = { at: 0, p: null }
async function read() {
  const live = await restGet('config/live')
  if (!live?.gameId) return { live: null, game: null }
  const g = await restGet(`games/${live.gameId}`)
  return { live, game: g && { id: live.gameId, ...g } }
}
export async function GET() {
  if (!last.p || Date.now() - last.at > 1000) last = { at: Date.now(), p: read() }
  const p = last.p
  try {
    return Response.json(await p, { headers: { 'Cache-Control': 'public, max-age=0, s-maxage=1' } })
  } catch {
    if (last.p === p) last = { at: 0, p: null }
    return Response.json({ error: 'firestore' }, { status: 502, headers: { 'Cache-Control': 'no-store' } })
  }
}
