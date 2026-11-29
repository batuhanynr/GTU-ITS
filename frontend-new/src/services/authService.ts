import { isAxiosError } from 'axios';
import type { User } from './models';
import { t } from '../i18n';
import { queryClient } from './queryClient';
import api from './api';

const authService = {
    // Login function
    login: async (email: string, password: string) => {
        try {
            const response = await api.post<{ token: string; user: User; message: string }>('/login', { email, password });
            // Save token to localStorage if login successful
            if (response.data.token) {
                queryClient.clear();
                localStorage.setItem('token', response.data.token);
                localStorage.setItem('user', JSON.stringify(response.data.user));
            }
            return response.data;
        } catch (error) {
            throw (isAxiosError(error) && error.response?.data) || { error: t('connectionFailed') };
        }
    },

    // Step 1: Request Password Reset Code
    forgotPassword: async (email: string) => {
        try {
            const response = await api.post<{ message: string }>('/forgot-password', { email });
            return response.data;
        } catch (error) {
            throw (isAxiosError(error) && error.response?.data) || { error: t('connectionFailed') };
        }
    },

    // Step 2: Verify Code
    verifyResetCode: async (email: string, code: string) => {
        try {
            const response = await api.post<{ message: string }>('/verify-reset-code', { email, code });
            return response.data;
        } catch (error) {
            throw (isAxiosError(error) && error.response?.data) || { error: t('connectionFailed') };
        }
    },

    // Step 3: Reset Password with Verified Code
    resetPasswordSecure: async (email: string, code: string, newPassword: string) => {
        try {
            const response = await api.post<{ message: string }>('/reset-password-secure', { email, code, newPassword });
            return response.data;
        } catch (error) {
            throw (isAxiosError(error) && error.response?.data) || { error: t('connectionFailed') };
        }
    },

    // Logout function
    logout: () => {
        queryClient.clear();
        localStorage.removeItem('token');
        localStorage.removeItem('user');
    },

    // Get current user
    getCurrentUser: (): User | null => {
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
