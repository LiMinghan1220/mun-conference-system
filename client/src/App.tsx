import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import Layout from './components/layout/Layout'
import Login from './pages/Login'
import Register from './pages/Register'
import Homepage from './pages/Homepage'
import HomepageEditor from './pages/HomepageEditor'
import Dashboard from './pages/Dashboard'
import ConferenceList from './pages/ConferenceList'
import ConferenceDetail from './pages/ConferenceDetail'
import CommitteeDetail from './pages/CommitteeDetail'
import RegistrationList from './pages/RegistrationList'
import RegistrationDetail from './pages/RegistrationDetail'
import TestList from './pages/TestList'
import TestTake from './pages/TestTake'
import CountryAssignment from './pages/CountryAssignment'
import FileManagement from './pages/FileManagement'
import UserManagement from './pages/UserManagement'
import AnnouncementsPage from './pages/AnnouncementsPage'
import NotificationsPage from './pages/NotificationsPage'
import StatsPage from './pages/StatsPage'

function ProtectedRoute({ children, roles }: { children: React.ReactNode; roles?: string[] }) {
  const { user } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  if (roles && !roles.includes(user.role)) return <Navigate to="/dashboard" replace />
  return <>{children}</>
}

export default function App() {
  const { loading, user } = useAuth()

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600" />
      </div>
    )
  }

  return (
    <Routes>
      {/* Public routes */}
      <Route path="/" element={<Homepage />} />
      <Route path="/login" element={user ? <Navigate to="/dashboard" replace /> : <Login />} />
      <Route path="/register" element={user ? <Navigate to="/dashboard" replace /> : <Register />} />

      {/* Protected management routes */}
      <Route path="/dashboard" element={<ProtectedRoute><Layout /></ProtectedRoute>}>
        <Route index element={<Dashboard />} />
        <Route path="conferences" element={<ConferenceList />} />
        <Route path="conferences/:id" element={<ConferenceDetail />} />
        <Route path="committees/:id" element={<CommitteeDetail />} />
        <Route path="registrations" element={<RegistrationList />} />
        <Route path="registrations/:id" element={<RegistrationDetail />} />
        <Route path="tests" element={<TestList />} />
        <Route path="tests/:id/take" element={<TestTake />} />
        <Route path="assignments" element={<CountryAssignment />} />
        <Route path="files" element={<FileManagement />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="announcements" element={<AnnouncementsPage />} />
        <Route path="stats" element={<ProtectedRoute roles={['admin', 'secretariat']}><StatsPage /></ProtectedRoute>} />
        <Route path="users" element={<ProtectedRoute roles={['admin', 'secretariat']}><UserManagement /></ProtectedRoute>} />
        <Route path="homepage-editor" element={<ProtectedRoute roles={['admin']}><HomepageEditor /></ProtectedRoute>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
