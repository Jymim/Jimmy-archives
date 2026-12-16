'use client'
import Link from 'next/link'
import { SeasonIll } from './Season'
import { useSettings, currentSeason } from '@/lib/settings'
import { useEffect, useState } from 'react'

export default function Top() {
  const s = useSettings()
  const [id, setId] = useState(null)
  useEffect(() => { setId(s.seasonal ? currentSeason() : null) }, [s.seasonal])
  return (
    <div className="top"><div className="in">
      <Link href="/" className="brand"><SeasonIll id={id} /><span>Jimmy Archives<small>Surgery learning hub · Lamphun Hospital</small></span></Link>
      <img src="/logo-surgery.webp" alt="" /><img src="/logo-lphn.webp" alt="" />
    </div></div>
  )
}
