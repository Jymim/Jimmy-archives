import Link from 'next/link'
import Icon from '@/components/Icon'
import VideoCard from '@/components/VideoCard'
import { createClient } from '@/lib/supabase/server'
import { serverT } from '@/lib/lang-server'
export const dynamic = 'force-dynamic'

export default async function Videos() {
  const t = await serverT()
  const supabase = await createClient()
  const [{ data: items }, { data: lectures }] = await Promise.all([
    supabase.from('ja_items').select('*').eq('kind', 'video').order('title'),
    supabase.from('ja_lectures').select('id, title'),
  ])
  const lt = Object.fromEntries((lectures || []).map(l => [l.id, l.title]))
  return (
    <>
      <div className="crumbs"><Link href="/">{t('Lectures', 'บทเรียน')}</Link><Icon name="chevron" /><span>{t('Videos', 'วิดีโอ')}</span></div>
      <div className="ph"><h1>{t('Video library', 'คลังวิดีโอ')}</h1></div>
      {(items || []).length === 0 && <div className="empty">{t('No videos yet.', 'ยังไม่มีวิดีโอ')}</div>}
      <div className="mats">
        {(items || []).map(it => (
          <div className="mat" key={it.id}><VideoCard item={it} /><small>{lt[it.lecture_id]}</small>
            <Link className="btn ghost sm" href={`/lecture/${it.lecture_id}`}>{t('Open lecture', 'เปิดบทเรียน')}</Link></div>
        ))}
      </div>
    </>
  )
}
