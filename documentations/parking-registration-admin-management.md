# Parking Registration — Admin Management (Phase 2)

**Date:** March 2026  
**Summary:** Staff-facing **parking manager** UI and dedicated **`/api/parking-zones`** endpoints so parking volunteers can record **IN** / **OUT** (and optional **full** / **reset**) without typing or manual math. The backend applies clamped updates atomically so concurrent taps stay consistent.

**Related:** See [parking-registration-step-one.md](./parking-registration-step-one.md) for driver registration (`parking_users`), check-card, and prayer-feedback flows.

---

## 1. What We Built

| Area | Deliverable |
|------|-------------|
| **Staff UI** | Single page: large **IN** (red) / **OUT** (green) per zone, status **FULL** or **N spots**, 3s auto-refresh, optional per-zone **Mark full** and **Reset all zones** (with confirm). |
| **Public API** | `GET /api/parking-zones` plus `POST` actions for in/out/full/reset (see §4). |
| **Compatibility** | `GET /api/daniel-form/parking-zones` still works; it uses the **same list handler** as `GET /api/parking-zones`. |
| **Data** | Uses existing **`parking_zones`** table in **bss-checkin** (id, name, capacity, available_spots, lat/lng). |

---

## 2. Where to Open the Manager (URL)

The Daniel client is built with Vite **`base: "/daniel-form/"`**, so the route is:

| Route segment | Full path (typical) |
|---------------|---------------------|
| `admin/parking` | **`/daniel-form/admin/parking`** |

Examples:

- Local (adjust host/port to your setup): `http://localhost:<port>/daniel-form/admin/parking`
- Production pattern: `https://<your-host>/daniel-form/admin/parking`

The page title in the browser: **Parking Manager (Admin)**.

---

## 3. Data Model (`parking_zones`)

Defined and migrated in **bss-checkin** (`checkin_api`), not in bss-daniel.

| Column | Role |
|--------|------|
| `id` | Zone key (e.g. `A`, `B`, `C`) — string PK |
| `name` | Display label (e.g. Lot A) |
| `capacity` | Total spots |
| `available_spots` | Spots still available |
| `lat` / `lng` | Optional map coordinates (returned by list API; manager UI does not edit them) |

**Reference files:**

- Model: `bss-checkin/checkin_api/app/models/ParkingZone.js`
- Migration: `bss-checkin/checkin_api/migrations/20260320120000-create-parking-zones-table.js`
- Seeder (sample rows): `bss-checkin/checkin_api/seeders/20260320120000-parking-zones.js`

---

## 4. API Contract

Base path: **`/api/parking-zones`** (on the checkin API server, e.g. port **5050** in dev).

| Method | Path | Purpose |
|--------|------|---------|
| `GET` | `/api/parking-zones` | List all zones (`success`, `data[]` with `id`, `name`, `capacity`, `available_spots`, `lat`, `lng`, `updated_at`). |
| `POST` | `/api/parking-zones/:id/in` | Car entered: `available_spots = max(available_spots - 1, 0)`. |
| `POST` | `/api/parking-zones/:id/out` | Car left: `available_spots = min(available_spots + 1, capacity)`. |
| `POST` | `/api/parking-zones/:id/full` | Optional: set `available_spots = 0`. |
| `POST` | `/api/parking-zones/reset` | Optional: set `available_spots = capacity` for **every** zone; returns full list. |

**Legacy (same list as GET above):**

- `GET /api/daniel-form/parking-zones` → same controller **`list`** handler.

**Concurrency:** IN/OUT/full use **single-statement SQL** `UPDATE`s with `GREATEST` / `LEAST` so multiple staff actions do not require the client to do math.

**Frontend API base:** Same pattern as other Daniel pages — `VITE_API_URL` or dev default `http://localhost:5050` + `/api` (see `ParkingManager.tsx`).

---

## 5. Backend Files (bss-checkin)

| Action | Path |
|--------|------|
| **Created** | `checkin_api/app/controllers/ParkingZonesController.js` — `list`, `carIn`, `carOut`, `markFull`, `resetAll` |
| **Created** | `checkin_api/app/routes/ParkingZonesRoute.js` — mounts router at `/api/parking-zones` (route order: `GET /`, `POST /reset`, then `POST /:id/...`) |
| **Modified** | `checkin_api/app/routes/index.js` — `require('./ParkingZonesRoute')(app)` |
| **Modified** | `checkin_api/app/routes/DanielFormRoute.js` — `GET /parking-zones` → `parkingZones.list` |
| **Modified** | `checkin_api/app/controllers/DanielFormController.js` — removed duplicate `getParkingZones` and `ParkingZone` import |

---

## 6. Frontend Files (bss-daniel)

| Action | Path |
|--------|------|
| **Created** | `client/app/components/ParkingManager.tsx` — zones fetch, 3s polling, IN/OUT/full/reset actions, UX rules (big buttons, disable IN when full, OUT when empty lot) |
| **Created** | `client/app/routes/admin-parking.tsx` — route module + meta |
| **Modified** | `client/app/routes.ts` — `route("admin/parking", "routes/admin-parking.tsx")` |

---

## 7. UX Rules Implemented

- **IN** — red styling; disabled when `available_spots <= 0` (FULL).
- **OUT** — green styling; disabled when `available_spots >= capacity`.
- Center status: **FULL** when 0 available; otherwise **`N spots`**.
- List refresh: **`setInterval` ~3000 ms** plus refresh after successful POSTs.
- **Reset all** asks for browser **`confirm`** before calling the API.

---

## 8. Deploy / Ops Notes

- Production often runs **PM2** for **`checkin-api`** and **`daniel-form`**.
- After UI changes: `npm run build` in `bss-daniel/client`, then restart the process that serves the app (e.g. `pm2 restart daniel-form`).
- After API changes: restart **`checkin-api`** (e.g. `pm2 restart checkin-api`).

---

## 9. Intentionally Not Built (This Phase)

- **Auth / roles** on `/daniel-form/admin/parking` — URL is not gated in app code; restrict at reverse proxy or add auth later if required.
- **Query-string shortcuts** (e.g. `/parking?loc=A&in=1`) — rejected in favor of explicit **POST** action URLs.
- **WebSockets** — polling only; optional upgrade later.

---

## 10. Checklist Summary

- [x] `GET /api/parking-zones` (+ legacy `GET /api/daniel-form/parking-zones`)
- [x] `POST /api/parking-zones/:id/in` and `.../out` with clamped SQL
- [x] Optional `POST .../:id/full` and `POST .../reset`
- [x] Admin page at **`/daniel-form/admin/parking`**
- [x] Large IN/OUT buttons, FULL / N spots, 3s refresh
- [x] Documentation (this file)
