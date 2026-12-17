import { lazy, Suspense } from 'react';
import { BrowserRouter as Router, Navigate, Routes, Route } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Auth/Login';
import './App.css';

const ForgotPassword = lazy(() => import('./pages/Auth/ForgotPassword'));
const ChangePassword = lazy(() => import('./pages/Auth/ChangePassword'));
const AdminDashboard = lazy(() => import('./pages/Admin/AdminDashboard'));
const ChairDashboard = lazy(() => import('./pages/Chair/ChairDashboard'));
const MemberDashboard = lazy(() => import('./pages/Member/MemberDashboard'));
const Portal = lazy(()=>import('./portal/Student'));
const StudentPortal = import.meta.env.DEV && import.meta.env.VITE_PILOT === 'true'
  ? lazy(() => import('./pages/StudentPortal'))
  : null;

function App() {
  return (
    <Router>
      <div className="App">
        <Suspense fallback={<p className="route-loading" role="status">Sayfa yükleniyor…</p>}>
          <Routes>
            <Route path="/ogrenci" element={<Portal />} />
            {StudentPortal && <Route path="/pilot" element={<StudentPortal />} />}
            <Route path="/" element={<Login />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/change-password" element={<ProtectedRoute passwordChange><ChangePassword /></ProtectedRoute>} />
            <Route path="/dashboard" element={<ProtectedRoute requiredRole="General Admin"><AdminDashboard /></ProtectedRoute>} />
            <Route path="/chair-dashboard" element={<ProtectedRoute requiredRole="Commission Chair"><ChairDashboard /></ProtectedRoute>} />
            <Route path="/member-dashboard" element={<ProtectedRoute requiredRole="Commission Member"><MemberDashboard /></ProtectedRoute>} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </div>
    </Router>
  );
}

export default App;
