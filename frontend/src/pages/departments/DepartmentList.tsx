import { useEffect, useState } from 'react'
import CloseIcon from '@mui/icons-material/Close'
import SearchOutlinedIcon from '@mui/icons-material/SearchOutlined'
import {
  Alert,
  Button,
  Card,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  InputAdornment,
  MenuItem,
  Paper,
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
import { useToast } from '../../lib/ToastContext'

interface DepartmentRow {
  id: number
  name: string
  status: 'ACTIVE' | 'INACTIVE'
}

const CHIP_STYLE: Record<'ACTIVE' | 'INACTIVE', { bgcolor: string; color: string }> = {
  ACTIVE: { bgcolor: '#e8f5ee', color: '#1e7d4e' },
  INACTIVE: { bgcolor: '#eef0f4', color: '#6b7280' },
}

const headerSx = {
  fontSize: '0.7rem',
  fontWeight: 700,
  color: 'text.secondary',
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
} as const

export function DepartmentList() {
  const { showSuccess } = useToast()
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
        showSuccess('Department updated successfully')
      } else {
        await api.post('/api/departments', { name })
        showSuccess('Department created successfully')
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
    showSuccess(nextStatus === 'ACTIVE' ? 'Department activated' : 'Department deactivated')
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

      <Paper
        elevation={0}
        sx={{
          display: 'flex',
          gap: 2,
          mb: 3,
          p: 2,
          flexWrap: 'wrap',
          alignItems: 'center',
          borderRadius: 3,
          boxShadow: '0 1px 3px rgba(11, 31, 58, 0.08)',
        }}
      >
        <TextField
          sx={{ minWidth: 220 }}
          label="Search"
          placeholder="Name"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchOutlinedIcon fontSize="small" sx={{ color: 'text.secondary' }} />
                </InputAdornment>
              ),
            },
          }}
        />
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
      </Paper>

      <Card elevation={0} sx={{ borderRadius: 3, boxShadow: '0 1px 3px rgba(11, 31, 58, 0.08)' }}>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <SortableTableCell label="Name" sortKey="name" activeSortKey={sortKey} direction={sortDirection} onSort={handleSort} sx={headerSx} />
                <SortableTableCell label="Status" sortKey="status" activeSortKey={sortKey} direction={sortDirection} onSort={handleSort} sx={headerSx} />
                <TableCell sx={headerSx}></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {pagedRows.map((department) => (
                <TableRow key={department.id} hover>
                  <TableCell>{department.name}</TableCell>
                  <TableCell>
                    <Chip label={department.status} size="small" sx={{ fontWeight: 700, ...CHIP_STYLE[department.status] }} />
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
                  <TableCell colSpan={3} align="center" sx={{ py: 4 }}>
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
      </Card>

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
