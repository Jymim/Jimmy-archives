'use client'
// Live quiz game (Kahoot style). Only the admin's browser runs the game: it moves the phases and works out the scores.
// games/{gid}: phase lobby → q → res → (rank) → … → end → closed
//   qi (question index), qStart (server time), qTime, order (choice order on screen), counts, okPos/okText (only after the answers close)
// games/{gid}/players/{uid}: nick, photo (small JPEG, deleted when the game ends), score, last, lastOk, la (answered), lq, nc
// games/{gid}/answers/{uid_qi}: pid, qi, a (position on screen 0-3), at (server time)
import { useEffect, useRef, useState } from 'react'
import { collection, doc, query, where, onSnapshot, setDoc, updateDoc, deleteDoc, getDocs, writeBatch, serverTimestamp, deleteField, addDoc, disableNetwork, enableNetwork } from 'firebase/firestore'
import { fb } from './firebase'
import { restGet, restAnswer } from './fsrest'
import { qTime } from '@/components/quizkit'

const D = () => fb().db
const gRef = gid => doc(D(), 'games', gid)
export const liveRef = () => doc(D(), 'config', 'live')
const shuffle = () => { const a = [0, 1, 2, 3]; for (let i = 3; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }
export const ms = ts => (ts?.toMillis ? ts.toMillis() : typeof ts === 'number' ? ts : null)

// drop the live connection and open a new one
let kickedAt = 0
function reconnect() {
  if (Date.now() - kickedAt < 15000) return
  kickedAt = Date.now()
  disableNetwork(D()).catch(() => {}).then(() => enableNetwork(D())).catch(() => {})
}

// a write that is not confirmed within 5 seconds usually means the live connection has stalled: restart it (the write is kept and sent again)
const push = w => { const h = setTimeout(reconnect, 5000); return w.finally(() => clearTimeout(h)) }

export function useLive() {
  const [live, setLive] = useState(undefined)
  useEffect(() => onSnapshot(liveRef(), s => setLive(s.exists() && s.data().gameId ? s.data() : null), () => setLive(null)), [])
  return live
}
export function useDocLive(path) {
  const [v, setV] = useState(undefined)
  const key = path ? path.join('/') : ''
  useEffect(() => { if (!key) { setV(null); return } return onSnapshot(doc(D(), ...key.split('/')), s => setV(s.exists() ? { id: s.id, ...s.data() } : null), () => setV(null)) }, [key])
  return v
}

// ---------- admin ----------
export async function activateQuiz(quiz) {
  const cur = await import('firebase/firestore').then(({ getDoc }) => getDoc(liveRef()))
  if (cur.exists() && cur.data().gameId) await endGame(cur.data().gameId)
  const g = await addDoc(collection(D(), 'games'), {
    quizId: quiz.id, title: quiz.title, lec: quiz.lec || null, pin: String(100000 + Math.floor(Math.random() * 900000)),
    phase: 'lobby', qi: 0, nq: quiz.qs.length, auto: !!quiz.rules?.auto, rankEvery: quiz.rules?.rankEvery || 3, at: Date.now(),
  })
  await setDoc(liveRef(), { gameId: g.id, title: quiz.title, quizId: quiz.id, at: Date.now() })
  return g.id
}
// close the game: every player photo is deleted, the scores stay for the export
export async function endGame(gid) {
  const ps = await getDocs(collection(D(), 'games', gid, 'players'))
  const docs = ps.docs
  for (let i = 0; i < docs.length; i += 400) { const b = writeBatch(D()); docs.slice(i, i + 400).forEach(d => b.update(d.ref, { photo: deleteField() })); await b.commit() }
  await updateDoc(gRef(gid), { phase: 'closed', closedAt: Date.now() }).catch(() => {})
  await deleteDoc(liveRef()).catch(() => {})
}
export const setAuto = (gid, auto) => updateDoc(gRef(gid), { auto })

// The host: listens to the game, the players and this question's answers, and runs the clock.
export function useHost(gid, quiz) {
  const [G, setG] = useState(null), [players, setPlayers] = useState([]), [answers, setAnswers] = useState([]), [left, setLeft] = useState(0), [autoLeft, setAutoLeft] = useState(0)
  const startLocal = useRef(0), closing = useRef(false), cur = useRef({})
  useEffect(() => { setG(null); setPlayers([]); if (!gid) return; return onSnapshot(gRef(gid), s => setG(s.exists() ? { id: s.id, ...s.data() } : null)) }, [gid])
  useEffect(() => { if (!gid) return; return onSnapshot(collection(D(), 'games', gid, 'players'), s => setPlayers(s.docs.map(d => ({ id: d.id, ...d.data() })))) }, [gid])
  const qi = G?.qi
  useEffect(() => { setAnswers([]); if (!gid || qi == null) return; return onSnapshot(query(collection(D(), 'games', gid, 'answers'), where('qi', '==', qi)), s => setAnswers(s.docs.map(d => d.data()))) }, [gid, qi])
  const nowAns = G ? answers.filter(a => a.qi === G.qi) : []
  cur.current = { G, players, answers: nowAns, quiz } // the timers below always read the newest state from here

  const item = quiz && G ? quiz.qs[G.qi] : null
  async function startQ(n) {
    const { quiz } = cur.current
    closing.current = false
    const it = quiz.qs[n]
    startLocal.current = Date.now()
    await push(updateDoc(gRef(gid), { phase: 'q', qi: n, qStart: serverTimestamp(), qTime: qTime(quiz, it), order: quiz.rules?.shuffle ? shuffle() : [0, 1, 2, 3], counts: deleteField(), okPos: deleteField(), okText: deleteField() }))
  }
  async function closeQ() {
    const { G, players, answers, quiz } = cur.current
    if (closing.current || !G || !quiz || G.phase !== 'q') return
    closing.current = true
    try { await scoreQ(G, players, answers, quiz) } catch (e) { closing.current = false; throw e }
  }
  async function scoreQ(G, players, answers, quiz) {
    const it = quiz.qs[G.qi], order = G.order || [0, 1, 2, 3], start = ms(G.qStart) || startLocal.current, lim = G.qTime || qTime(quiz, it)
    const counts = [0, 0, 0, 0], ups = []
    const byP = new Map(answers.map(a => [a.pid, a]))
    for (const p of players) {
      const a = byP.get(p.id)
      let pts = 0, ok = false
      if (a) {
        counts[a.a] = (counts[a.a] || 0) + 1
        ok = order[a.a] === it.ok
        if (ok) { const el = Math.max(0, ((ms(a.at) || Date.now()) - start) / 1000); pts = quiz.rules?.score === 'fixed' ? 1000 : Math.round(1000 - 500 * Math.min(1, el / lim)) }
      }
      ups.push([p.id, { score: (p.score || 0) + pts, last: pts, lastOk: ok, la: !!a, lq: G.qi, nc: (p.nc || 0) + (ok ? 1 : 0) }])
    }
    const okPos = order.indexOf(it.ok)
    for (let i = 0; i < ups.length; i += 400) {
      const b = writeBatch(D())
      ups.slice(i, i + 400).forEach(([id, d]) => b.update(doc(D(), 'games', gid, 'players', id), d))
      if (i + 400 >= ups.length) b.update(gRef(gid), { phase: 'res', counts, okPos, okText: it.o[it.ok] })
      await push(b.commit())
    }
    if (!ups.length) await push(updateDoc(gRef(gid), { phase: 'res', counts, okPos, okText: it.o[it.ok] }))
  }
  async function next() {
    const { G, quiz } = cur.current
    if (!G || !quiz) return
    const last = G.qi + 1 >= quiz.qs.length
    if (G.phase === 'lobby') return startQ(0)
    if (G.phase === 'q') return closeQ()
    if (G.phase === 'res' && !last && (G.qi + 1) % (G.rankEvery || 3) === 0) return push(updateDoc(gRef(gid), { phase: 'rank' }))
    if (last) return push(updateDoc(gRef(gid), { phase: 'end' }))
    return startQ(G.qi + 1)
  }
  async function skip() { const { G, quiz } = cur.current; if (!G || !quiz) return; if (G.qi + 1 >= quiz.qs.length) return push(updateDoc(gRef(gid), { phase: 'end' })); return startQ(G.qi + 1) }

  // question clock: closes by itself when time is up or everyone has answered
  const phase = G?.phase
  useEffect(() => {
    if (phase !== 'q' || !G) return
    if (!startLocal.current) startLocal.current = ms(G.qStart) || Date.now()
    const tick = () => {
      const l = Math.max(0, Math.ceil((G.qTime || 20) - (Date.now() - startLocal.current) / 1000))
      setLeft(l)
      if (l <= 0) closeQ()
    }
    tick(); const h = setInterval(tick, 250); return () => clearInterval(h)
  }, [phase, qi]) // eslint-disable-line
  useEffect(() => { if (phase === 'q' && players.length && nowAns.length >= players.length) closeQ() }, [nowAns.length, players.length, phase]) // eslint-disable-line
  useEffect(() => { if (phase !== 'q') startLocal.current = 0 }, [phase])
  // auto advance: 5 seconds on the answer and ranking screens
  useEffect(() => {
    if (!G?.auto || (phase !== 'res' && phase !== 'rank')) { setAutoLeft(0); return }
    let n = 5; setAutoLeft(n)
    const h = setInterval(() => { n--; setAutoLeft(n); if (n <= 0) { clearInterval(h); next() } }, 1000)
    return () => clearInterval(h)
  }, [phase, qi, G?.auto]) // eslint-disable-line

  const ranking = [...players].sort((a, b) => (b.score || 0) - (a.score || 0))
  return { G, players, answers: nowAns, left, autoLeft, item, ranking, next, skip, closeQ }
}

// ---------- player ----------
export async function joinGame(gid, uid, nick, photo) {
  await push(setDoc(doc(D(), 'games', gid, 'players', uid), photo ? { nick, photo, at: Date.now() } : { nick, at: Date.now() }))
}
const wait = t => new Promise(r => setTimeout(r, t))
// The live connection normally takes the answer at once. If it has not confirmed in 2 seconds it may have stalled,
// so the same answer also goes as a plain request; whichever arrives first counts (the second is refused, never doubled).
export async function sendAnswer(gid, uid, qi, a) {
  const w = setDoc(doc(D(), 'games', gid, 'answers', `${uid}_${qi}`), { pid: uid, qi, a, at: serverTimestamp() }).then(() => true)
  if (await Promise.race([w, wait(2000)])) return
  await Promise.any([w, fb().auth.currentUser.getIdToken().then(tk => restAnswer(gid, uid, qi, a, tk))])
}

// how far a game has gone, so the newest copy of the same game wins
const PH = { lobby: 0, q: 1, res: 2, rank: 3 }
const stepOf = g => !g ? -1 : g.phase === 'closed' ? 2e6 : g.phase === 'end' ? 1e6 : g.phase === 'lobby' ? 0 : (g.qi || 0) * 4 + (PH[g.phase] || 0)
// What a player's phone shows: { live, G, me } from the live connection, checked against plain web requests to /api/live.
// The live connection can stall without any error (hospital Wi-Fi, a phone that slept). Asking Firestore again through
// its own library does not help: while a listener is open it hands back the listener's last copy, however old.
// So the check goes another way, and when it is ahead twice in a row the live connection is also restarted.
export function usePlayerGame(uid) {
  const [L, setL] = useState({ v: undefined, at: 0 }), [P, setP] = useState(null), [meP, setMeP] = useState(null)
  useEffect(() => onSnapshot(liveRef(), s => setL({ v: s.exists() && s.data().gameId ? s.data() : null, at: Date.now() }), () => setL({ v: null, at: Date.now() })), [])
  // which quiz is open: the check wins only if it was asked well after the listener last spoke (its answer can be a few seconds old)
  const live = P && (L.v === undefined || P.t0 - L.at > 5000) ? P.live : L.v
  const gid = live?.gameId || null
  const heard = useDocLive(gid ? ['games', gid] : null)
  const Glive = gid && heard?.id === gid ? heard : heard === undefined ? undefined : null
  const Gpoll = gid && P?.game?.id === gid ? P.game : null
  const G = !gid ? null : Gpoll && stepOf(Gpoll) > stepOf(Glive) ? Gpoll : Glive

  useEffect(() => {
    let stop = false, busy = false
    const check = async () => {
      if (stop || busy || document.visibilityState === 'hidden') return
      busy = true
      const t0 = Date.now()
      try {
        const r = await fetch('/api/live', { cache: 'no-store', signal: AbortSignal.timeout(8000) })
        if (r.ok) { const j = await r.json(); if (!stop) setP({ ...j, t0 }) }
      } catch {} finally { busy = false }
    }
    check()
    const h = setInterval(check, gid ? 4000 : 10000), v = () => document.visibilityState === 'visible' && check()
    document.addEventListener('visibilitychange', v); addEventListener('focus', v); addEventListener('pageshow', v); addEventListener('online', v)
    return () => { stop = true; clearInterval(h); document.removeEventListener('visibilitychange', v); removeEventListener('focus', v); removeEventListener('pageshow', v); removeEventListener('online', v) }
  }, [gid])
  const behind = useRef(0)
  useEffect(() => {
    if (!P) return
    const late = (P.t0 - L.at > 5000 && (P.live?.gameId || null) !== (L.v?.gameId || null)) || (Gpoll && stepOf(Gpoll) > stepOf(Glive))
    behind.current = late ? behind.current + 1 : 0
    if (behind.current >= 2) { behind.current = 0; reconnect() }
  }, [P]) // eslint-disable-line

  // the player's own score: asked directly only while the answer screen is still waiting for it
  const meLive = useDocLive(gid && uid ? ['games', gid, 'players', uid] : null)
  useEffect(() => { setMeP(null) }, [gid, uid])
  const me = meP && meLive && (meP.lq ?? -1) > (meLive.lq ?? -1) ? meP : meLive
  const need = !!(uid && G && me?.nick && (G.phase === 'res' || G.phase === 'rank') && (me.lq ?? -1) < G.qi)
    || !!(uid && G?.phase === 'end' && me?.nick && Gpoll && stepOf(Gpoll) > stepOf(Glive))
  useEffect(() => {
    if (!need) return
    let stop = false
    const ask = async () => {
      try { const tk = await fb().auth.currentUser.getIdToken(), d = await restGet(`games/${gid}/players/${uid}`, { token: tk }); if (!stop && d) setMeP({ id: uid, ...d }) } catch {}
    }
    const first = setTimeout(ask, 1500), h = setInterval(ask, 5000)
    return () => { stop = true; clearTimeout(first); clearInterval(h) }
  }, [need, gid, uid])
  return { live, G, me }
}
export function exportRows(players) {
  return [...players].sort((a, b) => (b.score || 0) - (a.score || 0)).map((p, i) => ({ rank: i + 1, nick: p.nick, score: p.score || 0, nc: p.nc || 0 }))
}
