import { api } from './api.js';
import { renderLayout } from './ui.js';
import { CATEGORIES, itemCard, skeletons, emptyState } from './common.js';

document.documentElement.classList.add('js');
renderLayout('index.html');
const $ = (id) => document.getElementById(id);

// ---- search and categories ----
$('heroSearch').addEventListener('submit', (e) => { e.preventDefault(); const q = $('heroQ').value.trim(); location.href = q ? `lost.html?q=${encodeURIComponent(q)}` : 'lost.html'; });
$('cats').replaceChildren(...CATEGORIES.map((c) => { const a = document.createElement('a'); a.className = 'cat-card'; a.href = `lost.html?category=${encodeURIComponent(c)}`; a.innerHTML = '<span class="cat-dot" aria-hidden="true"></span>'; a.append(c); return a; }));

// ---- real database data ----
async function loadStats() {
  try {
    const { stats } = await api('/api/stats/public', { auth: false });
    document.querySelectorAll('#homeStats [data-k]').forEach((n) => { n.textContent = Number(stats[n.dataset.k] ?? 0).toLocaleString('en-IN'); });
  } catch { /* numbers stay as dashes if the API is unreachable */ }
}
async function loadRecent(type, gridId) {
  const grid = $(gridId); grid.replaceChildren(...skeletons(4));
  try {
    const { items } = await api(`/api/items?type=${type}&limit=4&sort=newest`, { auth: false });
    grid.replaceChildren(...(items.length ? items.map(itemCard) : [emptyState(`No ${type} items yet`, 'Be the first to report one.', `report-${type}.html`, `Report ${type} item`)]));
  } catch (e) { grid.replaceChildren(emptyState('Could not load items', e.message)); }
}
loadStats(); loadRecent('lost', 'lostGrid'); loadRecent('found', 'foundGrid');

// ---- scroll reveal (content is visible immediately when reduced motion is requested) ----
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduce || !('IntersectionObserver' in window)) document.querySelectorAll('.reveal').forEach((e) => e.classList.add('in'));
else { const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.12 }); document.querySelectorAll('.reveal').forEach((e) => io.observe(e)); }

// ---- 3D hero: lazy, optional, never blocks the page ----
const hero = $('hero'), status = $('sceneStatus'), toggle = $('sceneToggle');
const fallback = (why) => { hero.classList.add('no-3d'); status.hidden = true; if (why) console.info('3D scene not shown:', why); };
(async () => {
  try {
    if (navigator.connection?.saveData) return fallback('data saver is on');
    await new Promise((r) => ('requestIdleCallback' in window ? requestIdleCallback(r, { timeout: 1500 }) : setTimeout(r, 200)));
    const { initScene } = await import('./scene3d.js');
    const scene = await initScene($('scene'), hero);
    if (!scene) return fallback('WebGL unavailable');
    hero.classList.add('ready'); status.hidden = true; toggle.hidden = false;
    const label = () => { toggle.textContent = scene.paused ? 'Play motion' : 'Pause motion'; toggle.setAttribute('aria-pressed', String(scene.paused)); };
    label(); toggle.onclick = () => { scene.setPaused(!scene.paused); label(); };
    addEventListener('pagehide', () => scene.dispose());
  } catch (e) { console.error('3D scene failed, using the static hero:', e); fallback(); }
})();
