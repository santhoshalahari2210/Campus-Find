import { api } from './api.js';
import { renderLayout, requireAuth, toast, el } from './ui.js';
import { fmtDate, statusBadge, imageBox, emptyState, confirmDialog } from './common.js';

if (!requireAuth({ admin: true })) throw new Error('redirecting');
renderLayout('admin.html');
const $ = (id) => document.getElementById(id);
const say = (m) => { $('liveMsg').textContent = ''; setTimeout(() => { $('liveMsg').textContent = m; }, 50); };
const stat = (label, value) => el('div', { className: 'stat' }, el('strong', { textContent: String(value) }), el('span', { className: 'muted small', textContent: label }));
const num = (v) => (Number.isFinite(Number(v)) && Number(v) >= 0 ? Math.round(Number(v)) : 0);

// ---- chart data is cleaned before drawing: bad rows dropped, labels and counts made safe ----
export function normalizeRows(rows, labelMap = {}) {
  if (!Array.isArray(rows)) return [];
  return rows.filter((r) => r && typeof r === 'object')
    .map((r) => { const raw = r._id == null || r._id === '' ? 'Unknown' : String(r._id); return { label: labelMap[raw] || raw, count: num(r.count) }; });
}
export function lastDays(rows, n = 14) {
  const map = new Map(normalizeRows(rows).map((r) => [r.label, r.count]));
  return Array.from({ length: n }, (_, i) => { const d = new Date(Date.now() - (n - 1 - i) * 86400000).toISOString().slice(0, 10); return { label: d.slice(5), count: map.get(d) || 0 }; });
}
function bars(title, rows) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  const total = rows.reduce((n, r) => n + r.count, 0);
  const box = el('div', { className: 'chart card-lite', role: 'group' }, el('h3', { textContent: title }));
  box.setAttribute('aria-label', `${title}: ${rows.map((r) => `${r.label} ${r.count}`).join(', ') || 'no data'}`);
  if (!total) { box.append(el('p', { className: 'muted small', textContent: 'No data yet.' })); return box; }
  rows.forEach((r) => {
    const fill = el('span', { className: 'bar-fill' }); fill.style.width = `${(r.count / max) * 100}%`;
    box.append(el('div', { className: 'bar-row', 'aria-hidden': 'true' }, el('span', { className: 'bar-label small', textContent: r.label }), el('span', { className: 'bar' }, fill), el('span', { className: 'small', textContent: String(r.count) })));
  });
  return box;
}
const STATUS_LABEL = { open: 'Open', claim_pending: 'Claim pending', resolved: 'Resolved' };

async function loadStats() {
  try {
    const { stats: s = {} } = await api('/api/admin/stats');
    $('stats').replaceChildren(stat('Total items', num(s.total)), stat('Lost', num(s.lost)), stat('Found', num(s.found)), stat('Pending claims', num(s.pendingClaims)), stat('Approved claims', num(s.approvedClaims)), stat('Rejected claims', num(s.rejectedClaims)), stat('Resolved items', num(s.resolved)), stat('Users', num(s.users)));
    $('charts').replaceChildren(bars('Listings by category', normalizeRows(s.byCategory)), bars('Listings by status', normalizeRows(s.byStatus, STATUS_LABEL)), bars('Reports, last 14 days', lastDays(s.perDay)));
  } catch (e) { toast(e.message, 'error'); }
}

// ---- claim review dialog: Cancel does nothing; only Approve/Reject call the API ----
function reviewDialog(claim) {
  return new Promise((resolve) => {
    const d = el('dialog', { className: 'modal review-modal' });
    d.setAttribute('aria-labelledby', 'rvTitle');
    const note = el('textarea', { id: 'rvNote', maxLength: 300, rows: 3 });
    const err = el('p', { className: 'form-error', hidden: true }); err.setAttribute('role', 'alert');
    const cancel = el('button', { type: 'button', className: 'btn btn-ghost', textContent: 'Cancel' });
    const reject = el('button', { type: 'button', className: 'btn btn-ghost danger', textContent: 'Reject' });
    const approve = el('button', { type: 'button', className: 'btn btn-primary', textContent: 'Approve' });
    const busy = (on, label) => { [cancel, reject, approve].forEach((b) => { b.disabled = on; }); if (on) label.textContent = 'Working...'; };
    const act = (status, btn) => async () => {
      const prev = btn.textContent; err.hidden = true; busy(true, btn);
      try { const r = await api(`/api/admin/claims/${claim._id}`, { method: 'PATCH', body: { status, adminNote: note.value.trim() } }); d.close(); resolve(r.claim); }
      catch (e) { err.textContent = e.message; err.hidden = false; busy(false, btn); btn.textContent = prev; }
    };
    approve.onclick = act('approved', approve); reject.onclick = act('rejected', reject); cancel.onclick = () => { d.close(); resolve(null); };
    d.addEventListener('cancel', () => resolve(null)); // Escape key
    d.addEventListener('close', () => { d.remove(); resolve(null); });
    const row = (k, v) => el('p', {}, el('strong', { textContent: `${k}: ` }), v || 'Not provided');
    d.append(el('h2', { id: 'rvTitle', textContent: 'Review claim' }),
      row('Item', claim.itemId?.title), row('Claimant', `${claim.claimantId?.name || 'Unknown'} (${claim.claimantId?.email || ''})`),
      row('Ownership explanation', claim.ownershipExplanation), row('Identifying details', claim.identifyingDetails), row('Supporting info', claim.supportingInfo),
      el('label', { htmlFor: 'rvNote', className: 'small', textContent: 'Optional note to the student (max 300 characters)' }), note, err,
      el('div', { className: 'row end' }, cancel, reject, approve));
    document.body.append(d); d.showModal(); approve.focus();
  });
}
async function review(claim) {
  const done = await reviewDialog(claim);
  if (!done) return;
  toast(`Claim ${done.status}.`, 'success'); say(`Claim ${done.status}.`);
  await Promise.all([loadClaims(), loadItems(), loadStats()]); // everything affected is refreshed
}

async function loadClaims() {
  const box = $('claimList'), f = $('claimFilter').value;
  try {
    const { claims = [] } = await api('/api/admin/claims' + (f ? `?status=${f}` : ''));
    if (!claims.length) return box.replaceChildren(emptyState('No claims here', 'Nothing matches this filter.'));
    box.replaceChildren(...claims.map((c) => {
      const card = el('article', { className: 'claim-card' },
        el('div', { className: 'row' }, el('a', { href: `item.html?id=${c.itemId?._id}`, textContent: c.itemId?.title || 'Removed item' }), statusBadge(c.status)),
        el('p', { className: 'muted small', textContent: `By ${c.claimantId?.name || 'Unknown'} (${c.claimantId?.email || ''}) · ${fmtDate(c.createdAt)}` }),
        el('p', {}, el('strong', { textContent: 'Identifying details: ' }), c.identifyingDetails),
        ...(c.adminNote ? [el('p', { className: 'muted small', textContent: `Admin note: ${c.adminNote}` })] : []));
      if (c.status === 'pending') card.append(el('div', { className: 'row end' }, el('button', { className: 'btn btn-primary', textContent: 'Review claim', 'aria-label': `Review claim for ${c.itemId?.title || 'item'}`, onclick: () => review(c) })));
      return card;
    }));
  } catch (e) { box.replaceChildren(emptyState('Could not load claims', e.message)); }
}

async function loadItems() {
  const box = $('itemList');
  try {
    const { items = [] } = await api('/api/admin/items');
    if (!items.length) return box.replaceChildren(emptyState('No listings', 'Nothing has been reported yet.'));
    box.replaceChildren(...items.map((i) => {
      const sel = el('select', {}); sel.setAttribute('aria-label', `Status of ${i.title}`);
      Object.entries(STATUS_LABEL).forEach(([v, t]) => sel.append(el('option', { value: v, textContent: t, selected: i.status === v })));
      sel.onchange = async () => { try { await api(`/api/items/${i._id}`, { method: 'PATCH', body: { status: sel.value } }); toast('Status updated.', 'success'); say('Status updated.'); i.status = sel.value; loadStats(); } catch (e) { toast(e.message, 'error'); sel.value = i.status; } };
      return el('div', { className: 'claim-row' }, imageBox(i, 'mini-img'),
        el('a', { href: `item.html?id=${i._id}`, textContent: i.title }), el('span', { className: 'tag', textContent: i.listingType }),
        el('span', { className: 'muted small', textContent: `${i.reportedBy?.name || 'Unknown'} · ${fmtDate(i.createdAt)}` }), sel,
        el('button', { className: 'btn btn-ghost danger small-btn', textContent: 'Delete', 'aria-label': `Delete ${i.title}`, onclick: async () => {
          if (!(await confirmDialog(`Delete "${i.title}" and its claims?`, 'Delete'))) return;
          try { await api(`/api/items/${i._id}`, { method: 'DELETE' }); toast('Listing deleted.', 'success'); await Promise.all([loadItems(), loadClaims(), loadStats()]); } catch (e) { toast(e.message, 'error'); }
        } }));
    }));
  } catch (e) { box.replaceChildren(emptyState('Could not load listings', e.message)); }
}
$('claimFilter').addEventListener('change', loadClaims);
loadStats(); loadClaims(); loadItems();
