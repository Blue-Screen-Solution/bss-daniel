# Final Touches — Parking Information & Campus Map

**Date:** March 2026  
**Scope:** UX refinements, edit license plate, clear parking spot, parking zone directions, and campus map in new tab.

---

## 1. Live Parking — Refresh Hint Commented Out

**What:** The subtitle under "실시간 주차 안내 / Live parking" was commented out.

**Text removed (commented):**
- When realtime connected: `봉사팀이 바꾸면 바로 반영됩니다 · 60s마다 HTTP로 재확인 / Updates instantly when staff change counts; HTTP backup every 60s.`
- When connecting: similar HTTP poll messaging

**File:** `app/components/PrayerFeedbackForm.tsx` — `LiveParkingSection`  
**Reason:** Simplify the UI; technical details not needed for most users.

---

## 2. Edit License Plate

**What:** Users can edit their vehicle license plate number from the parking information page.

### Backend (bss-checkin)
- **New endpoint:** `PATCH /api/daniel-form/vehicle-number`
- **Body:** `{ cardId or uid, vehicleNumber or licensePlate }`
- **Behavior:** Updates `parking_users.vehicle_number` for the given card. Accepts empty string to clear.

**Files:**
- `checkin_api/app/controllers/DanielFormController.js` — `updateVehicleNumber`
- `checkin_api/app/routes/DanielFormRoute.js` — route registration

### Frontend (bss-daniel)
- **UI:** "수정 / Edit" button next to the license plate in the registration card
- **Flow:** Click Edit → inline input + Save / Cancel → PATCH to API → update local state
- **Cases:** Add plate when missing, correct existing plate, or clear by submitting empty

**File:** `app/components/PrayerFeedbackForm.tsx` — `RegistrationSummary`

---

## 3. Save My Parking Spot — Clear Button

**What:** Users can clear their saved parking spot (GPS coordinates).

### Backend
- Existing `PATCH /api/daniel-form/parking-spot` already supports `gps: ''` to clear; no backend changes.

### Frontend
- **UI:** "삭제 / Clear" button shown next to "Save My Parking Spot" when a spot is saved
- **Flow:** Click Clear → PATCH with empty gps → local state updated, Google Maps link hidden

**File:** `app/components/PrayerFeedbackForm.tsx` — `SaveParkingSpotSection`

---

## 4. Parking Zones — Google Maps Directions Button

**What:** Each live parking zone can show a directions button that opens Google Maps when the zone has coordinates.

### Backend
- `parking_zones` already has `lat` and `lng` columns; `formatZone` already returns them. No backend changes.

### Frontend
- **Type:** `ParkingZoneRow` — added optional `lat?: number | null`, `lng?: number | null`
- **Data flow:** `useParkingZonesRealtime` and `PrayerFeedbackForm` fetch/mapping pass through lat/lng
- **UI:** Blue button with map-pin icon per zone (when lat/lng exist) → opens  
  `https://www.google.com/maps/dir/?api=1&destination=LAT,LNG`

**Files:**
- `app/types/parkingZone.ts`
- `app/hooks/useParkingZonesRealtime.ts`
- `app/components/PrayerFeedbackForm.tsx` — `LiveParkingSection`

### Data Requirement
- `parking_zones` must have `lat` and `lng` populated for zones that should show the directions button.
- New zones added via SQL will appear; directions button shows only when coordinates exist.

---

## 5. Campus Map — Open in New Tab

**What:** Users can open the campus map in a new tab for a larger, full-screen view with zoom and pan.

### New Route
- **Path:** `/daniel-form/campus-map`
- **File:** `app/routes/campus-map.tsx`
- **Layout:** Minimal header ("교회 캠퍼스 지도 / Campus map") + full-height map. No Back button (tab can be closed).

### Map Component Changes
- **`fullHeight` prop:** When true, map uses `height: 100%` instead of clamped height.
- **`standalone` prop:** When true (used on campus-map route):
  - Enables zoom controls (+/−) even on mobile
  - Enables touch zoom (pinch) and pan/drag on mobile
  - Allows zooming in beyond the initial fit

**Files:**
- `app/components/ChurchCampusMapWithFloorPlans.tsx` — passes `fullHeight`, `standalone`
- `app/components/ChurchInteractiveCampusMap.tsx` — `fullHeight`, `standalone` logic

### "Open map in new tab" Button
- **Location:** Parking information page and vehicle registration page (Church Map section)
- **Label:** "Open map in new tab / 새 탭에서 열기"
- **Behavior:** `Link to="/campus-map" target="_blank"`

**Files:**
- `app/components/PrayerFeedbackForm.tsx`
- `app/components/UserForm.tsx`

---

## 6. Route Registration

**File:** `app/routes.ts`  
**Change:** Added `route("campus-map", "routes/campus-map.tsx")`

---

## 7. File Summary

| Area   | File                                                | Change                                                                 |
|--------|-----------------------------------------------------|------------------------------------------------------------------------|
| Backend| `DanielFormController.js`                           | `updateVehicleNumber` for PATCH /vehicle-number                        |
| Backend| `DanielFormRoute.js`                                | PATCH /vehicle-number route                                            |
| Client | `PrayerFeedbackForm.tsx`                            | Refresh hint commented; edit license plate; Clear spot; directions; Open map button |
| Client | `UserForm.tsx`                                      | Open map in new tab button                                             |
| Client | `ChurchCampusMapWithFloorPlans.tsx`                 | fullHeight, standalone props                                           |
| Client | `ChurchInteractiveCampusMap.tsx`                    | fullHeight, standalone; zoom/pan enabled in standalone mode             |
| Client | `parkingZone.ts`                                    | lat, lng added to ParkingZoneRow                                       |
| Client | `useParkingZonesRealtime.ts`                        | Normalize lat/lng from socket payload                                  |
| Client | `routes/campus-map.tsx`                             | New full-screen campus map route                                       |
| Client | `routes.ts`                                         | campus-map route                                                        |

---

## 8. Deploy

```bash
cd bss-daniel/client && npm run build
pm2 restart daniel-form
```

Backend changes (vehicle-number endpoint) require:
```bash
pm2 restart checkin-api
```
