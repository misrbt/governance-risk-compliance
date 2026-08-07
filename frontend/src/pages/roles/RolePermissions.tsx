import { useEffect, useState } from 'react'
import { Box, Button, Checkbox, Table, TableBody, TableCell, TableContainer, TableHead, TableRow } from '@mui/material'
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'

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

export function RolePermissions() {
  const [roles, setRoles] = useState<RoleRow[]>([])
  const [permissions, setPermissions] = useState<Permission[]>([])
  const [selected, setSelected] = useState<Record<number, Set<number>>>({})
  const [savingRoleId, setSavingRoleId] = useState<number | null>(null)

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

  async function save(roleId: number): Promise<void> {
    setSavingRoleId(roleId)
    try {
      await api.patch(`/api/roles/${roleId}/permissions`, {
        permissionIds: Array.from(selected[roleId] ?? []),
      })
      await load()
    } finally {
      setSavingRoleId(null)
    }
  }

  return (
    <div>
      <PageHeader title="Roles & Permissions" />
      <TableContainer sx={{ mb: 2 }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Permission</TableCell>
              {roles.map((role) => (
                <TableCell key={role.id} align="center">
                  {role.name}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {permissions.map((permission) => (
              <TableRow key={permission.id}>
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
      <Box sx={{ display: 'flex', gap: 1 }}>
        {roles.map((role) => (
          <Button
            key={role.id}
            size="small"
            variant="contained"
            disabled={savingRoleId === role.id}
            onClick={() => void save(role.id)}
          >
            Save {role.name}
          </Button>
        ))}
      </Box>
    </div>
  )
}
