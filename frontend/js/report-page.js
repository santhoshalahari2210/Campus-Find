import { api } from './api.js';
import { renderLayout, requireAuth, toast, el } from './ui.js';
import { CATEGORIES, LOCATIONS, fillSelect } from './common.js';

const type = document.body.dataset.type;
if (!requireAuth()) throw new Error('redirecting');
renderLayout(`report-${type}.html`);
const form = document.getElementById('reportForm'), errBox = document.getElementById('formError'), dupBox = document.getElementById('dups');
fillSelect(form.category, CATEGORIES, 'Select a category');
fillSelect(form.location, LOCATIONS, 'Select a campus location');
form.eventDate.max = new Date().toISOString().slice(0, 10);

const preview = document.getElementById('preview');
form.image.addEventListener('change', () => {
  const f = form.image.files[0]; preview.replaceChildren();
  if (!f) return;
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type) || f.size > 3 * 1024 * 1024) { toast('Use a JPG, PNG or WEBP image up to 3MB.', 'error'); form.image.value = ''; return; }
  preview.append(el('img', { src: URL.createObjectURL(f), alt: 'Selected image preview' }));
});

const fieldErr = (n, m) => { const e = form.querySelector(`[data-err="${n}"]`); if (e) e.textContent = m || ''; };
function validate() {
  ['title', 'category', 'description', 'location', 'eventDate'].forEach((n) => fieldErr(n, ''));
  let ok = true;
  const need = (n, cond, msg) => { if (!cond) { fieldErr(n, msg); ok = false; } };
  need('title', form.title.value.trim().length >= 3, 'Title must be at least 3 characters.');
  need('category', form.category.value, 'Choose a category.');
  need('description', form.description.value.trim().length >= 10, 'Describe the item in at least 10 characters.');
  need('location', form.location.value, 'Choose a location.');
  need('eventDate', form.eventDate.value && new Date(form.eventDate.value) <= new Date(), 'Pick a valid date that is not in the future.');
  return ok;
}

async function submit(force) {
  const fd = new FormData(form); fd.append('listingType', type); if (force) fd.append('force', 'true');
  if (!form.image.files[0]) fd.delete('image');
  const btn = form.querySelector('button[type=submit]'); btn.disabled = true; const label = btn.textContent; btn.textContent = 'Submitting...';
  try {
    const r = await api('/api/items', { method: 'POST', body: fd });
    sessionStorage.setItem('cf_flash', 'Report submitted successfully.');
    location.href = `item.html?id=${r.item._id}`;
  } catch (e) {
    if (e.status === 409 && e.message.includes('duplicate')) { showDups(); }
    else { errBox.textContent = e.message; errBox.hidden = false; (e.details || []).forEach((d) => fieldErr(d.field, d.message)); toast(e.message, 'error'); }
    btn.disabled = false; btn.textContent = label;
  }
}
function showDups() {
  
  dupBox.hidden = false;
  dupBox.replaceChildren(el('h3', { textContent: 'This looks like a duplicate' }),
    el('p', { className: 'muted', textContent: 'You already have a very similar report. Check it before submitting another.' }),
    el('button', { type: 'button', className: 'btn btn-ghost', textContent: 'This is different: submit anyway', onclick: () => { dupBox.hidden = true; submit(true); } }),
    el('a', { className: 'btn btn-primary', href: 'dashboard.html', textContent: 'View my reports' }));
}
form.addEventListener('submit', (ev) => { ev.preventDefault(); errBox.hidden = true; dupBox.hidden = true; if (validate()) submit(false); });
