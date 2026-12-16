'use client'
import { useEffect, useRef, useState } from 'react'
import Icon from '@/components/Icon'
import { useMe, adminSignIn, adminSignOut } from '@/lib/me'
import { useDrive, linkDrive, unlinkDrive, getToken, ensureRoots } from '@/lib/drive'
import { offlineList, clearOffline } from '@/lib/pdf'
import { useRouter } from 'next/navigation'
import { useT, useLang } from '@/components/Lang'
import { useSettings, setSettings, liveAccent, currentSeason } from '@/lib/settings'
import { seasonName } from '@/lib/season'
import { ColorPicker, DEFAULT_TH } from '@/components/ColorPicker'
import { Spin } from '@/components/Spin'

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
  const t = useT(), me = useMe(), drive = useDrive()
  const [busy, setBusy] = useState(''), [msg, setMsg] = useState(null), [off, setOff] = useState(null)
  useEffect(() => { offlineList().then(setOff) }, [])
  const run = async (k, fn, ok) => { setBusy(k); setMsg(null); try { await fn(); if (ok) setMsg({ t: ok, ok: true }) } catch (e) { if (e?.code !== 'auth/popup-closed-by-user') setMsg({ t: e.message }) } finally { setBusy('') } }
  return (<>
    <div className="sgh"><span>{t('Admin', 'ผู้ดูแล')}</span><small>{t('Visitors do not need an account', 'ผู้เยี่ยมชมไม่ต้องมีบัญชี')}</small></div>
    {me.note === 'not_owner' && <div className="err">{t('This Google account is not the admin of Jimmy Archives.', 'บัญชี Google นี้ไม่ใช่ admin ของ Jimmy Archives')}</div>}
    {msg && <div className={msg.ok ? 'okmsg' : 'err'}>{msg.t}</div>}
    {!me.admin ? (
      <div className="scard"><div className="sact"><button className="btn" disabled={!!busy || !me.ready} onClick={() => run('in', adminSignIn)}>{busy === 'in' ? <Spin /> : <Icon name="signin" />}{t('Sign in with Google', 'เข้าสู่ระบบด้วย Google')}</button>
        <span className="mute" style={{ alignSelf: 'center' }}>{t('For the admin only. Reading lectures and joining a quiz need no sign-in.', 'สำหรับ admin เท่านั้น การอ่าน lecture และเล่น quiz ไม่ต้องเข้าสู่ระบบ')}</span></div></div>
    ) : (<>
      <div className="scard">
        <div className="srow"><span className="grow">{me.user?.displayName || 'Admin'}<small>{me.user?.email}</small></span><span className="sval">Admin</span></div>
        <div className="srow"><span className="grow">Google Drive<small>{drive.linked ? t('Linked for good · Jimmy-archives/public and /private', 'เชื่อมถาวรแล้ว · Jimmy-archives/public และ /private') : drive.ready ? t('Linked for 1 hour', 'เชื่อมแล้ว 1 ชั่วโมง') : t('Not linked', 'ยังไม่ได้เชื่อม')}</small></span>
          {drive.linked ? <button className="btn ghost sm" disabled={!!busy} onClick={() => run('un', () => unlinkDrive(), t('Drive unlinked', 'ยกเลิกการเชื่อม Drive แล้ว'))}>{busy === 'un' && <Spin />}{t('Unlink', 'ยกเลิก')}</button>
            : <button className="btn sm" disabled={!!busy || !drive.configured} onClick={() => run('ln', () => (drive.canLink ? linkDrive() : getToken().then(ensureRoots)), t('Google Drive linked', 'เชื่อม Google Drive แล้ว'))}>{busy === 'ln' ? <Spin /> : <Icon name="drive" />}{t('Link Drive', 'เชื่อม Drive')}</button>}</div>
        <div className="srow"><span className="grow">{t('Slides saved offline', 'สไลด์ที่เก็บไว้ใช้ offline')}<small>{off == null ? '' : `${off} ${t('file(s) on this device', 'ไฟล์ในเครื่องนี้')}`}</small></span>
          <button className="btn ghost sm" disabled={!off || !!busy} onClick={() => run('cl', async () => { await clearOffline(); setOff(0) }, t('Cleared', 'ล้างแล้ว'))}>{busy === 'cl' && <Spin />}{t('Clear', 'ล้าง')}</button></div>
      </div>
      {!drive.configured && <div className="warn" style={{ marginTop: 10 }}>{t('NEXT_PUBLIC_GOOGLE_CLIENT_ID is not set in Vercel yet (see README).', 'ยังไม่ได้ใส่ NEXT_PUBLIC_GOOGLE_CLIENT_ID ใน Vercel (ดู README)')}</div>}
      <div className="scard" style={{ marginTop: 14 }}><button className="srow" style={{ color: 'var(--red)' }} onClick={() => run('out', adminSignOut)} disabled={!!busy}>{busy === 'out' ? <Spin /> : <Icon name="signout" />}{t('Sign out', 'ออกจากระบบ')}</button></div>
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
        <div className="srow"><span className="grow">{t('Text size', 'ขนาดตัวอักษร')}</span><Seg value={s.size} label="Text size" items={[['s', t('Small', 'เล็ก')], ['m', t('Medium', 'กลาง')], ['l', t('Large', 'ใหญ่')]]} onPick={v => setSettings({ size: v })} /></div>
        <div className="srow"><span className="grow">{t('Seasonal theme', 'ธีมตามฤดูกาล')}</span>{s.seasonal ? <small className="sval">{now}</small> : null}
          <Tg on={s.seasonal} label="Seasonal theme" onClick={() => setSettings({ seasonal: !s.seasonal })} /></div>
      </div>
      <ThemeColour value={s.accent} onChange={v => setSettings({ accent: v })} />
      <Account />
    </div>
  )
}
