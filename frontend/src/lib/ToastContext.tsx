import { createContext, useContext, useState, type ReactNode } from 'react'
import { Alert, Snackbar } from '@mui/material'

interface ToastContextValue {
  showSuccess: (message: string) => void
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const [message, setMessage] = useState('')

  function showSuccess(nextMessage: string): void {
    setMessage(nextMessage)
    setOpen(true)
  }

  function handleClose(): void {
    setOpen(false)
  }

  return (
    <ToastContext.Provider value={{ showSuccess }}>
      {children}
      <Snackbar
        open={open}
        autoHideDuration={4000}
        onClose={(_event, reason) => {
          if (reason === 'clickaway') return
          handleClose()
        }}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        sx={{ bottom: { xs: 80, sm: 88 } }}
      >
        <Alert
          severity="success"
          onClose={handleClose}
          sx={{ width: '100%', alignItems: 'center', boxShadow: '0 4px 16px rgba(11, 31, 58, 0.16)' }}
        >
          {message}
        </Alert>
      </Snackbar>
    </ToastContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components -- useToast is consumed by many components via this same file; splitting it out would require updating every import path for a purely cosmetic dev-experience rule.
export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext)
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider')
  }
  return ctx
}
