'use client'
// A student's phone: nickname → live selfie (or initials) → answer with the four shapes → right / wrong and points.
// Rankings are shown only on the projector.
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { doc, onSnapshot } from 'firebase/firestore'
import Icon from '../Icon'
import Avatar from '../Avatar'
import { Spin } from '../Spin'
import { useT } from '../Lang'
import { Shape } from '../quizkit'
import { fb } from '@/lib/firebase'
import { playerSignIn } from '@/lib/me'
import { useLive, useDocLive, joinGame, sendAnswer } from '@/lib/game'
import { drawTo } from '@/lib/img'

const NICK = 'ja_nick'
function Camera({ onShot, onSkip }) {
  const t = useT(), v = useRef(null)
  const [err, setErr] = useState(''), [ready, setReady] = useState(false)
  useEffect(() => {
    let stream
    navigator.mediaDevices?.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 } }, audio: false })
      .then(s => { stream = s; if (v.current) { v.current.srcObject = s; v.current.play().catch(() => {}) } })
      .catch(() => setErr(t('Could not open the camera.', 'เปิดกล้องไม่ได้')))
    if (!navigator.mediaDevices) setErr(t('This browser has no camera access.', 'เบราว์เซอร์นี้ใช้กล้องไม่ได้'))
    return () => stream?.getTracks().forEach(x => x.stop())
  }, []) // eslint-disable-line
  const snap = () => { const el = v.current; if (!el?.videoWidth) return; onShot(drawTo(el, el.videoWidth, el.videoHeight, 160, 0.72, true)) }
  return (<>
    <div className="cam">{!err && <video ref={v} playsInline muted onLoadedData={() => setReady(true)} />}<div className="oval" />
      {err ? <div style={{ position: 'absolute', color: '#fff', padding: 20, textAlign: 'center' }}>{err}</div> : <button className="shot" onClick={snap} disabled={!ready} aria-label={t('Take photo', 'ถ่ายรูป')} />}</div>
    <button className="btn block" style={{ marginTop: 10 }} onClick={onSkip}>{t('No camera, use initials', 'ไม่มีกล้อง ใช้ตัวอักษรย่อแทน')}</button>
  </>)
}

export default function Player() {
  const t = useT(), live = useLive()
  const wsCfg = useDocLive(['config', 'worksheet'])
  const gid = live?.gameId
  const G = useDocLive(gid ? ['games', gid] : null)
  const [uid, setUid] = useState(null), [step, setStep] = useState('nick'), [nick, setNick] = useState(''), [photo, setPhoto] = useState(null)
  const [busy, setBusy] = useState(false), [err, setErr] = useState(''), [sent, setSent] = useState({}), [now, setNow] = useState(Date.now())
  const me = useDocLive(gid && uid ? ['games', gid, 'players', uid] : null)
  useEffect(() => { try { setNick(localStorage.getItem(NICK) || '') } catch {} const u = fb().auth.currentUser; if (u?.isAnonymous) setUid(u.uid); return fb().auth.onAuthStateChanged(u => setUid(u?.isAnonymous ? u.uid : null)) }, [])
  useEffect(() => { if (G?.phase !== 'q') return; const h = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(h) }, [G?.phase])
  useEffect(() => { setSent({}); setStep('nick'); setPhoto(null) }, [gid])

  const head = <><div className="pghead"><h1>Live quiz</h1></div>
    {wsCfg?.wsId && <Link href={`/sheet?ws=${wsCfg.wsId}`} className="btn primary block" style={{ marginBottom: 12 }}><Icon name="sheet" />{t('A worksheet is open, tap to open it', 'มีใบงานเปิดรับอยู่ แตะเพื่อเปิด')}</Link>}</>
  if (live === undefined || (gid && G === undefined)) return <>{head}<div className="pageload"><span className="spin" /></div></>
  if (!gid || !G || G.phase === 'closed') return (<>{head}
    <div className="card wait"><img src="/logo-full.png" alt="" style={{ width: 'min(260px,70%)', animation: 'bob 2.4s ease-in-out infinite alternate' }} />
      <h3>{t('No quiz is open right now', 'ตอนนี้ยังไม่มี quiz ที่เปิดอยู่')}</h3><div className="hint">{t('This page updates by itself when the teacher opens a quiz. Or scan the QR in class.', 'เมื่ออาจารย์เปิด quiz หน้านี้จะแสดงขึ้นมาเอง หรือสแกน QR บนจอในห้องเรียน')}</div></div></>)

  const joined = me && me.nick
  async function join(withPhoto) {
    setBusy(true); setErr('')
    try {
      const u = await playerSignIn()
      await joinGame(gid, u.uid, nick.trim(), withPhoto || null)
      try { localStorage.setItem(NICK, nick.trim()) } catch {}
      setUid(u.uid)
    } catch (e) { setErr(G.phase === 'end' ? t('This quiz has ended.', 'quiz นี้จบแล้ว') : t('Could not join. Try again.', 'เข้าร่วมไม่สำเร็จ ลองใหม่อีกครั้ง')); setStep('nick') } finally { setBusy(false) }
  }
  async function answer(i) {
    if (sent[G.qi] != null) return
    setSent(s => ({ ...s, [G.qi]: i }))
    try { await sendAnswer(gid, uid, G.qi, i) } catch { setSent(s => ({ ...s, [G.qi]: 'late' })) }
  }
  let b
  if (!joined) {
    if (step === 'nick') b = <div className="card"><h3>{t('Join', 'เข้าร่วม')} {G.title}</h3><div className="hint" style={{ marginBottom: 10 }}>{t('No login needed', 'ไม่ต้อง log in')}</div>
      <div className="field"><label htmlFor="nick">{t('Nickname', 'ชื่อเล่น')}</label><input id="nick" maxLength={14} value={nick} onChange={e => setNick(e.target.value)} placeholder={t('e.g. Fern', 'เช่น หมอแมว')} onKeyDown={e => e.key === 'Enter' && nick.trim() && setStep('photo')} /></div>
      {err && <div className="err">{err}</div>}
      <button className="btn primary block" disabled={!nick.trim()} onClick={() => setStep('photo')}>{t('Next', 'ถัดไป')}</button></div>
    else b = <div className="card"><h3><Icon name="camera" />{t('Take your photo', 'ถ่ายรูปโปรไฟล์')}</h3><div className="hint" style={{ marginBottom: 10 }}>{t('Live camera only. It is deleted when the game ends.', 'ใช้กล้องถ่ายสดเท่านั้น รูปจะถูกลบทันทีเมื่อจบเกม')}</div>
      {busy ? <div className="wait">{photo ? <img src={photo} alt="" className="avp" width={110} height={110} /> : null}<div style={{ marginTop: 10 }}><Spin /> {t('Joining…', 'กำลังเข้าห้อง…')}</div></div>
        : <Camera onShot={p => { setPhoto(p); join(p) }} onSkip={() => join(null)} />}</div>
  } else if (G.phase === 'lobby') b = <div className="card wait"><Avatar p={me} size={110} /><h3>{me.nick}</h3><div className="hint">{t('You are in. Waiting for the teacher to start.', 'เข้าห้องแล้ว รออาจารย์เริ่ม quiz')}</div></div>
  else if (G.phase === 'q') {
    const left = Math.max(0, Math.ceil((G.qTime || 20) - (now - (G.qStart?.toMillis?.() || now)) / 1000))
    b = sent[G.qi] == null ? <><div className="hint" style={{ textAlign: 'center', marginBottom: 8 }}>{t('Question', 'ข้อ')} {G.qi + 1} · {left} {t('s', 'วินาที')} · {t('Look at the screen', 'ดูคำถามบนจอ')}</div>
      <div className="pansw">{[0, 1, 2, 3].map(i => <button key={i} className={'q' + i} onClick={() => answer(i)} aria-label={`${t('Choice', 'ตัวเลือก')} ${i + 1}`}><Shape i={i} /></button>)}</div></>
      : <div className="card wait"><h3>{sent[G.qi] === 'late' ? t('Too late for this one', 'ส่งไม่ทันข้อนี้') : t('Answer sent', 'ส่งคำตอบแล้ว')}</h3><div className="hint">{t('Waiting for the others', 'รอเพื่อน ๆ ตอบให้ครบ')}</div></div>
  } else if (G.phase === 'res') {
    if (me.lq !== G.qi) b = <div className="card wait"><Spin /> {t('Checking…', 'กำลังตรวจคำตอบ…')}</div>
    else if (me.lastOk) b = <div className="resc good"><div className="rbig"><Icon name="check" /></div><h3>{t('Correct', 'ถูกต้อง')}</h3><div className="pts">+{me.last}</div><div className="sub">{t('points', 'คะแนน')}</div><div className="tot">{t('Total', 'คะแนนรวม')} <b>{me.score || 0}</b></div></div>
    else b = <div className="resc bad"><div className="rbig"><Icon name={me.la ? 'x' : 'clock'} /></div><h3>{me.la ? t('Not quite', 'ยังไม่ถูก') : t('Time is up', 'หมดเวลา')}</h3><div className="pts">+0</div><div className="sub">{t('points', 'คะแนน')}</div>
      <div style={{ opacity: .9, marginTop: 10, fontSize: '.85rem' }}>{t('Correct answer', 'คำตอบที่ถูกคือ')}</div>
      <div className="ansr"><span className={'mk q' + G.okPos}><Shape i={G.okPos} /></span><span>{G.okText}</span></div>
      <div className="tot">{t('Total', 'คะแนนรวม')} <b>{me.score || 0}</b></div></div>
  } else if (G.phase === 'rank') b = <div className="card wait"><Avatar p={me} size={80} /><h3>{t('Total', 'คะแนนรวม')} {me.score || 0}</h3><div className="hint">{t('Correct', 'ตอบถูก')} {me.nc || 0} / {G.qi + 1} · {t('Check the big screen', 'ดูอันดับบนจอหน้าห้อง')}</div></div>
  else b = <div className="card wait"><Avatar p={me} size={90} /><h3>{t('Quiz finished', 'จบ quiz แล้ว')}</h3><div className="pts" style={{ color: 'var(--th)' }}>{me.score || 0}</div>
    <div className="hint">{t('total points', 'คะแนนรวม')} · {t('correct', 'ตอบถูก')} {me.nc || 0} / {G.nq}</div><div className="hint" style={{ marginTop: 10 }}>{t('Thanks for playing. Your photo is deleted when the teacher closes the game.', 'ขอบคุณที่ร่วมเล่น รูปของคุณจะถูกลบเมื่ออาจารย์ปิดเกม')}</div></div>
  return (<>{head}
    <div className="hostc" style={{ padding: '12px 16px' }}><div><small><span className="live" />{t('Live now', 'กำลังเปิดอยู่')}</small><b>{G.title}</b></div></div>
    <div className="ph">{b}</div></>)
}
