import { api, getUser } from './api.js';
import { renderLayout, requireAuth, toast, el } from './ui.js';
import { CATEGORIES, LOCATIONS, fillSelect } from './common.js';

if (!requireAuth()) throw new Error('redirecting');
renderLayout('');
const id = new URLSearchParams(location.search).get('id');
const form = document.getElementById('editForm'), errBox = document.getElementById('formError'), loadErr = document.getElementById('loadError');
const FIELDS = ['title', 'category', 'location', 'eventDate', 'description'];
let original = null;
document.getElementById('cancel').href = id ? `item.html?id=${id}` : 'dashboard.html';
fillSelect(form.category, CATEGORIES); fillSelect(form.location, LOCATIONS);
form.eventDate.max = new Date().toISOString().slice(0, 10);
const fieldErr = (n, m) => { const e = form.querySelector(`[data-err="${n}"]`); if (e) e.textContent = m || ''; };

const preview = document.getElementById('preview');
form.image.addEventListener('change', () => {
  const f = form.image.files[0]; preview.replaceChildren();
  if (!f) return;
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type) || f.size > 3 * 1024 * 1024) { toast('Use a JPG, PNG or WEBP image up to 3MB.', 'error'); form.image.value = ''; return; }
  preview.append(el('img', { src: URL.createObjectURL(f), alt: 'Selected image preview' }));
});

async function load() {
  form.hidden = true;
  if (!id) { loadErr.textContent = 'No listing selected.'; loadErr.hidden = false; return; }
  try {
    const { item } = await api(`/api/items/${id}`, { auth: false });
    const me = getUser();
    if (item.reportedBy?._id !== me?.id && me?.role !== 'admin') { loadErr.textContent = 'You can only edit your own listings.'; loadErr.hidden = false; return; }
    if (item.status === 'resolved' && me?.role !== 'admin') { loadErr.textContent = 'A resolved listing can no longer be edited.'; loadErr.hidden = false; return; }
    original = { title: item.title, category: item.category, location: item.location, eventDate: String(item.eventDate).slice(0, 10), description: item.description };
    if (!LOCATIONS.includes(item.location)) form.location.append(el('option', { value: item.location, textContent: item.location }));
    FIELDS.forEach((k) => { form[k].value = original[k]; });
    form.hidden = false; form.title.focus();
  } catch (e) { loadErr.textContent = e.message; loadErr.hidden = false; }
}

function validate() {
  FIELDS.forEach((n) => fieldErr(n, ''));
  let ok = true; const need = (n, c, m) => { if (!c) { fieldErr(n, m); ok = false; } };
  need('title', form.title.value.trim().length >= 3, 'Title must be at least 3 characters.');
  need('category', form.category.value, 'Choose a category.');
  need('location', form.location.value, 'Choose a location.');
  need('description', form.description.value.trim().length >= 10, 'Describe the item in at least 10 characters.');
  need('eventDate', form.eventDate.value && new Date(form.eventDate.value) <= new Date(), 'Pick a valid date that is not in the future.');
  return ok;
}

form.addEventListener('submit', async (ev) => {
  ev.preventDefault(); errBox.hidden = true;
  if (!validate()) { form.querySelector('.err:not(:empty)')?.closest('.field')?.querySelector('input,select,textarea')?.focus(); return; }
  const fd = new FormData(); let changed = 0;
  FIELDS.forEach((k) => { const v = form[k].value.trim(); if (v !== original[k]) { fd.append(k, v); changed++; } });
  if (form.image.files[0]) { fd.append('image', form.image.files[0]); changed++; }
  if (!changed) { toast('You have not changed anything.', 'info'); return; }
  const btn = form.querySelector('button[type=submit]'); btn.disabled = true; btn.textContent = 'Saving...';
  try {
    await api(`/api/items/${id}`, { method: 'PATCH', body: fd });
    sessionStorage.setItem('cf_flash', 'Listing updated.'); location.href = `item.html?id=${id}`;
  } catch (e) {
    errBox.textContent = e.message; errBox.hidden = false; (e.details || []).forEach((d) => fieldErr(d.field, d.message)); errBox.focus?.();
    btn.disabled = false; btn.textContent = 'Save changes';
  }
});
load();
