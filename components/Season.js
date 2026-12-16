'use client'
import { SEASON, seasonPattern } from '@/lib/season'
export function SeasonBg({ id }) {
  if (!id || !SEASON[id]) return null
  return <svg className="seasonbg" aria-hidden="true" dangerouslySetInnerHTML={{ __html: seasonPattern(id) }} />
}
export function SeasonIll({ id }) {
  if (!id || !SEASON[id]) return null
  return <svg className="sill" viewBox="0 0 64 64" role="img" aria-label={SEASON[id].name} dangerouslySetInnerHTML={{ __html: SEASON[id].ill }} />
}
