import JoinForm from './JoinForm'
import { serverT } from '@/lib/lang-server'
export default async function Join({ searchParams }) {
  const t = await serverT(); const { pin } = await searchParams
  return (<div style={{ maxWidth: 440, margin: '0 auto' }}><h2>{t('Join a live quiz', 'เข้าร่วมควิซสด')}</h2><JoinForm pin={pin || ''} /></div>)
}
