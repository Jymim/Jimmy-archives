import Link from 'next/link'
import { notFound } from 'next/navigation'
import Top from '@/components/Top'
import Icon from '@/components/Icon'
import { createClient } from '@/lib/supabase/server'
import { embedUrl, KIND_LABEL } from '@/lib/media'
export const revalidate = 60

export default async function Lecture({ params }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: lec } = await supabase.from('ja_lectures').select('*').eq('id', id).maybeSingle()
  if (!lec) notFound()
  const { data: items } = await supabase.from('ja_items').select('*').eq('lecture_id', id).order('sort').order('title')
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL
  return (
    <>
      <Top />
      <div className="wrap">
        <Link href="/"><Icon name="back" /> All lectures</Link>
        <h1 style={{ marginBottom: 4 }}>{lec.title}</h1>
        {lec.description && <p className="mute" style={{ marginTop: 0 }}>{lec.description}</p>}
        {(items || []).length === 0 && <div className="empty">Nothing added to this lecture yet.</div>}
        {(items || []).map(it => {
          const pdf = it.path ? `${base}/storage/v1/object/public/ja-slides/${it.path}` : null
          const src = pdf || embedUrl(it.kind, it.url)
          const open = pdf || it.url
          return (
            <div className="item" key={it.id}>
              <header><Icon name={it.kind} /><span>{it.title}</span><span className="tag" style={{ margin: 0 }}>{KIND_LABEL[it.kind]}</span>
                {it.kind === 'slides' && src && <Link className="btn" href={`/present/${it.id}`}>Present</Link>}
                {open && <a className="btn ghost" href={open} target="_blank" rel="noreferrer">Open <Icon name="external" /></a>}</header>
              {src && it.kind !== 'file' ? <div className="frame"><iframe src={src} allowFullScreen loading="lazy" title={it.title} /></div>
                : src ? <div className="frame"><iframe src={src} loading="lazy" title={it.title} /></div> : null}
            </div>
          )
        })}
      </div>
    </>
  )
}
