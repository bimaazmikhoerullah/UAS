/**
 * Lapisan koneksi frontend -> backend Laravel (UTS) + Keycloak.
 *
 * File ini sengaja dibuat terpisah dari komponen UI. Tidak ada satu pun
 * tampilan, teks, atau style yang diubah oleh modul ini.
 */

const trimTrailingSlash = (value: string): string => value.replace(/\/+$/, '');

const configuredApiUrl = trimTrailingSlash((import.meta.env.VITE_API_URL ?? '').trim());
const configuredKeycloakUrl = trimTrailingSlash(
  (import.meta.env.VITE_KEYCLOAK_URL ?? '').trim()
);

export const API_BASE_URL = configuredApiUrl;
export const KEYCLOAK_BASE_URL = configuredKeycloakUrl;

const KEYCLOAK_REALM = (import.meta.env.VITE_KEYCLOAK_REALM ?? '').trim() || 'warung';
const KEYCLOAK_CLIENT_ID =
  (import.meta.env.VITE_KEYCLOAK_CLIENT_ID ?? '').trim() || 'warung-app';

const TOKEN_STORAGE_KEY = 'warungpos.auth.tokens';
const ACTIVE_TEAM_STORAGE_KEY = 'warungpos.active.team_id';
const PKCE_VERIFIER_STORAGE_KEY = 'warungpos.oauth.pkce_verifier';
const OAUTH_STATE_STORAGE_KEY = 'warungpos.oauth.state';
export const SESSION_EXPIRED_EVENT = 'warungpos:session-expired';

export function getActiveTeamId(): string | null {
  try {
    return window.localStorage.getItem(ACTIVE_TEAM_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setActiveTeamId(teamId: string | null): void {
  try {
    if (teamId) {
      window.localStorage.setItem(ACTIVE_TEAM_STORAGE_KEY, teamId);
    } else {
      window.localStorage.removeItem(ACTIVE_TEAM_STORAGE_KEY);
    }
  } catch {
    // Abaikan jika private mode
  }
}

function notifySessionExpired(): void {
  clearTokens();
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT));
  }
}

export interface StoredTokens {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  obtained_at: number;
}

export interface ApiProblem {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  [key: string]: unknown;
}

export class ApiError extends Error {
  readonly status: number;
  readonly problem: ApiProblem | null;

  constructor(message: string, status: number, problem: ApiProblem | null = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.problem = problem;
  }
}

export function readTokens(): StoredTokens | null {
  try {
    const raw = window.localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredTokens>;
    if (typeof parsed.access_token !== 'string' || parsed.access_token === '') return null;
    return {
      access_token: parsed.access_token,
      refresh_token: typeof parsed.refresh_token === 'string' ? parsed.refresh_token : '',
      expires_in: typeof parsed.expires_in === 'number' ? parsed.expires_in : 0,
      obtained_at: typeof parsed.obtained_at === 'number' ? parsed.obtained_at : Date.now(),
    };
  } catch {
    return null;
  }
}

export function saveTokens(tokens: StoredTokens): void {
  try {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify(tokens));
  } catch {
    // Penyimpanan bisa diblokir (private mode). Session tetap berlaku di memory.
  }
}

export function clearTokens(): void {
  try {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    window.localStorage.removeItem(ACTIVE_TEAM_STORAGE_KEY);
  } catch {
    // Abaikan.
  }
}

export function hasUsableToken(): boolean {
  const tokens = readTokens();
  if (!tokens) return false;
  const expiresAt = tokens.obtained_at + tokens.expires_in * 1000;
  return expiresAt > Date.now() + 30_000;
}

/**
 * Gate untuk operasi yang bisa memulihkan sesi sendiri.
 * Access token yang kedaluwarsa masih berguna selama refresh token ada:
 * apiFetch/api.put akan memperbaruinya otomatis setelah menerima 401.
 */
export function hasSession(): boolean {
  const tokens = readTokens();
  return Boolean(tokens?.access_token && tokens?.refresh_token);
}

function authEndpoint(): string {
  if (configuredKeycloakUrl) {
    return `${configuredKeycloakUrl}/realms/${KEYCLOAK_REALM}/protocol/openid-connect/auth`;
  }
  return `/keycloak/realms/${KEYCLOAK_REALM}/protocol/openid-connect/auth`;
}

function tokenEndpoint(): string {
  if (configuredKeycloakUrl) {
    return `${configuredKeycloakUrl}/realms/${KEYCLOAK_REALM}/protocol/openid-connect/token`;
  }
  return `/keycloak/realms/${KEYCLOAK_REALM}/protocol/openid-connect/token`;
}

function logoutEndpoint(): string {
  if (configuredKeycloakUrl) {
    return `${configuredKeycloakUrl}/realms/${KEYCLOAK_REALM}/protocol/openid-connect/logout`;
  }
  return `/keycloak/realms/${KEYCLOAK_REALM}/protocol/openid-connect/logout`;
}

async function parseProblem(response: Response): Promise<ApiProblem | null> {
  try {
    const payload = (await response.json()) as ApiProblem;
    return payload && typeof payload === 'object' ? payload : null;
  } catch {
    return null;
  }
}

const AUTH_REQUEST_TIMEOUT_MS = 15_000;
const API_REQUEST_TIMEOUT_MS = 30_000;

function timeoutSignal(ms: number): AbortSignal | undefined {
  if (typeof AbortSignal === 'undefined' || typeof AbortSignal.timeout !== 'function') {
    return undefined;
  }
  return AbortSignal.timeout(ms);
}

async function exchangeToken(body: URLSearchParams): Promise<StoredTokens> {
  let response: Response;
  try {
    response = await fetch(tokenEndpoint(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
      signal: timeoutSignal(AUTH_REQUEST_TIMEOUT_MS),
    });
  } catch {
    throw new ApiError('Tidak dapat terhubung ke layanan identitas (Keycloak).', 0);
  }

  if (!response.ok) {
    const problem = await parseProblem(response);
    const detail =
      problem?.detail ??
      problem?.error_description ??
      (response.status === 401
        ? 'Email/username atau kata sandi tidak valid.'
        : `Gagal memperoleh token akses (${response.status}).`);
    throw new ApiError(String(detail), response.status, problem);
  }

  const payload = (await response.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
  };

  if (!payload.access_token) {
    throw new ApiError('Keycloak tidak mengembalikan token akses.', 502);
  }

  const tokens: StoredTokens = {
    access_token: payload.access_token,
    refresh_token: payload.refresh_token ?? '',
    expires_in: typeof payload.expires_in === 'number' ? payload.expires_in : 300,
    obtained_at: Date.now(),
  };
  saveTokens(tokens);
  return tokens;
}

/** Login memakai grant_type=password agar halaman login frontend tetap dipakai. */
export function loginWithPassword(username: string, password: string): Promise<StoredTokens> {
  setActiveTeamId(null);
  return exchangeToken(
    new URLSearchParams({
      grant_type: 'password',
      client_id: KEYCLOAK_CLIENT_ID,
      username,
      password,
      scope: 'openid profile email',
    })
  );
}

let inFlightRefresh: Promise<StoredTokens | null> | null = null;

export async function refreshAccessToken(): Promise<StoredTokens | null> {
  const current = readTokens();
  if (!current?.refresh_token) {
    if (current) notifySessionExpired();
    return null;
  }
  if (inFlightRefresh) return inFlightRefresh;

  inFlightRefresh = (async () => {
    try {
      return await exchangeToken(
        new URLSearchParams({
          grant_type: 'refresh_token',
          client_id: KEYCLOAK_CLIENT_ID,
          refresh_token: current.refresh_token,
        })
      );
    } catch {
      notifySessionExpired();
      return null;
    }
  })().finally(() => {
    inFlightRefresh = null;
  });

  return inFlightRefresh;
}

export function apiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const normalized = path.startsWith('/') ? path : `/${path}`;
  const apiPath =
    normalized === '/api' || normalized.startsWith('/api/')
      ? normalized
      : `/api/v1${normalized}`;
  return `${configuredApiUrl}${apiPath}`;
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const explicitTeamHeader = new Headers(init.headers).has('X-Team-Id');
  const send = (): Promise<Response> => {
    const headers = new Headers(init.headers);
    const token = readTokens()?.access_token;
    if (token) headers.set('Authorization', `Bearer ${token}`);
    const activeTeamId = getActiveTeamId();
    if (activeTeamId && !headers.has('X-Team-Id')) {
      headers.set('X-Team-Id', activeTeamId);
    }
    if (
      init.body !== undefined &&
      typeof init.body === 'string' &&
      !headers.has('Content-Type')
    ) {
      headers.set('Content-Type', 'application/json');
    }
    // Beri batas waktu agar spinner tidak bisa menggantung selamanya ketika
    // backend dev sedang antre/ lambat.
    const signal = init.signal ?? timeoutSignal(API_REQUEST_TIMEOUT_MS);
    return fetch(apiUrl(path), { ...init, headers, ...(signal ? { signal } : {}) });
  };

  let response = await send();

  if (response.status === 401 && (await refreshAccessToken()) !== null) {
    response = await send();
  }

  if (response.status === 403 && !explicitTeamHeader && getActiveTeamId()) {
    const problem = await parseProblem(response.clone());
    const text = String(problem?.detail ?? problem?.message ?? '').toLowerCase();
    if (text.includes('workspace aktif')) {
      setActiveTeamId(null);
      response = await send();
    }
  }

  if (!response.ok) {
    if (response.status === 401) {
      notifySessionExpired();
    }
    const problem = await parseProblem(response);
    const message =
      problem?.detail ??
      problem?.title ??
      (response.status === 401
        ? 'Sesi berakhir. Silakan masuk kembali.'
        : `Permintaan gagal (${response.status}).`);
    throw new ApiError(String(message), response.status, problem);
  }

  if (response.status === 204) return undefined as T;

  const text = await response.text();
  if (!text) return undefined as T;
  return JSON.parse(text) as T;
}

export const api = {
  get: <T>(path: string) => apiFetch<T>(path),
  post: <T>(path: string, body?: unknown) =>
    apiFetch<T>(path, {
      method: 'POST',
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  patch: <T>(path: string, body?: unknown) =>
    apiFetch<T>(path, {
      method: 'PATCH',
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  put: <T>(path: string, body?: unknown) =>
    apiFetch<T>(path, {
      method: 'PUT',
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  delete: <T>(path: string) => apiFetch<T>(path, { method: 'DELETE' }),
};

/** Dipanggil saat logout: cabut token di backend lalu hapus token lokal. */
export async function logoutFromBackend(): Promise<void> {
  try {
    if (readTokens()) await api.post('/auth/logout');
  } catch {
    // Logout lokal tetap dilakukan walau backend sedang tidak tersedia.
  } finally {
    clearTokens();
  }
}

// ── Google OAuth 2.0 via Keycloak OIDC Broker (PKCE S256) ────────────────────

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function generateRandomString(byteLength = 32): string {
  const bytes = new Uint8Array(byteLength);
  window.crypto.getRandomValues(bytes);
  return toBase64Url(bytes);
}

async function createCodeChallenge(verifier: string): Promise<string> {
  const data = new TextEncoder().encode(verifier);
  const digest = await window.crypto.subtle.digest('SHA-256', data);
  return toBase64Url(new Uint8Array(digest));
}

function oauthRedirectUri(): string {
  return (
    (import.meta.env.VITE_GOOGLE_REDIRECT_URI ?? '').trim() ||
    `${window.location.origin}/`
  );
}

/**
 * Redirect browser ke Keycloak OIDC dengan kc_idp_hint=google agar langsung
 * membuka layar login Google. Setelah login, Google -> Keycloak -> frontend
 * dengan ?code=...&state=... yang ditukar menjadi token Keycloak via PKCE.
 */
export async function redirectToGoogle(): Promise<void> {
  const verifier = generateRandomString(32);
  const state = generateRandomString(16);
  const challenge = await createCodeChallenge(verifier);

  window.sessionStorage.setItem(PKCE_VERIFIER_STORAGE_KEY, verifier);
  window.sessionStorage.setItem(OAUTH_STATE_STORAGE_KEY, state);
  setActiveTeamId(null);

  const params = new URLSearchParams({
    client_id: KEYCLOAK_CLIENT_ID,
    redirect_uri: oauthRedirectUri(),
    response_type: 'code',
    scope: 'openid profile email',
    kc_idp_hint: 'google',
    prompt: 'select_account',
    state,
    code_challenge: challenge,
    code_challenge_method: 'S256',
  });

  window.location.href = `${authEndpoint()}?${params.toString()}`;
}

export function hasPendingOAuth(): boolean {
  try {
    return Boolean(window.sessionStorage.getItem(PKCE_VERIFIER_STORAGE_KEY));
  } catch {
    return false;
  }
}

/**
 * Tukar authorization code dari callback OIDC ke StoredTokens via Keycloak.
 */
export async function exchangeOAuthCode(
  code: string,
  returnedState: string | null
): Promise<StoredTokens> {
  const verifier = window.sessionStorage.getItem(PKCE_VERIFIER_STORAGE_KEY);
  const expectedState = window.sessionStorage.getItem(OAUTH_STATE_STORAGE_KEY);

  window.sessionStorage.removeItem(PKCE_VERIFIER_STORAGE_KEY);
  window.sessionStorage.removeItem(OAUTH_STATE_STORAGE_KEY);

  if (!verifier) {
    throw new ApiError('Sesi login Google tidak ditemukan atau sudah kedaluwarsa.', 400);
  }
  if (expectedState && returnedState !== expectedState) {
    throw new ApiError('Validasi state login Google gagal. Silakan coba lagi.', 400);
  }

  setActiveTeamId(null);

  return exchangeToken(
    new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: KEYCLOAK_CLIENT_ID,
      code,
      redirect_uri: oauthRedirectUri(),
      code_verifier: verifier,
    })
  );
}
