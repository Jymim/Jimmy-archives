import Top from '@/components/Top'
import JoinForm from './JoinForm'
export default async function Join({ searchParams }) {
  const { pin } = await searchParams
  return (<><Top /><div className="wrap" style={{ maxWidth: 420 }}><h2>Join a live quiz</h2><JoinForm pin={pin || ''} /></div></>)
}
