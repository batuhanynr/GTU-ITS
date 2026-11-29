import axios from 'axios';

import { API_URL } from './config';

const api = axios.create({ baseURL: API_URL });
// Read the current token for each request, including requests made after login.
api.interceptors.request.use(config => {
    const token = localStorage.getItem('token');
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
});
api.interceptors.response.use(response => response, error => {
    const token = localStorage.getItem('token');
    // A late response from an old session must not sign out the new user.
    if (error.response?.status === 401 && token &&
        error.config?.headers?.Authorization === `Bearer ${token}`) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        if (window.location.pathname !== '/') window.location.replace('/');
    }
    return Promise.reject(error);
});

export default api;
