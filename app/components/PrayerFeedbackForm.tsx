import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router';
import type { ParkingZoneRow } from '../types/parkingZone';
import { useParkingZonesRealtime } from '../hooks/useParkingZonesRealtime';
import { ChurchCampusMapWithFloorPlans } from './ChurchCampusMapWithFloorPlans';

// Backend API URL - use relative path in production, localhost in development
const API_BASE_URL =
  import.meta.env.VITE_API_URL || (import.meta.env.PROD ? '' : 'http://localhost:5050') + '/api';

/** HTTP poll when Socket.IO is not connected. */
const PARKING_POLL_FAST_MS = 15_000;
/** HTTP backup poll while realtime is connected (corrects missed events / DB drift). */
const PARKING_POLL_BACKUP_MS = 60_000;

// Solid cream + deeper maroon/burgundy theme (Daniel Prayer-style)
const PAGE_BG_CREAM =
  'min-h-[100dvh] bg-[#F8F2EE] pt-[calc(2rem+env(safe-area-inset-top,0px))] px-4 pb-[calc(2rem+env(safe-area-inset-bottom,0px))]';
const TEXT_PRIMARY = 'text-[#6B1E2B]';
const TEXT_MUTED = 'text-[#7A5A5F]';
const BORDER_SOFT = 'border-[#E3C8CF]';

type GalleryImage = { src: string; alt: string };

/**
 * Photo galleries shown on this page. Add files under `client/public/` and reference
 * with `${import.meta.env.BASE_URL}your-folder/file.jpg` (base is `/daniel-form/`).
 */
const PHOTO_GALLERIES: {
  id: string;
  titleKo: string;
  titleEn: string;
  images: GalleryImage[];
}[] = [
  {
    id: 'events',
    titleKo: '행사',
    titleEn: 'Events',
    images: [],
  },
];

async function parseParkingZonesResponse(response: Response) {
  const data = (await response.json().catch(() => ({}))) as {
    success?: boolean;
    message?: string;
    data?: unknown;
  };
  return { ok: response.ok, data };
}

function LiveParkingSection({
  zones,
  loadError,
  initialLoadDone,
  isRefreshing,
  refreshHint,
}: {
  zones: ParkingZoneRow[];
  loadError: string | null;
  initialLoadDone: boolean;
  isRefreshing: boolean;
  refreshHint: string;
}) {
  return (
    <section
      className={`mb-8 p-6 bg-white/80 backdrop-blur ${BORDER_SOFT} shadow-lg rounded-lg`}
      aria-labelledby="live-parking-heading"
    >
      <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
        <div>
          <h2 id="live-parking-heading" className={`text-xl font-semibold ${TEXT_PRIMARY}`}>
            실시간 주차 안내 / Live parking
          </h2>
          {/* <p className={`${TEXT_MUTED} text-sm mt-1`}>{refreshHint}</p> */}
        </div>
        {isRefreshing && initialLoadDone && !loadError && (
          <span className={`text-xs ${TEXT_MUTED} tabular-nums`} aria-live="polite">
            업데이트 중…
          </span>
        )}
      </div>

      {loadError && (
        <div
          className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-red-800 text-sm"
          role="alert"
        >
          {loadError}
        </div>
      )}

      {!loadError && initialLoadDone && zones.length === 0 && (
        <p className={`${TEXT_MUTED} text-center py-6`}>구역 정보가 아직 없습니다 / No zones configured.</p>
      )}

      <ul className="flex flex-col gap-4">
        {zones.map((z) => {
          const full = z.available_spots <= 0;
          const occupied = Math.max(0, z.capacity - z.available_spots);
          const pct = z.capacity > 0 ? Math.min(100, Math.round((occupied / z.capacity) * 100)) : 0;
          const hasCoords =
            z.lat != null &&
            z.lng != null &&
            !Number.isNaN(Number(z.lat)) &&
            !Number.isNaN(Number(z.lng));
          const directionsUrl = hasCoords
            ? `https://www.google.com/maps/dir/?api=1&destination=${z.lat},${z.lng}`
            : null;

          return (
            <li
              key={z.id}
              className={`rounded-xl border ${BORDER_SOFT} bg-[#FDF9F7] px-4 py-3 sm:px-5 sm:py-4`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className={`font-semibold ${TEXT_PRIMARY}`}>{z.name}</h3>
                      <p className={`text-xs uppercase tracking-wide ${TEXT_MUTED} mt-0.5`}>
                        Zone {z.id}
                      </p>
                    </div>
                    <div className="text-right">
                      {full ? (
                        <span className="text-lg font-bold text-[#8B1538]" aria-label="Lot full">
                          FULL
                        </span>
                      ) : (
                        <span className={`text-lg font-bold tabular-nums ${TEXT_PRIMARY}`}>
                          {z.available_spots}{' '}
                          <span className="text-sm font-semibold text-[#7A5A5F]">spots left</span>
                        </span>
                      )}
                      <p className={`text-xs ${TEXT_MUTED} mt-0.5`}>
                        {occupied} / {z.capacity} occupied
                      </p>
                    </div>
                  </div>
                  <div
                    className="mt-3 h-2 rounded-full bg-[#E3C8CF] overflow-hidden"
                    role="progressbar"
                    aria-valuenow={occupied}
                    aria-valuemin={0}
                    aria-valuemax={z.capacity}
                    aria-label={`${z.name} occupancy`}
                  >
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        full ? 'bg-[#C41E3A]' : 'bg-[#1F7A4A]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
                {directionsUrl && (
                  <a
                    href={directionsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-shrink-0 inline-flex items-center justify-center w-11 h-11 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white transition-colors"
                    aria-label={`Get directions to ${z.name}`}
                    title="Get directions / 길찾기"
                  >
                    <svg
                      className="w-5 h-5"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                      aria-hidden
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
                      />
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
                      />
                    </svg>
                  </a>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function GalleryLightbox({
  galleryTitle,
  images,
  index,
  onClose,
  onPrev,
  onNext,
}: {
  galleryTitle: string;
  images: GalleryImage[];
  index: number;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
}) {
  const img = images[index];

  useEffect(() => {
    if (!img) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') onPrev();
      if (e.key === 'ArrowRight') onNext();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [img, onClose, onPrev, onNext]);

  if (!img) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={galleryTitle}
      onClick={onClose}
    >
      <button
        type="button"
        className="absolute top-4 right-4 rounded-full bg-white/10 hover:bg-white/20 text-white text-2xl w-11 h-11 flex items-center justify-center"
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
        aria-label="Close"
      >
        ×
      </button>
      {images.length > 1 && (
        <>
          <button
            type="button"
            className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 rounded-full bg-white/10 hover:bg-white/20 text-white text-xl w-10 h-10 sm:w-12 sm:h-12"
            onClick={(e) => {
              e.stopPropagation();
              onPrev();
            }}
            aria-label="Previous image"
          >
            ‹
          </button>
          <button
            type="button"
            className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 rounded-full bg-white/10 hover:bg-white/20 text-white text-xl w-10 h-10 sm:w-12 sm:h-12"
            onClick={(e) => {
              e.stopPropagation();
              onNext();
            }}
            aria-label="Next image"
          >
            ›
          </button>
        </>
      )}
      <div
        className="max-w-[min(100%,56rem)] max-h-[85vh] flex flex-col items-center gap-3"
        onClick={(e) => e.stopPropagation()}
      >
        <img
          src={img.src}
          alt={img.alt}
          className="max-h-[min(75vh,720px)] max-w-full object-contain rounded-lg shadow-2xl"
        />
        <p className="text-white/90 text-sm text-center px-2">{img.alt}</p>
        {images.length > 1 && (
          <p className="text-white/60 text-xs tabular-nums">
            {index + 1} / {images.length}
          </p>
        )}
      </div>
    </div>
  );
}

/** check-card `data` — vehicle plate is stored as `vehicle_number` / `vehicleNumber` in API. */
type CheckCardData = {
  name?: string;
  parentName?: string;
  vehicleNumber?: string | null;
  licensePlate?: string | null;
  gps?: string | null;
};

function SaveParkingSpotSection({
  cardId,
  savedGps,
  onSaved,
  disabled,
}: {
  cardId: string;
  savedGps: string | null;
  onSaved: (gps: string | null) => void;
  disabled: boolean;
}) {
  const [isCapturing, setIsCapturing] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleReset = async () => {
    setError(null);
    setIsResetting(true);
    try {
      const res = await fetch(`${API_BASE_URL}/daniel-form/parking-spot`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cardId, gps: '' }),
      });
      const data = await res.json();
      if (data.success) {
        onSaved(null);
      } else {
        setError(data.message || 'Failed to clear');
      }
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setIsResetting(false);
    }
  };

  const handleSave = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.');
      return;
    }
    setError(null);
    setIsCapturing(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const gps = `${lat},${lng}`;
        try {
          const res = await fetch(`${API_BASE_URL}/daniel-form/parking-spot`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ cardId, gps }),
          });
          const data = await res.json();
          if (data.success) {
            onSaved(gps);
          } else {
            setError(data.message || 'Failed to save');
          }
        } catch (e) {
          setError('Network error. Please try again.');
        } finally {
          setIsCapturing(false);
        }
      },
      () => {
        setError('Could not get location. Please allow access or try again.');
        setIsCapturing(false);
      }
    );
  };

  const gpsToShow = savedGps?.trim() || null;
  const [lat, lng] = gpsToShow ? gpsToShow.split(',') : [null, null];
  const mapsUrl =
    lat != null && lng != null && !Number.isNaN(parseFloat(lat)) && !Number.isNaN(parseFloat(lng))
      ? `https://www.google.com/maps?q=${lat},${lng}`
      : null;

  return (
    <section
      className={`mb-8 p-6 bg-white/80 backdrop-blur ${BORDER_SOFT} shadow-lg rounded-lg`}
      aria-labelledby="save-parking-heading"
    >
      <h2 id="save-parking-heading" className={`text-lg font-semibold ${TEXT_PRIMARY} mb-4`}>
        내 주차 위치 저장 / Save my parking spot
      </h2>
      <p className={`${TEXT_MUTED} text-sm mb-4`}>
        현재 위치를 저장하면 나중에 차량을 찾을 수 있습니다 / Save your current location to find your
        car later.
      </p>

      {error && (
        <div
          className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-red-800 text-sm"
          role="alert"
        >
          {error}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={handleSave}
          disabled={disabled || isCapturing}
          className="inline-flex items-center gap-2 px-6 py-3 bg-[#7A1F2B] hover:bg-[#681A24] disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg shadow-lg transition-colors font-medium"
        >
          <span>📍</span>
          <span>{isCapturing ? '위치 확인 중… / Getting location…' : 'Save My Parking Spot'}</span>
        </button>
        {mapsUrl && (
          <button
            type="button"
            onClick={handleReset}
            disabled={disabled || isResetting}
            className="inline-flex items-center gap-2 px-4 py-3 border-2 border-[#7A5A5F] hover:bg-[#FDF9F7] disabled:opacity-50 disabled:cursor-not-allowed text-[#6B1E2B] rounded-lg shadow transition-colors font-medium"
          >
            <span>{isResetting ? '삭제 중… / Clearing…' : '삭제 / Clear'}</span>
          </button>
        )}
      </div>

      {mapsUrl && (
        <div className="mt-4">
          <a
            href={mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#1F7A4A] hover:bg-[#196640] text-white rounded-lg text-sm font-medium"
          >
            <span>🗺️</span>
            <span>Open in Google Maps / 구글 지도에서 보기</span>
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
              />
            </svg>
          </a>
        </div>
      )}
    </section>
  );
}

function RegistrationSummary({
  cardId,
  registrantName,
  licensePlateSubmitted,
  onVehicleNumberUpdated,
}: {
  cardId: string;
  registrantName: string;
  licensePlateSubmitted: string | null;
  onVehicleNumberUpdated: (value: string | null) => void;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [draftValue, setDraftValue] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const plateLine =
    licensePlateSubmitted && licensePlateSubmitted.trim() !== ''
      ? licensePlateSubmitted.trim()
      : null;

  const startEdit = () => {
    setDraftValue(plateLine ?? '');
    setError(null);
    setIsEditing(true);
  };

  const cancelEdit = () => {
    setIsEditing(false);
    setDraftValue('');
    setError(null);
  };

  const saveEdit = async () => {
    const trimmed = draftValue.trim() || null;
    setIsSaving(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE_URL}/daniel-form/vehicle-number`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cardId, vehicleNumber: trimmed ?? '' }),
      });
      const data = (await res.json()) as { success?: boolean; message?: string };
      if (data.success) {
        onVehicleNumberUpdated(trimmed);
        setIsEditing(false);
        setDraftValue('');
      } else {
        setError(data.message || 'Failed to update');
      }
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section
      className={`mb-8 p-6 bg-white/80 backdrop-blur ${BORDER_SOFT} shadow-lg rounded-lg`}
      aria-labelledby="registration-summary-heading"
    >
      <h2 id="registration-summary-heading" className={`text-lg font-semibold ${TEXT_PRIMARY} mb-4`}>
        차량 등록 정보 / Your registration
      </h2>
      <dl className="space-y-4">
        <div>
          <dt className={`text-sm font-medium ${TEXT_MUTED}`}>등록자 이름 / Registered name</dt>
          <dd className={`mt-1 text-lg font-semibold ${TEXT_PRIMARY}`}>
            {registrantName.trim() || '—'}
          </dd>
        </div>
        <div>
          <dt className={`text-sm font-medium ${TEXT_MUTED}`}>차량 번호판 / License plate</dt>
          <dd className="mt-1 flex flex-wrap items-center gap-2">
            {isEditing ? (
              <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
                <input
                  type="text"
                  value={draftValue}
                  onChange={(e) => setDraftValue(e.target.value)}
                  placeholder="Enter license plate"
                  className={`flex-1 min-w-0 max-w-xs px-3 py-2 border ${BORDER_SOFT} rounded-lg ${TEXT_PRIMARY} bg-white focus:outline-none focus:ring-2 focus:ring-[#7A1F2B]/40`}
                  autoFocus
                  aria-label="License plate"
                  disabled={isSaving}
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={saveEdit}
                    disabled={isSaving}
                    className="px-4 py-2 bg-[#7A1F2B] hover:bg-[#681A24] disabled:opacity-50 text-white text-sm font-medium rounded-lg"
                  >
                    {isSaving ? 'Saving…' : 'Save'}
                  </button>
                  <button
                    type="button"
                    onClick={cancelEdit}
                    disabled={isSaving}
                    className="px-4 py-2 border border-[#E3C8CF] hover:bg-[#FDF9F7] disabled:opacity-50 text-[#6B1E2B] text-sm font-medium rounded-lg"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <>
                <span className={`text-base ${plateLine ? TEXT_PRIMARY : TEXT_MUTED}`}>
                  {plateLine ?? (
                    <>
                      License plate not submitted{' '}
                      <span className="text-sm block sm:inline sm:ml-1">/ 번호판 미제출</span>
                    </>
                  )}
                </span>
                <button
                  type="button"
                  onClick={startEdit}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-sm font-medium text-[#7A1F2B] hover:bg-[#FDF9F7] border border-[#E3C8CF] rounded-lg transition-colors"
                  aria-label="Edit license plate"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
                    />
                  </svg>
                  수정 / Edit
                </button>
              </>
            )}
          </dd>
          {error && (
            <p className="mt-2 text-sm text-red-600" role="alert">
              {error}
            </p>
          )}
        </div>
      </dl>
    </section>
  );
}

/**
 * Shown after QR scan when the card UID exists in `parking_users`.
 * Displays live parking counts from staff, the registrant’s name and optional license plate, and photo galleries.
 */
export function PrayerFeedbackForm() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [cardId, setCardId] = useState('');
  const [registrantName, setRegistrantName] = useState('');
  const [licensePlateSubmitted, setLicensePlateSubmitted] = useState<string | null>(null);
  const [savedParkingGps, setSavedParkingGps] = useState<string | null>(null);

  const [zones, setZones] = useState<ParkingZoneRow[]>([]);
  const [parkingLoadError, setParkingLoadError] = useState<string | null>(null);
  const [parkingInitialLoad, setParkingInitialLoad] = useState(false);
  const [parkingRefreshing, setParkingRefreshing] = useState(false);
  const parkingAbortRef = useRef<AbortController | null>(null);

  const [lightbox, setLightbox] = useState<{
    galleryTitle: string;
    images: GalleryImage[];
    index: number;
  } | null>(null);

  const applySocketZones = useCallback((next: ParkingZoneRow[]) => {
    setZones(next);
    setParkingLoadError(null);
    setParkingInitialLoad(true);
  }, []);

  const { realtimeConnected } = useParkingZonesRealtime(applySocketZones);

  const pollMs = realtimeConnected ? PARKING_POLL_BACKUP_MS : PARKING_POLL_FAST_MS;
  const refreshHint = realtimeConnected
    ? `봉사팀이 바꾸면 바로 반영됩니다 · ${PARKING_POLL_BACKUP_MS / 1000}s마다 HTTP로 재확인 / Updates instantly when staff change counts; HTTP backup every ${PARKING_POLL_BACKUP_MS / 1000}s.`
    : `봉사팀이 업데이트한 구역별 잔여 공간입니다 / Space counts from parking volunteers (${PARKING_POLL_FAST_MS / 1000}s HTTP refresh; connecting for live updates…).`;

  const fetchParkingZones = useCallback(async (isPoll: boolean) => {
    parkingAbortRef.current?.abort();
    const ac = new AbortController();
    parkingAbortRef.current = ac;
    if (isPoll) setParkingRefreshing(true);

    try {
      const response = await fetch(`${API_BASE_URL}/parking-zones`, { signal: ac.signal });
      const { ok, data } = await parseParkingZonesResponse(response);

      if (!ok || !data?.success || !Array.isArray(data.data)) {
        throw new Error(
          typeof data?.message === 'string' ? data.message : 'Could not load parking zones'
        );
      }

      setZones(
        data.data.map((z: ParkingZoneRow) => ({
          id: z.id,
          name: z.name,
          capacity: z.capacity,
          available_spots: z.available_spots,
          lat: z.lat != null ? Number(z.lat) : null,
          lng: z.lng != null ? Number(z.lng) : null,
        }))
      );
      setParkingLoadError(null);
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') return;
      setParkingLoadError(e instanceof Error ? e.message : 'Failed to load parking info');
    } finally {
      setParkingInitialLoad(true);
      setParkingRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void fetchParkingZones(false);
    const id = window.setInterval(() => void fetchParkingZones(true), pollMs);
    return () => {
      window.clearInterval(id);
      parkingAbortRef.current?.abort();
    };
  }, [fetchParkingZones, pollMs]);

  const openLightbox = (galleryTitle: string, images: GalleryImage[], index: number) => {
    setLightbox({ galleryTitle, images, index });
  };

  const closeLightbox = () => setLightbox(null);

  const stepLightbox = (delta: number) => {
    setLightbox((prev) => {
      if (!prev || prev.images.length === 0) return prev;
      const n = prev.images.length;
      const next = (prev.index + delta + n) % n;
      return { ...prev, index: next };
    });
  };

  useEffect(() => {
    const cardIdFromUrl = searchParams.get('uid') || searchParams.get('cardId');

    if (cardIdFromUrl) {
      const checkCardStatus = async () => {
        try {
          const response = await fetch(
            `${API_BASE_URL}/daniel-form/check-card/${encodeURIComponent(cardIdFromUrl)}`
          );
          const data = await response.json();

          if (data.success) {
            const isInUse = data.status === 'active' || data.status === 'assigned_no_children';
            if (!isInUse) {
              const cardIdParam = searchParams.get('uid') ? 'uid' : 'cardId';
              navigate(`/?${cardIdParam}=${encodeURIComponent(cardIdFromUrl)}`);
              return;
            }

            const row = data.data as CheckCardData | undefined;
            const plate =
              row?.vehicleNumber != null && String(row.vehicleNumber).trim() !== ''
                ? String(row.vehicleNumber).trim()
                : row?.licensePlate != null && String(row.licensePlate).trim() !== ''
                  ? String(row.licensePlate).trim()
                  : null;

            setCardId(decodeURIComponent(cardIdFromUrl));
            setRegistrantName(row?.name || row?.parentName || '');
            setLicensePlateSubmitted(plate);
            const gpsVal = row?.gps != null && String(row.gps).trim() !== '' ? String(row.gps).trim() : null;
            setSavedParkingGps(gpsVal);
          } else {
            const cardIdParam = searchParams.get('uid') ? 'uid' : 'cardId';
            navigate(`/?${cardIdParam}=${encodeURIComponent(cardIdFromUrl)}`);
          }
        } catch (error) {
          console.error('Failed to check card status:', error);
          const cardIdParam = searchParams.get('uid') ? 'uid' : 'cardId';
          navigate(`/?${cardIdParam}=${encodeURIComponent(cardIdFromUrl)}`);
        }
      };

      void checkCardStatus();
    }
  }, [searchParams, navigate]);

  const galleryTitle = (g: (typeof PHOTO_GALLERIES)[number]) => `${g.titleKo} / ${g.titleEn}`;

  return (
    <div className={PAGE_BG_CREAM}>
      <div className="max-w-3xl mx-auto">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-white/80 backdrop-blur rounded-full mb-4 shadow-lg">
            🅿️
          </div>
          <h1 className={`text-3xl md:text-4xl mb-2 ${TEXT_PRIMARY}`}>Parking information</h1>
          <p className={TEXT_MUTED}>
            실시간 주차 안내와 등록 정보 · 사진 갤러리 / Live parking, your registration details, and
            photo galleries
          </p>
        </div>

        {cardId ? (
          <RegistrationSummary
            cardId={cardId}
            registrantName={registrantName}
            licensePlateSubmitted={licensePlateSubmitted}
            onVehicleNumberUpdated={setLicensePlateSubmitted}
          />
        ) : (
          <p className={`${TEXT_MUTED} text-center py-6 text-sm mb-8`}>
            카드를 스캔하면 등록 정보가 표시됩니다 / Scan your card to see your registration.
          </p>
        )}

        <LiveParkingSection
          zones={zones}
          loadError={parkingLoadError}
          initialLoadDone={parkingInitialLoad}
          isRefreshing={parkingRefreshing}
          refreshHint={refreshHint}
        />

        <section
          className={`mb-8 p-6 bg-white/80 backdrop-blur ${BORDER_SOFT} shadow-lg rounded-lg`}
          aria-labelledby="campus-map-heading"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h2 id="campus-map-heading" className={`text-lg font-semibold ${TEXT_PRIMARY}`}>
              교회 캠퍼스 지도 / Campus map
            </h2>
            <Link
              to="/campus-map"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#6B1E2B] border border-[#E3C8CF] rounded-lg hover:bg-[#FDF9F7] transition-colors"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
                />
              </svg>
              Open map in new tab / 새 탭에서 열기
            </Link>
          </div>
          <ChurchCampusMapWithFloorPlans />
        </section>

        {cardId && (
          <SaveParkingSpotSection
            cardId={cardId}
            savedGps={savedParkingGps}
            onSaved={setSavedParkingGps}
            disabled={false}
          />
        )}

        <div className="mt-8 space-y-8">
          <h2 className={`text-xl font-semibold text-center ${TEXT_PRIMARY}`}>사진 갤러리 / Photo galleries</h2>
          {PHOTO_GALLERIES.map((g) => (
            <div
              key={g.id}
              className={`p-6 bg-white/80 backdrop-blur ${BORDER_SOFT} shadow-lg rounded-lg`}
            >
              <h3 className={`${TEXT_PRIMARY} font-semibold mb-3`}>{galleryTitle(g)}</h3>
              {g.images.length === 0 ? (
                <p className={`${TEXT_MUTED} text-sm`}>
                  곧 사진이 올라옵니다 / Photos for this album are coming soon.
                </p>
              ) : (
                <ul className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {g.images.map((im, i) => (
                    <li key={`${g.id}-${i}`}>
                      <button
                        type="button"
                        onClick={() => openLightbox(galleryTitle(g), g.images, i)}
                        className="group w-full overflow-hidden rounded-lg border border-[#E3C8CF] bg-[#FDF9F7] focus:outline-none focus:ring-2 focus:ring-[#7A1F2B]/40"
                      >
                        <img
                          src={im.src}
                          alt={im.alt}
                          className="w-full aspect-[4/3] object-cover transition group-hover:scale-[1.03]"
                          loading="lazy"
                        />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      </div>

      {lightbox && (
        <GalleryLightbox
          galleryTitle={lightbox.galleryTitle}
          images={lightbox.images}
          index={lightbox.index}
          onClose={closeLightbox}
          onPrev={() => stepLightbox(-1)}
          onNext={() => stepLightbox(1)}
        />
      )}
    </div>
  );
}
