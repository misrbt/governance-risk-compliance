import { useEffect, useState } from 'react'
import { Box, Button, Card, Checkbox, Table, TableBody, TableCell, TableContainer, TableHead, TableRow } from '@mui/material'
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { useToast } from '../../lib/ToastContext'

interface Permission {
  id: number
  key: string
  description: string | null
}

interface RolePermissionRow {
  permission: Permission
}

interface RoleRow {
  id: number
  name: string
  rolePermissions: RolePermissionRow[]
}

const headerSx = {
  fontSize: '0.7rem',
  fontWeight: 700,
  color: 'text.secondary',
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
} as const

export function RolePermissions() {
  const { showSuccess } = useToast()
  const [roles, setRoles] = useState<RoleRow[]>([])
  const [permissions, setPermissions] = useState<Permission[]>([])
  const [selected, setSelected] = useState<Record<number, Set<number>>>({})
  const [saving, setSaving] = useState(false)

  async function load(): Promise<void> {
    const [rolesRes, permsRes] = await Promise.all([api.get('/api/roles'), api.get('/api/permissions')])
    const rolesData: RoleRow[] = rolesRes.data
    setRoles(rolesData)
    setPermissions(permsRes.data)
    const nextSelected: Record<number, Set<number>> = {}
    for (const role of rolesData) {
      nextSelected[role.id] = new Set(role.rolePermissions.map((rp) => rp.permission.id))
    }
    setSelected(nextSelected)
  }

  useEffect(() => {
    void load()
  }, [])

  function toggle(roleId: number, permissionId: number): void {
    setSelected((prev) => {
      const next = new Set(prev[roleId])
      if (next.has(permissionId)) {
        next.delete(permissionId)
      } else {
        next.add(permissionId)
      }
      return { ...prev, [roleId]: next }
    })
  }

  async function saveAll(): Promise<void> {
    setSaving(true)
    try {
      await Promise.all(
        roles.map((role) =>
          api.patch(`/api/roles/${role.id}/permissions`, {
            permissionIds: Array.from(selected[role.id] ?? []),
          }),
        ),
      )
      showSuccess('Permissions saved successfully')
      await load()
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <PageHeader title="Roles & Permissions" />
      <Card elevation={0} sx={{ borderRadius: 3, boxShadow: '0 1px 3px rgba(11, 31, 58, 0.08)', mb: 3 }}>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell sx={headerSx}>Permission</TableCell>
                {roles.map((role) => (
                  <TableCell key={role.id} align="center" sx={headerSx}>
                    {role.name}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {permissions.map((permission) => (
                <TableRow key={permission.id} hover>
                  <TableCell>{permission.key}</TableCell>
                  {roles.map((role) => (
                    <TableCell key={role.id} align="center">
                      <Checkbox
                        checked={selected[role.id]?.has(permission.id) ?? false}
                        onChange={() => toggle(role.id, permission.id)}
                      />
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>
      <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button variant="contained" disabled={saving} onClick={() => void saveAll()}>
          {saving ? 'Saving…' : 'Save Changes'}
        </Button>
      </Box>
    </div>
  )
}
