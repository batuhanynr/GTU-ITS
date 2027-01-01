import type { ReactNode } from 'react';
import { CurrentUser } from '../services/currentUser';
import { Navigate } from 'react-router-dom';
import authService from '../services/authService';

const dashboards = new Map([
    ['General Admin', '/personel/yonetim'],
    ['Commission Chair', '/personel/baskan'],
    ['Commission Member', '/personel/uye'],
]);

export default function ProtectedRoute({ requiredRole, passwordChange = false, children }: {
    requiredRole?: string;
    passwordChange?: boolean;
    children: ReactNode;
}) {
    const user = authService.getCurrentUser();
    const home = user && dashboards.get(user.role?.name);
    if (!authService.getToken() || !home) return <Navigate to="/personel" replace />;
    if (user.requiresPasswordChange && !passwordChange) return <Navigate to="/personel/sifre-degistir" replace />;
    // `passwordChange` routes stay open for voluntary changes; only the role gate redirects.
    if (requiredRole && requiredRole !== user.role.name) {
        return <Navigate to={home} replace />;
    }
    return <CurrentUser.Provider value={user}>{children}</CurrentUser.Provider>;
}
