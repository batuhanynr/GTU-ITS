import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from '../App';
import { client, session } from '../portal/model';

vi.mock('../pages/Auth/Login', () => ({ default: () => 'Login' }));
vi.mock('../pages/Auth/ForgotPassword', () => ({ default: () => 'Reset' }));
vi.mock('../pages/Auth/ChangePassword', () => ({ default: () => 'Change' }));
vi.mock('../pages/Admin/AdminDashboard', () => ({ default: () => 'Admin' }));
vi.mock('../pages/Chair/ChairDashboard', () => ({ default: () => 'Chair' }));
vi.mock('../pages/Member/MemberDashboard', () => ({ default: () => 'Member' }));
vi.mock('../components/ReleaseNotes', () => ({ default: () => null, useEnvironment: () => 'local' }));
vi.mock('../portal/Record', () => ({
  default: ({ app }) => <h2>{app.company}</h2>,
  documentLabels: { form: 'Staj başvuru formu' },
}));

afterEach(() => {
  vi.restoreAllMocks();
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
  history.replaceState(null, '', '/');
});

test.each([
  ['/', '/personel', 'Login'],
  ['/giris', '/personel', 'Login'],
  ['/yonetim', '/personel/yonetim', 'Admin', 'General Admin'],
  ['/komisyon/baskan', '/personel/baskan', 'Chair', 'Commission Chair'],
  ['/komisyon/uye', '/personel/uye', 'Member', 'Commission Member'],
  ['/forgot-password', '/personel/sifremi-unuttum', 'Reset'],
  ['/change-password', '/personel/sifre-degistir', 'Change', 'General Admin'],
  ['/dashboard', '/personel/yonetim', 'Admin', 'General Admin'],
  ['/chair-dashboard', '/personel/baskan', 'Chair', 'Commission Chair'],
  ['/member-dashboard', '/personel/uye', 'Member', 'Commission Member'],
])('redirects %s while preserving the query and fragment', async (oldPath, path, title, role) => {
  if (role) {
    localStorage.setItem('token', 'test');
    localStorage.setItem('user', JSON.stringify({ role: { name: role } }));
  }
  history.replaceState(null, '', oldPath + '?tab=1#section');
  render(<App />);
  expect(await screen.findByText(title)).toBeInTheDocument();
  expect(location.pathname + location.search + location.hash).toBe(path + '?tab=1#section');
});

function openPortal(path) {
  sessionStorage.setItem(session, 'test');
  vi.spyOn(globalThis, "fetch").mockResolvedValue({ ok: false });
  vi.spyOn(client, 'get').mockResolvedValue({ data: {
    owner: { id: 'test' },
    applications: ['First', 'Second'].map((company, index) => ({
      id: String(index), company, term: { name: 'Fall' }, stage: 'DRAFT', plan: { start: '2026-07-01', end: '2026-07-28' },
      documents: [{ id: String(index), kind: 'form', createdAt: '2026-12-23' }],
    })),
  } });
  history.replaceState(null, '', path);
  render(<App />);
}

test('opens a specific application and links to the student lists', async () => {
  openPortal('/ogrenci/basvuru/1');
  expect(await screen.findByRole('heading', { name: 'Second' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('link', { name: 'Belgeler ve formlar' }));
  expect(screen.getByRole('link', { name: 'FR-0069 formunu indir' })).toHaveAttribute('href', expect.stringContaining('FR-0069_Staj_Defteri_Kapak.docx'));
  expect(screen.getAllByRole('button', { name: 'PDF aç' })).toHaveLength(2);
  fireEvent.click(screen.getByRole('link', { name: 'Başvurularım' }));
  expect(location.pathname).toBe('/ogrenci/basvurularim');
  fireEvent.click(screen.getByRole('link', { name: 'First · Fall' }));
  await waitFor(() => expect(location.pathname).toBe('/ogrenci/basvuru/0'));
});

test('an unknown application never falls back to the first record', async () => {
  openPortal('/ogrenci/basvuru/missing');
  expect(await screen.findByRole('alert')).toHaveTextContent('Başvuru bulunamadı');
  expect(screen.queryByRole('heading', { name: 'First' })).toBeNull();
});
