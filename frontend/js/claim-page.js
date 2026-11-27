import { api } from './api.js';
import { renderLayout, requireAuth, toast, el } from './ui.js';
import { imageBox, fmtDate, statusBadge } from './common.js';

if (!requireAuth()) throw new Error('redirecting');
renderLayout('');
const itemId = new URLSearchParams(location.search).get('item');
const form = document.getElementById('claimForm'), summary = document.getElementById('summary'), errBox = document.getElementById('formError');
const fieldErr = (n, m) => { const e = form.querySelector(`[data-err="${n}"]`); if (e) e.textContent = m || ''; };

async function loadItem() {
  if (!itemId) { form.hidden = true; summary.textContent = 'Choose an item to claim from the Found Items page.'; return; }
  try {
    const { item } = await api(`/api/items/${itemId}`, { auth: false });
    summary.replaceChildren(imageBox(item, 'mini-img'), el('div', {}, el('strong', { textContent: item.title }), el('p', { className: 'muted small', textContent: `${item.category} · ${item.location} · ${fmtDate(item.eventDate)}` }), statusBadge(item.status)));
    if (item.status === 'resolved') { form.hidden = true; toast('This item has already been resolved.', 'info'); }
  } catch (e) { form.hidden = true; summary.textContent = e.message; }
}

form.addEventListener('submit', async (ev) => {
  ev.preventDefault(); errBox.hidden = true; ['ownershipExplanation', 'identifyingDetails'].forEach((n) => fieldErr(n, ''));
  const d = Object.fromEntries(new FormData(form)); let bad = false;
  if (d.ownershipExplanation.trim().length < 20) { fieldErr('ownershipExplanation', 'Explain in at least 20 characters why this is yours.'); bad = true; }
  if (d.identifyingDetails.trim().length < 3) { fieldErr('identifyingDetails', 'Give details only the owner would know.'); bad = true; }
  if (bad) return;
  const btn = form.querySelector('button[type=submit]'); btn.disabled = true;
  try {
    await api('/api/claims', { method: 'POST', body: { itemId, ...d } });
    form.hidden = true; document.getElementById('done').hidden = false; toast('Claim submitted.', 'success'); loadMine();
  } catch (e) { errBox.textContent = e.message; errBox.hidden = false; (e.details || []).forEach((x) => fieldErr(x.field, x.message)); btn.disabled = false; }
});

async function loadMine() {
  const box = document.getElementById('mine');
  try {
    const { claims } = await api('/api/claims/my');
    box.replaceChildren(...(claims.length ? claims.map((c) => el('div', { className: 'claim-row' },
      el('a', { href: `item.html?id=${c.itemId?._id}`, textContent: c.itemId?.title || 'Removed item' }), statusBadge(c.status),
      el('span', { className: 'muted small', textContent: fmtDate(c.createdAt) }),
      ...(c.adminNote ? [el('span', { className: 'muted small', textContent: `Note: ${c.adminNote}` })] : []))) : [el('p', { className: 'muted', textContent: 'You have not submitted any claims yet.' })]));
  } catch (e) { box.textContent = e.message; }
}
loadItem(); loadMine();
