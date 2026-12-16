import Top from '@/components/Top'
import Play from './Play'
export default async function Page({ params }) { const { sid } = await params; return (<><Top /><Play sid={sid} /></>) }
