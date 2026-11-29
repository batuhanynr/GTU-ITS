import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute';

afterEach(() => localStorage.clear());

test.each([
    [null, false, false, 'Login'],
    ['Unknown', true, false, 'Login'],
    ['Commission Chair', true, false, 'Chair'],
    ['Commission Member', true, false, 'Member'],
    ['General Admin', true, true, 'Change password'],
    ['General Admin', true, false, 'Admin controls'],
])('routes role %s with token %s and password change %s', (name, token, requiresPasswordChange, expected) => {
    if (token) localStorage.setItem('token', 'test');
    localStorage.setItem('user', JSON.stringify({ role: { name }, requiresPasswordChange }));
    render(<MemoryRouter initialEntries={['/dashboard']}>
        <Routes>
            <Route path="/dashboard" element={<ProtectedRoute requiredRole="General Admin">Admin controls</ProtectedRoute>} />
            <Route path="/" element="Login" />
            <Route path="/member-dashboard" element="Member" />
            <Route path="/chair-dashboard" element="Chair" />
            <Route path="/change-password" element="Change password" />
        </Routes>
    </MemoryRouter>);
    expect(screen.getByText(expected)).toBeInTheDocument();
});
