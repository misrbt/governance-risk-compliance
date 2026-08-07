import { Box, Card, CardContent, LinearProgress, Typography } from '@mui/material'
import { useCountUp } from '../lib/motion/useCountUp'

interface ProgressCardProps {
  label: string
  percent: number
  color?: string
}

export function ProgressCard({ label, percent, color }: ProgressCardProps) {
  const clamped = Math.min(100, Math.max(0, percent))
  const animated = useCountUp(clamped)

  return (
    <Card>
      <CardContent>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            {label}
          </Typography>
          <Typography variant="body2" sx={{ fontWeight: 700 }}>
            {animated}%
          </Typography>
        </Box>
        <LinearProgress
          variant="determinate"
          value={clamped}
          sx={color ? { '& .MuiLinearProgress-bar': { backgroundColor: color } } : undefined}
        />
      </CardContent>
    </Card>
  )
}
