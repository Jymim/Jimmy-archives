import Link from 'next/link'
import { notFound } from 'next/navigation'
import Icon from '@/components/Icon'
import VideoCard from '@/components/VideoCard'
import LivePanel from './LivePanel'
import { createClient } from '@/lib/supabase/server'
import { adminClient } from '@/lib/supabase/admin'
import { isAdmin } from '@/lib/auth'
import { embedUrl } from '@/lib/media'
import { serverT } from '@/lib/lang-server'
export const dynamic = 'force-dynamic'

export default async function Lecture({ params }) {
  const t = await serverT()
  const { id } = await params
  const supabase = await createClient()
  const { data: lec } = await supabase.from('ja_lectures').select('*').eq('id', id).maybeSingle()
  if (!lec) notFound()
  const [{ data: items }, { data: topic }] = await Promise.all([
    supabase.from('ja_items').select('*').eq('lecture_id', id).order('sort').order('title'),
    lec.topic_id ? supabase.from('ja_topics').select('title').eq('id', lec.topic_id).maybeSingle() : { data: null },
  ])
  const admin = await isAdmin()
  const quizzes = admin ? (await adminClient().from('ja_quizzes').select('id, title').eq('lecture_id', id)).data || [] : []
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL
  const slides = (items || []).filter(i => i.kind === 'slides'), videos = (items || []).filter(i => i.kind === 'video'), files = (items || []).filter(i => i.kind === 'file')
  return (
    <>
      <div className="crumbs"><Link href="/">{t('Lectures', 'บทเรียน')}</Link>{topic?.title && <><Icon name="chevron" /><Link href={`/?topic=${lec.topic_id}`}>{topic.title}</Link></>}<Icon name="chevron" /><span>{lec.title}</span></div>
      <div className="ph">
        <div style={{ flex: '1 1 300px' }}><h1 style={{ margin: 0 }}>{lec.title}</h1>
          {lec.description && <p className="mute" style={{ margin: '6px 0 0' }}>{lec.description}</p>}
          <div className="tags"><span className="badge"><Icon name="globe" />{t('Public access', 'เปิดให้ทุกคน')}</span></div></div>
        <div className="acts">
          {slides[0] && <Link className="btn" href={`/present/${slides[0].id}`}><Icon name="slides" />{t('Present full screen', 'นำเสนอเต็มจอ')}</Link>}
          {admin && <Link className="btn ghost" href={`/admin/lecture/${id}`}><Icon name="edit" />{t('Edit', 'แก้ไข')}</Link>}
        </div>
      </div>
      <div className="cols2">
        <div>
          {(items || []).length === 0 && <div className="panelc empty">{t('Nothing added to this lecture yet.', 'ยังไม่มีเนื้อหาในบทเรียนนี้')}</div>}
          {slides.map(it => {
            const pdf = it.path ? `${base}/storage/v1/object/public/ja-slides/${it.path}` : null
            const src = pdf || embedUrl('slides', it.url), open = pdf || it.url
            return (
              <div className="panelc" key={it.id}>
                <h2><Icon name="slides" />{it.title}
                  <span style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
                    {src && <Link className="btn sm" href={`/present/${it.id}`}>{t('Present', 'นำเสนอ')}</Link>}
                    {open && <a className="btn ghost sm" href={open} target="_blank" rel="noreferrer">{t('Open', 'เปิด')} <Icon name="external" /></a>}</span></h2>
                {src ? <div className="frame" style={{ borderRadius: 12, overflow: 'hidden' }}><iframe src={src} allowFullScreen loading="lazy" title={it.title} /></div> : <p className="mute">{t('This link cannot be shown here.', 'ลิงก์นี้แสดงในหน้านี้ไม่ได้')}</p>}
              </div>)
          })}
          {(videos.length > 0 || files.length > 0) && (
            <div className="panelc"><h2><Icon name="file" />{t('Attached learning materials', 'สื่อการเรียนรู้ประกอบ')}</h2>
              <div className="mats">
                {videos.map(it => <div className="mat" key={it.id}><VideoCard item={it} /><small>{t('Video', 'วิดีโอ')}</small></div>)}
                {files.map(it => (
                  <div className="mat" key={it.id}><span className="mi"><Icon name="file" /></span><b>{it.title}</b><small>{t('File', 'ไฟล์')}</small>
                    <a className="btn ghost sm" href={it.url} target="_blank" rel="noreferrer">{t('Open', 'เปิด')} <Icon name="external" /></a></div>))}
              </div></div>)}
        </div>
        <aside><LivePanel lectureId={id} admin={admin} quizzes={quizzes} /></aside>
      </div>
    </>
  )
}
