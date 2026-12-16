import './globals.css'
import Shell from '@/components/Shell'
import { LangProvider } from '@/components/Lang'
import { serverLang } from '@/lib/lang-server'
export const metadata = { title: 'Jimmy Archives', description: 'Pursuing surgical & educational excellence', icons: { icon: '/icon-192.png', apple: '/apple-touch-icon.png' } }
export const viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', colorScheme: 'light dark' }
// Apply the saved mode, colour and text size before the page draws (no flash).
const boot = `(function(){try{var s=JSON.parse(localStorage.getItem('ja_settings')||'{}');var r=document.documentElement;if(s.mode&&s.mode!=='auto')r.dataset.theme=s.mode;if(s.accent)r.style.setProperty('--th',s.accent);if(s.size)r.dataset.size=s.size}catch(e){}})()`
export default async function Root({ children }) {
  const lang = await serverLang()
  return (
    <html lang={lang} suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" /><link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Thai:wght@400;500;600;700&display=swap" rel="stylesheet" />
        <script dangerouslySetInnerHTML={{ __html: boot }} />
      </head>
      <body><LangProvider lang={lang}><Shell>{children}</Shell></LangProvider></body>
    </html>
  )
}
