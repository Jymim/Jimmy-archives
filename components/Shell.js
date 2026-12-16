'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { createBrowserClient } from '@supabase/ssr'
import Icon from './Icon'
import { SeasonBg, SeasonIll } from './Season'
import { useT } from './Lang'
import { apply, useSettings, currentSeason } from '@/lib/settings'
import { SEASON } from '@/lib/season'
import { BtnLink } from '@/components/Spin'

const HIDE = ['/admin/host', '/present', '/play']
export default function Shell({ children }) {
  const path = usePathname(), router = useRouter(), s = useSettings(), t = useT()
  const [season, setSeason] = useState(null), [me, setMe] = useState(null), [q, setQ] = useState(''), [open, setOpen] = useState(false)
  useEffect(() => {
    apply(s)
    const id = s.seasonal ? currentSeason() : null
    setSeason(id)
    // With the festival theme on (and no colour picked by hand) the main colour follows the festival.
    if (id && !s.accent && SEASON[id]) document.documentElement.style.setProperty('--th', SEASON[id].acc)
  }, [s])
  useEffect(() => { document.documentElement.classList.toggle('season', !!season) }, [season])
  useEffect(() => { setOpen(false) }, [path])
  // Who is signed in: read from the local session on each page change (no network call), and the profile is fetched only when the person changes.
  const [sb] = useState(() => createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY))
  const last = useRef(undefined)
  const load = useCallback(async session => {
    const user = session?.user
    if (last.current === (user?.id || null)) return
    last.current = user?.id || null
    if (!user) return setMe(null)
    const { data } = await sb.from('profiles').select('full_name, role').eq('id', user.id).maybeSingle()
    if (last.current === user.id) setMe({ name: data?.full_name || user.email, role: data?.role })
  }, [sb])
  useEffect(() => { sb.auth.getSession().then(({ data }) => load(data.session)).catch(() => {}) }, [path, sb, load])
  useEffect(() => { const { data } = sb.auth.onAuthStateChange((_e, session) => { load(session) }); return () => data.subscription.unsubscribe() }, [sb, load])
  if (HIDE.some(h => path.startsWith(h))) return <>{children}</>

  const admin = me?.role === 'admin'
  const ROLE = { student: t('Student', 'นักศึกษา'), supervisor: t('Instructor', 'อาจารย์'), nurse: t('Nurse', 'พยาบาล'), viewer: t('Coordinator', 'ผู้ประสานงาน'), admin: 'Admin' }
  const NAV = [
    ['/', 'Home', 'home', p => p === '/' || (p.startsWith('/admin') && !p.startsWith('/admin/host'))],
    ['/lectures', 'Lecture materials', 'book', p => p.startsWith('/lectures') || p.startsWith('/lecture/')],
    ['/live', admin ? 'Live presenter and quiz' : 'Live quiz', 'cast', p => p.startsWith('/live') || p.startsWith('/join')],
    ['/videos', 'Video repository', 'video', p => p.startsWith('/videos')],
  ]
  const search = e => { e.preventDefault(); router.push(q.trim() ? `/lectures?q=${encodeURIComponent(q.trim())}` : '/lectures') }
  return (
    <div className="shell">
      <SeasonBg id={season} />
      <header className="tb">
        <button className="iconb menub" aria-label={t('Menu', 'เมนู')} aria-expanded={open} onClick={() => setOpen(o => !o)}><Icon name="menu" /></button>
        <Link href="/" className="brand"><img src="/logo-mark.png" alt="" className="bmark" /><span className="bt"><b>Jimmy Archives</b><small>{t('Pursuing surgical & educational excellence', 'มุ่งสู่ความเป็นเลิศทางศัลยกรรมและการศึกษา')}</small></span><SeasonIll id={season} /></Link>
        <form className="sbox" onSubmit={search} role="search"><Icon name="search" /><input value={q} onChange={e => setQ(e.target.value)} placeholder={t('Search lectures, slides, videos', 'ค้นหาบทเรียน สไลด์ วิดีโอ')} aria-label={t('Search', 'ค้นหา')} /></form>
        <div className="tbr">
          {me ? <span className="uchip"><span className="av">{(me.name || '?').trim().slice(0, 1).toUpperCase()}</span>
            <span className="un hide-m"><b>{me.name}</b><small>{ROLE[me.role] || ''}</small></span></span>
            : <BtnLink href="/login" className="btn ghost sm">{t('Sign in', 'เข้าสู่ระบบ')}</BtnLink>}
          <Link href="/settings" className={'iconb' + (path.startsWith('/settings') ? ' on' : '')} aria-label={t('Settings', 'ตั้งค่า')}><Icon name="gear" /></Link>
        </div>
      </header>
      {open && <div className="scrim" onClick={() => setOpen(false)} />}
      <div className="body">
        <aside className={'side' + (open ? ' open' : '')}>
          <nav>
            {NAV.map(([k, l, i, on]) => <Link key={k} href={k} className={on(path) ? 'on' : ''}><Icon name={i} />{l}</Link>)}
          </nav>
        </aside>
        <main className="main">{children}</main>
      </div>
    </div>
  )
}
