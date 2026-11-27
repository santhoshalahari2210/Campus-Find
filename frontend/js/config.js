// API base URL: env.js (production) > localhost (development). No placeholder domains.
const local = ['localhost', '127.0.0.1'].includes(location.hostname);
export const API_BASE = (window.CF_API_BASE || '').replace(/\/+$/, '') || (local ? 'http://localhost:5000' : '');
if (!API_BASE) console.error('Campus Find: API base URL is not configured. Set window.CF_API_BASE in env.js.');
