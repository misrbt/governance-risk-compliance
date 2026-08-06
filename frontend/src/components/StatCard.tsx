import { useCountUp } from '../lib/motion/useCountUp'

interface StatCardProps {
  value: number | string
  label: string
}

export function StatCard({ value, label }: StatCardProps) {
  const animated = useCountUp(typeof value === 'number' ? value : 0)
  const display = typeof value === 'number' ? animated : value

  return (
    <div className="grc-stat-card">
      <div className="grc-stat-card__value">{display}</div>
      <div className="grc-stat-card__label">{label}</div>
    </div>
  )
}
