# Audit and change log (Stage 1 and 2)

## Merge result
Phase 3C = Phase 3B + `dashboard.html`, `admin.html`, `js/dashboard-page.js`, `js/admin-page.js` and a "Part C" block appended to `css/styles.css`. Backend files were identical, so the merge has no conflicts. All frontend imports resolve (checked by script).

## Fixed (backend)
| Id | Problem | Fix |
|----|---------|-----|
| A | `mine=true` without login returned every public item | 401 without a valid token; only the caller's items otherwise |
| B | Approval could leave inconsistent state, allowed double approval | Conditional atomic updates, rival claims closed with notifications, partial unique index (one approved claim per item), 409 on conflicts |
| C | Claims allowed on lost listings; duplicate claim gave an unclear error | Only found items; clear 400/409 responses |
| E | Images silently saved to temporary disk in production | Cloudinary required in production (503 otherwise); real file-signature check |
| F | Empty or restricted item updates were accepted | 400 for empty/unknown fields, 403 for status change by students, resolved items locked for owners |
| D | Placeholder production API URL in `config.js` | `env.js` / build script; no placeholder |
| H | Samples not identifiable | `isSample: true` on seeded records |
| - | CORS rejection returned 500 | Returns 403 |
| - | Dashboard totals used first 50 records | New `GET /api/items/me/summary` |

## Stage 3 (frontend)
- `edit-item.html` + `js/edit-page.js`: owners edit their own listings (only changed fields are sent); Edit buttons on item page and dashboard.
- Dashboard: accessible tabs (arrow keys, Home/End, aria-selected), recent activity tab, accurate totals, live-region announcements.
- Admin: claim review dialog (Cancel never changes a claim, loading and error states), chart data normalized (bad rows dropped, 14 days filled), approved/rejected counts, all panels refresh after an action.
- `ui.js` `el()` now sets aria-*/data-*/role as real attributes.

## Phase 4 (premium home and 3D)
- `index.html` rebuilt: 3D campus hero, search, real statistics (`GET /api/stats/public`, counts only), categories, recent lost/found, how it works.
- `js/scene3d.js`: Three.js r160 via import map, lazy loaded; procedural PBR objects; day/dusk theme; mouse parallax and lighting; scroll camera; pause button; reduced-motion and no-WebGL fallbacks. Runtime not yet verified in a browser by me.
- Lists accept `?q=` and `?category=` from the home page.

## Not done yet
Full test coverage (backend tests: 22 passing; 24 cases listed in the brief), Postman collection, 3D homepage, deployment, report. Dev servers: `serve.json` fixes `?id=` URLs.
