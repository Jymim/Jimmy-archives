'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import Icon from './Icon'
import { SeasonBg } from './Season'
import { useT, useLang } from './Lang'
import { apply, useSettings, currentSeason } from '@/lib/settings'
import { SEASON } from '@/lib/season'
import { useMe } from '@/lib/me'
import { setDriveLang } from '@/lib/drive'

// Exam pages stand alone: no main menu and no way into the rest of the app for teachers and exam managers.
export default function Shell({ children }) {
  return usePathname().startsWith('/exam') ? <Bare>{children}</Bare> : <Full>{children}</Full>
}
function Bare({ children }) {
  const s = useSettings()
  useEffect(() => { // plain cream page; only the buttons follow the festival
    apply(s); const id = s.seasonal ? currentSeason() : null
    if (id && !s.accent && SEASON[id]) document.documentElement.style.setProperty('--th', SEASON[id].acc)
  }, [s])
  return children
}
function Full({ children }) {
  const path = usePathname(), router = useRouter(), s = useSettings(), t = useT(), lang = useLang(), me = useMe()
  const [season, setSeason] = useState(null), tabs = useRef(null)
  useEffect(() => { document.documentElement.dataset.look = '1'; return () => { delete document.documentElement.dataset.look } }, [])
  useEffect(() => { setDriveLang(lang) }, [lang])
  useEffect(() => {
    apply(s)
    const id = s.seasonal ? currentSeason() : null
    setSeason(id)
    if (id && !s.accent && SEASON[id]) document.documentElement.style.setProperty('--th', SEASON[id].acc)
  }, [s])
  const admin = me.admin || (!me.ready && me.hint)
  // phones: keep the open tab in view inside the sliding tab bar
  useEffect(() => { const b = tabs.current, o = b?.querySelector('.on'); if (o) b.scrollLeft = o.offsetLeft - b.offsetLeft - (b.clientWidth - o.offsetWidth) / 2 }, [path, admin, lang])
  const NAV = admin ? [
    ['/', t('Home', 'หน้าหลัก'), 'home'],
    ['/files', t('File manager', 'คลังไฟล์'), 'folder'],
    ['/live', t('Live lecture & quiz', 'Live lecture และ quiz'), 'cast'],
    ['/quiz', 'Quiz', 'quiz'],
    ['/videos', t('Videos', 'วิดีโอ'), 'video'],
    ['/exam', t('Exam bank', 'คลังข้อสอบ'), 'grid'],
  ] : [
    ['/', t('Home', 'หน้าหลัก'), 'home'],
    ['/lectures', 'Lecture materials', 'folder'],
    ['/live', 'Live quiz', 'cast'],
    ['/videos', t('Videos', 'วิดีโอ'), 'video'],
  ]
  const on = k => (k === '/' ? path === '/' : path.startsWith(k)), set = path.startsWith('/settings')
  const flip = () => { document.cookie = `ja_lang=${lang === 'th' ? 'en' : 'th'};path=/;max-age=31536000;samesite=lax`; router.refresh() }
  return (<>
    <SeasonBg id={season} />
    <div className="app">
      <header className="ebar">
        <Link href="/" className="ebrand"><img src="/exam/cats/logo.webp" alt="" width="420" height="249" /><span>Jimmy Archives</span></Link>
        <div className="enav">
          <button className="btn" onClick={flip} aria-label={t('ภาษาไทย', 'English')}><Icon name="lang" /><span>{t('ภาษาไทย', 'English')}</span></button>
          <Link href="/settings" className={'btn' + (set ? ' primary' : '')} aria-label={t('Settings', 'ตั้งค่า')}><Icon name="gear" /><span>{t('Settings', 'ตั้งค่า')}</span></Link>
        </div>
      </header>
      <nav className="etabs" ref={tabs} aria-label={t('Main menu', 'เมนูหลัก')}>{NAV.map(([k, l, i]) => <Link key={k} href={k} className={on(k) ? 'on' : ''} aria-current={on(k) ? 'page' : undefined}><Icon name={i} />{l}</Link>)}</nav>
      <main>{children}</main>
    </div>
  </>)
}
