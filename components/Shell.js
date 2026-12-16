'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import Icon from './Icon'
import { SeasonBg } from './Season'
import { apply, useSettings, currentSeason } from '@/lib/settings'

const TABS = [['/', 'Lectures', 'book'], ['/join', 'Quiz', 'quiz'], ['/settings', 'Settings', 'gear']]
const HIDE = ['/admin/host', '/present', '/play']

export default function Shell({ children }) {
  const path = usePathname()
  const s = useSettings()
  const [season, setSeason] = useState(null)
  useEffect(() => { apply(s); setSeason(s.seasonal ? currentSeason() : null) }, [s])
  useEffect(() => { document.documentElement.classList.toggle('season', !!season) }, [season])
  const bare = HIDE.some(h => path.startsWith(h))
  const on = k => (k === '/' ? path === '/' || path.startsWith('/lecture') : path.startsWith(k))
  return (
    <>
      {!bare && <SeasonBg id={season} />}
      {children}
      {!bare && (
        <nav className="tabs">
          {TABS.map(([k, l, i]) => <Link key={k} href={k} className={on(k) ? 'on' : ''}><span className="tc"><Icon name={i} />{l}</span></Link>)}
        </nav>
      )}
    </>
  )
}
