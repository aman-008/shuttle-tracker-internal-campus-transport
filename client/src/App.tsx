import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom'
import LandingPage from './pages/LandingPage'
import { AuthForm } from '@/components/auth-form'
import { Workspace } from '@/components/workspace'

function WorkspaceRoute() {
  const params = useParams()
  const { pathname } = useLocation()
  const root = pathname.startsWith('/admin') ? 'admin' : 'dashboard'
  const path = [root, ...(params['*'] ?? '').split('/').filter(Boolean)]

  return <Workspace path={path} />
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<AuthForm key="login" mode="login" />} />
        <Route path="/register" element={<AuthForm key="register" mode="register" />} />
        <Route path="/dashboard/*" element={<WorkspaceRoute />} />
        <Route path="/admin/*" element={<WorkspaceRoute />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
