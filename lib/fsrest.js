// Firestore over plain web requests (its REST address), for the server and for phones whose live connection has stalled.
const PROJECT = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID
const API_KEY = process.env.NEXT_PUBLIC_FIREBASE_API_KEY
const DOCS = `projects/${PROJECT}/databases/(default)/documents`
const BASE = `https://firestore.googleapis.com/v1/`

const obj = f => Object.fromEntries(Object.entries(f || {}).map(([k, x]) => [k, val(x)]))
const val = x => x == null ? null : 'stringValue' in x ? x.stringValue : 'booleanValue' in x ? x.booleanValue : 'integerValue' in x ? Number(x.integerValue)
  : 'doubleValue' in x ? x.doubleValue : 'timestampValue' in x ? Date.parse(x.timestampValue)
    : 'arrayValue' in x ? (x.arrayValue.values || []).map(val) : 'mapValue' in x ? obj(x.mapValue.fields) : null
const auth = token => (token ? { Authorization: `Bearer ${token}` } : {})

// one document as a plain object (times become milliseconds), null when it does not exist; throws when it cannot be read
export async function restGet(path, { token, timeout = 8000 } = {}) {
  const r = await fetch(`${BASE}${DOCS}/${path}?key=${API_KEY}`, { cache: 'no-store', headers: auth(token), signal: AbortSignal.timeout(timeout) })
  if (r.status === 404) return null
  if (!r.ok) throw new Error(`Firestore ${r.status}`)
  return obj((await r.json()).fields)
}
// a player's answer; "at" is set by the server's clock. Already saved counts as sent.
export async function restAnswer(gid, uid, qi, a, token) {
  const r = await fetch(`${BASE}${DOCS}:commit?key=${API_KEY}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...auth(token) }, signal: AbortSignal.timeout(8000),
    body: JSON.stringify({ writes: [{
      update: { name: `${DOCS}/games/${gid}/answers/${uid}_${qi}`, fields: { pid: { stringValue: uid }, qi: { integerValue: String(qi) }, a: { integerValue: String(a) } } },
      updateTransforms: [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }], currentDocument: { exists: false },
    }] }),
  })
  if (!r.ok && r.status !== 409) throw new Error(`Firestore ${r.status}`)
}
