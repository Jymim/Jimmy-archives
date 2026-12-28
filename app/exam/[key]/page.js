import Submit from '@/components/exam/Submit'
import '../exam.css'
export const metadata = { title: 'ส่งข้อสอบ', robots: { index: false, follow: false } }
export default async function Page({ params }) { return <Submit k={(await params).key} /> }
