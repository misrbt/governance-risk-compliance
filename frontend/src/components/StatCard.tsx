interface StatCardProps {
  value: number | string
  label: string
}

export function StatCard({ value, label }: StatCardProps) {
  return (
    <div className="grc-stat-card">
      <div className="grc-stat-card__value">{value}</div>
      <div className="grc-stat-card__label">{label}</div>
    </div>
  )
}
