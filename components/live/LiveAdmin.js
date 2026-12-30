'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import Icon from '../Icon'
import PageHead from '../PageHead'
import { Cat } from '../exam/ui'
import { Spin } from '../Spin'
import { useT } from '../Lang'
import Presenter from './Presenter'
import FileTree from './FileTree'
import { TYPE_ICON } from '../Icon'
import { HostCard, Projector } from './Host'
import WorksheetCard from './Worksheet'
import { allItems, col, ref, getDoc, onSnapshot, PRESENTABLE } from '@/lib/db'
import { useLive, useHost, activateQuiz } from '@/lib/game'
import { toast } from '@/lib/toast'

export default function LiveAdmin() {
  const t = useT(), sp = useSearchParams(), router = useRouter()
  const [items, setItems] = useState(null), [flash, setFlash] = useState(0), [quizzes, setQuizzes] = useState([]), [proj, setProj] = useState(false), [busy, setBusy] = useState('')
  const live = useLive()
  const quizRef = useRef(null), presRef = useRef(null)
  useEffect(() => { allItems(true).then(setItems).catch(() => setItems([])) }, [])
  const lecs = items && items.filter(x => PRESENTABLE.includes(x.type))
  useEffect(() => onSnapshot(col('quizzes'), s => setQuizzes(s.docs.map(d => ({ id: d.id, ...d.data() })))), [])
  // which lecture: ?lec=…, or the lecture of ?quiz=…, or of the quiz that is live now
  const wantQuiz = sp.get('quiz') && quizzes.find(q => q.id === sp.get('quiz'))
  const lecId = sp.get('lec') || wantQuiz?.lec || (live && quizzes.find(q => q.id === live.quizId)?.lec) || ''
  const lec = lecs?.find(l => l.id === lecId) || null
  const liveQuiz = live ? quizzes.find(q => q.id === live.quizId) : null
  const h = useHost(live?.gameId, liveQuiz)
  const mine = quizzes.filter(q => q.lec === lecId), alone = quizzes.filter(q => !q.lec)
  useEffect(() => { if (wantQuiz) quizRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }, [wantQuiz?.id]) // eslint-disable-line
  useEffect(() => { const el = presRef.current; if (!flash || !el) return; el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); el.scrollIntoView({ behavior: 'smooth', block: 'start' }) }, [flash, lec?.id]) // eslint-disable-line
  const pick = it => { router.replace(`/live?lec=${it.id}`, { scroll: false }); setFlash(Date.now()) }
  async function activate(q) {
    if (!q.qs?.length) return toast(t('This quiz has no questions', 'quiz นี้ยังไม่มีคำถาม'))
    setBusy(q.id)
    try { await activateQuiz(q); toast(t('Quiz is live. Players can scan the QR.', 'เปิด quiz แล้ว ผู้เล่นสแกน QR เข้ามาได้เลย')) } catch (e) { toast(e.message) } finally { setBusy('') }
  }
  const row = q => (
    <div className="qrow" key={q.id}><div className="qt"><b>{q.title}</b><small>{(q.qs || []).length} {t('questions', 'ข้อ')} · {q.rules?.auto ? t('auto advance', 'เลื่อนข้ออัตโนมัติ') : t('manual', 'กดเลื่อนข้อเอง')} · {t('ranking every', 'อันดับทุก')} {q.rules?.rankEvery || 3} {t('q', 'ข้อ')}</small></div>
      <Link className="icb" href={`/quiz/${q.id}`} aria-label={t('Edit', 'แก้ไข')}><Icon name="edit" /></Link>
      {live?.quizId === q.id ? <span className="badge ok"><span className="live" style={{ marginRight: 2 }} />Live</span>
        : <button className="btn sm primary" onClick={() => activate(q)} disabled={!!busy}>{busy === q.id && <Spin />}{t('Activate', 'เปิดใช้งาน')}</button>}</div>)
  return (<>
    <PageHead title={t('Live lecture & quiz', 'Live lecture และ quiz')} cat="calico" w={172} />
    <div className="cols lv">
    <div className="lv-p card"><h3>{t('Lecture to present', 'เลือก lecture ที่จะสอน')}</h3>
      <FileTree items={items} selId={lec?.id} onPick={pick} />
      {lecs && !lecs.length && <div className="hint" style={{ marginTop: 8 }}>{t('Upload a PDF or add a Google Slides / Canva link in the File manager first.', 'อัปโหลด PDF หรือเพิ่มลิงก์ Google Slides / Canva ที่หน้าคลังไฟล์ก่อน')}</div>}
    </div>
    <div className="lv-m">
    {!lec && items && <div className="card wait"><Cat n="grey" w={150} /><h3 style={{ justifyContent: 'center' }}>{t('Choose a lecture to present', 'เลือก lecture ที่จะสอนจากรายการ')}</h3></div>}
    {lec && <div ref={presRef} className="card" style={{ scrollMarginTop: 70 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
        <span className={'fi ' + lec.type} style={{ width: 36, height: 36 }}><Icon name={TYPE_ICON[lec.type] || 'file'} /></span>
        <b style={{ flex: 1, wordBreak: 'break-word' }}>{lec.name}{lec.zone === 'private' && <span className="badge mut" style={{ marginLeft: 6 }}><Icon name="lock" />Private</span>}</b>
        <button className="icb" onClick={() => { router.replace('/live', { scroll: false }); setFlash(0) }} aria-label={t('Close', 'ปิด')}><Icon name="x" /></button></div>
      <Presenter key={lec.id} item={lec} lecZone={items.find(x => x.id === lec.parent && x.role === 'lecture')?.zone} onQuiz={() => (h.G ? setProj(true) : quizRef.current?.scrollIntoView({ behavior: 'smooth' }))} />
    </div>}
    <div ref={quizRef} />
    {h.G && h.G.phase !== 'closed' && <HostCard h={h} quiz={liveQuiz} onProjector={() => setProj(true)} />}
    {lec && <><div className="sec"><b>{t('Quiz for this lecture', 'Quiz ของ lecture นี้')}</b><span>{t('Right below the slides', 'เลื่อนลงมาจากสไลด์ได้เลย')}</span></div>
      <div className="card">{mine.length ? mine.map(row) : <div className="hint">{t('No quiz for this lecture yet', 'ยังไม่มี quiz ของ lecture นี้')}</div>}
        <Link className="btn block" style={{ marginTop: 10 }} href={`/quiz/new?lec=${lec.id}`}><Icon name="plus" />{t('New quiz for this lecture', 'สร้าง quiz ให้ lecture นี้')}</Link></div></>}
    {alone.length > 0 && <><div className="sec"><b>{t('Standalone quizzes', 'Quiz แยกเดี่ยว')}</b></div><div className="card">{alone.map(row)}</div></>}
    {!lec && quizzes.filter(q => q.lec).length > 0 && <div className="hint" style={{ margin: '0 4px' }}>{t('Quizzes linked to a lecture appear after you choose that lecture.', 'quiz ที่ผูกกับ lecture จะขึ้นเมื่อเลือก lecture นั้น')}</div>}
    </div>
    {lec && items && <div className="lv-w"><WorksheetCard key={lec.id} lec={lec} items={items} /></div>}
    </div>
    {proj && h.G && <Projector h={h} quiz={liveQuiz} onClose={() => setProj(false)} />}
  </>)
}
