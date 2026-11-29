import { t } from '../i18n';
import { queryClient } from './queryClient';
import api from './api';

const authService = {
    // Login function
    login: async (email, password) => {
        try {
            const response = await api.post('/login', { email, password });
            // Save token to localStorage if login successful
            if (response.data.token) {
                queryClient.clear();
                localStorage.setItem('token', response.data.token);
                localStorage.setItem('user', JSON.stringify(response.data.user));
            }
            return response.data;
        } catch (error) {
            throw error.response?.data || { error: t('connectionFailed') };
        }
    },

    // Step 1: Request Password Reset Code
    forgotPassword: async (email) => {
        try {
            const response = await api.post('/forgot-password', { email });
            return response.data;
        } catch (error) {
            throw error.response?.data || { error: t('connectionFailed') };
        }
    },

    // Step 2: Verify Code
    verifyResetCode: async (email, code) => {
        try {
            const response = await api.post('/verify-reset-code', { email, code });
            return response.data;
        } catch (error) {
            throw error.response?.data || { error: t('connectionFailed') };
        }
    },

    // Step 3: Reset Password with Verified Code
    resetPasswordSecure: async (email, code, newPassword) => {
        try {
            const response = await api.post('/reset-password-secure', { email, code, newPassword });
            return response.data;
        } catch (error) {
            throw error.response?.data || { error: t('connectionFailed') };
        }
    },

    // Logout function
    logout: () => {
        queryClient.clear();
        localStorage.removeItem('token');
        localStorage.removeItem('user');
    },

    // Get current user
    getCurrentUser: () => {
        const userStr = localStorage.getItem('user');
        try {
            return userStr ? JSON.parse(userStr) : null;
        } catch {
            return null;
        }
    },

    // Get authentication token
    getToken: () => {
        return localStorage.getItem('token');
    },

    // Check if user is logged in
    isAuthenticated: () => {
        return localStorage.getItem('token') !== null;
    }
};

export default authService;
