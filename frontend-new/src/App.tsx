import { BrowserRouter as Router, Navigate, Routes, Route } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Auth/Login';
import ForgotPassword from './pages/Auth/ForgotPassword';
import ChangePassword from './pages/Auth/ChangePassword';
import AdminDashboard from './pages/Admin/AdminDashboard';
import ChairDashboard from './pages/Chair/ChairDashboard';
import MemberDashboard from './pages/Member/MemberDashboard';
import './App.css';
import { lazy, Suspense } from 'react';

const Timetable = lazy(() => import('./obs/Timetable'));

function App() {
  return (
    <Router>
      <div className="App">
        <Routes>
          <Route path="/ders-programi" element={<Suspense fallback={<p>Yükleniyor…</p>}><Timetable /></Suspense>} />
          <Route path="/" element={<Login />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/change-password" element={<ProtectedRoute passwordChange><ChangePassword /></ProtectedRoute>} />
          <Route path="/dashboard" element={<ProtectedRoute requiredRole="General Admin"><AdminDashboard /></ProtectedRoute>} />
          <Route path="/chair-dashboard" element={<ProtectedRoute requiredRole="Commission Chair"><ChairDashboard /></ProtectedRoute>} />
          <Route path="/member-dashboard" element={<ProtectedRoute requiredRole="Commission Member"><MemberDashboard /></ProtectedRoute>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </Router>
  );
}

export default App;
