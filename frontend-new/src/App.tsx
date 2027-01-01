import { lazy, Suspense } from 'react';
import { BrowserRouter as Router, Navigate, Routes, Route, useLocation } from 'react-router-dom';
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

// Staff pages live under /personel and student pages under /ogrenci. Old links keep working.
const redirects = {
  '/': '/personel',
  '/giris': '/personel',
  '/sifremi-unuttum': '/personel/sifremi-unuttum',
  '/sifre-degistir': '/personel/sifre-degistir',
  '/yonetim': '/personel/yonetim',
  '/komisyon/baskan': '/personel/baskan',
  '/komisyon/uye': '/personel/uye',
  '/forgot-password': '/personel/sifremi-unuttum',
  '/change-password': '/personel/sifre-degistir',
  '/dashboard': '/personel/yonetim',
  '/chair-dashboard': '/personel/baskan',
  '/member-dashboard': '/personel/uye',
};

function LegacyRedirect({ pathname }: { pathname: string }) {
  const { search, hash } = useLocation();
  return <Navigate replace to={{ pathname, search, hash }} />;
}

function App() {
  return (
    <Router>
      <div className="App">
        <Suspense fallback={<p className="route-loading" role="status">Sayfa yükleniyor…</p>}>
          <Routes>
            {Object.entries(redirects).map(([from, to]) => (
              <Route key={from} path={from} element={<LegacyRedirect pathname={to} />} />
            ))}
            <Route path="/ogrenci" element={<Portal />} />
            <Route path="/ogrenci/basvurularim" element={<Portal view="applications" />} />
            <Route path="/ogrenci/belgelerim" element={<Portal view="documents" />} />
            <Route path="/ogrenci/basvuru/:id" element={<Portal />} />
            {StudentPortal && <Route path="/pilot" element={<StudentPortal />} />}
            <Route path="/personel" element={<Login />} />
            <Route path="/personel/sifremi-unuttum" element={<ForgotPassword />} />
            <Route path="/personel/sifre-degistir" element={<ProtectedRoute passwordChange><ChangePassword /></ProtectedRoute>} />
            <Route path="/personel/yonetim" element={<ProtectedRoute requiredRole="General Admin"><AdminDashboard /></ProtectedRoute>} />
            <Route path="/personel/baskan" element={<ProtectedRoute requiredRole="Commission Chair"><ChairDashboard /></ProtectedRoute>} />
            <Route path="/personel/uye" element={<ProtectedRoute requiredRole="Commission Member"><MemberDashboard /></ProtectedRoute>} />
            <Route path="/ogrenci/*" element={<Navigate to="/ogrenci" replace />} />
            <Route path="*" element={<Navigate to="/personel" replace />} />
          </Routes>
        </Suspense>
      </div>
    </Router>
  );
}

export default App;
