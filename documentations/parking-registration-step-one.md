# Parking Registration – Step One

**Date:** March 2026  
**Summary:** Conversion of the daniel-form from Daniel Prayer parent/child registration to a parking registration system, including a new database table, backend API updates, and frontend form changes.

---

## 1. Concept Change

The daniel-form was repurposed from:
- **Before:** Church parent/child registration (NFC cards for kids check-in, prayer feedback)
- **After:** Parking registration (car owner info linked to NFC/QR cards)

The same URL (`/daniel-form/`) and QR code flow are retained. Users scan a QR code and land on the form with their card ID in the URL.

---

## 2. Database Changes

### New Table: `parking_users`

A new table was added in **bss-checkin** (separate from `locdefine`).

| Column        | Type         | Constraints | Description                      |
|---------------|--------------|-------------|----------------------------------|
| fage_tag      | STRING       | PK          | NFC/QR card ID (unique)          |
| name          | STRING(255)  | NOT NULL    | Car owner name                   |
| phone_number  | STRING(50)   | NULL        | Phone number                     |
| email         | STRING(255)  | NULL        | Email address                    |
| vehicle_number| STRING(50)   | NULL        | License plate                    |
| gps           | STRING(255)  | NULL        | GPS coordinates (lat,lng)        |
| created_at    | DATE         | NOT NULL    | Creation timestamp               |
| updated_at    | DATE         | NOT NULL    | Last update timestamp            |

- **Primary key:** `fage_tag` (no separate `id` column)
- **Migration:** `20260320110000-create-parking-users-table.js`
- **Index:** `vehicle_number` for lookups

### Files Created/Modified (Backend)

- **Created:** `checkin_api/migrations/20260320110000-create-parking-users-table.js`
- **Created:** `checkin_api/app/models/ParkingUser.js`
- **Modified:** `checkin_api/app/models/index.js` – added `parkingUser` model
- **Modified:** `checkin_api/app/controllers/DanielFormController.js` – switched to `parking_users` for daniel-form flow

---

## 3. Backend API Changes (DanielFormController)

### Register (`POST /api/daniel-form/register`)

- **Before:** Wrote to `locdefine` and `kidstatus` (parent + children)
- **After:** Writes only to `parking_users`

**Request body fields:**
- `cardId` / `uid` – NFC card ID (maps to `fage_tag`)
- `name` / `parentName` – Car owner name
- `phoneNumber` / `number` – Phone
- `email` / `parentEmail` – Email
- `licensePlate` / `vehicleNumber` – License plate
- `gps` – Optional GPS coordinates

### Check Card (`GET /api/daniel-form/check-card/:cardId`)

- **Before:** Looked up `locdefine`, then `kidstatus` for status
- **After:** Lookup only in `parking_users`
- **Responses:**
  - `unassigned` – Card not in `parking_users` → show registration form
  - `active` – Card in `parking_users` → redirect to prayer feedback form

### Submit Prayer Feedback (`POST /api/daniel-form/prayer-feedback`)

- **Before:** Verified card in `locdefine`
- **After:** Verifies card in `parking_users`

### Get Registrations (`GET /api/daniel-form/registrations`)

- **Before:** Returned `kidstatus` records with parent info
- **After:** Returns all `parking_users` rows (for parking managers)

### Unchanged

- `getDashboardKids` and `updateKidStatus` still use `locdefine` / `kidstatus` (legacy)
- `nfcCardRedirect` unchanged
- `Locdefine` and `Kidstatus` models remain for other parts of the system

---

## 4. Frontend Changes (bss-daniel)

### UserForm Component (`client/app/components/UserForm.tsx`)

#### New Two-Step Flow

1. **Step 1 – Intro**
   - Message: "주차 정보를 확인하고 싶으시면, 차량 정보를 등록하셔야 합니다"  
     _(If you want to check parking information, you need to register your vehicle information.)_
   - "다음 / Next" button
   - **Church Map** section below: `ChurchInteractiveCampusMap` with clickable zones (JVC, Education, Community, Sanctuary)
   - Clicking Sanctuary zone opens 본당 (Main Hall) floor plan modal
   - Clicking Education zone opens 교육관 floor plan modal
   - Church Map header styled like h1 with ⛪ church emoji
   - Same URL; no navigation

2. **Step 2 – Registration Form**
   - Shown after user clicks Next

#### Form Fields

| Field        | Label (KR/EN)       | Required | Notes                          |
|--------------|---------------------|----------|--------------------------------|
| parentName   | 성명 / Name         | Yes      | Car owner name                 |
| phoneNumber  | 전화번호 / Phone    | Yes      | Phone number                   |
| parentEmail  | 이메일 / Email      | Yes      | Email address                  |
| licensePlate | 차량번호 / License  | Yes      | License plate                  |
| gps          | GPS 위치 / GPS      | No       | "📍 위치" button uses geolocation |
| cardId       | 카드 ID / Card ID   | Yes*     | Auto-filled from URL when present |

\*Required when not in URL (e.g. manual entry)

#### Church Map (Step 1)

- `ChurchInteractiveCampusMap` – interactive campus map with clickable zones
- Floor plan modals for 본당 (Main Hall) and 교육관 (Education Center)
- Section title: "Church Map / 교회 지도" with ⛪ emoji in circular badge

#### Branding

- Header text: "디아스포라 다니엘기도회" → "Vehicle Reservation"
- Icon: ⛪️ → 🚗 (car emoji)

### PrayerFeedbackForm Component

- Header text: "디아스포라 다니엘기도회" → "Parking Registration"

### Home Route (`client/app/routes/home.tsx`)

- Meta title: "Vehicle Reservation"
- Meta description: "Vehicle reservation"

---

## 5. User Flow

```
User scans QR code
    ↓
URL: /daniel-form/?cardId=XXXXXXXX (or ?uid=XXXXXXXX)
    ↓
Backend: GET /api/daniel-form/check-card/:cardId
    ↓
If card in parking_users → Redirect to /prayer-feedback?cardId=XXX
If card not in parking_users → Show Step 1 (intro)
    ↓
User clicks "다음 / Next"
    ↓
Show Step 2 (registration form, cardId auto-filled from URL)
    ↓
User submits form
    ↓
Backend: POST /api/daniel-form/register
    ↓
Insert/update parking_users
    ↓
Redirect to /success
```

---

## 6. Deployment

### Build & Restart

```bash
# Frontend build
cd /home/bssuser01/bss-daniel/client
npm run build

# Database migration (run once)
cd /home/bssuser01/bss-checkin/checkin_api
npx sequelize-cli db:migrate

# Restart PM2 apps
pm2 restart daniel-form checkin-api --update-env
```

### PM2 Apps

- **daniel-form** – React Router app on port 5174
- **checkin-api** – Express API (serves `/api/daniel-form/*`)

---

## 7. What Stays the Same

- QR code URL format (`?cardId=...` or `?uid=...`)
- QR generator flow (`/daniel-form/qr-generator`)
- Success page (`/daniel-form/success`)
- Prayer feedback form for already-registered cards
- Base path `/daniel-form/`

---

## 8. Post–Step One Updates

Changes made after the initial step-one release:

| Change | Before | After |
|--------|--------|-------|
| Branding | Parking Registration | Vehicle Reservation |
| Header icon | 🅿️ | 🚗 (car) |
| Intro message | 주차한 정보를 이용하고 싶으시면! 자산등들을 하셔할 합니다 | 주차 정보를 확인하고 싶으시면, 차량 정보를 등록하셔야 합니다 |
| Church Map | Removed | Re-added to Step 1 intro page |
| Church Map header | — | Styled like h1 with ⛪ church emoji |

---

## 9. Future Considerations (Not in Step One)

- **Parking manager (zones IN/OUT)** — implemented in Phase 2; documented in **[parking-registration-admin-management.md](./parking-registration-admin-management.md)** (`/daniel-form/admin/parking`, `/api/parking-zones/*`).
- **parking_zones** table — used for zone capacity; see admin-management doc for schema and API.
- Parking staff UI for listing **`parking_users`** (registrations) — still optional / not the same as the zone manager
- Replace prayer-feedback page with parking info page for registered users
- GPS capture strategy (browser vs. manual entry)



