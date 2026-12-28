'use client'
// Who is using the app. Only the owner (the first Google account that signed in, kept in config/owner) is admin.
// Exam managers (config/examAdmins, chosen by the owner) may stay signed in: `exam` is true, everything else treats them as visitors.
// Visitors never sign in with Google; quiz players get a hidden anonymous sign-in only when they join a game.
import { useSyncExternalStore } from 'react'
import { onAuthStateChanged, signInWithPopup, signOut, signInAnonymously } from 'firebase/auth'
import { doc, getDoc, setDoc } from 'firebase/firestore'
import { fb, googleProvider, firebaseReady } from './firebase'
import { startDrive } from './drive'

const HINT = 'ja_admin' // remembered on this device so the admin menu shows at once on the next visit
let state = { ready: false, user: null, admin: false, exam: false, hint: false, note: '' }
const subs = new Set()
const set = p => { state = { ...state, ...p }; subs.forEach(f => f()) }
let started = false

async function checkOwner(u) {
  const { db } = fb()
  const ref = doc(db, 'config', 'owner')
  let snap = await getDoc(ref)
  if (!snap.exists()) { await setDoc(ref, { uid: u.uid, email: u.email || '', at: Date.now() }); snap = await getDoc(ref) }
  return snap.data()?.uid === u.uid
}

// the rules let only the owner and listed managers read this document
async function checkExam() {
  try { return (await getDoc(doc(fb().db, 'config', 'examAdmins'))).exists() } catch { return false }
}

function start() {
  if (started || typeof window === 'undefined') return
  started = true
  try { if (localStorage.getItem(HINT) === '1') state = { ...state, hint: true } } catch {}
  if (!firebaseReady()) { set({ ready: true, admin: false }); return }
  onAuthStateChanged(fb().auth, async u => {
    const google = u && u.providerData.some(p => p.providerId === 'google.com')
    if (!google) {
      try { localStorage.removeItem(HINT) } catch {}
      set({ ready: true, user: u || null, admin: false, exam: false, hint: false }); startDrive(null); return
    }
    let admin = false
    try { admin = await checkOwner(u) } catch (e) { console.warn('owner check', e) }
    try { admin ? localStorage.setItem(HINT, '1') : localStorage.removeItem(HINT) } catch {}
    if (!admin && await checkExam()) { set({ ready: true, user: u, admin: false, exam: true, hint: false, note: '' }); startDrive(null); return }
    if (!admin) {
      set({ note: 'not_owner', hint: false })
      await signOut(fb().auth)
      return
    }
    set({ ready: true, user: u, admin: true, exam: true, hint: true, note: '' })
    startDrive(u)
  })
}
const snap = () => state
const server = { ready: false, user: null, admin: false, exam: false, hint: false, note: '' }
export function useMe() {
  start()
  return useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f) }, snap, () => server)
}
export const adminSignIn = () => { set({ note: '' }); return signInWithPopup(fb().auth, googleProvider()) }
export const adminSignOut = () => signOut(fb().auth)
// quiz players: a hidden account so each phone can send its own answers (no name or email asked)
export async function playerSignIn() {
  const { auth } = fb()
  if (auth.currentUser) return auth.currentUser
  return (await signInAnonymously(auth)).user
}

// still finding out whether this is the admin (only on a device where the admin signed in before)
export const waitingAdmin = me => !me.ready && me.hint
