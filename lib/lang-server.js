import { cookies } from 'next/headers'
import { mk } from './tr'
// The chosen language is kept in a cookie so server pages and client pages agree. Thai by default.
export async function serverLang() { return (await cookies()).get('ja_lang')?.value === 'en' ? 'en' : 'th' }
export async function serverT() { return mk(await serverLang()) }
