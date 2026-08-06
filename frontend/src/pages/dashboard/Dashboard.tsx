import { useEffect, useState } from 'react'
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
  color: string
}

const PLACEHOLDER_METRICS: PlaceholderMetric[] = [
  { label: 'Compliance Rate', percent: 78, color: '#d4af37' },
  { label: 'Findings Resolved', percent: 62, color: '#0b1f3a' },
  { label: 'Policy Coverage', percent: 85, color: '#d4af37' },
  { label: 'Branch Audit Progress', percent: 54, color: '#0b1f3a' },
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
      <div className="grc-progress-grid mb-4">
        <StaggerList>
          {PLACEHOLDER_METRICS.map((metric) => (
            <ProgressCard key={metric.label} label={metric.label} percent={metric.percent} color={metric.color} />
          ))}
        </StaggerList>
      </div>
      <div className="grc-stat-grid">
        <StaggerList>
          <StatCard value={stats.users} label="Total Users" />
          <StatCard value={stats.branches} label="Branches" />
          <StatCard value={stats.roles} label="Roles" />
        </StaggerList>
      </div>
    </div>
  )
}
