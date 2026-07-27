interface ProgressCardProps {
  label: string
  percent: number
  color?: string
}

export function ProgressCard({ label, percent, color = '#0b1f3a' }: ProgressCardProps) {
  const clamped = Math.min(100, Math.max(0, percent))
  return (
    <div className="grc-progress-card">
      <div className="d-flex justify-content-between mb-2">
        <span className="grc-progress-card__label">{label}</span>
        <span className="grc-progress-card__percent">{clamped}%</span>
      </div>
      <div className="grc-progress-card__track">
        <div className="grc-progress-card__fill" style={{ width: `${clamped}%`, backgroundColor: color }} />
      </div>
    </div>
  )
}
