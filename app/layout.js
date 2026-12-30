import './globals.css'
import './look.css'
import Shell from '@/components/Shell'
import { LangProvider } from '@/components/Lang'
import { serverLang } from '@/lib/lang-server'
export const metadata = { title: 'Jimmy Archives', description: 'Pursuing surgical & educational excellence', icons: { icon: '/icon-192.png', apple: '/apple-touch-icon.png' } }
export const viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', colorScheme: 'light' }
// Light mode only. Apply the saved colour, text size and the cream look (every page but the exam pages, which have their own) before the page draws (no flash).
const boot = `(function(){try{var s=JSON.parse(localStorage.getItem('ja_settings')||'{}');var r=document.documentElement;if(s.accent)r.style.setProperty('--th',s.accent);if(s.size)r.dataset.size=s.size}catch(e){}if(!/^\\/exam(\\/|$)/.test(location.pathname))document.documentElement.dataset.look='1'})()`
export default async function Root({ children }) {
  const lang = await serverLang()
  return (
    <html lang={lang} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: boot }} />
      </head>
      <body><LangProvider lang={lang}><Shell>{children}</Shell></LangProvider></body>
    </html>
  )
}
