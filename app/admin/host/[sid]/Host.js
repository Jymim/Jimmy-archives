'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { hostAct, hostState } from '../../quiz-actions'
import PlayerIcon from '@/components/PlayerIcons'
import { useT } from '@/components/Lang'
import { Spin } from '@/components/Spin'
const COLORS = ['#0f8b8d', '#f08a24', '#3b6fb6', '#8a5cb0']

export default function Host({ sid, pin, url, qr, base }) {
  const t = useT()
  const [st, setSt] = useState(null), [left, setLeft] = useState(0), [busy, setBusy] = useState('')
  useEffect(() => { let on = true; const t = async () => { const r = await hostState(sid); if (on) setSt(r) }; t(); const i = setInterval(t, 2000); return () => { on = false; clearInterval(i) } }, [sid])
  const s = st?.session
  useEffect(() => {
    if (s?.state !== 'question') return
    const end = new Date(s.q_started_at).getTime() + s.current.seconds * 1000
    const t = setInterval(() => { const l = Math.max(0, Math.ceil((end - Date.now()) / 1000)); setLeft(l); if (l === 0) { clearInterval(t); hostAct(sid, 'reveal').then(() => hostState(sid).then(setSt)) } }, 250)
    return () => clearInterval(t)
  }, [s?.state, s?.q_index])
  async function act(a) { setBusy(a); try { await hostAct(sid, a); setSt(await hostState(sid)) } finally { setBusy('') } }
  if (!s) return <div className="empty">{t('Loading', 'กำลังโหลด')}</div>
  const board = (st.players || []).slice(0, 8)
  return (
    <div style={{ minHeight: '100vh', background: 'color-mix(in srgb,var(--th) 25%,#0a1114)', color: '#fff', padding: 24 }}>
      <div className="row" style={{ justifyContent: 'space-between', maxWidth: 1100, margin: 'auto' }}>
        <Link href="/live" style={{ color: '#fff', flex: '0 0 auto' }}>{t('Exit', 'ออก')}</Link>
        <span style={{ flex: '0 0 auto' }}>{st.players.length} {t('players', 'ผู้เล่น')}</span>
      </div>
      <div style={{ maxWidth: 1100, margin: 'auto' }}>
        {s.state === 'lobby' && (
          <div style={{ textAlign: 'center' }}>
            <h1 style={{ fontSize: 28 }}>{t('Join at', 'เข้าที่')} {url.replace(/\/join.*/, '').replace(/^https?:\/\//, '')}/join</h1>
            <div style={{ fontSize: 72, fontWeight: 800, letterSpacing: 8, color: 'var(--th)' }}>{pin}</div>
            <img src={qr} alt="QR code to join" width={300} height={300} style={{ background: '#fff', padding: 8, borderRadius: 12 }} />
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center', margin: '20px 0' }}>
              {st.players.map(p => <span key={p.id} className="tag" style={{ background: '#fff', color: '#14161b', fontSize: 16, padding: '6px 12px' }}><PlayerIcon name={p.icon} size={20} />{p.nickname}</span>)}
            </div>
            <button className="btn" style={{ fontSize: 20, padding: '12px 28px' }} disabled={!!busy || !st.players.length} onClick={() => act('next')}>{busy === 'next' && <Spin />}{t('Start', 'เริ่ม')}</button>
          </div>)}
        {(s.state === 'question' || s.state === 'reveal') && (
          <div>
            <div className="row" style={{ justifyContent: 'space-between' }}><b>{t('Question', 'ข้อ')} {s.q_index + 1} / {s.q_total}</b><b style={{ fontSize: 32, flex: '0 0 auto' }}>{s.state === 'question' ? left : ''}</b></div>
            <h1 style={{ fontSize: 34 }}>{s.current.text}</h1>
            {s.current.image && <img src={`${base}/storage/v1/object/public/ja-quiz/${s.current.image}`} alt="" style={{ maxHeight: 260, borderRadius: 12 }} />}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, margin: '16px 0' }}>
              {s.current.choices.map((c, i) => {
                const rev = s.state === 'reveal'; const right = rev && s.reveal?.correct === i
                return (<div key={i} style={{ background: COLORS[i], opacity: rev && !right ? .35 : 1, outline: right ? '5px solid #fff' : 'none', borderRadius: 12, padding: 18, fontSize: 24, minHeight: 90 }}>
                  {c}{rev && <span style={{ float: 'right' }}>{st.dist[i]}</span>}</div>)
              })}
            </div>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span>{t('Answered', 'ตอบแล้ว')} <b>{st.answered} / {st.players.length}</b> {t('players', 'คน')}</span>
              {s.state === 'question' ? <span style={{ display: 'flex', gap: 8, flex: '0 0 auto' }}><button className="btn ghost" onClick={() => act('skip')} disabled={!!busy}>{busy === 'skip' && <Spin />}{t('Skip question', 'ข้ามข้อนี้')}</button><button className="btn" onClick={() => act('reveal')} disabled={!!busy}>{busy === 'reveal' && <Spin />}{t('Show answer', 'เฉลย (ปิดรับคำตอบ)')}</button></span>
                : <button className="btn" style={{ flex: '0 0 auto' }} onClick={() => act('next')} disabled={!!busy}>{busy === 'next' && <Spin />}{s.q_index + 1 >= s.q_total ? t('Final results', 'ดูผลสุดท้าย') : t('Next question', 'ข้อถัดไป')}</button>}
            </div>
            {s.state === 'reveal' && <Board list={board} />}
          </div>)}
        {s.state === 'ended' && (
          <div style={{ textAlign: 'center' }}><h1>{t('Final results', 'ผลสุดท้าย')}</h1><Board list={st.players.slice(0, 10)} />
            <p><a className="btn" href={`/admin/export/${sid}`}>{t('Download Excel', 'ดาวน์โหลด Excel')}</a></p></div>)}
      </div>
    </div>)
}
function Board({ list }) {
  return (<div style={{ margin: '20px auto', maxWidth: 560, textAlign: 'left' }}>
    {list.map((p, i) => (<div key={p.id} className="row" style={{ background: i === 0 ? 'var(--th)' : 'color-mix(in srgb,var(--th) 30%,#0b1215)', borderRadius: 10, padding: '8px 14px', margin: '6px 0', flexWrap: 'nowrap' }}>
      <b style={{ flex: '0 0 28px' }}>{i + 1}</b><PlayerIcon name={p.icon} size={22} /><span style={{ flex: 4 }}>{p.nickname}</span><b style={{ flex: '0 0 auto' }}>{p.score}</b></div>))}
  </div>)
}
