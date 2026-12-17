'use client'
import { initializeApp, getApps } from 'firebase/app'
import { getAuth, GoogleAuthProvider } from 'firebase/auth'
import { initializeFirestore, getFirestore, persistentLocalCache, persistentMultipleTabManager, memoryLocalCache } from 'firebase/firestore'

const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
}
export const firebaseReady = () => !!config.apiKey && !!config.projectId

let cached = null
// Browser only. On the admin's device Firestore keeps a copy, so pages open fast and lists still show without internet.
// Students' phones keep nothing: with a saved copy shared between tabs, only one tab talks to the server, and when the
// phone puts that tab to sleep (an older QR tab, the worksheet tab) the quiz tab stops getting the next question.
export function fb() {
  if (!cached) {
    const app = getApps()[0] || initializeApp(config)
    let admin = false
    try { admin = localStorage.getItem('ja_admin') === '1' } catch {}
    let db
    try {
      db = initializeFirestore(app, admin
        ? { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) }
        : { localCache: memoryLocalCache(), experimentalAutoDetectLongPolling: true })
    } catch { db = getFirestore(app) }
    cached = { app, auth: getAuth(app), db }
  }
  return cached
}
export function googleProvider() {
  const p = new GoogleAuthProvider()
  p.setCustomParameters({ prompt: 'select_account' })
  return p
}
