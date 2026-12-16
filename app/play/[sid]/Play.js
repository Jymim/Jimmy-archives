'use client'
import { useEffect, useRef, useState } from 'react'
import { createBrowserClient } from '@supabase/ssr'
import { submitAnswer, myStatus } from '../../quiz-actions'

const COLORS = ['#0f8b8d', '#f08a24', '#3b6fb6', '#8a5cb0']
export default function Play({ sid }) {
  const sb = useRef(null)
  const [s, setS] = useState(null), [pid, setPid] = useState(null), [mine, setMine] = useState(null), [picked, setPicked] = useState(null), [left, setLeft] = useState(0)
  useEffect(() => { try { setPid(localStorage.getItem('ja-player-' + sid)) } catch {} }, [sid])
  useEffect(() => {
    sb.current = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
    let on = true
    const tick = async () => { const { data } = await sb.current.from('ja_sessions').select('*').eq('id', sid).maybeSingle(); if (on && data) setS(prev => (JSON.stringify(prev) === JSON.stringify(data) ? prev : data)) }
    tick(); const t = setInterval(tick, 1500); return () => { on = false; clearInterval(t) }
  }, [sid])
  useEffect(() => { setPicked(null) }, [s?.q_index])
  useEffect(() => { if (s && pid && (s.state === 'reveal' || s.state === 'ended')) myStatus(sid, pid, s.q_index).then(setMine) }, [s?.state, s?.q_index, pid, sid])
  useEffect(() => {
    if (s?.state !== 'question') return
    const end = new Date(s.q_started_at).getTime() + (s.current?.seconds || 20) * 1000
    const t = setInterval(() => setLeft(Math.max(0, Math.ceil((end - Date.now()) / 1000))), 250); return () => clearInterval(t)
  }, [s?.state, s?.q_index, s?.q_started_at])

  if (!pid) return <div className="wrap"><div className="empty">You have not joined this game. <a href="/join">Join with a PIN</a></div></div>
  if (!s) return <div className="wrap"><div className="empty">Loading</div></div>
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL
  async function pick(i) { if (picked !== null || left <= 0) return; setPicked(i); await submitAnswer(sid, pid, s.q_index, i) }
  return (
    <div className="wrap" style={{ maxWidth: 560 }}>
      {s.state === 'lobby' && <div className="empty"><h2>You are in</h2>Waiting for the host to start.</div>}
      {s.state === 'question' && (<>
        <div className="row" style={{ justifyContent: 'space-between' }}><b>Question {s.q_index + 1} / {s.q_total}</b><b style={{ flex: '0 0 auto', color: left <= 5 ? '#c0392b' : 'var(--teal-d)' }}>{left}s</b></div>
        {picked !== null
          ? <div className="empty"><h2>Answer sent</h2>Wait for the results.</div>
          : <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 14 }}>
              {(s.current?.choices || []).map((c, i) => (
                <button key={i} onClick={() => pick(i)} style={{ background: COLORS[i], color: '#fff', border: 0, borderRadius: 12, minHeight: 110, fontSize: 18, padding: 10, cursor: 'pointer' }}>{c}</button>
              ))}
            </div>}
        <p className="mute" style={{ textAlign: 'center' }}>Read the question on the main screen</p>
      </>)}
      {s.state === 'reveal' && (
        <div className="empty">
          <h2>{mine?.last ? (mine.last.choice === s.reveal?.correct ? 'Correct' : 'Not this time') : 'No answer'}</h2>
          {mine?.last?.points ? <div>+{mine.last.points} points</div> : null}
          {mine && <p>Rank {mine.rank} of {mine.total} · {mine.score} points</p>}
        </div>)}
      {s.state === 'ended' && <div className="empty"><h2>Game over</h2>{mine && <p>You finished {mine.rank} of {mine.total} with {mine.score} points.</p>}</div>}
    </div>
  )
}
