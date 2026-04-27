import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router';
import type { ParkingZoneRow } from '../types/parkingZone';
import { useParkingZonesLive } from '../hooks/useParkingZonesLive';
import { ChurchCampusMapWithFloorPlans } from './ChurchCampusMapWithFloorPlans';
import { LiveParkingSection } from './LiveParkingSection';
import { StreetParkingSection } from './StreetParkingSection';

// Backend API URL - use relative path in production, localhost in development
const API_BASE_URL =
  import.meta.env.VITE_API_URL || (import.meta.env.PROD ? '' : 'http://localhost:5050') + '/api';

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

/** Individual sermon / message videos (e.g. by day). Add rows as new videos are published. */
const YOUTUBE_SERMONS: { dayEn: string; dayKo: string; href: string; title: string }[] = [
  {
    dayEn: 'Day 1',
    dayKo: '1일차',
    href: 'https://www.youtube.com/watch?v=J8jP566k8iI',
    title: '2026 미주 애틀랜타 디아스포라 다니엘기도회 1일차 말씀',
  },
  {
    dayEn: 'Day 3',
    dayKo: '',
    href: 'https://www.youtube.com/watch?v=a9RP1ilCS4o',
    title: '2026 미주 애틀랜타 디아스포라 다니엘기도회 3일차 말씀] 내게 능력 주시는 자',
  },
  {
    dayEn: 'Day 4',
    dayKo: '4일차',
    href: 'https://www.youtube.com/watch?v=9tYeWEJ6IGI',
    title: 'Day 4: 미주 애틀랜타 디아스포라 다니엘기도회 4일차 말씀',
  },
];

/** Full-screen image viewer with keyboard navigation and optional prev/next controls. */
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
  parkingZoneId?: string | null;
  parkingStatus?: 'in_process' | 'parked' | 'left' | null;
  leavingSoonMinutes?: number | null;
};

/** Lets a scanned user save or clear their parked location as GPS coordinates on their card record. */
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

  /** Clears saved GPS for the card via PATCH (empty string). */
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

  /** Captures current geolocation and PATCHes `gps` as `"lat,lng"` for the card. */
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

/** Shows registrant name and license plate with inline edit that PATCHes `vehicle-number` on the server. */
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

  /** Opens the license plate editor prefilled with the current plate (if any). */
  const startEdit = () => {
    setDraftValue(plateLine ?? '');
    setError(null);
    setIsEditing(true);
  };

  /** Closes the plate editor without saving. */
  const cancelEdit = () => {
    setIsEditing(false);
    setDraftValue('');
    setError(null);
  };

  /** Persists trimmed plate text to the API and updates parent state on success. */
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

const LEAVING_SOON_OPTIONS = [5, 10, 15, 20] as const;

/** UI to pick a zone and update parking lifecycle (`in_process`, `parked`, `left`) and “leaving soon” minutes. */
function ParkingStatusSection({
  cardId,
  zones,
  parkingZoneId,
  parkingStatus,
  leavingSoonMinutes,
  onUpdated,
}: {
  cardId: string;
  zones: ParkingZoneRow[];
  parkingZoneId: string | null;
  parkingStatus: 'in_process' | 'parked' | 'left' | null;
  leavingSoonMinutes: number | null;
  onUpdated: (next: {
    parkingZoneId: string;
    parkingStatus: 'in_process' | 'parked' | 'left';
    leavingSoonMinutes: number | null;
  }) => void;
}) {
  const [selectedZoneId, setSelectedZoneId] = useState<string>(parkingZoneId || '');
  const [pendingStatus, setPendingStatus] = useState<'in_process' | 'parked' | 'left' | null>(null);
  const [pendingLeavingMinutes, setPendingLeavingMinutes] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (parkingZoneId) {
      setSelectedZoneId(parkingZoneId);
    }
  }, [parkingZoneId]);

  /** PATCHes parking status for the selected zone and syncs parent state from the response. */
  const saveStatus = async (status: 'in_process' | 'parked' | 'left') => {
    if (!selectedZoneId) {
      setError('Please select a parking zone first.');
      return;
    }
    setPendingStatus(status);
    setError(null);
    try {
      const res = await fetch(`${API_BASE_URL}/daniel-form/parking-status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cardId, zoneId: selectedZoneId, status }),
      });
      const data = (await res.json()) as {
        success?: boolean;
        message?: string;
        data?: {
          parkingZoneId?: string;
          parkingStatus?: 'in_process' | 'parked' | 'left';
          leavingSoonMinutes?: number | null;
        };
      };
      if (!data.success) {
        setError(data.message || 'Failed to update parking status');
        return;
      }
      const d = data.data;
      let nextLeaving: number | null;
      if (d && 'leavingSoonMinutes' in d) {
        nextLeaving = d.leavingSoonMinutes == null ? null : Number(d.leavingSoonMinutes);
      } else {
        nextLeaving = status === 'left' ? null : leavingSoonMinutes;
      }
      onUpdated({
        parkingZoneId: d?.parkingZoneId || selectedZoneId,
        parkingStatus: d?.parkingStatus || status,
        leavingSoonMinutes: nextLeaving != null && Number.isFinite(nextLeaving) ? nextLeaving : null,
      });
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setPendingStatus(null);
    }
  };

  /** PATCHes anonymous “leaving in ~N minutes” hint for the current zone when status allows. */
  const saveLeavingSoon = async (minutes: number) => {
    if (!selectedZoneId) {
      setError('Please select a parking zone first.');
      return;
    }
    if (parkingStatus !== 'in_process' && parkingStatus !== 'parked') {
      setError('Tap Parking now or Parked first, then choose an estimate.');
      return;
    }
    setPendingLeavingMinutes(minutes);
    setError(null);
    try {
      const res = await fetch(`${API_BASE_URL}/daniel-form/leaving-soon`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cardId, zoneId: selectedZoneId, minutes }),
      });
      const data = (await res.json()) as {
        success?: boolean;
        message?: string;
        data?: { leavingSoonMinutes?: number };
      };
      if (!data.success) {
        setError(data.message || 'Could not save leaving soon');
        return;
      }
      const m = data.data?.leavingSoonMinutes ?? minutes;
      onUpdated({
        parkingZoneId: selectedZoneId,
        parkingStatus: parkingStatus as 'in_process' | 'parked',
        leavingSoonMinutes: m,
      });
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setPendingLeavingMinutes(null);
    }
  };

  const saving = pendingStatus != null;
  const savingLeaving = pendingLeavingMinutes != null;
  const isParked = parkingStatus === 'parked';
  const isInProcess = parkingStatus === 'in_process';
  const canLeaveSoon = isParked || isInProcess;

  return (
    <section
      className={`mb-8 p-6 bg-white/80 backdrop-blur ${BORDER_SOFT} shadow-lg rounded-lg`}
      aria-labelledby="parking-status-heading"
    >
      <h2 id="parking-status-heading" className={`text-lg font-semibold ${TEXT_PRIMARY} mb-4`}>
        내 주차 상태 / My parking status
      </h2>
      <p className={`${TEXT_MUTED} text-sm mb-4`}>
        상태를 업데이트하면 관리자 화면과 실시간 주차 현황이 자동 반영됩니다 / Updating your status
        updates the live parking board automatically.
      </p>

      <label className={`block text-sm font-medium ${TEXT_MUTED} mb-2`} htmlFor="parking-zone-select">
        Parking zone
      </label>
      <select
        id="parking-zone-select"
        value={selectedZoneId}
        onChange={(e) => setSelectedZoneId(e.target.value)}
        className={`mb-4 w-full max-w-xs px-3 py-2 border ${BORDER_SOFT} rounded-lg ${TEXT_PRIMARY} bg-white`}
      >
        <option value="">Select a zone</option>
        {zones.map((z) => (
          <option key={z.id} value={z.id}>
            {z.name} ({z.id})
          </option>
        ))}
      </select>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void saveStatus('in_process')}
          disabled={saving || isInProcess || isParked}
          className="px-4 py-2 rounded-lg text-white bg-[#D97706] hover:bg-[#B45309] disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {pendingStatus === 'in_process' ? 'Saving…' : 'Parking now'}
        </button>
        <button
          type="button"
          onClick={() => void saveStatus('parked')}
          disabled={saving || isParked}
          className="px-4 py-2 rounded-lg text-white bg-[#1F7A4A] hover:bg-[#196640] disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {pendingStatus === 'parked' ? 'Saving…' : 'Parked'}
        </button>
        <button
          type="button"
          onClick={() => void saveStatus('left')}
          disabled={saving}
          className="px-4 py-2 rounded-lg text-white bg-[#6B1E2B] hover:bg-[#571824] disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {pendingStatus === 'left' ? 'Saving…' : 'Left parking'}
        </button>
      </div>

      <div className="mt-5">
        <p className={`text-sm font-medium ${TEXT_MUTED} mb-2`}>
          곧 출차 예정 (익명) / Leaving soon (anonymous)
        </p>
        <p className={`text-xs ${TEXT_MUTED} mb-2 max-w-lg`}>
          다른 분들에게 이 구역에 빈 자리가 곧 날 수 있다고 알려요. 이름은 공개되지 않습니다. / Lets
          others know a space may open in this zone—your name is not shown.
        </p>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Leaving in about">
          {LEAVING_SOON_OPTIONS.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => void saveLeavingSoon(m)}
              disabled={saving || savingLeaving || !canLeaveSoon || !selectedZoneId}
              className="px-3 py-2 rounded-lg text-sm font-medium border border-[#C4A574] bg-[#FFFBF0] text-[#78350F] hover:bg-[#FEF3C7] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {savingLeaving && pendingLeavingMinutes === m ? '…' : `~${m} min`}
            </button>
          ))}
        </div>
      </div>

      <p className={`mt-3 text-sm ${TEXT_MUTED}`}>
        Current: {parkingStatus ? parkingStatus.replace('_', ' ') : 'not set'}
        {selectedZoneId ? ` in zone ${selectedZoneId}` : ''}
        {leavingSoonMinutes != null && canLeaveSoon ? (
          <>
            {' '}
            · Leaving soon: ~{leavingSoonMinutes} min / 곧 출차: 약 {leavingSoonMinutes}분
          </>
        ) : null}
      </p>

      {error && (
        <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-red-800 text-sm" role="alert">
          {error}
        </div>
      )}
    </section>
  );
}

/**
 * Post-scan “parking information” hub: registration summary, live zones, street tips, status/GPS,
 * campus map embed, galleries, and YouTube links when the card is active in `parking_users`.
 */
export function PrayerFeedbackForm() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [cardId, setCardId] = useState('');
  const [registrantName, setRegistrantName] = useState('');
  const [licensePlateSubmitted, setLicensePlateSubmitted] = useState<string | null>(null);
  const [savedParkingGps, setSavedParkingGps] = useState<string | null>(null);
  const [parkingZoneId, setParkingZoneId] = useState<string | null>(null);
  const [parkingStatus, setParkingStatus] = useState<'in_process' | 'parked' | 'left' | null>(null);
  const [leavingSoonMinutes, setLeavingSoonMinutes] = useState<number | null>(null);

  const {
    zones,
    parkingLoadError,
    parkingInitialLoad,
    parkingRefreshing,
    refreshHint,
    fetchParkingZones,
  } = useParkingZonesLive();

  const [lightbox, setLightbox] = useState<{
    galleryTitle: string;
    images: GalleryImage[];
    index: number;
  } | null>(null);

  /** Opens the photo lightbox at a given image index for a gallery. */
  const openLightbox = (galleryTitle: string, images: GalleryImage[], index: number) => {
    setLightbox({ galleryTitle, images, index });
  };

  /** Closes the photo lightbox overlay. */
  const closeLightbox = () => setLightbox(null);

  /** Moves the lightbox index forward/back with wraparound within the current gallery. */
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
      /** Loads card details when opened with `uid`/`cardId`; redirects to home if inactive or on error. */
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
            setParkingZoneId(row?.parkingZoneId != null && String(row.parkingZoneId).trim() !== '' ? String(row.parkingZoneId).trim() : null);
            setParkingStatus(
              row?.parkingStatus === 'in_process' || row?.parkingStatus === 'parked' || row?.parkingStatus === 'left'
                ? row.parkingStatus
                : null
            );
            const ls = row?.leavingSoonMinutes;
            setLeavingSoonMinutes(ls != null && !Number.isNaN(Number(ls)) ? Number(ls) : null);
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

        <StreetParkingSection
          cardId={cardId || null}
          onReportSaved={(gps) => setSavedParkingGps(gps)}
        />

        {cardId && (
          <ParkingStatusSection
            cardId={cardId}
            zones={zones}
            parkingZoneId={parkingZoneId}
            parkingStatus={parkingStatus}
            leavingSoonMinutes={leavingSoonMinutes}
            onUpdated={({ parkingZoneId: nextZoneId, parkingStatus: nextStatus, leavingSoonMinutes: nextLs }) => {
              setParkingZoneId(nextZoneId);
              setParkingStatus(nextStatus);
              setLeavingSoonMinutes(nextLs);
              void fetchParkingZones(true);
            }}
          />
        )}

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

          <section
            className={`p-6 bg-white/80 backdrop-blur ${BORDER_SOFT} shadow-lg rounded-lg`}
            aria-labelledby="daniel-youtube-heading"
          >
            <h3 id="daniel-youtube-heading" className={`${TEXT_PRIMARY} font-semibold mb-2`}>
              다니엘기도회 유튜브 채널 / Daniel Prayer&apos;s Youtube channel
            </h3>
            <p className={`${TEXT_MUTED} text-sm mb-3`}>
              예배/기도회 영상 보기 / Watch sermons and prayer videos.
            </p>
            <ul className={`mb-4 space-y-2 text-sm ${TEXT_PRIMARY} list-none pl-0`}>
              {YOUTUBE_SERMONS.map((s) => (
                <li key={s.href} className="leading-snug">
                  <span className={`${TEXT_MUTED}`}>
                    {s.dayEn}
                    {s.dayKo ? ` / ${s.dayKo}` : null}:{' '}
                  </span>
                  <a
                    href={s.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium underline decoration-[#E3C8CF] underline-offset-2 hover:text-[#571824] hover:decoration-[#571824]"
                  >
                    {s.title}
                  </a>
                </li>
              ))}
            </ul>
            <a
              href="https://www.youtube.com/@danielprayer/videos"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#6B1E2B] rounded-lg hover:bg-[#571824] transition-colors"
            >
              Open YouTube channel / 유튜브 채널 열기
            </a>
          </section>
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
