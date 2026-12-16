import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { serverT } from '@/lib/lang-server'
import { Submit } from '@/components/Spin'

async function login(fd) {
  'use server'
  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword({ email: String(fd.get('email')).trim(), password: String(fd.get('password')) })
  if (error) redirect('/login?error=wrong')
  redirect('/')
}
export default async function Login({ searchParams }) {
  const t = await serverT(); const { error } = await searchParams
  return (
    <div style={{ maxWidth: 400 }}>
      <h2>{t('Sign in', 'เข้าสู่ระบบ')}</h2>
      <p className="mute">{t('Use your Surgical Logbook account. Sign-in is optional for public lectures and quizzes.', 'ใช้บัญชี Surgical Logbook การเข้าสู่ระบบไม่บังคับสำหรับบทเรียนสาธารณะและควิซ')}</p>
      {error && <div className="err">{error === 'admin' ? t('Admin account required.', 'ต้องใช้บัญชี admin') : t('Wrong email or password.', 'อีเมลหรือรหัสผ่านไม่ถูกต้อง')}</div>}
      <form action={login} className="box">
        <input name="email" type="email" placeholder={t('Email', 'อีเมล')} required autoComplete="username" />
        <input name="password" type="password" placeholder={t('Password', 'รหัสผ่าน')} required autoComplete="current-password" />
        <Submit className="btn">{t('Sign in', 'เข้าสู่ระบบ')}</Submit>
      </form>
    </div>
  )
}
