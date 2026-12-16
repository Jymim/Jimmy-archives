import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { serverT } from '@/lib/lang-server'

async function login(fd) {
  'use server'
  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword({ email: String(fd.get('email')).trim(), password: String(fd.get('password')) })
  if (error) redirect('/login?error=wrong')
  redirect('/admin')
}
export default async function Login({ searchParams }) {
  const t = await serverT(); const { error } = await searchParams
  return (
    <div style={{ maxWidth: 400 }}>
      <h2>{t('Admin sign in', 'เข้าสู่ระบบผู้ดูแล')}</h2>
      <p className="mute">{t('Use your Logbook admin account. Students do not need to sign in to read lectures.', 'ใช้บัญชี admin ของ Logbook นักศึกษาไม่ต้องเข้าสู่ระบบเพื่อดูบทเรียน')}</p>
      {error && <div className="err">{error === 'admin' ? t('Admin account required.', 'ต้องใช้บัญชี admin') : t('Wrong email or password.', 'อีเมลหรือรหัสผ่านไม่ถูกต้อง')}</div>}
      <form action={login} className="box">
        <input name="email" type="email" placeholder={t('Email', 'อีเมล')} required autoComplete="username" />
        <input name="password" type="password" placeholder={t('Password', 'รหัสผ่าน')} required autoComplete="current-password" />
        <button className="btn">{t('Sign in', 'เข้าสู่ระบบ')}</button>
      </form>
    </div>
  )
}
