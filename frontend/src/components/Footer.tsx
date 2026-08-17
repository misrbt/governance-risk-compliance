import { Typography } from '@mui/material'

interface FooterCreditProps {
  color?: string
}

export function FooterCredit({ color = 'text.secondary' }: FooterCreditProps) {
  return (
    <Typography
      sx={{
        fontSize: '0.7rem',
        color,
        opacity: 0.75,
      }}
    >
      Designed &amp; developed by{' '}
      <Typography
        component="a"
        href="https://augustin-maps.com"
        target="_blank"
        rel="noopener noreferrer"
        sx={{
          fontSize: 'inherit',
          color: 'inherit',
          textDecoration: 'none',
          '&:hover': { textDecoration: 'underline' },
        }}
      >
        augustin-maps.com
      </Typography>
    </Typography>
  )
}
