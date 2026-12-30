'use client'
import { useEffect, useRef, useState } from 'react'
import Icon from '../Icon'
import QR from '../QR'
import Avatar from '../Avatar'
import { Cat } from '../exam/ui'
import { Spin } from '../Spin'
import { useT } from '../Lang'
import { Shape } from '../quizkit'
import { setAuto, endGame, exportRows } from '@/lib/game'
import { toast } from '@/lib/toast'

const joinUrl = () => (typeof location !== 'undefined' ? `${location.origin}/live` : '/live')

export function HostCard({ h, quiz, onProjector }) {
  const t = useT(), G = h.G
  const [busy, setBusy] = useState(false)
  if (!G) return null
  const ph = { lobby: t('Waiting for players', 'รอผู้เล่น'), q: `${t('Question', 'กำลังตอบข้อ')} ${G.qi + 1}`, res: `${t('Answer', 'เฉลยข้อ')} ${G.qi + 1}`, rank: t('Ranking', 'อันดับ'), end: t('Finished', 'จบเกม') }[G.phase] || ''
  return (
    <div className="hostc">
      <QR text={joinUrl()} size={150} />
      <div style={{ flex: 1, minWidth: 180 }}>
        <small><span className="live" />{ph}</small>
        <b style={{ display: 'block', fontSize: '1.15rem', margin: '2px 0 6px' }}>{quiz?.title || G.title}</b>
        <small>PIN</small><div className="pin">{G.pin?.replace(/(\d{3})(\d{3})/, '$1 $2')}</div>
        <small style={{ marginTop: 6 }}>{h.players.length} {t('players joined', 'คนเข้าห้องแล้ว')} · {joinUrl().replace(/^https?:\/\//, '')}</small>
        <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
          <button className="btn solid" onClick={onProjector}><Icon name="cast" />{t('Projector view', 'เปิดจอโปรเจกเตอร์')}</button>
          <button className="btn" disabled={busy} onClick={async () => { setBusy(true); try { await endGame(G.id); toast(t('Quiz closed. Player photos deleted.', 'ปิด quiz แล้ว รูปผู้เล่นทั้งหมดถูกลบ')) } finally { setBusy(false) } }}>{busy && <Spin />}{t('Close quiz', 'ปิด quiz')}</button>
        </div>
      </div>
    </div>
  )
}

async function exportXlsx(players, title) {
  const { default: writeXlsxFile } = await import('write-excel-file/browser')
  const rows = exportRows(players)
  const head = ['Rank', 'Nickname', 'Score', 'Correct'].map(v => ({ value: v, fontWeight: 'bold' }))
  await writeXlsxFile([head, ...rows.map(r => [{ type: Number, value: r.rank }, { type: String, value: r.nick || '' }, { type: Number, value: r.score }, { type: Number, value: r.nc }])], { fileName: `${(title || 'quiz').replace(/[\\/:*?"<>|]/g, '')}.xlsx` })
}

export function Projector({ h, quiz, onClose }) {
  const t = useT(), G = h.G, box = useRef(null)
  const [busy, setBusy] = useState('')
  useEffect(() => { box.current?.requestFullscreen?.().catch(() => {}); return () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}) } }, [])
  if (!G || !quiz) return null
  const it = quiz.qs[G.qi], order = G.order || [0, 1, 2, 3], last = G.qi + 1 >= quiz.qs.length
  const shown = order.map(k => it?.o[k])
  const act = async (k, fn) => { setBusy(k); try { await fn() } catch (e) { toast(e.message) } finally { setBusy('') } }
  let body
  if (G.phase === 'lobby') body = (<>
    <div className="lobby"><QR text={joinUrl()} size={230} /><div>
      <div style={{ fontSize: '1.1rem', opacity: .9 }}>{t('Scan the QR or go to', 'สแกน QR หรือไปที่')} <b>{joinUrl().replace(/^https?:\/\//, '')}</b></div>
      <div style={{ opacity: .85, marginTop: 10 }}>PIN</div><div className="bigpin">{G.pin?.replace(/(\d{3})(\d{3})/, '$1 $2')}</div>
      <div style={{ fontSize: '1.6rem', fontWeight: 800, marginTop: 10 }}>{quiz.title}</div></div></div>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}><b style={{ fontSize: '1.3rem' }}>{h.players.length} {t('players', 'คน')}</b><span style={{ opacity: .85 }}>{t('Players take a selfie as a temporary profile picture', 'ผู้เล่นถ่ายรูปตัวเองเป็นรูปโปรไฟล์ชั่วคราว')}</span></div>
    <div className="avs">{h.players.map(p => <div className="avn" key={p.id}><Avatar p={p} size={58} /><span>{p.nick}</span></div>)}</div>
  </>)
  else if (G.phase === 'q') body = (<>
    <div className="pq">{it.q}</div>
    <div className="pmid"><div className="cd">{h.left}</div>{it.img ? <div className="pimg"><img src={it.img} alt="" /></div> : null}<div className="pstat">{h.answers.length} / {h.players.length}<small>{t('answered', 'ตอบแล้ว')}</small></div></div>
    <div className="pans">{shown.map((o, i) => <div key={i} className={'q' + i}><Shape i={i} />{o}</div>)}</div>
  </>)
  else if (G.phase === 'res') { const c = G.counts || [0, 0, 0, 0], mx = Math.max(1, ...c); body = (<>
    <div className="pq">{it.q}</div>
    <div className="rbars">{shown.map((_, i) => <div className="rb" key={i}><b>{c[i] || 0}{i === G.okPos && <Icon name="check" />}</b><i className={'q' + i} style={{ height: Math.round(((c[i] || 0) / mx) * 170) + 8, opacity: i === G.okPos ? 1 : .4 }} /></div>)}</div>
    <div className="pans">{shown.map((o, i) => <div key={i} className={'q' + i + (i === G.okPos ? '' : ' dim')}><Shape i={i} />{o}{i === G.okPos && <Icon name="check" />}</div>)}</div>
  </>) }
  else body = (<>
    <div style={{ textAlign: 'center', fontSize: 'clamp(1.6rem,4vw,2.6rem)', fontWeight: 800 }}>{G.phase === 'end' ? t('Final results', 'สรุปผล') : `${t('Leaderboard after question', 'อันดับหลังข้อ')} ${G.qi + 1}`}</div>
    <div className="rank">{h.ranking.slice(0, 5).map((p, i) => <div key={p.id} className={'rr' + (i === 0 ? ' top' : '')}><span className="pos">{i + 1}</span><Avatar p={p} size={44} /><span className="nm">{p.nick}</span><span>{p.score || 0}</span></div>)}
      {!h.ranking.length && <div style={{ textAlign: 'center', opacity: .85 }}>{t('No players', 'ไม่มีผู้เล่น')}</div>}</div>
  </>)
  const nextLbl = G.phase === 'lobby' ? t('Start quiz', 'เริ่ม quiz') : G.phase === 'q' ? t('Close answers', 'ปิดรับคำตอบ') : last ? t('Final results', 'ดูผลสรุป') : t('Next', 'ข้อถัดไป')
  return (
    <div className="proj" ref={box} role="dialog" aria-label={t('Projector', 'จอโปรเจกเตอร์')}>
      <div className="pbar"><b style={{ flex: 1, minWidth: 120 }}>{quiz.title}{G.phase !== 'lobby' ? ` · ${t('Q', 'ข้อ')} ${G.qi + 1}/${quiz.qs.length}` : ''}</b>
        <div className="seg" role="group" aria-label={t('Advance', 'การเลื่อนข้อ')}><button className={!G.auto ? 'on' : ''} onClick={() => setAuto(G.id, false)}>{t('Manual', 'กดเอง')}</button><button className={G.auto ? 'on' : ''} onClick={() => setAuto(G.id, true)}>{t('Auto', 'อัตโนมัติ')}</button></div>
        <button className="btn" onClick={onClose} aria-label={t('Close projector view', 'ออกจากจอโปรเจกเตอร์')}><Icon name="x" /></button></div>
      <div className="pbody">{body}<div className="pcat" aria-hidden="true"><Cat n={G.phase === 'lobby' ? 'books' : G.phase === 'q' || G.phase === 'res' ? 'peek' : 'send'} w={240} /></div></div>
      <div className="pbar" style={{ justifyContent: 'flex-end' }}>
        <span style={{ flex: 1, opacity: .9 }}>{h.autoLeft > 0 ? `${t('Next in', 'ไปต่อใน')} ${h.autoLeft} ${t('s', 'วินาที')}` : ''}</span>
        {G.phase === 'q' && <button className="btn" disabled={!!busy} onClick={() => act('skip', h.skip)}>{busy === 'skip' ? <Spin /> : <Icon name="skip" />}{t('Skip question', 'ข้ามข้อนี้')}</button>}
        {G.phase === 'end'
          ? <><button className="btn" disabled={!!busy} onClick={() => act('x', () => exportXlsx(h.players, quiz.title))}>{busy === 'x' ? <Spin /> : <Icon name="download" />}{t('Export to Excel', 'Export เป็น Excel')}</button>
            <button className="btn solid" disabled={!!busy} onClick={() => act('end', async () => { await endGame(G.id); onClose(); toast(t('Game ended. Player photos deleted.', 'จบเกมแล้ว รูปผู้เล่นทั้งหมดถูกลบ')) })}>{busy === 'end' && <Spin />}{t('End game & delete photos', 'จบเกมและลบรูปผู้เล่น')}</button></>
          : <button className="btn solid" disabled={!!busy || (G.phase === 'lobby' && !h.players.length)} onClick={() => act('next', h.next)}>{busy === 'next' && <Spin />}{nextLbl}</button>}
      </div>
    </div>
  )
}
