import Play from './Play'
export default async function Page({ params }) { const { sid } = await params; return <div style={{ maxWidth: 560, margin: '0 auto', padding: '12px 0' }}><Play sid={sid} /></div> }
