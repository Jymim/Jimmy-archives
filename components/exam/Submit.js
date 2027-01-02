'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import Icon from '../Icon'
import { Spin } from '../Spin'
import { Act, Cat, saveBlob } from './ui'
import { toast } from '@/lib/toast'
import { getLink, readFiles, sendJobs } from '@/lib/exam/db'
import { KINDS, UNIT, readItems } from '@/lib/exam/items'

const KSUB = { mcq: 'ปรนัย', meq: 'เคสหลายตอน', osce: 'สถานีสอบ' }
const TIP = { meq: ['โจทย์แบ่งเป็นตอน พร้อมเวลาของแต่ละตอน', 'คำถาม และคะแนนของแต่ละคำถาม', 'แนวเฉลย'], osce: ['โจทย์ คำสั่ง และเวลา', 'ตารางให้คะแนน: สมบูรณ์ ไม่สมบูรณ์ ไม่ปฏิบัติ', 'คำตอบของผู้ป่วย ถ้ามี'] }

export default function Submit({ k }) {
  const [link, setLink] = useState(undefined), [kind, setKind] = useState(''), [topic, setTopic] = useState(''), [files, setFiles] = useState([]), [pct, setPct] = useState(null), [done, setDone] = useState(null)
  const work = useRef(null)
  useEffect(() => { getLink(k).then(setLink).catch(() => setLink('error')) }, [k])
  const change = f => { work.current = null; setFiles(f) }
  const v = kind && (kind !== 'mcq' || topic.trim())
  const form = async () => { const { buildForm } = await import('@/lib/exam/cases'); saveBlob(await buildForm(kind), `แบบฟอร์มข้อสอบ ${KINDS[kind]}.docx`) }
  async function send() {
    setPct(0)
    try {
      const now = await getLink(k); if (!now?.open) { setLink(now); return }
      work.current ||= kind === 'mcq' ? await readFiles(files, topic.trim(), k, now) : await readItems(files, kind, k, now)
      await sendJobs(work.current, setPct)
      setDone({ topic: kind === 'mcq' ? topic.trim() : KINDS[kind], unit: UNIT[kind], rows: work.current.rows ? `${work.current.rows} ${kind === 'meq' ? 'ตอน' : 'รายการ'} ` : '', n: work.current.total, f: files.length }); work.current = null; scrollTo(0, 0)
    } catch (e) { console.warn(e); toast(e.shown ? e.message : 'ส่งไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วกดส่งอีกครั้ง', 5000) } finally { setPct(null) }
  }
  let body
  if (link === undefined) body = <div className="pageload"><Spin /></div>
  else if (link === 'error') body = <div className="card done"><p>เปิดหน้านี้ไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่</p><button className="btn" onClick={() => location.reload()}>ลองใหม่</button></div>
  else if (!link) body = <div className="card done"><p>ลิงก์นี้ใช้ไม่ได้แล้ว ขอลิงก์ใหม่จากผู้ดูแลข้อสอบ</p></div>
  else if (done) body = <div className="card done"><Cat n="send" className="c-in" w={210} /><h1>ได้รับข้อสอบแล้ว</h1><p>{done.topic} · {done.n ? `${done.n} ${done.unit} ${done.rows}จาก ` : ''}{done.f} ไฟล์{!done.n && <><br />ระบบแยกข้ออัตโนมัติไม่ได้ ผู้ดูแลจะตรวจจากไฟล์ให้</>}</p><button className="btn block" onClick={() => { setDone(null); setKind(''); setTopic(''); change([]) }}>ส่งข้อสอบอื่นต่อ</button></div>
  else if (!link.open) body = <div className="card done"><Cat n="orange" className="c-in" w={190} /><p>ปิดรับข้อสอบแล้ว</p></div>
  else body = <div className="card form"><Cat n="orange" className="c-top" w={148} />
    <div className="field"><label id="kl">ประเภทข้อสอบ</label><div className="kinds" role="group" aria-labelledby="kl">{Object.entries(KINDS).map(([x, l]) => <button key={x} className={kind === x ? 'on' : ''} aria-pressed={kind === x} disabled={pct != null} onClick={() => { work.current = null; setKind(x) }}><b>{l}</b><small>{KSUB[x]}</small></button>)}</div></div>
    {kind === 'mcq' && <div className="field"><label htmlFor="tp">หัวข้อที่ออกสอบ</label>{link.topics.length
      ? <select id="tp" value={topic} disabled={pct != null} onChange={e => { work.current = null; setTopic(e.target.value) }}><option value="">เลือกหัวข้อ</option>{link.topics.map(t => <option key={t.id} value={t.name}>{t.name}</option>)}</select>
      : <input id="tp" autoComplete="off" maxLength={200} placeholder="เช่น Disease of pancreas" value={topic} disabled={pct != null} onChange={e => { work.current = null; setTopic(e.target.value) }} />}</div>}
    {TIP[kind] && <div className="stip"><b>ในไฟล์ {KINDS[kind]} ควรมี</b><ul>{TIP[kind].map(t => <li key={t}>{t}</li>)}</ul><Act className="lnk" icon="download" onClick={form}>ดาวน์โหลดแบบฟอร์ม Word</Act></div>}
    {kind && <>    <div className="field"><label htmlFor="fu">ไฟล์ข้อสอบ</label>
      {files.map((f, i) => <div className="fr" key={i}><span className="fi doc"><Icon name="file" /></span><span className="fn"><b>{f.name}</b></span><button className="icb" aria-label="เอาไฟล์ออก" disabled={pct != null} onClick={() => change(files.filter((_, j) => j !== i))}><Icon name="x" /></button></div>)}
      <label className={'dz' + (files.length ? ' sm' : '')} htmlFor="fu"><Icon name="upload" /><span>{files.length ? 'เพิ่มไฟล์' : 'แตะเพื่อเลือกไฟล์ Word'}</span>{!files.length && <small>.docx เลือกได้หลายไฟล์</small>}</label>
      <input id="fu" className="vh" type="file" multiple disabled={pct != null} accept=".docx,.doc,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={e => { change([...files, ...e.target.files]); e.target.value = '' }} /></div>
    <button className="btn primary block" disabled={!v || !files.length || pct != null} aria-busy={pct != null} onClick={send}>{pct != null && <Spin />}{pct ? `กำลังส่ง ${Math.round(pct * 100)}%` : 'ส่งข้อสอบ'}</button></>}</div>
  return <main className="exam narrow send"><img className="slogo" src="/exam/cats/logo.webp" width="420" height="249" alt="Jimmy Archives" />{!done && <><h1 className="h">ส่งข้อสอบ</h1>{link?.open && <p className="sub">เลือกประเภท แนบไฟล์ Word แล้วกดส่ง</p>}</>}{body}<div className="foot"><Link href="/exam"><Icon name="lock" />Log in as an admin</Link></div><div className="parade" aria-hidden="true"><div><Cat n="calico" w={118} className="flip" /><Cat n="walk" w={104} /></div></div></main>
}
