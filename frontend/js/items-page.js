import { api } from './api.js';
import { renderLayout, toast, el } from './ui.js';
import { CATEGORIES, LOCATIONS, itemCard, skeletons, emptyState, fillSelect } from './common.js';

const type = document.body.dataset.type; // 'lost' | 'found'
renderLayout(`${type}.html`);
const $ = (id) => document.getElementById(id);
const state = { page: 1, q: '', category: '', location: '', status: '', sort: 'newest' };

fillSelect($('category'), CATEGORIES, 'All categories');
// Deep links from the home page: lost.html?q=laptop&category=Electronics
const qs = new URLSearchParams(location.search);
if (qs.get('q')) { state.q = qs.get('q').slice(0, 100); $('q').value = state.q; }
if (CATEGORIES.includes(qs.get('category'))) { state.category = qs.get('category'); $('category').value = state.category; }
const chips = $('chips');
['', ...LOCATIONS].forEach((l) => {
  const b = el('button', { type: 'button', className: 'chip' + (l === '' ? ' active' : ''), textContent: l || 'All locations' });
  b.onclick = () => { state.location = l; state.page = 1; chips.querySelectorAll('.chip').forEach((c) => c.classList.toggle('active', c === b)); load(); };
  chips.append(b);
});

async function load() {
  $('grid').replaceChildren(...skeletons());
  try {
    const p = new URLSearchParams({ type, page: state.page, limit: 12, sort: state.sort });
    ['q', 'category', 'location', 'status'].forEach((k) => state[k] && p.set(k, state[k]));
    const r = await api('/api/items?' + p, { auth: false });
    $('grid').replaceChildren();
    if (!r.items.length) $('grid').append(emptyState('No items found', 'Try changing your filters, or report an item yourself.', `report-${type}.html`, `Report ${type} item`));
    else r.items.forEach((i) => $('grid').append(itemCard(i)));
    $('count').textContent = `${r.total} item${r.total === 1 ? '' : 's'}`;
    $('prev').disabled = r.page <= 1; $('next').disabled = r.page >= r.pages;
    $('pageInfo').textContent = r.pages ? `Page ${r.page} of ${r.pages}` : '';
  } catch (e) { $('grid').replaceChildren(emptyState('Could not load items', e.message)); toast(e.message, 'error'); }
}

let t;
$('q').addEventListener('input', (e) => { clearTimeout(t); t = setTimeout(() => { state.q = e.target.value.trim(); state.page = 1; load(); }, 350); });
['category', 'status', 'sort'].forEach((id) => $(id).addEventListener('change', (e) => { state[id] = e.target.value; state.page = 1; load(); }));
$('prev').onclick = () => { state.page--; load(); scrollTo({ top: 0 }); };
$('next').onclick = () => { state.page++; load(); scrollTo({ top: 0 }); };
load();
