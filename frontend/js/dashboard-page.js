import { api } from './api.js';
import { renderLayout, requireAuth, toast, el } from './ui.js';
import { fmtDate, statusBadge, imageBox, emptyState, confirmDialog } from './common.js';

const user = requireAuth();
if (!user) throw new Error('redirecting');
renderLayout('dashboard.html');
const $ = (id) => document.getElementById(id);
$('hello').textContent = `Welcome, ${user.name || 'student'}`;
const say = (m) => { $('liveMsg').textContent = ''; setTimeout(() => { $('liveMsg').textContent = m; }, 50); };

// ---- accessible tabs: arrow keys, Home/End, roving tabindex ----
const tabs = [...document.querySelectorAll('[role=tab]')];
function selectTab(t, focus = false) {
  tabs.forEach((x) => { const on = x === t; x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1; x.classList.toggle('active', on); $(x.getAttribute('aria-controls')).hidden = !on; });
  if (focus) t.focus();
}
tabs.forEach((t, i) => {
  t.addEventListener('click', () => selectTab(t));
  t.addEventListener('keydown', (e) => {
    const k = { ArrowRight: (i + 1) % tabs.length, ArrowLeft: (i - 1 + tabs.length) % tabs.length, Home: 0, End: tabs.length - 1 }[e.key];
    if (k !== undefined) { e.preventDefault(); selectTab(tabs[k], true); }
  });
});
selectTab(tabs[0]);

const stat = (label, value) => el('div', { className: 'stat' }, el('strong', { textContent: String(value) }), el('span', { className: 'muted small', textContent: label }));
const failBox = (box, e) => { box.replaceChildren(emptyState('Could not load', e.message)); box.querySelector('.empty')?.setAttribute('role', 'alert'); toast(e.message, 'error'); };

async function loadAll() {
  let items = [], claims = [], sum = null;
  try { sum = (await api('/api/items/me/summary')).summary; } catch (e) { toast(e.message, 'error'); }
  try { items = (await api('/api/items?mine=true&limit=50&sort=newest')).items; renderReports(items, sum); } catch (e) { failBox($('reports'), e); }
  try { claims = (await api('/api/claims/my')).claims; renderClaims(claims); } catch (e) { failBox($('claims'), e); }
  const n = (v, fallback) => (Number.isFinite(v) ? v : fallback);
  $('stats').replaceChildren(
    stat('My reports', n(sum?.totalReports, items.length)),
    stat('Open', n(sum?.open, items.filter((i) => i.status === 'open').length)),
    stat('Recovered', n(sum?.resolved, items.filter((i) => i.status === 'resolved').length)),
    stat('Claims submitted', n(sum?.claimsTotal, claims.length)),
    stat('Claims pending', n(sum?.claimsPending, claims.filter((c) => c.status === 'pending').length)));
  renderActivity(items, claims);
  loadNotes();
}

function renderReports(items, sum) {
  const box = $('reports');
  if (!items.length) return box.replaceChildren(emptyState('No reports yet', 'Report a lost or found item to see it here.', 'report-lost.html', 'Report lost item'));
  const more = sum && sum.totalReports > items.length ? [el('p', { className: 'muted small', textContent: `Showing your latest ${items.length} of ${sum.totalReports} reports.` })] : [];
  box.replaceChildren(...items.map((i) => el('div', { className: 'claim-row' },
    imageBox(i, 'mini-img'),
    el('a', { href: `item.html?id=${i._id}`, textContent: i.title }),
    el('span', { className: 'tag', textContent: i.listingType }), statusBadge(i.status),
    el('span', { className: 'muted small', textContent: `${i.location} · ${fmtDate(i.eventDate)}` }),
    el('span', { className: 'row-actions' },
      ...(i.status !== 'resolved' ? [el('a', { className: 'btn btn-ghost small-btn', href: `edit-item.html?id=${i._id}`, textContent: 'Edit', 'aria-label': `Edit ${i.title}` })] : []),
      el('button', { className: 'btn btn-ghost danger small-btn', textContent: 'Delete', 'aria-label': `Delete ${i.title}`, onclick: async () => {
        if (!(await confirmDialog(`Delete "${i.title}" and any claims on it?`, 'Delete'))) return;
        try { await api(`/api/items/${i._id}`, { method: 'DELETE' }); toast('Listing deleted.', 'success'); say('Listing deleted.'); loadAll(); } catch (e) { toast(e.message, 'error'); }
      } })))), ...more);
}

function renderClaims(claims) {
  const box = $('claims');
  if (!claims.length) return box.replaceChildren(emptyState('No claims yet', 'Find your item on the Found Items page and submit a claim.', 'found.html', 'Browse found items'));
  box.replaceChildren(...claims.map((c) => el('div', { className: 'claim-row' },
    el('a', { href: `item.html?id=${c.itemId?._id}`, textContent: c.itemId?.title || 'Removed item' }), statusBadge(c.status),
    el('span', { className: 'muted small', textContent: fmtDate(c.createdAt) }),
    ...(c.adminNote ? [el('span', { className: 'muted small', textContent: `Admin note: ${c.adminNote}` })] : []))));
}

function renderActivity(items, claims) {
  const ev = [
    ...items.map((i) => ({ at: i.createdAt, text: `You reported a ${i.listingType} item: ${i.title}`, href: `item.html?id=${i._id}` })),
    ...claims.map((c) => ({ at: c.createdAt, text: `You claimed "${c.itemId?.title || 'a removed item'}" (${c.status})`, href: c.itemId ? `item.html?id=${c.itemId._id}` : null })),
  ].sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 8);
  $('activity').replaceChildren(...(ev.length ? ev.map((e) => el('div', { className: 'claim-row' }, e.href ? el('a', { href: e.href, textContent: e.text }) : el('span', { textContent: e.text }), el('span', { className: 'muted small', textContent: fmtDate(e.at) })))
    : [emptyState('No activity yet', 'Your reports and claims will appear here.')]));
}

async function loadNotes() {
  const box = $('notes');
  try {
    const r = await api('/api/notifications');
    $('unread').hidden = !r.unread; $('unread').textContent = r.unread;
    if (!r.notifications.length) return box.replaceChildren(emptyState('No notifications', 'You will see claim updates and possible matches here.'));
    box.replaceChildren(...r.notifications.map((n) => {
      const row = el('div', { className: 'claim-row' + (n.read ? '' : ' unread') },
        el('span', { textContent: n.message }), el('span', { className: 'muted small', textContent: fmtDate(n.createdAt) }));
      if (!n.read) row.append(el('button', { className: 'btn btn-ghost small-btn', textContent: 'Mark read', onclick: async () => {
        try { await api(`/api/notifications/${n._id}/read`, { method: 'PATCH' }); loadNotes(); say('Notification marked as read.'); } catch (e) { toast(e.message, 'error'); }
      } }));
      return row;
    }));
  } catch (e) { failBox(box, e); }
}
loadAll();
