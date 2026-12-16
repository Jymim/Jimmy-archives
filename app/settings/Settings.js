'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { createBrowserClient } from '@supabase/ssr'
import { useRouter } from 'next/navigation'
import { useT, useLang } from '@/components/Lang'
import { useSettings, setSettings, liveAccent, currentSeason } from '@/lib/settings'
import { seasonName } from '@/lib/season'
import { ColorPicker, DEFAULT_TH } from '@/components/ColorPicker'

const THEMES = [['Green', DEFAULT_TH], ['Ocean', '#2f6fa8'], ['Teal', '#0e8c86'], ['Plum', '#7a4aa8'], ['Rose', '#c2416b'], ['Amber', '#c27a12'], ['Graphite', '#4b5563']]
const _EN = { hot: 'Hot season', rain: 'Rainy season', cool: 'Cool season', newyear: 'New Year', cny: 'Chinese New Year', valentine: "Valentine's Day", songkran: 'Songkran', mother: "Mother's Day", halloween: 'Halloween', loy: 'Loy Krathong', father: "Father's Day", christmas: 'Christmas' }

function Seg({ value, items, onPick, label }) {
  const ref = useRef(null); const [k, setK] = useState(null)
  useEffect(() => { const b = ref.current?.querySelector('button.on'); if (b) setK({ w: b.offsetWidth, x: b.offsetLeft }) }, [value])
  return (
    <div className="sseg" ref={ref} role="group" aria-label={label}>
      {k ? <span className="knob" style={{ width: k.w, transform: `translateX(${k.x}px)` }} /> : null}
      {items.map(([v, l]) => <button key={v} className={value === v ? 'on' : ''} aria-pressed={value === v} onClick={() => onPick(v)}>{l}</button>)}
    </div>
  )
}
const Tg = ({ on, label, onClick }) => <button className={`tg${on ? ' on' : ''}`} role="switch" aria-checked={!!on} aria-label={label} onClick={onClick} />

function ThemeColour({ value, onChange }) {
  const t = useT()
  const cur = (value || DEFAULT_TH).toLowerCase(); const preset = THEMES.find(t => t[1] === cur); const [open, setOpen] = useState(false)
  const commit = x => { if (x.toLowerCase() !== cur) onChange(x.toLowerCase() === DEFAULT_TH ? '' : x.toLowerCase()) }
  return (<>
    <div className="sgh"><span>{t('Theme colour', 'สีธีม')}</span><small>{preset ? preset[0] : `${t('Custom', 'กำหนดเอง')} ${cur.toUpperCase()}`}</small></div>
    <div className="scard">
      <div className="thsw">
        {THEMES.map(t => (
          <button key={t[1]} className={t[1] === cur ? 'on' : ''} style={{ background: t[1], '--c': t[1] }} aria-label={t[0]} aria-pressed={t[1] === cur} onClick={() => { setOpen(false); liveAccent(t[1]); commit(t[1]) }}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
          </button>))}
        <button className={`cust${preset ? '' : ' on'}`} style={{ '--c': cur }} aria-label={t('Custom colour', 'เลือกสีเอง')} aria-expanded={open} onClick={() => setOpen(!open)}>
          <i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6v12M6 12h12" /></svg></i>
        </button>
      </div>
      <div className={`scoll${open ? ' open' : ''}`}><div>{open ? <ColorPicker value={cur} onLive={liveAccent} onCommit={commit} /> : null}</div></div>
    </div>
  </>)
}

function Account() {
  const t = useT()
  const [sb] = useState(() => createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY))
  const [user, setUser] = useState(undefined), [profile, setProfile] = useState(null)
  const [f, setF] = useState({ email: '', pw: '' }), [pw, setPw] = useState({ cur: '', n1: '', n2: '' }), [msg, setMsg] = useState(null), [busy, setBusy] = useState(false)
  async function load() {
    const { data: { user } } = await sb.auth.getUser(); setUser(user || null)
    if (user) { const { data } = await sb.from('profiles').select('*').eq('id', user.id).maybeSingle(); setProfile(data) } else setProfile(null)
  }
  useEffect(() => { load() }, [])
  const say = (t, ok) => setMsg({ t, ok })
  async function signIn(e) {
    e.preventDefault(); setBusy(true); setMsg(null)
    const { error } = await sb.auth.signInWithPassword({ email: f.email.trim(), password: f.pw })
    if (error) say(t('Wrong email or password.', 'อีเมลหรือรหัสผ่านไม่ถูกต้อง')); else { setF({ email: '', pw: '' }); await load() }
    setBusy(false)
  }
  async function signOut() { await sb.auth.signOut(); setMsg(null); await load() }
  async function changePw() {
    setMsg(null)
    if (pw.n1.length < 8) return say(t('New password must be at least 8 characters.', 'รหัสใหม่ต้องมีอย่างน้อย 8 ตัวอักษร'))
    if (pw.n1 !== pw.n2) return say(t("New passwords don't match.", 'รหัสใหม่ทั้งสองช่องไม่ตรงกัน'))
    setBusy(true)
    const re = await sb.auth.signInWithPassword({ email: user.email, password: pw.cur })
    if (re.error) { setBusy(false); return say(t('Current password is incorrect.', 'รหัสปัจจุบันไม่ถูกต้อง')) }
    const { error } = await sb.auth.updateUser({ password: pw.n1 })
    setBusy(false)
    if (error) say(error.message); else { setPw({ cur: '', n1: '', n2: '' }); say(t('Password changed.', 'เปลี่ยนรหัสผ่านแล้ว'), true) }
  }
  const ROLE = { student: t('Student', 'นักศึกษา'), supervisor: t('Instructor', 'อาจารย์'), nurse: t('Nurse', 'พยาบาล'), viewer: t('Coordinator', 'ผู้ประสานงาน'), admin: 'Admin' }
  return (<>
    <div className="sgh"><span>{t('Account', 'บัญชี')}</span><small>{t('Same account as the Surgical Logbook', 'บัญชีเดียวกับ Surgical Logbook')}</small></div>
    {msg && <div className={msg.ok ? 'okmsg' : 'err'}>{msg.t}</div>}
    {user === undefined ? <div className="scard"><div className="srow mute">{t('Loading', 'กำลังโหลด')}</div></div>
      : user === null ? (
        <form className="scard" onSubmit={signIn}>
          <div className="sfield"><label htmlFor="se">{t('Email', 'อีเมล')}</label><input id="se" type="email" autoComplete="username" required value={f.email} onChange={e => setF({ ...f, email: e.target.value })} /></div>
          <div className="sfield"><label htmlFor="sp">{t('Password', 'รหัสผ่าน')}</label><input id="sp" type="password" autoComplete="current-password" required value={f.pw} onChange={e => setF({ ...f, pw: e.target.value })} /></div>
          <div className="sact"><button className="btn" disabled={busy}>{t('Sign in', 'เข้าสู่ระบบ')}</button><span className="mute" style={{ alignSelf: 'center' }}>{t('Not needed to read lectures or join a quiz.', 'ไม่ต้องเข้าสู่ระบบก็ดูบทเรียนและเล่นควิซได้')}</span></div>
        </form>)
      : (<>
        <div className="scard">
          <div className="srow"><span className="grow">{profile?.full_name || user.email}<small>{user.email}</small></span><span className="sval">{ROLE[profile?.role] || ''}</span></div>
          {profile?.role === 'admin' && <Link href="/admin" className="srow"><span className="grow">{t('Manage lectures and quizzes', 'จัดการบทเรียนและควิซ')}</span><svg className="schev" viewBox="0 0 24 24"><path d="m9 6 6 6-6 6" /></svg></Link>}
        </div>
        <div className="sgh"><span>{t('Change password', 'เปลี่ยนรหัสผ่าน')}</span></div>
        <div className="scard">
          <div className="sfield"><label htmlFor="pc">{t('Current password', 'รหัสปัจจุบัน')}</label><input id="pc" type="password" autoComplete="current-password" value={pw.cur} onChange={e => setPw({ ...pw, cur: e.target.value })} /></div>
          <div className="sfield"><label htmlFor="p1">{t('New password', 'รหัสใหม่')}</label><input id="p1" type="password" autoComplete="new-password" placeholder={t('At least 8 characters', 'อย่างน้อย 8 ตัวอักษร')} value={pw.n1} onChange={e => setPw({ ...pw, n1: e.target.value })} /></div>
          <div className="sfield"><label htmlFor="p2">{t('Confirm new password', 'ยืนยันรหัสใหม่')}</label><input id="p2" type="password" autoComplete="new-password" value={pw.n2} onChange={e => setPw({ ...pw, n2: e.target.value })} /></div>
          <div className="sact"><button className="btn" disabled={busy || !pw.cur} onClick={changePw}>{t('Change password', 'เปลี่ยนรหัสผ่าน')}</button></div>
        </div>
        <div className="scard" style={{ marginTop: 14 }}><button className="srow danger" style={{ color: 'var(--red)' }} onClick={signOut}>{t('Sign out', 'ออกจากระบบ')}</button></div>
      </>)}
  </>)
}

export default function Settings() {
  const s = useSettings(), t = useT(), lang = useLang(), router = useRouter()
  const [now, setNow] = useState('')
  useEffect(() => { setNow(seasonName(currentSeason(), lang)) }, [lang])
  const pickLang = v => { document.cookie = `ja_lang=${v};path=/;max-age=31536000;samesite=lax`; router.refresh() }
  return (
    <div className="sdisp" style={{ maxWidth: 640, margin: '0 auto' }}>
      <h2 style={{ margin: '6px 4px 0' }}>{t('Settings', 'ตั้งค่า')}</h2>
      <div className="sgh">{t('Appearance', 'รูปลักษณ์')}</div>
      <div className="scard">
        <div className="srow"><span className="grow">{t('Language', 'ภาษา')}</span><Seg value={lang} label="Language" items={[['th', 'ไทย'], ['en', 'EN']]} onPick={pickLang} /></div>
        <div className="srow"><span className="grow">{t('Mode', 'โหมด')}</span><Seg value={s.mode} label="Mode" items={[['auto', t('Auto', 'อัตโนมัติ')], ['light', t('Light', 'สว่าง')], ['dark', t('Dark', 'มืด')]]} onPick={v => setSettings({ mode: v })} /></div>
        <div className="srow"><span className="grow">{t('Text size', 'ขนาดตัวอักษร')}</span><Seg value={s.size} label="Text size" items={[['s', t('Small', 'เล็ก')], ['m', t('Medium', 'กลาง')], ['l', t('Large', 'ใหญ่')]]} onPick={v => setSettings({ size: v })} /></div>
        <div className="srow"><span className="grow">{t('Seasonal theme', 'ธีมตามฤดูกาล')}</span>{s.seasonal ? <small className="sval">{now}</small> : null}
          <Tg on={s.seasonal} label="Seasonal theme" onClick={() => setSettings({ seasonal: !s.seasonal })} /></div>
      </div>
      <ThemeColour value={s.accent} onChange={v => setSettings({ accent: v })} />
      <Account />
    </div>
  )
}
