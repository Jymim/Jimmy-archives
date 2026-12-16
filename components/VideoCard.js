'use client'
import { useState } from 'react'
import { youtubeId } from '@/lib/media'
import { useT } from './Lang'
import Icon from './Icon'
// Thumbnail first (light on data); the player loads only when tapped.
export default function VideoCard({ item }) {
  const t = useT(); const [on, setOn] = useState(false); const id = youtubeId(item.url || '')
  return (<>
    {on && id ? <div className="frame" style={{ borderRadius: 10, overflow: 'hidden' }}><iframe src={`https://www.youtube.com/embed/${id}?autoplay=1`} allow="autoplay; fullscreen" allowFullScreen title={item.title} /></div>
      : <button className="thumb" onClick={() => id ? setOn(true) : window.open(item.url, '_blank')} aria-label={t('Play', 'เล่น')}>
        {id && <img src={`https://img.youtube.com/vi/${id}/hqdefault.jpg`} alt="" loading="lazy" />}<i><span><Icon name="play" /></span></i></button>}
    <b>{item.title}</b>
  </>)
}
