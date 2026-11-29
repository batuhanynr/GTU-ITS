import api from './api';

beforeEach(() => {
    localStorage.setItem('token', 'current-token');
    localStorage.setItem('user', '{}');
});

afterEach(() => localStorage.clear());

test.each([
    ['/terms', 401, 'Token bulunamadı.', false, true],
    ['/terms', 403, 'Geçersiz token.', false, true],
    ['/terms', 403, 'Bu işlem için yetkiniz yok.', true, true],
    ['/change-password', 401, 'Mevcut şifre yanlış.', true, true],
    ['/login', 401, 'Geçersiz e-posta veya şifre.', true, false],
])('handles %s returning %s (%s)', async (url, status, message, keepsSession, sendsToken) => {
    const adapter = vi.fn(async config => {
        throw { config, response: { status, data: { error: message } } };
    });

    await expect(api.post(url, {}, { adapter })).rejects.toMatchObject({ response: { status } });
    expect(adapter.mock.calls[0][0].headers.get('Authorization'))
        .toBe(sendsToken ? 'Bearer current-token' : undefined);
    expect(localStorage.getItem('token')).toBe(keepsSession ? 'current-token' : null);
    expect(localStorage.getItem('user')).toBe(keepsSession ? '{}' : null);
});
