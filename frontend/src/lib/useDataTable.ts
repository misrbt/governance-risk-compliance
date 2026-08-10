import { useMemo, useState } from 'react'

export function compareStrings(a: string, b: string): number {
  return a.localeCompare(b)
}

export function compareNumbers(a: number, b: number): number {
  return a - b
}

export function compareDates(a: string | null, b: string | null): number {
  return new Date(a ?? 0).getTime() - new Date(b ?? 0).getTime()
}

export interface UseDataTableOptions<T> {
  searchFields?: (row: T) => string[]
  initialSort?: { key: string; direction: 'asc' | 'desc' }
  initialRowsPerPage?: number
}

export interface UseDataTableResult<T> {
  search: string
  setSearch: (value: string) => void
  sortKey: string | null
  sortDirection: 'asc' | 'desc'
  handleSort: (key: string) => void
  page: number
  rowsPerPage: number
  handlePageChange: (page: number) => void
  handleRowsPerPageChange: (rowsPerPage: number) => void
  resetPage: () => void
  pagedRows: T[]
  filteredCount: number
}

export function useDataTable<T>(
  rows: T[],
  filterFn: (row: T) => boolean,
  sortComparators: Record<string, (a: T, b: T) => number>,
  options?: UseDataTableOptions<T>,
): UseDataTableResult<T> {
  const [search, setSearchState] = useState('')
  const [sortKey, setSortKey] = useState<string | null>(options?.initialSort?.key ?? null)
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>(options?.initialSort?.direction ?? 'asc')
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(options?.initialRowsPerPage ?? 10)

  function resetPage(): void {
    setPage(0)
  }

  function setSearch(value: string): void {
    setSearchState(value)
    resetPage()
  }

  function handleSort(key: string): void {
    if (sortKey === key) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortKey(key)
      setSortDirection('asc')
    }
    resetPage()
  }

  function handlePageChange(nextPage: number): void {
    setPage(nextPage)
  }

  function handleRowsPerPageChange(nextRowsPerPage: number): void {
    setRowsPerPage(nextRowsPerPage)
    resetPage()
  }

  const filteredSorted = useMemo(() => {
    const term = search.trim().toLowerCase()
    const result = rows.filter((row) => {
      if (!filterFn(row)) return false
      if (term && options?.searchFields) {
        return options.searchFields(row).some((field) => field.toLowerCase().includes(term))
      }
      return true
    })

    if (sortKey && sortComparators[sortKey]) {
      const comparator = sortComparators[sortKey]
      result.sort((a, b) => (sortDirection === 'asc' ? comparator(a, b) : comparator(b, a)))
    }

    return result
  }, [rows, search, sortKey, sortDirection, filterFn, sortComparators, options])

  const pagedRows = useMemo(
    () => filteredSorted.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage),
    [filteredSorted, page, rowsPerPage],
  )

  return {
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
    filteredCount: filteredSorted.length,
  }
}
