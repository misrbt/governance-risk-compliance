import { TableCell, TableSortLabel, type SxProps, type Theme } from '@mui/material'

interface SortableTableCellProps {
  label: string
  sortKey: string
  activeSortKey: string | null
  direction: 'asc' | 'desc'
  onSort: (key: string) => void
  sx?: SxProps<Theme>
}

export function SortableTableCell({ label, sortKey, activeSortKey, direction, onSort, sx }: SortableTableCellProps) {
  return (
    <TableCell sx={sx}>
      <TableSortLabel active={activeSortKey === sortKey} direction={activeSortKey === sortKey ? direction : 'asc'} onClick={() => onSort(sortKey)}>
        {label}
      </TableSortLabel>
    </TableCell>
  )
}
