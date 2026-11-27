# Campus Find: Lost & Found Portal (Sai University)

Full-stack web app: HTML5/CSS3/ES6 frontend, Node.js + Express API, MongoDB (Mongoose).
Status: Phases 3B and 3C merged; backend bug fixes applied (see `docs/AUDIT.md`). Premium 3D redesign, deployment and report are later stages.

## Features
- Register / login (bcrypt, JWT, role set by the server only), logout, session expiry handling
- Lost and found reports with image upload, search, category/location/status filters, sorting, pagination
- Item details, owner/admin edit and delete, "possible matches" with a transparent score (suggestions only)
- Ownership claims on found items, admin approve/reject, notifications
- Student dashboard (accurate totals) and admin dashboard (stats and charts)

## Run locally
    cd backend
    cp .env.example .env      # fill MONGODB_URI and JWT_SECRET (Windows: copy .env.example .env)
    npm install
    npm run seed              # admin + demo student + 11 sample records (isSample: true)
    npm run dev               # API on http://localhost:5000, check /api/health

    cd ../frontend
    npx serve -l 5500         # serve.json keeps ?id= query strings working. Open http://localhost:5500

## Tests
    cd backend && npm install && npm test
Uses Jest, Supertest and an in-memory MongoDB (downloads a MongoDB binary on first run). No credentials needed.

## Configuration
- Backend: `backend/.env` (see `.env.example`). In production `CLIENT_ORIGINS` and Cloudinary are required.
- Frontend API URL: `frontend/env.js` (`window.CF_API_BASE`). Empty means localhost in development.
  Production build: `API_BASE_URL=https://your-backend node frontend/scripts/write-env.mjs`.

## Roles
Registration always creates a `student`. The first admin is created only by `npm run seed` using ADMIN_EMAIL / ADMIN_PASSWORD from your `.env`.
