import Icon from './Icon'
import { visOf } from '@/lib/viewer'
// Shows who can open a lecture. Server or client safe (no hooks).
export default function VisBadge({ l, t }) {
  const v = visOf(l)
  if (v === 'public') return <span className="vis public"><Icon name="globe" />{t('Public', 'ทุกคน')}</span>
  if (v === 'years') return <span className="vis years"><Icon name="users" />{t('Year', 'ปี')} {[...(l.years || [])].sort().map(y => (y === 7 ? 'Intern' : y)).join(', ')}</span>
  return <span className="vis"><Icon name="lock" />Private</span>
}
