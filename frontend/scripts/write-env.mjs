// Run during the frontend deploy build (e.g. on Vercel) so no URL is hardcoded in source control.
import { writeFileSync } from 'node:fs';
const base = (process.env.API_BASE_URL || '').replace(/\/+$/, '');
if (!base) { console.error('API_BASE_URL is not set. Set it to your deployed backend URL.'); process.exit(1); }
writeFileSync(new URL('../env.js', import.meta.url), `window.CF_API_BASE = ${JSON.stringify(base)};\n`);
console.log('Wrote env.js for', base);
