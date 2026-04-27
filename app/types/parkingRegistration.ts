export type ParkingRegistrationRow = {
  cardId: string;
  registrantName: string;
  phoneNumber: string | null;
  licensePlate: string | null;
  gps: string | null;
  createdAtMs: number;
};

/** Converts unknown input to a trimmed string, or `null` if empty/missing. */
function toTrimmedStringOrNull(value: unknown): string | null {
  if (value == null) return null;
  const s = String(value).trim();
  return s === "" ? null : s;
}

/** Parses a finite number from mixed API types, or returns `null`. */
function toNumberOrNull(value: unknown): number | null {
  if (value == null) return null;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

/** Normalizes various backend date/timestamp shapes to epoch milliseconds (0 if unusable). */
function parseDateToMs(value: unknown): number {
  // Backend may return `created_at` as DATE string, number timestamp, or missing.
  if (value == null) return 0;
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;

  const asNumber = Number(value);
  if (Number.isFinite(asNumber)) return asNumber;

  const asDate = new Date(String(value));
  const ms = asDate.getTime();
  return Number.isFinite(ms) ? ms : 0;
}

/**
 * Builds a `ParkingRegistrationRow` from heterogeneous API keys (`fageTag`, `vehicle_number`, etc.).
 * Returns `null` if no usable card id is present.
 */
export function normalizeParkingRegistrationRow(raw: unknown): ParkingRegistrationRow | null {
  if (raw == null || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;

  const cardId =
    (r.fageTag != null ? String(r.fageTag) : null) ??
    (r.fage_tag != null ? String(r.fage_tag) : null) ??
    toTrimmedStringOrNull(r.cardId) ??
    toTrimmedStringOrNull(r.uid) ??
    toTrimmedStringOrNull(r.card_id) ??
    toTrimmedStringOrNull(r.cardID);

  if (!cardId) return null;

  const registrantName =
    toTrimmedStringOrNull(r.name) ??
    toTrimmedStringOrNull(r.parentName) ??
    toTrimmedStringOrNull(r.registrantName) ??
    "";

  const phoneNumber =
    toTrimmedStringOrNull(r.phone_number) ??
    toTrimmedStringOrNull(r.phoneNumber) ??
    toTrimmedStringOrNull(r.number) ??
    toTrimmedStringOrNull(r.parentPhoneNumber) ??
    null;

  const licensePlate =
    toTrimmedStringOrNull(r.vehicle_number) ??
    toTrimmedStringOrNull(r.vehicleNumber) ??
    toTrimmedStringOrNull(r.licensePlate) ??
    null;

  const gps = toTrimmedStringOrNull(r.gps);
  const createdAtCandidates = [
    r.created_at,
    r.createdAt,
    r.created_at_ms,
    r.createdAtMs,
    r.updated_at,
    r.updatedAt,
  ];
  // Prefer the first non-zero timestamp-like value.
  let createdAtMs = 0;
  for (const c of createdAtCandidates) {
    const ms = parseDateToMs(c);
    if (ms) {
      createdAtMs = ms;
      break;
    }
  }

  return {
    cardId,
    registrantName,
    phoneNumber,
    licensePlate,
    gps,
    createdAtMs,
  };
}

export type LatLng = { lat: number; lng: number };

/** Parses a `"lat,lng"` GPS string into coordinates with basic range validation. */
export function parseGpsStringToLatLng(gps: unknown): LatLng | null {
  const s = toTrimmedStringOrNull(gps);
  if (!s) return null;
  const parts = s.split(",");
  if (parts.length !== 2) return null;
  const lat = toNumberOrNull(parts[0]);
  const lng = toNumberOrNull(parts[1]);
  if (lat == null || lng == null) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat, lng };
}

/** Great-circle distance between two WGS84 points in meters (Haversine formula). */
export function haversineDistanceMeters(a: LatLng, b: LatLng): number {
  // Haversine great-circle distance.
  const R = 6371000; // meters
  const toRad = (d: number) => (d * Math.PI) / 180;

  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;

  return 2 * R * Math.asin(Math.sqrt(Math.max(0, Math.min(1, h))));
}

/**
 * Buckets each registration with valid GPS under the geographically nearest zone (within `maxDistanceMeters`).
 * Returns a map of zone id → registrations sorted newest-first.
 */
export function assignRegistrationsToNearestZones<
  TZone extends { id: string; lat?: number | null; lng?: number | null }
>(
  zones: TZone[],
  registrations: ParkingRegistrationRow[],
  opts?: { maxDistanceMeters?: number }
): Record<string, ParkingRegistrationRow[]> {
  const maxDistanceMeters = opts?.maxDistanceMeters ?? 5000;

  const zonePoints = zones
    .map((z) => {
      const lat = z.lat == null ? null : Number(z.lat);
      const lng = z.lng == null ? null : Number(z.lng);
      if (lat == null || lng == null) return null;
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
      return { id: z.id, point: { lat, lng } satisfies LatLng };
    })
    .filter(Boolean) as Array<{ id: string; point: LatLng }>;

  const mapping: Record<string, ParkingRegistrationRow[]> = {};
  for (const z of zones) mapping[z.id] = [];

  for (const reg of registrations) {
    const gpsPoint = parseGpsStringToLatLng(reg.gps);
    if (!gpsPoint) continue;
    let bestZoneId: string | null = null;
    let bestDist = Infinity;
    for (const zp of zonePoints) {
      const d = haversineDistanceMeters(gpsPoint, zp.point);
      if (d < bestDist) {
        bestDist = d;
        bestZoneId = zp.id;
      }
    }
    if (!bestZoneId) continue;
    if (bestDist > maxDistanceMeters) continue;
    mapping[bestZoneId] ??= [];
    mapping[bestZoneId].push(reg);
  }

  // Default ordering: most recently created first.
  for (const key of Object.keys(mapping)) {
    mapping[key].sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
  }

  return mapping;
}

