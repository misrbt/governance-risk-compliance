export function getApiErrorMessage(err: unknown, fallback = 'Save failed'): string {
  return (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? fallback
}
