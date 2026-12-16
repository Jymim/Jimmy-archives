import Link from 'next/link'
import Icon from '@/components/Icon'
import VisBadge from '@/components/VisBadge'
import { adminClient } from '@/lib/supabase/admin'
import { getViewer, canView } from '@/lib/viewer'
import { serverT } from '@/lib/lang-server'
import { BtnLink } from '@/components/Spin'
export const dynamic = 'force-dynamic'

export default async function Lectures({ searchParams }) {
  const t = await serverT()
  const { q = '', topic = '' } = await searchParams
  const db = adminClient()
  const [v, { data: topics }, { data: all }, { data: items0 }] = await Promise.all([
    getViewer(),
    db.from('ja_topics').select('*').order('sort').order('title'),
    db.from('ja_lectures').select('*').order('sort').order('title'),
    db.from('ja_items').select('lecture_id, kind, title'),
  ])
  const lectures = (all || []).filter(l => canView(l, v)), okIds = new Set(lectures.map(l => l.id))
  const items = (items0 || []).filter(i => okIds.has(i.lecture_id))
  const hidden = (all || []).length - lectures.length
  const counts = {}, titles = {}
  ;(items || []).forEach(i => { (counts[i.lecture_id] ||= {})[i.kind] = (counts[i.lecture_id][i.kind] || 0) + 1; titles[i.lecture_id] = (titles[i.lecture_id] || '') + ' ' + i.title })
  const admin = v.admin
  const needle = q.trim().toLowerCase()
  const match = l => !needle || (l.title + ' ' + l.description + ' ' + (titles[l.id] || '')).toLowerCase().includes(needle)
  const tname = Object.fromEntries((topics || []).map(x => [x.id, x.title]))
  const groups = [...(topics || []), { id: null, title: t('Other', 'อื่นๆ') }]
    .filter(g => !topic || (topic === 'none' ? g.id === null : g.id === topic))
    .map(g => ({ ...g, list: (lectures || []).filter(l => (l.topic_id || null) === g.id && match(l)) }))
    .filter(g => g.list.length)
  const link = x => (x ? `/lectures?topic=${x}${q ? `&q=${encodeURIComponent(q)}` : ''}` : q ? `/lectures?q=${encodeURIComponent(q)}` : '/lectures')
  return (
    <>
      <div className="ph"><h1>Lecture materials{needle ? <span className="mute" style={{ fontSize: '1rem', fontWeight: 500 }}> · “{q}”</span> : null}</h1>{admin && <BtnLink href="/admin" className="btn ghost sm"><Icon name="edit" />{t('Manage', 'จัดการ')}</BtnLink>}</div>
      {(topics || []).length > 0 && (
        <div className="chips">
          <Link href={link('')} className={'chipf' + (!topic ? ' on' : '')}>{t('All', 'ทั้งหมด')}</Link>
          {(topics || []).map(x => <Link key={x.id} href={link(x.id)} className={'chipf' + (topic === x.id ? ' on' : '')}>{x.title}</Link>)}
        </div>)}
      {groups.length === 0 && <div className="empty">{needle ? t('No lectures match your search.', 'ไม่พบบทเรียนที่ค้นหา') : t('No lectures published yet.', 'ยังไม่มีบทเรียนที่เผยแพร่')}</div>}
      {hidden > 0 && !admin && (
        <div className="panelc" style={{ marginBottom: 12, textAlign: 'center' }}>
          <p className="mute" style={{ margin: '0 0 8px' }}>{v.user ? t(`${hidden} more lecture(s) are not open for your year.`, `ยังมี ${hidden} บทเรียนที่ไม่ได้เปิดให้ชั้นปีของคุณ`) : t(`${hidden} more lecture(s) are open only to students who sign in.`, `ยังมี ${hidden} บทเรียนที่เปิดเฉพาะนักศึกษาที่เข้าสู่ระบบ`)}</p>
          {!v.user && <BtnLink href="/login" className="btn sm">{t('Sign in', 'เข้าสู่ระบบ')}</BtnLink>}
        </div>)}
      {groups.map(g => (
        <section key={g.id || 'other'}>
          <div className="topic">{g.title}</div>
          <div className="grid">
            {g.list.map(l => (
              <Link key={l.id} href={`/lecture/${l.id}`} className="card">
                <h3>{l.title}</h3>{l.description && <p>{l.description}</p>}
                <div className="tags">
                  {admin && <VisBadge l={l} t={t} />}
                  {['slides', 'video', 'file'].filter(k => counts[l.id]?.[k]).map(k => <span className="tag" key={k}><Icon name={k} />{counts[l.id][k]}</span>)}
                </div>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </>
  )
}
