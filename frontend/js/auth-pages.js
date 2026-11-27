import { api, saveSession } from './api.js';
import { renderLayout, toast } from './ui.js';

const page = document.body.dataset.page;
renderLayout(page === 'login' ? 'login.html' : 'register.html');

const form = document.getElementById('authForm');
const errBox = document.getElementById('formError');
const showErr = (m) => { errBox.textContent = m; errBox.hidden = !m; };
const fieldErr = (name, m) => { const e = form.querySelector(`[data-err="${name}"]`); if (e) e.textContent = m || ''; };

// password visibility toggles
document.querySelectorAll('[data-toggle]').forEach((b) => b.addEventListener('click', () => {
  const i = document.getElementById(b.dataset.toggle); const show = i.type === 'password';
  i.type = show ? 'text' : 'password'; b.textContent = show ? 'Hide' : 'Show'; b.setAttribute('aria-pressed', show);
}));

// password strength meter (registration)
const pw = document.getElementById('password'), meter = document.getElementById('strength');
if (pw && meter) pw.addEventListener('input', () => {
  const v = pw.value;
  const score = [v.length >= 8, /[A-Z]/.test(v), /[a-z]/.test(v), /\d/.test(v), /[^A-Za-z0-9]/.test(v), v.length >= 12].filter(Boolean).length;
  const labels = ['Too short', 'Weak', 'Weak', 'Fair', 'Good', 'Strong', 'Excellent'];
  meter.dataset.level = v ? Math.min(Math.ceil(score / 1.5), 4) : 0;
  meter.querySelector('span').textContent = v ? labels[score] : '';
});

const emailOk = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

form.addEventListener('submit', async (ev) => {
  ev.preventDefault(); showErr(''); ['name', 'email', 'password', 'confirmPassword'].forEach((n) => fieldErr(n, ''));
  const d = Object.fromEntries(new FormData(form));
  let bad = false;
  if (page === 'register') {
    if (!d.name || d.name.trim().length < 2) { fieldErr('name', 'Enter your full name (at least 2 characters).'); bad = true; }
    if (!/[A-Za-z]/.test(d.password) || !/\d/.test(d.password) || d.password.length < 8) { fieldErr('password', 'Use at least 8 characters with a letter and a number.'); bad = true; }
    if (d.password !== d.confirmPassword) { fieldErr('confirmPassword', 'Passwords do not match.'); bad = true; }
  }
  if (!emailOk(d.email || '')) { fieldErr('email', 'Enter a valid email address.'); bad = true; }
  if (page === 'login' && !d.password) { fieldErr('password', 'Enter your password.'); bad = true; }
  if (bad) return;

  const btn = form.querySelector('button[type=submit]'); btn.disabled = true; const label = btn.textContent; btn.textContent = 'Please wait...';
  try {
    const res = await api(page === 'register' ? '/api/auth/register' : '/api/auth/login', { method: 'POST', body: d, auth: false });
    saveSession(res.token, res.user);
    const next = new URLSearchParams(location.search).get('next');
    sessionStorage.setItem('cf_flash', page === 'register' ? 'Welcome to Campus Find!' : `Welcome back, ${res.user.name}.`);
    // only allow same-site page names as redirect targets
    location.href = next && /^[a-z-]+(\.html)?(\?[\w=&-]*)?$/i.test(next) ? next : 'index.html';
  } catch (e) {
    if (e.details?.length) e.details.forEach((x) => fieldErr(x.field, x.message));
    showErr(e.message); toast(e.message, 'error');
    btn.disabled = false; btn.textContent = label;
  }
});
