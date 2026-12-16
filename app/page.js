import Link from 'next/link'
import Top from '@/components/Top'
import Icon from '@/components/Icon'
import Search from './Search'
import { createClient } from '@/lib/supabase/server'
export const revalidate = 60

export default async function Home() {
  const supabase = await createClient()
  const [{ data: topics }, { data: lectures }, { data: items }] = await Promise.all([
    supabase.from('ja_topics').select('*').order('sort').order('title'),
    supabase.from('ja_lectures').select('*').order('sort').order('title'),
    supabase.from('ja_items').select('lecture_id, kind'),
  ])
  const counts = {}
  ;(items || []).forEach(i => { (counts[i.lecture_id] ||= {})[i.kind] = (counts[i.lecture_id][i.kind] || 0) + 1 })
  const groups = [...(topics || []), { id: null, title: 'Other' }]
    .map(t => ({ ...t, list: (lectures || []).filter(l => (l.topic_id || null) === t.id) }))
    .filter(g => g.list.length)
  return (
    <>
      <Top />
      <div className="wrap">
        <Search />
        {groups.length === 0 && <div className="empty">No lectures published yet.</div>}
        {groups.map(g => (
          <section key={g.id || 'other'} data-group>
            <div className="topic">{g.title}</div>
            <div className="grid">
              {g.list.map(l => (
                <Link key={l.id} href={`/lecture/${l.id}`} className="card" data-search={(l.title + ' ' + l.description + ' ' + g.title).toLowerCase()}>
                  <h3>{l.title}</h3>{l.description && <p>{l.description}</p>}
                  <div className="tags">
                    {['slides', 'video', 'file'].filter(k => counts[l.id]?.[k]).map(k => <span className="tag" key={k}><Icon name={k} />{counts[l.id][k]}</span>)}
                  </div>
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
    </>
  )
}
