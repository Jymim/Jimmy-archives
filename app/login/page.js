import { redirect } from 'next/navigation'
import Top from '@/components/Top'
import { createClient } from '@/lib/supabase/server'

async function login(fd) {
  'use server'
  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword({ email: String(fd.get('email')).trim(), password: String(fd.get('password')) })
  if (error) redirect('/login?error=' + encodeURIComponent('Wrong email or password.'))
  redirect('/admin')
}
export default async function Login({ searchParams }) {
  const { error } = await searchParams
  return (
    <>
      <Top />
      <div className="wrap" style={{ maxWidth: 380 }}>
        <h2>Admin sign in</h2>
        <p className="mute">Use your Logbook admin account. Students do not need to sign in to read lectures.</p>
        {error && <div className="err">{error}</div>}
        <form action={login} className="box">
          <input name="email" type="email" placeholder="Email" required autoComplete="username" />
          <input name="password" type="password" placeholder="Password" required autoComplete="current-password" />
          <button className="btn">Sign in</button>
        </form>
      </div>
    </>
  )
}
