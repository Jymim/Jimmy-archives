import { Cat } from './exam/ui'
// Page title with one of the three cats sitting on the first card below it.
export default function PageHead({ title, sub, cat, w = 150 }) {
  return <div className="phead"><div><h1>{title}</h1>{sub ? <p>{sub}</p> : null}</div>{cat && <Cat n={cat} w={w} />}</div>
}
