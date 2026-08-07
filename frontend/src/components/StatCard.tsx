import { Card, CardContent, Typography } from '@mui/material'
import { useCountUp } from '../lib/motion/useCountUp'

interface StatCardProps {
  value: number | string
  label: string
}

export function StatCard({ value, label }: StatCardProps) {
  const animated = useCountUp(typeof value === 'number' ? value : 0)
  const display = typeof value === 'number' ? animated : value

  return (
    <Card>
      <CardContent>
        <Typography variant="h4" component="div" sx={{ fontWeight: 700 }}>
          {display}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {label}
        </Typography>
      </CardContent>
    </Card>
  )
}
