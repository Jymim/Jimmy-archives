import Link from 'next/link'
import Icon from '@/components/Icon'
import { createClient } from '@/lib/supabase/server'
import { serverT } from '@/lib/lang-server'
export const dynamic = 'force-dynamic'

export default async function Home({ searchParams }) {
  const t = await serverT()
  const { q = '', topic = '' } = await searchParams
  const supabase = await createClient()
  const [{ data: topics }, { data: lectures }, { data: items }] = await Promise.all([
    supabase.from('ja_topics').select('*').order('sort').order('title'),
    supabase.from('ja_lectures').select('*').order('sort').order('title'),
    supabase.from('ja_items').select('lecture_id, kind, title'),
  ])
  const counts = {}, titles = {}
  ;(items || []).forEach(i => { (counts[i.lecture_id] ||= {})[i.kind] = (counts[i.lecture_id][i.kind] || 0) + 1; titles[i.lecture_id] = (titles[i.lecture_id] || '') + ' ' + i.title })
  const needle = q.trim().toLowerCase()
  const match = l => !needle || (l.title + ' ' + l.description + ' ' + (titles[l.id] || '')).toLowerCase().includes(needle)
  const tname = Object.fromEntries((topics || []).map(x => [x.id, x.title]))
  const groups = [...(topics || []), { id: null, title: t('Other', 'อื่นๆ') }]
    .filter(g => !topic || (topic === 'none' ? g.id === null : g.id === topic))
    .map(g => ({ ...g, list: (lectures || []).filter(l => (l.topic_id || null) === g.id && match(l)) }))
    .filter(g => g.list.length)
  const link = v => (v ? `/?topic=${v}${q ? `&q=${encodeURIComponent(q)}` : ''}` : q ? `/?q=${encodeURIComponent(q)}` : '/')
  return (
    <>
      <div className="hero">
        <img src="/logo-full.png" alt="Jimmy Archives" />
        <p><b>{t('Lectures for medical students', 'บทเรียนสำหรับนักศึกษาแพทย์')}</b><br /><span className="mute">{t('Slides, videos and files from the Department of Surgery, Lamphun Hospital. No sign-in needed.', 'สไลด์ วิดีโอ และเอกสารจากกลุ่มงานศัลยกรรม โรงพยาบาลลำพูน ไม่ต้องเข้าสู่ระบบ')}</span></p>
      </div>
      <div className="ph"><h1>{t('Lectures', 'บทเรียน')}{needle ? <span className="mute" style={{ fontSize: '1rem', fontWeight: 500 }}> · “{q}”</span> : null}</h1></div>
      {(topics || []).length > 0 && (
        <div className="chips">
          <Link href={link('')} className={'chipf' + (!topic ? ' on' : '')}>{t('All', 'ทั้งหมด')}</Link>
          {(topics || []).map(x => <Link key={x.id} href={link(x.id)} className={'chipf' + (topic === x.id ? ' on' : '')}>{x.title}</Link>)}
        </div>)}
      {groups.length === 0 && <div className="empty">{needle ? t('No lectures match your search.', 'ไม่พบบทเรียนที่ค้นหา') : t('No lectures published yet.', 'ยังไม่มีบทเรียนที่เผยแพร่')}</div>}
      {groups.map(g => (
        <section key={g.id || 'other'}>
          <div className="topic">{g.title}</div>
          <div className="grid">
            {g.list.map(l => (
              <Link key={l.id} href={`/lecture/${l.id}`} className="card">
                <h3>{l.title}</h3>{l.description && <p>{l.description}</p>}
                <div className="tags">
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
