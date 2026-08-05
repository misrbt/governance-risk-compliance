import { useEffect, useState } from 'react'
import { MDBBtn, MDBCheckbox, MDBTable, MDBTableBody, MDBTableHead } from 'mdb-react-ui-kit'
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
      <MDBTable bordered responsive>
        <MDBTableHead>
          <tr>
            <th>Permission</th>
            {roles.map((role) => (
              <th key={role.id} className="text-center">
                {role.name}
              </th>
            ))}
          </tr>
        </MDBTableHead>
        <MDBTableBody>
          {permissions.map((permission) => (
            <tr key={permission.id}>
              <td>{permission.key}</td>
              {roles.map((role) => (
                <td key={role.id} className="text-center">
                  <MDBCheckbox
                    checked={selected[role.id]?.has(permission.id) ?? false}
                    onChange={() => toggle(role.id, permission.id)}
                  />
                </td>
              ))}
            </tr>
          ))}
        </MDBTableBody>
      </MDBTable>
      <div className="d-flex gap-2">
        {roles.map((role) => (
          <MDBBtn key={role.id} size="sm" disabled={savingRoleId === role.id} onClick={() => void save(role.id)}>
            Save {role.name}
          </MDBBtn>
        ))}
      </div>
    </div>
  )
}
