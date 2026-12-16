'use client'
// Import quiz questions from an Excel / CSV file: as a new quiz, or added to the end of an existing one.
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Icon from './Icon'
import Sheet from './Sheet'
import { Spin } from './Spin'
import { useT } from './Lang'
import { Shape, DEFAULT_RULES } from './quizkit'
import { col, ref, addDoc, getDoc, updateDoc, allItems, PRESENTABLE } from '@/lib/db'
import { parseRows, readQuizFile, downloadTemplate } from '@/lib/quizfile'
import { toast } from '@/lib/toast'

export default function QuizImport({ quizzes, onClose, onDone }) {
  const t = useT(), router = useRouter(), file = useRef(null)
  const [rows, setRows] = useState(null), [fname, setFname] = useState(''), [reading, setReading] = useState(false)
  const [dest, setDest] = useState('new'), [name, setName] = useState(''), [lec, setLec] = useState(''), [target, setTarget] = useState(quizzes[0]?.id || '')
  const [skipBad, setSkipBad] = useState(true), [busy, setBusy] = useState(''), [err, setErr] = useState(''), [lecs, setLecs] = useState([])
  useEffect(() => { allItems(true).then(a => setLecs(a.filter(x => PRESENTABLE.includes(x.type)).sort((x, y) => x.name.localeCompare(y.name, 'th')))).catch(() => {}) }, [])

  async function pick(f) {
    if (!f) return
    setReading(true); setErr('')
    try { setRows(parseRows(await readQuizFile(f), t)); setFname(f.name); if (!name) setName(f.name.replace(/\.[^.]+$/, '')) }
    catch { setRows(null); setFname(''); setErr(t(`Could not read ${f.name}. Use .xlsx or .csv.`, `อ่านไฟล์ ${f.name} ไม่ได้ ใช้ไฟล์ .xlsx หรือ .csv`)) }
    finally { setReading(false) }
  }
  async function template() { setBusy('tpl'); try { await downloadTemplate() } catch (e) { toast(e.message) } finally { setBusy('') } }

  const good = rows ? rows.filter(r => !r.errs.length) : [], bad = rows ? rows.filter(r => r.errs.length) : []
  const n = skipBad || !bad.length ? good.length : 0
  const canGo = rows && n > 0 && (dest === 'add' ? !!target : !!name.trim())

  async function go() {
    const qs = good.map(r => ({ q: r.q, img: '', o: r.o, ok: r.ok, time: r.time }))
    setBusy('go'); setErr('')
    try {
      if (dest === 'new') {
        const d = await addDoc(col('quizzes'), { title: name.trim(), lec: lec || null, lecName: lecs.find(l => l.id === lec)?.name || '', rules: { ...DEFAULT_RULES }, qs, at: Date.now() })
        toast(t(`Imported ${qs.length} questions`, `นำเข้า ${qs.length} ข้อแล้ว`)); onDone?.(d.id); onClose()
        router.push(`/quiz/${d.id}`)
      } else {
        const s = await getDoc(ref('quizzes', target))
        if (!s.exists()) throw new Error(t('That quiz no longer exists', 'ไม่พบ quiz นี้แล้ว'))
        const old = (s.data().qs || []).filter(x => x.q?.trim() || x.o?.some(o => o.trim()) || x.img) // drop a blank first question
        await updateDoc(ref('quizzes', target), { qs: [...old, ...qs], at: Date.now() })
        toast(t(`Added ${qs.length} questions`, `เพิ่ม ${qs.length} ข้อแล้ว`)); onDone?.(target); onClose()
      }
    } catch (e) { setErr(e.message); setBusy('') }
  }

  const Step = ({ k, children }) => <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}><span className="stepn">{k}</span>{children}</h3>
  return (
    <Sheet wide title={t('Import quiz from a file', 'นำเข้า quiz จากไฟล์')} onClose={onClose}>
      <div className="card"><Step k={1}>{t('Template', 'ไฟล์แม่แบบ')}</Step>
        <div className="hint" style={{ marginBottom: 10 }}>{t('1 row = 1 question · correct answer 1–4 (or A–D / ก–ง) · time can be left empty to use the quiz default · add pictures in the app afterwards', '1 แถว = 1 ข้อ · ข้อที่ถูกใส่ 1–4 (หรือ ก–ง) · เวลาเว้นว่างได้ จะใช้ค่าเริ่มต้นของ quiz · รูปค่อยเพิ่มในแอปทีหลัง')}</div>
        <button className="btn sm" onClick={template} disabled={busy === 'tpl'}>{busy === 'tpl' ? <Spin /> : <Icon name="download" />}{t('Download Excel template', 'ดาวน์โหลดแม่แบบ Excel')}</button></div>

      <div className="card"><Step k={2}>{t('Choose file', 'เลือกไฟล์')}</Step>
        <input ref={file} type="file" accept=".xlsx,.csv" hidden onChange={e => { pick(e.target.files[0]); e.target.value = '' }} />
        <button className="dz" onClick={() => file.current?.click()} disabled={reading}>
          {reading ? <Spin /> : <Icon name={fname ? 'quiz' : 'upload'} />}
          <span>{reading ? t('Reading…', 'กำลังอ่านไฟล์…') : fname || t('Tap to choose a file (.xlsx or .csv)', 'แตะเพื่อเลือกไฟล์ (.xlsx หรือ .csv)')}</span>
          <small className="hint">{t('From Google Sheets: File > Download > .xlsx', 'ใช้ไฟล์จาก Google Sheets ได้: File > Download > .xlsx')}</small></button></div>

      {rows && !rows.length && <div className="err">{t('No questions found in this file', 'ไม่พบคำถามในไฟล์นี้')}</div>}
      {rows && rows.length > 0 && <>
        <div className="card"><Step k={3}>{t('Check questions', 'ตรวจคำถาม')}</Step>
          <div className="isum"><div className="g"><b>{good.length}</b><span className="hint">{t('ready', 'ข้อพร้อมใช้')}</span></div><div className="r"><b>{bad.length}</b><span className="hint">{t('need fixing', 'ข้อต้องแก้')}</span></div></div>
          {bad.length > 0 && <div className="swrow"><div className="st">{t('Skip the rows that need fixing and import only the ready ones', 'ข้ามข้อที่ต้องแก้ แล้วนำเข้าเฉพาะข้อที่พร้อม')}<small>{t('Off = fix the file first', 'ปิดไว้ = ต้องแก้ไฟล์ให้ครบก่อน')}</small></div>
            <button className={'tg' + (skipBad ? ' on' : '')} role="switch" aria-checked={skipBad} aria-label={t('Skip rows with problems', 'ข้ามข้อที่ผิด')} onClick={() => setSkipBad(!skipBad)} /></div>}
          {rows.map((r, i) => <div className={'ipq' + (r.errs.length ? ' bad' : '')} key={i}>
            <div className="top"><span className="num">{i + 1}</span><span className="q">{r.q || <i>({t('no question', 'ไม่มีคำถาม')})</i>}</span><span className="tm">{r.time ? `${r.time} ${t('s', 'วิ')}` : t('default time', 'เวลาเริ่มต้น')}</span></div>
            <div className="iopts">{r.o.map((o, k) => { const right = k === r.ok && !r.errs.length; return <div className={'iopt' + (right ? ' ok' : '')} key={k}><span className={'mk q' + k}><Shape i={k} /></span><span style={{ flex: 1 }}>{o || <i className="hint">{t('empty', 'ว่าง')}</i>}</span>{right && <Icon name="check" />}</div> })}</div>
            {r.errs.length > 0 && <div className="ierr"><Icon name="x" />{r.errs.join(' · ')}</div>}
          </div>)}
        </div>

        <div className="card"><Step k={4}>{t('Import into', 'นำเข้าไปที่')}</Step>
          <div className="seg"><button className={dest === 'new' ? 'on' : ''} onClick={() => setDest('new')}>{t('New quiz', 'สร้าง quiz ใหม่')}</button>
            <button className={dest === 'add' ? 'on' : ''} onClick={() => setDest('add')} disabled={!quizzes.length}>{t('Add to existing quiz', 'ต่อท้าย quiz เดิม')}</button></div>
          {dest === 'new' ? <>
            <div className="field" style={{ marginTop: 10 }}><label htmlFor="inm">{t('Quiz title', 'ชื่อ quiz')}</label><input id="inm" value={name} onChange={e => setName(e.target.value)} placeholder={t('e.g. Pancreatitis quiz', 'เช่น Pancreatitis quiz')} /></div>
            <div className="field"><label htmlFor="ilc">{t('Linked lecture', 'ผูกกับ lecture')}</label>
              <select id="ilc" value={lec} onChange={e => setLec(e.target.value)}><option value="">{t('None (standalone quiz)', 'ไม่ผูก (quiz แยกเดี่ยว)')}</option>{lecs.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}</select></div>
            <div className="hint">{t('Rules (time, scoring, rankings) use the defaults. Change them in the quiz editor.', 'กติกา (เวลา คะแนน การแสดงอันดับ) ใช้ค่าเริ่มต้น แก้ได้ในหน้าแก้ไข quiz')}</div>
          </> : <>
            <div className="field" style={{ marginTop: 10 }}><label htmlFor="itg">{t('Choose quiz', 'เลือก quiz')}</label>
              <select id="itg" value={target} onChange={e => setTarget(e.target.value)}>{quizzes.map(q => <option key={q.id} value={q.id}>{q.title} ({(q.qs || []).length} {t('q', 'ข้อ')})</option>)}</select></div>
            <div className="hint">{t('New questions go after the existing ones. Existing questions are not changed.', 'ข้อใหม่จะต่อจากข้อเดิม ข้อเดิมไม่ถูกแก้')}</div>
          </>}
        </div>
        {bad.length > 0 && !skipBad && <div className="warn">{t(`${bad.length} rows still need fixing. Fix the file and choose it again, or turn on skipping.`, `ยังมี ${bad.length} ข้อที่ต้องแก้ แก้ไฟล์แล้วเลือกใหม่ หรือเปิดสวิตช์ข้ามข้อที่ต้องแก้`)}</div>}
        {err && <div className="err">{err}</div>}
        <button className="btn primary block" onClick={go} disabled={!canGo || !!busy}>{busy === 'go' ? <Spin /> : <Icon name="check" />}{t(`Import ${n} questions`, `นำเข้า ${n} ข้อ`)}</button>
      </>}
      {err && !rows?.length && <div className="err">{err}</div>}
    </Sheet>
  )
}
