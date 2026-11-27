import { API_BASE } from './config.js';
import { el } from './ui.js';

export const CATEGORIES = ['Bags', 'Electronics', 'Keys', 'Bottles', 'Headphones', 'ID Cards', 'Books', 'Clothing', 'Other'];
// Placeholder campus locations: replace with verified Sai University names when available.
export const LOCATIONS = ['Central Library', 'Cafeteria', 'Academic Block A', 'Academic Block B', 'Sports Complex', 'Main Gate', 'Courtyard', 'Other'];
const STATUS = { open: 'Open', claim_pending: 'Claim pending', resolved: 'Resolved', pending: 'Pending', approved: 'Approved', rejected: 'Rejected' };

export const fmtDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
export const imgSrc = (u) => (!u ? '' : u.startsWith('/') ? API_BASE + u : u);
export const statusBadge = (s) => el('span', { className: `badge ${s}`, textContent: STATUS[s] || s });

export function imageBox(item, cls = 'card-img') {
  const box = el('div', { className: cls }), src = imgSrc(item.imageUrl);
  if (src) { const i = el('img', { src, alt: item.title, loading: 'lazy' }); i.onerror = () => { i.remove(); box.textContent = item.category; }; box.append(i); }
  else box.textContent = item.category;
  return box;
}

export function itemCard(item) {
  const a = el('a', { className: 'item-card', href: `item.html?id=${item._id}` });
  a.append(imageBox(item),
    el('div', { className: 'card-body' },
      el('div', { className: 'row' }, el('span', { className: 'tag', textContent: item.category }), statusBadge(item.status)),
      el('h3', { textContent: item.title }),
      el('p', { className: 'muted small', textContent: `${item.location} · ${fmtDate(item.eventDate)}` }),
      el('span', { className: 'link', textContent: 'View details' })));
  return a;
}

export const skeletons = (n = 6) => Array.from({ length: n }, () => el('div', { className: 'item-card skeleton' }));

export function emptyState(title, msg, href, label) {
  const d = el('div', { className: 'empty' }, el('h3', { textContent: title }), el('p', { className: 'muted', textContent: msg }));
  if (href) d.append(el('a', { className: 'btn btn-primary', href, textContent: label }));
  return d;
}

export function fillSelect(sel, values, placeholder) {
  if (placeholder !== undefined) sel.append(el('option', { value: '', textContent: placeholder }));
  values.forEach((v) => sel.append(el('option', { value: v, textContent: v })));
}

export function confirmDialog(message, okLabel = 'Confirm') {
  return new Promise((resolve) => {
    const d = el('dialog', { className: 'modal' });
    d.append(el('p', { textContent: message }),
      el('div', { className: 'row end' },
        el('button', { className: 'btn btn-ghost', textContent: 'Cancel', onclick: () => d.close('no') }),
        el('button', { className: 'btn btn-primary', textContent: okLabel, onclick: () => d.close('yes') })));
    d.addEventListener('close', () => { resolve(d.returnValue === 'yes'); d.remove(); });
    document.body.append(d); d.showModal();
  });
}
