import Link from 'next/link'
import Icon from '@/components/Icon'
import VideoCard from '@/components/VideoCard'
import { adminClient } from '@/lib/supabase/admin'
import { getViewer, canView } from '@/lib/viewer'
import { serverT } from '@/lib/lang-server'
import { BtnLink } from '@/components/Spin'
export const dynamic = 'force-dynamic'

export default async function Videos() {
  const t = await serverT()
  const db = adminClient()
  const [v, { data: items0 }, { data: all }] = await Promise.all([
    getViewer(),
    db.from('ja_items').select('*').eq('kind', 'video').order('title'),
    db.from('ja_lectures').select('*'),
  ])
  const lectures = (all || []).filter(l => canView(l, v)), ok = new Set(lectures.map(l => l.id))
  const items = (items0 || []).filter(i => ok.has(i.lecture_id))
  const lt = Object.fromEntries((lectures || []).map(l => [l.id, l.title]))
  return (
    <>
      <div className="crumbs"><span>Video repository</span></div>
      <div className="ph"><h1>Video repository</h1></div>
      {(items || []).length === 0 && <div className="empty">{t('No videos yet.', 'ยังไม่มีวิดีโอ')}</div>}
      <div className="mats">
        {(items || []).map(it => (
          <div className="mat" key={it.id}><VideoCard item={it} /><small>{lt[it.lecture_id]}</small>
            <BtnLink className="btn ghost sm" href={`/lecture/${it.lecture_id}`}>{t('Open lecture', 'เปิดบทเรียน')}</BtnLink></div>
        ))}
      </div>
    </>
  )
}
