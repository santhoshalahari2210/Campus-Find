import { api, getUser, isTokenValid } from './api.js';
import { renderLayout, toast, el } from './ui.js';
import { imageBox, fmtDate, statusBadge, confirmDialog, itemCard } from './common.js';

const user = renderLayout('');
const id = new URLSearchParams(location.search).get('id');
const root = document.getElementById('detail');

async function load() {
  if (!id) return root.replaceChildren(el('p', { className: 'empty', textContent: 'No item selected.' }));
  try {
    const { item } = await api(`/api/items/${id}`, { auth: false });
    document.title = `${item.title} | Campus Find`;
    const isOwner = user && item.reportedBy?._id === getUser()?.id;
    const actions = el('div', { className: 'row' });
    if (item.listingType === 'found' && item.status !== 'resolved' && !isOwner)
      actions.append(el('a', { className: 'btn btn-primary', href: user ? `claim.html?item=${item._id}` : `login.html?next=${encodeURIComponent('claim.html?item=' + item._id)}`, textContent: 'Claim this item' }));
    if (item.listingType === 'lost' && item.status !== 'resolved' && !isOwner)
      actions.append(el('a', { className: 'btn btn-primary', href: 'report-found.html', textContent: 'I found this: report it' }));
    if ((isOwner && item.status !== 'resolved') || user?.role === 'admin') actions.append(el('a', { className: 'btn btn-ghost', href: `edit-item.html?id=${item._id}`, textContent: 'Edit listing' }));
    if (isOwner || user?.role === 'admin') {
      actions.append(el('button', {
        className: 'btn btn-ghost danger', textContent: 'Delete listing',
        onclick: async () => {
          if (!(await confirmDialog('Delete this listing and any claims on it? This cannot be undone.', 'Delete'))) return;
          try { await api(`/api/items/${item._id}`, { method: 'DELETE' }); sessionStorage.setItem('cf_flash', 'Listing deleted.'); location.href = `${item.listingType}.html`; }
          catch (e) { toast(e.message, 'error'); }
        } }));
    }
    const dl = el('dl', { className: 'facts' });
    [['Category', item.category], ['Location', item.location], [item.listingType === 'lost' ? 'Date lost' : 'Date found', fmtDate(item.eventDate)], ['Listing type', item.listingType === 'lost' ? 'Lost item' : 'Found item'], ['Reported by', item.reportedBy?.name || 'Student'], ['Posted', fmtDate(item.createdAt)]]
      .forEach(([k, v]) => dl.append(el('dt', { textContent: k }), el('dd', { textContent: v })));
    root.replaceChildren(
      imageBox(item, 'detail-img'),
      el('div', {}, statusBadge(item.status), el('h1', { textContent: item.title }),
        el('p', { className: 'desc', textContent: item.description }), dl, actions));
    loadMatches(item);
  } catch (e) {
    root.replaceChildren(el('div', { className: 'empty' }, el('h3', { textContent: e.status === 404 || e.status === 400 ? 'Item not found' : 'Could not load item' }), el('p', { className: 'muted', textContent: e.message }), el('a', { className: 'btn btn-primary', href: 'index.html', textContent: 'Back home' })));
  }
}

async function loadMatches(item) {
  if (item.status === 'resolved') return;
  try {
    const r = await api(`/api/items/${id}/matches`, { auth: false });
    if (!r.matches.length) return;
    const sec = document.getElementById('matches'); sec.hidden = false;
    const list = sec.querySelector('.grid');
    r.matches.forEach((m) => {
      const wrap = el('div', {}, itemCard(m.item),
        el('p', { className: 'muted small', textContent: `Match score ${m.score}/100 (category ${m.breakdown.category}, location ${m.breakdown.location}, date ${m.breakdown.date}, keywords ${m.breakdown.keywords})` }));
      list.append(wrap);
    });
  } catch { /* matches are optional */ }
}
load();
