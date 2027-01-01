import axios from 'axios';

import { API_URL } from './config';

const api = axios.create({ baseURL: API_URL });
const publicRoutes = new Set(['/login', '/forgot-password', '/verify-reset-code', '/reset-password-secure']);

// Read the current token for each request, including requests made after login.
api.interceptors.request.use(config => {
    const token = localStorage.getItem('token');
    if (token && !publicRoutes.has(config.url ?? '')) config.headers.Authorization = `Bearer ${token}`;
    return config;
});
api.interceptors.response.use(response => response, error => {
    const token = localStorage.getItem('token');
    const { status, data } = error.response ?? {};
    const wrongPassword = error.config?.url === '/change-password' && data?.error === 'Mevcut şifre yanlış.';
    // The API returns 403 for expired or invalid tokens.
    const rejectedSession = (status === 401 && !wrongPassword) ||
        (status === 403 && data?.error === 'Geçersiz token.');
    // A late response from an old session must not sign out the new user.
    if (rejectedSession && token &&
        error.config?.headers?.Authorization === `Bearer ${token}`) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        if (window.location.pathname !== '/' && window.location.pathname !== '/personel') window.location.replace('/personel');
    }
    return Promise.reject(error);
});

export default api;
