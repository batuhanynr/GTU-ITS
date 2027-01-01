import axios from 'axios';
import api from '../services/api';
import { API_URL } from '../services/config';

export async function signIn(values: Record<string, FormDataEntryValue>) {
  const { data } = await axios.post(API_URL + '/portal/login', values);
  sessionStorage.setItem(session, data.key);
}
export const session = 'its-student';
export const client = axios.create({ baseURL: API_URL + '/portal/student' });
client.interceptors.request.use((config) => {
  config.headers.Authorization = 'Bearer ' + sessionStorage.getItem(session);
  return config;
});
client.interceptors.response.use(
  (r) => r,
  (e) => {
    if (
      sessionStorage.getItem(session) &&
      e.response?.status === 401 &&
      e.config.headers.Authorization === 'Bearer ' + sessionStorage.getItem(session)
    ) {
      sessionStorage.removeItem(session);
      location.replace('/ogrenci');
    }
    return Promise.reject(e);
  },
);
export const errorText = (e: unknown) =>
  axios.isAxiosError(e)
    ? e.response?.data?.error || 'İşlem tamamlanamadı. Bağlantınızı kontrol edin.'
    : e instanceof Error
      ? e.message
      : 'İşlem tamamlanamadı.';
export const stageNames = {
  DRAFT: 'Taslak',
  SUBMITTED: 'Komisyona gönderildi',
  REVIEW: 'İnceleme başladı',
  CHANGES: 'Düzeltme bekleniyor',
  APPROVED: 'Başvuru onaylandı',
  DECLINED: 'Başvuru reddedildi',
  REPORT: 'Rapor gönderildi',
  RECEIVED: 'Dijital rapor alındı',
};
export type Stage = keyof typeof stageNames;
export const stageTones: Record<Stage, string | undefined> = {
  DRAFT: undefined,
  SUBMITTED: 'wait',
  REVIEW: 'busy',
  CHANGES: 'wait',
  APPROVED: 'good',
  DECLINED: 'bad',
  REPORT: 'wait',
  RECEIVED: 'good',
};
export type Account = { id: string; name: string; number: string; email: string };
export type Term = { id: number; name: string; startDate: string; endDate: string };
export type Plan = {
  options?: { days: number; end: string }[];
  classDates: string[];
  work: number[];
  classes: { day: number; codes: string[] }[];
  start: string;
  end: string;
  mode: string;
  eligible: string[];
  conflicts: string[];
  shortWeeks: string[];
  holidays: string[];
};
export type Application = {
  id: string;
  owner: Account;
  term: Term;
  company: string;
  order: string;
  stage: Stage;
  version: number;
  plan: Plan;
  documents: { review?: import('./Review').FileReview | null; kind: string; submitted: boolean; id: string; createdAt: string }[];
  events: { stage: Stage; note: string; createdAt: string }[];
};
export type Run = (action: () => Promise<unknown>) => void;
export const version = (app: Application) => ({ headers: { 'If-Match': String(app.version) } });
export const date = (iso: string) => iso.slice(0, 10).split('-').reverse().join('.');
export async function openFile(id: string, staff: boolean) {
  const http = staff ? api : client;
  const path = (staff ? '/portal/staff' : '') + '/files/' + id;
  const { data } = await http.get(path, { responseType: 'blob' });
  const url = URL.createObjectURL(data);
  const link = document.createElement('a');
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 120000);
}
