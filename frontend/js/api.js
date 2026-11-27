import { API_BASE } from './config.js';

const KEY = 'cf_token', USER = 'cf_user';
export const getToken = () => localStorage.getItem(KEY);
export const getUser = () => { try { return JSON.parse(localStorage.getItem(USER)); } catch { return null; } };
export function saveSession(token, user) { localStorage.setItem(KEY, token); localStorage.setItem(USER, JSON.stringify(user)); }
export function clearSession() { localStorage.removeItem(KEY); localStorage.removeItem(USER); }

export function isTokenValid() {
  const t = getToken(); if (!t) return false;
  try { return JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).exp * 1000 > Date.now(); } catch { return false; }
}

export const currentPage = () => { const p = location.pathname.split('/').pop() || 'index'; return p.endsWith('.html') ? p : p + '.html'; };

export class ApiError extends Error {
  constructor(message, status, details) { super(message); this.status = status; this.details = details; }
}

// body may be a plain object (JSON) or FormData (file uploads)
export async function api(path, { method = 'GET', body, auth = true } = {}) {
  const headers = {};
  if (auth && getToken()) headers.Authorization = `Bearer ${getToken()}`;
  if (body && !(body instanceof FormData)) headers['Content-Type'] = 'application/json';
  let res;
  try {
    res = await fetch(API_BASE + path, { method, headers, body: body && !(body instanceof FormData) ? JSON.stringify(body) : body });
  } catch {
    throw new ApiError('Cannot reach the server. Please check your connection and try again.', 0);
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && auth && getToken()) {
    clearSession();
    sessionStorage.setItem('cf_flash', 'Your session expired. Please log in again.');
    location.href = `login.html?next=${encodeURIComponent(currentPage() + location.search)}`;
  }
  if (!res.ok) throw new ApiError(data.message || 'Something went wrong', res.status, data.details);
  return data;
}
