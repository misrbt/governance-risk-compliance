import { useEffect, useState } from 'react'
import CloseIcon from '@mui/icons-material/Close'
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import { PageHeader } from '../../components/PageHeader'
import { SortableTableCell } from '../../components/SortableTableCell'
import { api } from '../../lib/api'
import { getApiErrorMessage } from '../../lib/getApiErrorMessage'
import { compareStrings, useDataTable } from '../../lib/useDataTable'

interface DepartmentRow {
  id: number
  name: string
  status: 'ACTIVE' | 'INACTIVE'
}

export function DepartmentList() {
  const [departments, setDepartments] = useState<DepartmentRow[]>([])
  const [show, setShow] = useState(false)
  const [editing, setEditing] = useState<DepartmentRow | null>(null)
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL')

  async function load(): Promise<void> {
    const { data } = await api.get('/api/departments')
    setDepartments(data)
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-mount; setState happens after an await inside load(), not synchronously in the effect body.
    void load()
  }, [])

  function openCreate(): void {
    setEditing(null)
    setName('')
    setError(null)
    setShow(true)
  }

  function openEdit(department: DepartmentRow): void {
    setEditing(department)
    setName(department.name)
    setError(null)
    setShow(true)
  }

  async function handleSubmit(): Promise<void> {
    setError(null)
    try {
      if (editing) {
        await api.patch(`/api/departments/${editing.id}`, { name })
      } else {
        await api.post('/api/departments', { name })
      }
      setShow(false)
      await load()
    } catch (err: unknown) {
      setError(getApiErrorMessage(err))
    }
  }

  async function toggleStatus(department: DepartmentRow): Promise<void> {
    const nextStatus = department.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'
    await api.patch(`/api/departments/${department.id}`, { status: nextStatus })
    await load()
  }

  const filterFn = (department: DepartmentRow): boolean => {
    if (statusFilter !== 'ALL' && department.status !== statusFilter) return false
    return true
  }

  const sortComparators: Record<string, (a: DepartmentRow, b: DepartmentRow) => number> = {
    name: (a, b) => compareStrings(a.name, b.name),
    status: (a, b) => compareStrings(a.status, b.status),
  }

  const {
    search,
    setSearch,
    sortKey,
    sortDirection,
    handleSort,
    page,
    rowsPerPage,
    handlePageChange,
    handleRowsPerPageChange,
    resetPage,
    pagedRows,
    filteredCount,
  } = useDataTable(departments, filterFn, sortComparators, {
    searchFields: (department) => [department.name],
  })

  return (
    <div>
      <PageHeader
        title="Departments"
        action={
          <Button variant="contained" onClick={openCreate}>
            Add Department
          </Button>
        }
      />

      <Box sx={{ display: 'flex', gap: 2, mb: 3, flexWrap: 'wrap', alignItems: 'center' }}>
        <TextField sx={{ minWidth: 220 }} label="Search" placeholder="Name" value={search} onChange={(e) => setSearch(e.target.value)} />
        <TextField
          select
          label="Status"
          sx={{ minWidth: 160 }}
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as 'ALL' | 'ACTIVE' | 'INACTIVE')
            resetPage()
          }}
        >
          <MenuItem value="ALL">All statuses</MenuItem>
          <MenuItem value="ACTIVE">Active</MenuItem>
          <MenuItem value="INACTIVE">Inactive</MenuItem>
        </TextField>
      </Box>

      <TableContainer>
        <Table>
          <TableHead>
            <TableRow>
              <SortableTableCell label="Name" sortKey="name" activeSortKey={sortKey} direction={sortDirection} onSort={handleSort} />
              <SortableTableCell label="Status" sortKey="status" activeSortKey={sortKey} direction={sortDirection} onSort={handleSort} />
              <TableCell></TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {pagedRows.map((department) => (
              <TableRow key={department.id} hover>
                <TableCell>{department.name}</TableCell>
                <TableCell>
                  <Chip
                    label={department.status}
                    color={department.status === 'ACTIVE' ? 'success' : 'default'}
                    size="small"
                  />
                </TableCell>
                <TableCell>
                  <Button size="small" variant="outlined" sx={{ mr: 1 }} onClick={() => openEdit(department)}>
                    Edit
                  </Button>
                  <Button size="small" variant="outlined" color="error" onClick={() => void toggleStatus(department)}>
                    {department.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {filteredCount === 0 && (
              <TableRow>
                <TableCell colSpan={3} align="center">
                  <Typography color="text.secondary">No departments match the current filters.</Typography>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
      <TablePagination
        component="div"
        count={filteredCount}
        page={page}
        onPageChange={(_e, newPage) => handlePageChange(newPage)}
        rowsPerPage={rowsPerPage}
        onRowsPerPageChange={(e) => handleRowsPerPageChange(Number(e.target.value))}
        rowsPerPageOptions={[10, 25, 50]}
      />

      <Dialog open={show} onClose={() => setShow(false)} fullWidth maxWidth="sm">
        <DialogTitle>
          {editing ? 'Edit Department' : 'Add Department'}
          <IconButton aria-label="close" onClick={() => setShow(false)} sx={{ position: 'absolute', right: 8, top: 8 }}>
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          <TextField fullWidth sx={{ mt: 1 }} label="Name" value={name} onChange={(e) => setName(e.target.value)} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setShow(false)}>Cancel</Button>
          <Button variant="contained" onClick={() => void handleSubmit()}>
            Save
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  )
}
