'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import Icon from './Icon'
import { SeasonBg, SeasonIll } from './Season'
import { useT, useLang } from './Lang'
import { apply, useSettings, currentSeason } from '@/lib/settings'
import { SEASON } from '@/lib/season'
import { useMe } from '@/lib/me'
import { setDriveLang } from '@/lib/drive'

// Exam pages stand alone: no side menu and no way into the rest of the app for teachers and exam managers.
export default function Shell({ children }) {
  return usePathname().startsWith('/exam') ? <Bare>{children}</Bare> : <Full>{children}</Full>
}
function Bare({ children }) {
  const s = useSettings(), [season, setSeason] = useState(null)
  useEffect(() => {
    apply(s); const id = s.seasonal ? currentSeason() : null; setSeason(id)
    if (id && !s.accent && SEASON[id]) document.documentElement.style.setProperty('--th', SEASON[id].acc)
  }, [s])
  return <><SeasonBg id={season} />{children}</>
}
function Full({ children }) {
  const path = usePathname(), router = useRouter(), s = useSettings(), t = useT(), lang = useLang(), me = useMe()
  const [season, setSeason] = useState(null), [open, setOpen] = useState(false), [fold, setFold] = useState(false)
  useEffect(() => { setDriveLang(lang) }, [lang])
  useEffect(() => {
    apply(s)
    const id = s.seasonal ? currentSeason() : null
    setSeason(id)
    if (id && !s.accent && SEASON[id]) document.documentElement.style.setProperty('--th', SEASON[id].acc)
  }, [s])
  // wide screens: the side menu folds away (starts folded on the worksheet page so the PDF gets the room)
  useEffect(() => { setOpen(false); setFold(path.startsWith('/sheet')) }, [path])
  const wide = () => typeof window !== 'undefined' && window.matchMedia('(min-width:820px)').matches
  const menu = () => wide() ? setFold(f => !f) : setOpen(o => !o)
  const admin = me.admin || (!me.ready && me.hint)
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
  const on = k => (k === '/' ? path === '/' : path.startsWith(k))
  const flip = () => { document.cookie = `ja_lang=${lang === 'th' ? 'en' : 'th'};path=/;max-age=31536000;samesite=lax`; router.refresh() }
  return (
    <div className={'shell' + (fold ? ' fold' : '')}>
      <SeasonBg id={season} />
      <aside className={'side' + (open ? ' open' : '')}>
        <Link href="/" className="brand"><img src="/logo-mark.png" alt="" /><span><b>Jimmy Archives</b></span><SeasonIll id={season} /></Link>
        <button className="foldb" onClick={() => setFold(true)} aria-label={t('Hide menu', 'ซ่อนเมนู')} title={t('Hide menu', 'ซ่อนเมนู')}><Icon name="sidebar" /></button>
        <nav className="nav">{NAV.map(([k, l, i]) => <Link key={k} href={k} className={on(k) ? 'on' : ''}><Icon name={i} />{l}</Link>)}</nav>
        <div className="who">{admin ? <><b>{me.user?.displayName || 'Admin'}</b><span>Admin</span></> : <><b>{t('Visitor', 'ผู้เยี่ยมชม')}</b><span>{t('Public files only', 'ดูได้เฉพาะไฟล์ Public')}</span></>}</div>
      </aside>
      {open && <div className="scrim" onClick={() => setOpen(false)} />}
      <main className="main">
        <div className="topbar">
          <button className="tbtn menub" aria-label={t('Menu', 'เมนู')} aria-expanded={open || !fold} onClick={menu}><Icon name={fold ? 'sidebar' : 'menu'} /></button>
          <Link href="/" className="tlogo"><img src="/logo-mark.png" alt="" />Jimmy Archives</Link>
          <span className="sp" />
          <button className="tbtn" onClick={flip} aria-label={t('ภาษาไทย', 'English')} title={t('ภาษาไทย', 'English')}><Icon name="lang" /></button>
          <Link href="/settings" className={'tbtn' + (path.startsWith('/settings') ? ' on' : '')} aria-label={t('Settings', 'ตั้งค่า')}><Icon name="gear" /></Link>
        </div>
        <div className="page">{children}</div>
      </main>
    </div>
  )
}
export function Head({ title, children }) {
  return <div className="pghead"><h1>{title}</h1>{children}</div>
}
