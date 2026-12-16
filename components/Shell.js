'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { createBrowserClient } from '@supabase/ssr'
import Icon from './Icon'
import { SeasonBg, SeasonIll } from './Season'
import { useT } from './Lang'
import { apply, useSettings, currentSeason } from '@/lib/settings'

const HIDE = ['/admin/host', '/present', '/play']
export default function Shell({ children }) {
  const path = usePathname(), router = useRouter(), s = useSettings(), t = useT()
  const [season, setSeason] = useState(null), [me, setMe] = useState(null), [q, setQ] = useState('')
  useEffect(() => { apply(s); setSeason(s.seasonal ? currentSeason() : null) }, [s])
  useEffect(() => { document.documentElement.classList.toggle('season', !!season) }, [season])
  useEffect(() => {
    const sb = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
    sb.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) return setMe(null)
      const { data } = await sb.from('profiles').select('full_name, role').eq('id', user.id).maybeSingle()
      setMe({ name: data?.full_name || user.email, role: data?.role })
    }).catch(() => {})
  }, [path])
  if (HIDE.some(h => path.startsWith(h))) return <>{children}</>

  const ROLE = { student: t('Student', 'นักศึกษา'), supervisor: t('Instructor', 'อาจารย์'), nurse: t('Nurse', 'พยาบาล'), viewer: t('Coordinator', 'ผู้ประสานงาน'), admin: 'Admin' }
  const NAV = [
    ['/', t('Lectures', 'บทเรียน'), 'book', p => p === '/' || p.startsWith('/lecture')],
    ['/videos', t('Videos', 'วิดีโอ'), 'video', p => p.startsWith('/videos')],
    ['/join', t('Live quiz', 'ควิซสด'), 'quiz', p => p.startsWith('/join')],
    ['/settings', t('Settings', 'ตั้งค่า'), 'gear', p => p.startsWith('/settings')],
  ]
  const search = e => { e.preventDefault(); router.push(q.trim() ? `/?q=${encodeURIComponent(q.trim())}` : '/') }
  return (
    <div className="shell">
      <SeasonBg id={season} />
      <header className="tb">
        <Link href="/" className="brand"><img src="/logo-mark.png" alt="" className="bmark" /><span className="bt"><b>Jimmy Archives</b><small>{t('Pursuing surgical & educational excellence', 'มุ่งสู่ความเป็นเลิศทางศัลยกรรมและการศึกษา')}</small></span><SeasonIll id={season} /></Link>
        <form className="sbox" onSubmit={search} role="search"><Icon name="search" /><input value={q} onChange={e => setQ(e.target.value)} placeholder={t('Search lectures, slides, videos', 'ค้นหาบทเรียน สไลด์ วิดีโอ')} aria-label={t('Search', 'ค้นหา')} /></form>
        <Link href="/join" className="btn ghost hide-m"><Icon name="quiz" />{t('Join quiz', 'เข้าร่วมควิซ')}</Link>
        <Link href="/settings" className="uchip">
          <span className="av">{(me?.name || '?').trim().slice(0, 1).toUpperCase()}</span>
          <span className="un hide-m">{me ? <><b>{me.name}</b><small>{ROLE[me.role] || ''}</small></> : <b>{t('Sign in', 'เข้าสู่ระบบ')}</b>}</span>
        </Link>
      </header>
      <div className="body">
        <aside className="side">
          <nav>
            {NAV.map(([k, l, i, on]) => <Link key={k} href={k} className={on(path) ? 'on' : ''}><Icon name={i} />{l}</Link>)}
            {me?.role === 'admin' && (<>
              <div className="sgl">{t('Manage', 'จัดการ')}</div>
              <Link href="/admin" className={path.startsWith('/admin') ? 'on' : ''}><Icon name="edit" />{t('Lectures & quizzes', 'บทเรียนและควิซ')}</Link>
            </>)}
          </nav>
        </aside>
        <main className="main">{children}</main>
      </div>
      <nav className="tabs">
        {NAV.map(([k, l, i, on]) => <Link key={k} href={k} className={on(path) ? 'on' : ''}><span className="tc"><Icon name={i} />{l}</span></Link>)}
      </nav>
    </div>
  )
}
