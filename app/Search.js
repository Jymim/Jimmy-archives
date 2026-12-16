'use client'
export default function Search() {
  function filter(e) {
    const q = e.target.value.trim().toLowerCase()
    document.querySelectorAll('[data-search]').forEach(c => { c.style.display = !q || c.dataset.search.includes(q) ? '' : 'none' })
    document.querySelectorAll('[data-group]').forEach(g => { g.style.display = [...g.querySelectorAll('[data-search]')].some(c => c.style.display !== 'none') ? '' : 'none' })
  }
  return <input className="search" placeholder="Search lectures" onChange={filter} />
}
