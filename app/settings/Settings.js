'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { createBrowserClient } from '@supabase/ssr'
import { useSettings, setSettings, liveAccent, currentSeason } from '@/lib/settings'
import { SEASON } from '@/lib/season'
import { ColorPicker, DEFAULT_TH } from '@/components/ColorPicker'

const THEMES = [['Green', DEFAULT_TH], ['Ocean', '#2f6fa8'], ['Teal', '#0e8c86'], ['Plum', '#7a4aa8'], ['Rose', '#c2416b'], ['Amber', '#c27a12'], ['Graphite', '#4b5563']]
const EN = { hot: 'Hot season', rain: 'Rainy season', cool: 'Cool season', newyear: 'New Year', cny: 'Chinese New Year', valentine: "Valentine's Day", songkran: 'Songkran', mother: "Mother's Day", halloween: 'Halloween', loy: 'Loy Krathong', father: "Father's Day", christmas: 'Christmas' }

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
  const cur = (value || DEFAULT_TH).toLowerCase(); const preset = THEMES.find(t => t[1] === cur); const [open, setOpen] = useState(false)
  const commit = x => { if (x.toLowerCase() !== cur) onChange(x.toLowerCase() === DEFAULT_TH ? '' : x.toLowerCase()) }
  return (<>
    <div className="sgh"><span>Theme colour</span><small>{preset ? preset[0] : `Custom ${cur.toUpperCase()}`}</small></div>
    <div className="scard">
      <div className="thsw">
        {THEMES.map(t => (
          <button key={t[1]} className={t[1] === cur ? 'on' : ''} style={{ background: t[1], '--c': t[1] }} aria-label={t[0]} aria-pressed={t[1] === cur} onClick={() => { setOpen(false); liveAccent(t[1]); commit(t[1]) }}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
          </button>))}
        <button className={`cust${preset ? '' : ' on'}`} style={{ '--c': cur }} aria-label="Custom colour" aria-expanded={open} onClick={() => setOpen(!open)}>
          <i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6v12M6 12h12" /></svg></i>
        </button>
      </div>
      <div className={`scoll${open ? ' open' : ''}`}><div>{open ? <ColorPicker value={cur} onLive={liveAccent} onCommit={commit} /> : null}</div></div>
    </div>
  </>)
}

function Account() {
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
    if (error) say('Wrong email or password.'); else { setF({ email: '', pw: '' }); await load() }
    setBusy(false)
  }
  async function signOut() { await sb.auth.signOut(); setMsg(null); await load() }
  async function changePw() {
    setMsg(null)
    if (pw.n1.length < 8) return say('New password must be at least 8 characters.')
    if (pw.n1 !== pw.n2) return say("New passwords don't match.")
    setBusy(true)
    const re = await sb.auth.signInWithPassword({ email: user.email, password: pw.cur })
    if (re.error) { setBusy(false); return say('Current password is incorrect.') }
    const { error } = await sb.auth.updateUser({ password: pw.n1 })
    setBusy(false)
    if (error) say(error.message); else { setPw({ cur: '', n1: '', n2: '' }); say('Password changed.', true) }
  }
  const ROLE = { student: 'Student', supervisor: 'Instructor', nurse: 'Nurse', viewer: 'Coordinator', admin: 'Admin' }
  return (<>
    <div className="sgh"><span>Account</span><small>Same account as the Surgical Logbook</small></div>
    {msg && <div className={msg.ok ? 'okmsg' : 'err'}>{msg.t}</div>}
    {user === undefined ? <div className="scard"><div className="srow mute">Loading</div></div>
      : user === null ? (
        <form className="scard" onSubmit={signIn}>
          <div className="sfield"><label htmlFor="se">Email</label><input id="se" type="email" autoComplete="username" required value={f.email} onChange={e => setF({ ...f, email: e.target.value })} /></div>
          <div className="sfield"><label htmlFor="sp">Password</label><input id="sp" type="password" autoComplete="current-password" required value={f.pw} onChange={e => setF({ ...f, pw: e.target.value })} /></div>
          <div className="sact"><button className="btn" disabled={busy}>Sign in</button><span className="mute" style={{ alignSelf: 'center' }}>Not needed to read lectures or join a quiz.</span></div>
        </form>)
      : (<>
        <div className="scard">
          <div className="srow"><span className="grow">{profile?.full_name || user.email}<small>{user.email}</small></span><span className="sval">{ROLE[profile?.role] || ''}</span></div>
          {profile?.role === 'admin' && <Link href="/admin" className="srow"><span className="grow">Manage lectures and quizzes</span><svg className="schev" viewBox="0 0 24 24"><path d="m9 6 6 6-6 6" /></svg></Link>}
        </div>
        <div className="sgh"><span>Change password</span></div>
        <div className="scard">
          <div className="sfield"><label htmlFor="pc">Current password</label><input id="pc" type="password" autoComplete="current-password" value={pw.cur} onChange={e => setPw({ ...pw, cur: e.target.value })} /></div>
          <div className="sfield"><label htmlFor="p1">New password</label><input id="p1" type="password" autoComplete="new-password" placeholder="At least 8 characters" value={pw.n1} onChange={e => setPw({ ...pw, n1: e.target.value })} /></div>
          <div className="sfield"><label htmlFor="p2">Confirm new password</label><input id="p2" type="password" autoComplete="new-password" value={pw.n2} onChange={e => setPw({ ...pw, n2: e.target.value })} /></div>
          <div className="sact"><button className="btn" disabled={busy || !pw.cur} onClick={changePw}>Change password</button></div>
        </div>
        <div className="scard" style={{ marginTop: 14 }}><button className="srow danger" style={{ color: 'var(--red)' }} onClick={signOut}>Sign out</button></div>
      </>)}
  </>)
}

export default function Settings() {
  const s = useSettings()
  const [now, setNow] = useState('')
  useEffect(() => { setNow(EN[currentSeason()] || '') }, [])
  return (
    <div className="sdisp">
      <h2 style={{ margin: '6px 4px 0' }}>Settings</h2>
      <div className="sgh">Appearance</div>
      <div className="scard">
        <div className="srow"><span className="grow">Mode</span><Seg value={s.mode} label="Mode" items={[['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']]} onPick={v => setSettings({ mode: v })} /></div>
        <div className="srow"><span className="grow">Text size</span><Seg value={s.size} label="Text size" items={[['s', 'Small'], ['m', 'Medium'], ['l', 'Large']]} onPick={v => setSettings({ size: v })} /></div>
        <div className="srow"><span className="grow">Seasonal theme</span>{s.seasonal ? <small className="sval">{now}</small> : null}
          <Tg on={s.seasonal} label="Seasonal theme" onClick={() => setSettings({ seasonal: !s.seasonal })} /></div>
      </div>
      <ThemeColour value={s.accent} onChange={v => setSettings({ accent: v })} />
      <Account />
    </div>
  )
}
