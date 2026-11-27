import { getUser, isTokenValid, clearSession, currentPage } from './api.js';

// ---------- theme ----------
export function initTheme() {
  const saved = localStorage.getItem('cf_theme');
  const dark = saved ? saved === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
}
export function toggleTheme() {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next; localStorage.setItem('cf_theme', next);
}

// ---------- toasts ----------
export function toast(message, type = 'info') {
  let box = document.getElementById('toasts');
  if (!box) { box = document.createElement('div'); box.id = 'toasts'; box.setAttribute('aria-live', 'polite'); document.body.append(box); }
  const t = document.createElement('div');
  t.className = `toast ${type}`; t.textContent = message; // textContent: never inject HTML
  box.append(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, 4000);
}

// ---------- layout ----------
export function renderLayout(active = '') {
  initTheme();
  const user = isTokenValid() ? getUser() : null;
  if (!user) clearSession();
  const link = (href, label) => `<a href="${href}" ${active === href ? 'aria-current="page"' : ''}>${label}</a>`;
  const nav = document.createElement('header');
  nav.className = 'site-header';
  nav.innerHTML = `
    <a class="brand" href="index.html" aria-label="Campus Find home"><span class="brand-mark">CF</span> Campus Find</a>
    <button class="menu-btn" id="menuBtn" aria-label="Toggle menu" aria-expanded="false">Menu</button>
    <nav id="mainNav" aria-label="Main">
      ${link('index.html', 'Home')}${link('lost.html', 'Lost Items')}${link('found.html', 'Found Items')}
      ${user ? link('report-lost.html', 'Report Lost') + link('report-found.html', 'Report Found') + link('dashboard.html', 'Dashboard') : ''}
      ${user?.role === 'admin' ? link('admin.html', 'Admin') : ''}
      <button class="icon-btn" id="themeBtn" aria-label="Toggle dark mode">Theme</button>
      ${user ? `<button class="btn btn-ghost" id="logoutBtn">Log out</button>` : `${link('login.html', 'Log in')}<a class="btn btn-primary" href="register.html">Sign up</a>`}
    </nav>`;
  document.body.prepend(nav);
  const footer = document.createElement('footer');
  footer.className = 'site-footer';
  footer.innerHTML = '<p>Campus Find: Lost &amp; Found for Sai University. Ownership suggestions are never proof of ownership; claims are reviewed by administrators.</p>';
  document.body.append(footer);

  const menuBtn = nav.querySelector('#menuBtn'), main = nav.querySelector('#mainNav');
  menuBtn.onclick = () => { const o = main.classList.toggle('open'); menuBtn.setAttribute('aria-expanded', o); };
  nav.querySelector('#themeBtn').onclick = toggleTheme;
  nav.querySelector('#logoutBtn')?.addEventListener('click', () => { clearSession(); sessionStorage.setItem('cf_flash', 'You have been logged out.'); location.href = 'index.html'; });

  const flash = sessionStorage.getItem('cf_flash');
  if (flash) { sessionStorage.removeItem('cf_flash'); toast(flash, 'info'); }
  return user;
}

// Protect a page: redirects to login if not signed in (and to home if admin is required).
export function requireAuth({ admin = false } = {}) {
  const user = isTokenValid() ? getUser() : null;
  if (!user) { location.replace(`login.html?next=${encodeURIComponent(currentPage())}`); return null; }
  if (admin && user.role !== 'admin') { sessionStorage.setItem('cf_flash', 'Admin access required.'); location.replace('index.html'); return null; }
  return user;
}

export const el = (tag, props = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    // aria-*, data-* and role must be real attributes (assistive technology reads attributes, not expando properties)
    if (k.startsWith('aria-') || k.startsWith('data-') || k === 'role') e.setAttribute(k, v); else e[k] = v;
  }
  e.append(...kids); return e;
};
