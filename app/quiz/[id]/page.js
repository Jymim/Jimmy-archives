'use client'
import { Suspense, use, useEffect, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import Icon from '@/components/Icon'
import { Spin } from '@/components/Spin'
import { useT } from '@/components/Lang'
import { useMe } from '@/lib/me'
import { ref, col, getDoc, setDoc, addDoc, deleteDoc, allItems, PRESENTABLE } from '@/lib/db'
import { DEFAULT_RULES, blankQ, Shape } from '@/components/quizkit'
import { shrinkFile } from '@/lib/img'
import { toast } from '@/lib/toast'

const Seg = ({ items, value, onPick }) => <div className="seg">{items.map(([v, l]) => <button key={v} className={value === v ? 'on' : ''} onClick={() => onPick(v)}>{l}</button>)}</div>
const Sw = ({ on, onClick, label }) => <button className={'tg' + (on ? ' on' : '')} role="switch" aria-checked={!!on} aria-label={label} onClick={onClick} />

function Editor({ id }) {
  const t = useT(), me = useMe(), router = useRouter(), sp = useSearchParams(), file = useRef(null)
  const isNew = id === 'new'
  const [q, setQ] = useState(null), [lecs, setLecs] = useState([]), [i, setI] = useState(0), [busy, setBusy] = useState(''), [err, setErr] = useState('')
  useEffect(() => {
    if (!me.admin) return
    allItems(true).then(a => setLecs(a.filter(x => PRESENTABLE.includes(x.type)).sort((x, y) => x.name.localeCompare(y.name, 'th'))))
    if (isNew) setQ({ title: '', lec: sp.get('lec') || null, rules: { ...DEFAULT_RULES }, qs: [blankQ()] })
    else getDoc(ref('quizzes', id)).then(s => s.exists() ? setQ({ ...s.data(), rules: { ...DEFAULT_RULES, ...s.data().rules }, qs: s.data().qs?.length ? s.data().qs : [blankQ()] }) : router.replace('/quiz'))
  }, [me.admin, id, isNew, sp, router])
  if (!me.admin) return me.ready ? <div className="card empty">{t('Admin only', 'สำหรับ admin เท่านั้น')}</div> : <div className="pageload"><span className="spin" /></div>
  if (!q) return <div className="pageload"><span className="spin" /></div>
  const it = q.qs[i] || q.qs[0]
  const up = p => setQ(x => ({ ...x, ...p }))
  const rule = p => setQ(x => ({ ...x, rules: { ...x.rules, ...p } }))
  const item = p => setQ(x => ({ ...x, qs: x.qs.map((y, k) => (k === i ? { ...y, ...p } : y)) }))
  async function pickImg(f) { if (!f) return; try { item({ img: await shrinkFile(f, 900, 0.72) }) } catch { toast(t('Could not read this picture', 'อ่านรูปนี้ไม่ได้')) } }
  async function save() {
    if (!q.title.trim()) return setErr(t('Enter a quiz title', 'ใส่ชื่อ quiz'))
    const bad = q.qs.findIndex(x => !x.q.trim() || x.o.some(o => !o.trim()))
    if (bad >= 0) { setI(bad); return setErr(t(`Question ${bad + 1}: fill in the question and all 4 choices`, `ข้อ ${bad + 1}: ใส่คำถามและตัวเลือกให้ครบ 4 ข้อ`)) }
    const data = { title: q.title.trim(), lec: q.lec || null, lecName: lecs.find(l => l.id === q.lec)?.name || '', rules: q.rules, qs: q.qs, at: Date.now() }
    if (JSON.stringify(data).length > 950000) return setErr(t('Too many or too large pictures. Remove some pictures.', 'รูปในคำถามมากหรือใหญ่เกินไป ลองเอารูปออกบางรูป'))
    setBusy('save'); setErr('')
    try {
      if (isNew) { const d = await addDoc(col('quizzes'), data); router.replace(`/quiz/${d.id}`) } else await setDoc(ref('quizzes', id), data)
      toast(t('Quiz saved', 'บันทึก quiz แล้ว'))
    } catch (e) { setErr(e.message) } finally { setBusy('') }
  }
  async function remove() {
    if (!confirm(t('Delete this quiz?', 'ลบ quiz นี้?'))) return
    setBusy('del'); try { await deleteDoc(ref('quizzes', id)); toast(t('Quiz deleted', 'ลบ quiz แล้ว')); router.replace('/quiz') } catch (e) { setErr(e.message); setBusy('') }
  }
  return (<div className="nw">
    <div className="pghead"><Link className="icb" href="/quiz" aria-label={t('Back', 'กลับ')}><Icon name="back" /></Link><h1>{isNew ? t('New quiz', 'สร้าง quiz') : t('Edit quiz', 'แก้ไข quiz')}</h1></div>
    <div className="card">
      <div className="field"><label htmlFor="qt">{t('Title', 'ชื่อ quiz')}</label><input id="qt" value={q.title} onChange={e => up({ title: e.target.value })} /></div>
      <div className="field" style={{ margin: 0 }}><label htmlFor="ql">{t('Linked lecture', 'ผูกกับ lecture')}</label>
        <select id="ql" value={q.lec || ''} onChange={e => up({ lec: e.target.value || null })}><option value="">{t('None (standalone quiz)', 'ไม่ผูก (quiz แยกเดี่ยว)')}</option>{lecs.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}</select></div>
    </div>
    <div className="card"><h3>{t('Rules', 'กติกา')}</h3>
      <div className="setrow" style={{ marginTop: 6 }}><label>{t('Default time per question', 'เวลาเริ่มต้นต่อข้อ')}</label><Seg value={q.rules.time} onPick={v => rule({ time: v })} items={[10, 15, 20, 30, 60].map(s => [s, `${s} ${t('s', 'วิ')}`])} /></div>
      <div className="setrow"><label>{t('Scoring', 'การให้คะแนน')}</label><Seg value={q.rules.score} onPick={v => rule({ score: v })} items={[['speed', t('By speed (500–1000)', 'ตามความเร็ว (500–1000)')], ['fixed', t('Fixed (1000)', 'คงที่ (1000)')]]} /></div>
      <div className="setrow"><label>{t('Show the ranking on the projector every', 'แสดงอันดับบนจอทุก ๆ')}</label><Seg value={q.rules.rankEvery} onPick={v => rule({ rankEvery: v })} items={[1, 2, 3, 5].map(n => [n, `${n} ${t('q', 'ข้อ')}`])} /></div>
      <div className="swrow" style={{ marginTop: 6 }}><div className="st">{t('Auto advance', 'เลื่อนข้ออัตโนมัติ')}<small>{t('Off = you tap Next. Can be changed during the game.', 'ปิดไว้ = อาจารย์กดเลื่อนเอง เปลี่ยนได้ระหว่างเล่น')}</small></div><Sw on={q.rules.auto} onClick={() => rule({ auto: !q.rules.auto })} label="auto" /></div>
      <div className="swrow"><div className="st">{t('Shuffle choices', 'สลับลำดับตัวเลือก')}<small>{t('The choices appear in a different order on the projector', 'ตัวเลือกบนจอจะสลับตำแหน่งทุกครั้งที่เล่น')}</small></div><Sw on={q.rules.shuffle} onClick={() => rule({ shuffle: !q.rules.shuffle })} label="shuffle" /></div>
    </div>
    <div className="qn">{q.qs.map((_, k) => <button key={k} className={k === i ? 'on' : ''} onClick={() => setI(k)}>{k + 1}</button>)}
      <button onClick={() => { setQ(x => ({ ...x, qs: [...x.qs, blankQ()] })); setI(q.qs.length) }} aria-label={t('Add question', 'เพิ่มข้อ')}><Icon name="plus" /></button></div>
    <div className="card"><h3>{t('Question', 'ข้อ')} {i + 1}</h3>
      <div className="field"><label htmlFor="qq">{t('Question', 'คำถาม')}</label><textarea id="qq" rows={2} value={it.q} onChange={e => item({ q: e.target.value })} /></div>
      <input ref={file} type="file" accept="image/*" hidden onChange={e => { pickImg(e.target.files[0]); e.target.value = '' }} />
      <button className="qimg" onClick={() => (it.img ? item({ img: '' }) : file.current?.click())}>
        {it.img ? <><img src={it.img} alt="" /><span className="badge" style={{ position: 'absolute', top: 8, right: 8, background: '#fff' }}><Icon name="trash" />{t('Remove picture', 'ลบรูป')}</span></> : <span style={{ display: 'grid', placeItems: 'center', gap: 4 }}><Icon name="image" size={30} /><span className="hint">{t('Tap to add a picture', 'แตะเพื่อเพิ่มรูป')}</span></span>}
      </button>
      {it.o.map((o, k) => <div className="copt" key={k}><span className={'mk q' + k}><Shape i={k} /></span>
        <input value={o} onChange={e => item({ o: it.o.map((x, j) => (j === k ? e.target.value : x)) })} aria-label={t('Choice ', 'ตัวเลือก ') + (k + 1)} />
        <button className={'ok' + (it.ok === k ? ' on' : '')} onClick={() => item({ ok: k })} aria-label={t('Mark as correct', 'ตั้งเป็นคำตอบที่ถูก')} aria-pressed={it.ok === k}><Icon name="check" /></button></div>)}
      <div className="setrow"><label>{t('Time for this question', 'เวลาข้อนี้')}</label><Seg value={it.time || 0} onPick={v => item({ time: v })} items={[[0, t('Default', 'ค่าเริ่มต้น')], [10, '10'], [20, '20'], [30, '30'], [60, '60']]} /></div>
      {q.qs.length > 1 && <button className="btn danger block" style={{ marginTop: 12 }} onClick={() => { setQ(x => ({ ...x, qs: x.qs.filter((_, k) => k !== i) })); setI(Math.max(0, i - 1)) }}><Icon name="trash" />{t('Delete this question', 'ลบข้อนี้')}</button>}
    </div>
    {err && <div className="err">{err}</div>}
    <div style={{ display: 'flex', gap: 8 }}>
      {!isNew && <button className="btn danger" onClick={remove} disabled={!!busy} aria-label={t('Delete quiz', 'ลบ quiz')}>{busy === 'del' ? <Spin /> : <Icon name="trash" />}</button>}
      <button className="btn primary" style={{ flex: 1 }} onClick={save} disabled={!!busy}>{busy === 'save' ? <Spin /> : <Icon name="check" />}{t('Save', 'บันทึก')}</button>
    </div>
  </div>)
}
export default function Page({ params }) { const { id } = use(params); return <Suspense fallback={<div className="pageload"><span className="spin" /></div>}><Editor id={id} /></Suspense> }
