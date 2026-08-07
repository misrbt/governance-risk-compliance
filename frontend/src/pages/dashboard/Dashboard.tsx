import { useEffect, useState } from 'react'
import { Grid } from '@mui/material'
import { PageHeader } from '../../components/PageHeader'
import { StatCard } from '../../components/StatCard'
import { ProgressCard } from '../../components/ProgressCard'
import { api } from '../../lib/api'
import { StaggerList } from '../../lib/motion/StaggerList'

interface DashboardStats {
  users: number
  branches: number
  roles: number
}

interface PlaceholderMetric {
  label: string
  percent: number
}

const PLACEHOLDER_METRICS: PlaceholderMetric[] = [
  { label: 'Compliance Rate', percent: 78 },
  { label: 'Findings Resolved', percent: 62 },
  { label: 'Policy Coverage', percent: 85 },
  { label: 'Branch Audit Progress', percent: 54 },
]

export function Dashboard() {
  const [stats, setStats] = useState<DashboardStats>({ users: 0, branches: 0, roles: 0 })

  useEffect(() => {
    async function loadStats(): Promise<void> {
      const [usersRes, branchesRes, rolesRes] = await Promise.allSettled([
        api.get('/api/users'),
        api.get('/api/branches'),
        api.get('/api/roles'),
      ])
      setStats({
        users: usersRes.status === 'fulfilled' ? usersRes.value.data.length : 0,
        branches: branchesRes.status === 'fulfilled' ? branchesRes.value.data.length : 0,
        roles: rolesRes.status === 'fulfilled' ? rolesRes.value.data.length : 0,
      })
    }
    void loadStats()
  }, [])

  return (
    <div>
      <PageHeader title="Dashboard" subtitle="Overview of your GRC system" />
      <Grid container spacing={2} sx={{ mb: 4 }}>
        <StaggerList>
          {PLACEHOLDER_METRICS.map((metric) => (
            <Grid key={metric.label} size={{ xs: 12, sm: 6, md: 3 }}>
              <ProgressCard label={metric.label} percent={metric.percent} />
            </Grid>
          ))}
        </StaggerList>
      </Grid>
      <Grid container spacing={2}>
        <StaggerList>
          <Grid size={{ xs: 12, sm: 4 }}>
            <StatCard value={stats.users} label="Total Users" />
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <StatCard value={stats.branches} label="Branches" />
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <StatCard value={stats.roles} label="Roles" />
          </Grid>
        </StaggerList>
      </Grid>
    </div>
  )
}
