import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './lib/auth-context'
import { ProtectedRoute } from './components/ProtectedRoute'
import { Login } from './pages/Login'
import { AppShell } from './layouts/AppShell'
import { Dashboard } from './pages/dashboard/Dashboard'
import { ChangePassword } from './pages/ChangePassword'
import { UserList } from './pages/users/UserList'
import { DepartmentList } from './pages/departments/DepartmentList'
import { PositionList } from './pages/positions/PositionList'
import { BranchList } from './pages/branches/BranchList'
import { RolePermissions } from './pages/roles/RolePermissions'
import { PolicyList } from './pages/policies/PolicyList'
import { PolicyForm } from './pages/policies/PolicyForm'
import { PolicyDetail } from './pages/policies/PolicyDetail'
import { FindingList } from './pages/findings/FindingList'
import { FindingForm } from './pages/findings/FindingForm'
import { FindingDetail } from './pages/findings/FindingDetail'

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <AppShell />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="change-password" element={<ChangePassword />} />
            <Route path="policies" element={<PolicyList />} />
            <Route path="policies/new" element={<PolicyForm />} />
            <Route path="policies/:id" element={<PolicyDetail />} />
            <Route path="policies/:id/edit" element={<PolicyForm />} />
            <Route path="findings" element={<FindingList />} />
            <Route path="findings/new" element={<FindingForm />} />
            <Route path="findings/:id" element={<FindingDetail />} />
            <Route path="users" element={<UserList />} />
            <Route path="departments" element={<DepartmentList />} />
            <Route path="positions" element={<PositionList />} />
            <Route path="branches" element={<BranchList />} />
            <Route path="roles" element={<RolePermissions />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
