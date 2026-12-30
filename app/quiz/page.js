'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import Icon from '@/components/Icon'
import PageHead from '@/components/PageHead'
import { useT } from '@/components/Lang'
import { useMe } from '@/lib/me'
import { col, onSnapshot } from '@/lib/db'
import QuizImport from '@/components/QuizImport'

export default function QuizList() {
  const t = useT(), me = useMe()
  const [list, setList] = useState(null), [imp, setImp] = useState(false)
  useEffect(() => { if (me.admin) return onSnapshot(col('quizzes'), s => setList(s.docs.map(d => ({ id: d.id, ...d.data() }))), () => setList([])) }, [me.admin])
  if (!me.admin) return me.ready ? <div className="card empty">{t('Admin only. Sign in from Settings.', 'สำหรับ admin เท่านั้น เข้าสู่ระบบได้ที่หน้าตั้งค่า')}</div> : <div className="pageload"><span className="spin" /></div>
  const groups = {}
  ;(list || []).forEach(q => { const k = q.lec ? q.lecName || q.lec : ''; (groups[k] ||= []).push(q) })
  const keys = Object.keys(groups).sort((a, b) => (a === '' ? 1 : b === '' ? -1 : a.localeCompare(b, 'th')))
  return (<>
    <PageHead title="Quiz" cat="peek" w={118} />
    <div className="card"><div className="row2">
      <Link className="btn primary" href="/quiz/new"><Icon name="plus" />{t('New quiz', 'สร้าง quiz ใหม่')}</Link>
      <button className="btn" onClick={() => setImp(true)} disabled={list === null}><Icon name="upload" />{t('Import from file', 'นำเข้าจากไฟล์')}</button></div></div>
    {list === null ? <div className="empty"><span className="spin" /></div> : !list.length ? <div className="card empty">{t('No quizzes yet', 'ยังไม่มี quiz')}</div> :
      keys.map(k => <div key={k}>
        <div className="sec"><b>{k || t('Standalone (no lecture)', 'แยกเดี่ยว (ไม่ผูกกับ lecture)')}</b><span>{groups[k].length} quiz</span></div>
        <div className="fm">{groups[k].sort((a, b) => (a.title || '').localeCompare(b.title || '', 'th')).map(q => (
          <div className="qrow" key={q.id}><div className="qt"><b>{q.title}</b><small>{(q.qs || []).length} {t('questions', 'ข้อ')} · {q.rules?.time || 20} {t('s each', 'วินาที/ข้อ')} · {q.rules?.score === 'fixed' ? t('fixed scoring', 'คะแนนคงที่') : t('speed scoring', 'คะแนนตามความเร็ว')}</small></div>
            <Link className="icb" href={`/quiz/${q.id}`} aria-label={t('Edit ', 'แก้ไข ') + q.title}><Icon name="edit" /></Link>
            <Link className="icb" href={`/live?quiz=${q.id}`} aria-label={t('Go live', 'เปิดใช้งาน')}><Icon name="play" /></Link></div>))}</div>
      </div>)}
    {imp && <QuizImport quizzes={[...(list || [])].sort((a, b) => (b.at || 0) - (a.at || 0))} onClose={() => setImp(false)} />}
  </>)
}
