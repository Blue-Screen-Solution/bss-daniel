# Parking Information Site — Summary of Changes

**Date:** March 2026  
**Scope:** Post-scan parking info page (`/daniel-form/prayer-feedback`), realtime updates, save parking spot, and deploy fixes.

---

## 1. PrayerFeedbackForm — Form to Display-Only

The prayer-feedback page is now a **read-only landing** shown after a QR scan when the card UID exists in `parking_users`. It is no longer a form.

### What Was Removed
- GPS capture input and "📍 위치" button
- Gifting / EasyTithe section
- Prayer requests & thankfulness textareas
- Submit button
- Card UID display (still used internally for check-card and redirects)
- Campus gallery (kept Events gallery)

### What It Shows
- **Header:** "Parking information" with subtitle
- **Your registration** (above Live Parking):
  - Registered name (from `parking_users.name` or `parentName`)
  - License plate (`vehicle_number`) or "License plate not submitted / 번호판 미제출" when null
- **Live parking** — zone list with capacity/available spots
- **Save my parking spot** — button + Google Maps link (see §4)
- **Photo galleries** — Events (and others as configured in `PHOTO_GALLERIES`)

### Data Source
- `GET /api/daniel-form/check-card/:cardId` returns `name`, `vehicleNumber`, `gps` in `data.data`

---

## 2. Realtime Parking Updates (Socket.IO + Fallback)

### Backend (bss-checkin)
- **`app/services/parkingZonesRealtime.js`** — `broadcastParkingZonesUpdate(formattedZones)` emits `parking-zones:update` to room `parking-zones`
- **`app/utils/socket.js`** — On `parking-zones:subscribe`, client joins room `parking-zones`
- **`ParkingZonesController.js`** — After successful IN / OUT / full / reset, calls `broadcastAllZones()` (or `broadcastParkingZonesUpdate` for reset)
- **`app.js`** — `setParkingZonesIo(io)` wires the realtime service

### Frontend (bss-daniel)
- **`app/hooks/useParkingZonesRealtime.ts`** — Connects via `socket.io-client`, emits `parking-zones:subscribe` on connect, listens for `parking-zones:update`
- **`app/types/parkingZone.ts`** — Shared `ParkingZoneRow` type
- **`ParkingManager`** and **`PrayerFeedbackForm`** use the hook; HTTP poll as fallback:
  - Prayer page: 15s poll when socket down, 60s when connected
  - Manager: 3s when down, 60s when connected

### Socket URL
- Same origin as API (`VITE_API_URL` without `/api`, or `window.location.origin` in production)
- Nginx must proxy `/socket.io/` to checkin-api

---

## 3. Asset 404 / Deploy Fixes

### serve-production.mjs
- `npm start` runs `node ./serve-production.mjs`
- Ensures cwd is the client directory regardless of PM2/supervisor cwd
- Prevents `build/client/assets/*` from resolving incorrectly

### react-router.config.ts
- `routeDiscovery: { mode: "initial" }` — all route chunks in initial load, avoids lazy manifest mismatches after deploy

### Nginx
- Add `Cache-Control: no-store` for `/daniel-form` so browsers don’t cache old HTML that points at removed hashed assets

---

## 4. Save My Parking Spot

### Backend
- **`PATCH /api/daniel-form/parking-spot`**  
  - Body: `{ cardId or uid, gps: "lat,lng" }`  
  - Updates `parking_users.gps` for the given card

### Frontend
- **`SaveParkingSpotSection`** — Rendered below Live Parking when `cardId` is present
- **Button:** "📍 Save My Parking Spot" → `navigator.geolocation.getCurrentPosition` → PATCH to API → updates state
- **Google Maps link:** `https://www.google.com/maps?q=LAT,LNG` — shown when `savedGps` exists (from check-card or after save)
- Pre-existing GPS from `check-card` is used to show the link immediately

---

## 5. File Summary

| Area | File | Change |
|------|------|--------|
| Backend | `checkin_api/app/services/parkingZonesRealtime.js` | Created — broadcast to `parking-zones` room |
| Backend | `checkin_api/app/utils/socket.js` | `parking-zones:subscribe` handler |
| Backend | `checkin_api/app/controllers/ParkingZonesController.js` | Broadcast after IN/OUT/full/reset |
| Backend | `checkin_api/app/controllers/DanielFormController.js` | `saveParkingSpot` handler |
| Backend | `checkin_api/app/routes/DanielFormRoute.js` | `PATCH /parking-spot` route |
| Backend | `checkin_api/app.js` | `setParkingZonesIo(io)` |
| Client | `client/app/components/PrayerFeedbackForm.tsx` | Display-only, registration, live parking, save spot, galleries |
| Client | `client/app/components/ParkingManager.tsx` | Realtime hook + poll fallback |
| Client | `client/app/hooks/useParkingZonesRealtime.ts` | Created — Socket.IO subscribe |
| Client | `client/app/types/parkingZone.ts` | Created — `ParkingZoneRow` |
| Client | `client/serve-production.mjs` | Created — cwd-fixed start script |
| Client | `client/package.json` | `start`, `socket.io-client` |
| Client | `client/react-router.config.ts` | `routeDiscovery: { mode: "initial" }` |

---

## 6. Related Docs

- **parking-registration-admin-management.md** — Parking manager, zones API, realtime, deploy notes
- **parking-registration-step-one.md** — Registration flow, check-card, vehicle reservation



