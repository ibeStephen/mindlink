// ─────────────────────────────────────────────────────────────
// src/services/api.ts — everything the app says to the backend
//
//  • Finds your computer automatically while developing (no IP to type)
//  • Attaches the login token to every request
//  • Refreshes an expired token ONCE, even if 3 screens ask at the same time
//  • Turns network failures into messages a human can act on
// ─────────────────────────────────────────────────────────────
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { localDateISO } from '../utils/date';

// ── Where is the backend? ────────────────────────────────────
// While developing with Expo Go, Metro runs on your computer and tells the
// phone its address (e.g. 192.168.1.45:8081) — the backend runs on the same
// computer on port 5000, so we reuse that address.
// To force a specific URL, set "extra": { "apiUrl": "http://…/api" } in app.json.
const PRODUCTION_URL = 'https://your-production-url.com/api';   // ← put your Render URL here before release

const devHost = (): string => {
  const hostUri = Constants.expoConfig?.hostUri;       // "192.168.1.45:8081"
  return hostUri ? hostUri.split(':')[0] : 'localhost';
};

export const API_URL: string =
  (Constants.expoConfig?.extra?.apiUrl as string | undefined) ||
  (__DEV__ ? `http://${devHost()}:5000/api` : PRODUCTION_URL);

// ── Types shared with the screens ────────────────────────────
export type Reminders = { morning: boolean; meds: boolean; evening: boolean; weekly: boolean };

export type User = {
  _id: string;
  name: string;
  email: string;
  createdAt?: string;
  streak?: { current: number; longest: number };
  onboarding?: { completed: boolean; reasons?: string[]; initialMood?: string; reminders?: Reminders };
  preferences?: { language?: string; miaStyle?: string; darkMode?: boolean; haptics?: boolean; shareWithMia?: boolean };
};
export type MoodLog      = { _id: string; level: number; note: string; date: string; time: string };
export type WeekPointRaw = { date: string; average: number | null };
export type JournalEntry = { _id: string; date: string; dateLabel: string; time: string; mood: string; text: string; wordCount: number; prompt?: string };
export type Frequency    = 'daily' | 'twice_daily' | 'weekly' | 'as_needed';
export type Medication   = { _id: string; name: string; dosage: string; frequency: Frequency; times: string[]; color: string; notes: string };
export type DoseLog      = { _id: string; medication: string; medName: string; date: string };
export type ChatMessageDTO = { _id: string; sender: 'user' | 'mia'; text: string; createdAt: string };

// ── Token storage ────────────────────────────────────────────
const ACCESS_KEY  = '@mindlink_access_token';
const REFRESH_KEY = '@mindlink_refresh_token';

export const storeTokens = (access: string, refresh: string) =>
  Promise.all([AsyncStorage.setItem(ACCESS_KEY, access), AsyncStorage.setItem(REFRESH_KEY, refresh)]);
export const getAccessToken  = () => AsyncStorage.getItem(ACCESS_KEY);
export const getRefreshToken = () => AsyncStorage.getItem(REFRESH_KEY);
export const clearTokens = () =>
  Promise.all([AsyncStorage.removeItem(ACCESS_KEY), AsyncStorage.removeItem(REFRESH_KEY)]);

// ── Errors ───────────────────────────────────────────────────
export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status = 0, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}
/** HTTP status of an error thrown by this file (0 = network problem) */
export const errorStatus = (err: unknown): number => {
  const s = (err as { status?: unknown } | null)?.status;
  return typeof s === 'number' ? s : -1;
};
export const errorMessage = (err: unknown, fallback = 'Something went wrong. Please try again.'): string =>
  err instanceof Error && err.message ? err.message : fallback;

// Lets AuthProvider send the user back to Login when the session can't be renewed
let onSessionExpired: (() => void) | null = null;
export const setSessionExpiredHandler = (fn: (() => void) | null) => { onSessionExpired = fn; };

// ── Core request ─────────────────────────────────────────────
type Json = Record<string, any>;   // eslint-disable-line @typescript-eslint/no-explicit-any

const fetchWithTimeout = async (url: string, init: RequestInit, timeoutMs: number): Promise<Response> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (e) {
    const aborted = (e as { name?: string } | null)?.name === 'AbortError';
    throw new ApiError(
      aborted
        ? 'The server took too long to respond. Please try again.'
        : __DEV__
          ? `Can't reach the backend at ${API_URL}. Start it with "npm run dev" in mindlink-backend, and make sure the phone and computer are on the same Wi-Fi.`
          : "Can't reach MindLink right now. Check your internet connection and try again.",
      0,
      'NETWORK',
    );
  } finally {
    clearTimeout(timer);
  }
};

const readJson = async (res: Response): Promise<Json> => {
  try { return (await res.json()) as Json; } catch { return {}; }
};

// One shared refresh, however many requests hit "token expired" together
let refreshing: Promise<void> | null = null;

const refreshTokens = (): Promise<void> => {
  if (!refreshing) {
    refreshing = (async () => {
      const refreshToken = await getRefreshToken();
      if (!refreshToken) throw new ApiError('Session expired. Please log in again.', 401);

      const res = await fetchWithTimeout(
        `${API_URL}/auth/refresh`,
        { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken }) },
        15000,
      );
      const body = await readJson(res);
      if (!res.ok) {
        await clearTokens();
        onSessionExpired?.();
        throw new ApiError('Session expired. Please log in again.', 401);
      }
      await storeTokens(body.data.accessToken, body.data.refreshToken);
    })().finally(() => { refreshing = null; });
  }
  return refreshing;
};

const request = async <T = Json>(
  endpoint: string,
  options: RequestInit = {},
  { retry = true, timeoutMs = 30000 }: { retry?: boolean; timeoutMs?: number } = {},
): Promise<T> => {
  const token = await getAccessToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string> | undefined) ?? {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res  = await fetchWithTimeout(`${API_URL}${endpoint}`, { ...options, headers }, timeoutMs);
  const data = await readJson(res);

  if (res.status === 401 && data.code === 'TOKEN_EXPIRED' && retry) {
    await refreshTokens();
    return request<T>(endpoint, options, { retry: false, timeoutMs });
  }
  if (!res.ok) throw new ApiError(data.message || `Request failed (${res.status})`, res.status, data.code);
  return data as T;
};

const post = (body: unknown): RequestInit => ({ method: 'POST', body: JSON.stringify(body) });
const put  = (body: unknown): RequestInit => ({ method: 'PUT',  body: JSON.stringify(body) });
const del: RequestInit = { method: 'DELETE' };

// ── AUTH ─────────────────────────────────────────────────────
export const authAPI = {
  register: async (name: string, email: string, password: string, onboarding?: object): Promise<User> => {
    const r = await request<Json>('/auth/register', post({ name, email, password, onboarding }));
    await storeTokens(r.data.accessToken, r.data.refreshToken);
    return r.data.user as User;
  },
  login: async (email: string, password: string): Promise<User> => {
    const r = await request<Json>('/auth/login', post({ email, password }));
    await storeTokens(r.data.accessToken, r.data.refreshToken);
    return r.data.user as User;
  },
  logout: async (): Promise<void> => {
    const refreshToken = await getRefreshToken();
    await request('/auth/logout', post({ refreshToken }), { retry: false, timeoutMs: 8000 }).catch(() => undefined);
    await clearTokens();
  },
  getMe: (timeoutMs = 30000): Promise<User> =>
    request<Json>('/auth/me', {}, { timeoutMs }).then(r => r.data.user as User),
};

// ── CHAT (Mia) ───────────────────────────────────────────────
export const chatAPI = {
  sendMessage: (text: string) =>
    request<Json>('/chat', post({ text }), { timeoutMs: 60000 })
      .then(r => r.data as { userMessage: ChatMessageDTO; miaMessage: ChatMessageDTO; isCrisis: boolean }),
  getHistory: (page = 1, limit = 40) =>
    request<Json>(`/chat/history?page=${page}&limit=${limit}`).then(r => r.data.messages as ChatMessageDTO[]),
  clearHistory: () => request('/chat/clear', del),
};

// ── MOOD ─────────────────────────────────────────────────────
export const moodAPI = {
  log: (level: number, note: string, date: string, time: string) =>
    request<Json>('/mood', post({ level, note, date, time })).then(r => r.data.moodLog as MoodLog),
  getHistory: (page = 1, days = 0) =>
    request<Json>(`/mood?page=${page}&days=${days}&limit=50`).then(r => r.data.logs as MoodLog[]),
  getStats: () =>
    request<Json>(`/mood/stats?today=${localDateISO()}`)
      .then(r => r.data as { weekData: WeekPointRaw[]; weekAverage: number | null }),
  delete: (id: string) => request(`/mood/${id}`, del),
};

// ── JOURNAL ──────────────────────────────────────────────────
export const journalAPI = {
  create: (entry: Omit<JournalEntry, '_id'>) =>
    request<Json>('/journal', post(entry)).then(r => r.data.entry as JournalEntry),
  getAll: (page = 1) =>
    request<Json>(`/journal?page=${page}&limit=50`).then(r => r.data.entries as JournalEntry[]),
  delete: (id: string) => request(`/journal/${id}`, del),
  getWeeklySummary: () =>
    request<Json>('/journal/summary', {}, { timeoutMs: 45000 }).then(r => r.data as { summary: string; entryCount: number }),
};

// ── MEDICATIONS ──────────────────────────────────────────────
export const medicationAPI = {
  getAll: () => request<Json>('/medications').then(r => r.data.medications as Medication[]),
  add: (med: Pick<Medication, 'name' | 'dosage' | 'frequency' | 'times' | 'color' | 'notes'>) =>
    request<Json>('/medications', post(med)).then(r => r.data.medication as Medication),
  delete: (id: string) => request(`/medications/${id}`, del),
  logDose: (id: string, scheduledTime?: string) =>
    request<Json>(`/medications/${id}/dose`, post({ scheduledTime, date: localDateISO() })).then(r => r.data.dose as DoseLog),
  getTodayDoses: () =>
    request<Json>(`/medications/doses/today?date=${localDateISO()}`).then(r => r.data.doses as DoseLog[]),
  getAdherence: (days = 7) =>
    request<Json>(`/medications/adherence?days=${days}`)
      .then(r => r.data as { takenCount: number; totalDue: number; adherencePct: number }),
};

// ── USER ─────────────────────────────────────────────────────
export const userAPI = {
  updatePreferences: (prefs: Partial<NonNullable<User['preferences']>> & { reminders?: Partial<Reminders> }) =>
    request<Json>('/users/preferences', put(prefs)).then(r => r.data.user as User),
  storePushToken: (token: string) => request('/users/push-token', put({ token })),
  exportData: () => request<Json>('/users/export'),
  deleteAccount: () => request('/users/account', del),
};
