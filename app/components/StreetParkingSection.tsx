import { useState } from 'react';
import type { StreetParkingTip } from '../types/streetParking';
import { useStreetParkingLive } from '../hooks/useStreetParkingLive';

const API_BASE_URL =
  import.meta.env.VITE_API_URL || (import.meta.env.PROD ? '' : 'http://localhost:5050') + '/api';

const TEXT_PRIMARY = 'text-[#6B1E2B]';
const TEXT_MUTED = 'text-[#7A5A5F]';
const BORDER_SOFT = 'border-[#E3C8CF]';

/** Human-readable relative time (or absolute) for a tip’s `reportedAt` ISO timestamp. */
function formatAgo(iso: string | null): string {
  if (!iso) return '';
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return '';
  const sec = Math.floor((Date.now() - t) / 1000);
  if (sec < 45) return '방금 / Just now';
  if (sec < 3600) return `${Math.floor(sec / 60)}분 전 / ${Math.floor(sec / 60)} min ago`;
  return new Date(iso).toLocaleString();
}

/** Renders loading, error, empty, or list states for recent “open street spots” tips. */
function TipsList({
  tips,
  loadError,
  initialLoadDone,
  refreshing,
  refreshHint,
}: {
  tips: StreetParkingTip[];
  loadError: string | null;
  initialLoadDone: boolean;
  refreshing: boolean;
  refreshHint: string;
}) {
  if (!initialLoadDone && !loadError) {
    return <p className={`${TEXT_MUTED} text-sm`}>불러오는 중… / Loading tips…</p>;
  }

  if (loadError) {
    return (
      <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900 text-sm" role="alert">
        {loadError}
      </div>
    );
  }

  return (
    <div>
      <p className={`${TEXT_MUTED} text-xs mb-2`}>{refreshHint}</p>
      {refreshing && (
        <p className={`${TEXT_MUTED} text-xs mb-2`}>새로고침 중… / Refreshing…</p>
      )}
      {tips.length === 0 ? (
        <p className={`${TEXT_MUTED} text-sm`}>
          아직 “주변에 빈 자리 있음” 제보가 없습니다. 아래에서 제보해 주시면 다른 분들에게 도움이 됩니다 / No “open spots
          nearby” tips yet. Share below to help others.
        </p>
      ) : (
        <ul className="space-y-3">
          {tips.map((tip) => (
            <li
              key={tip.id}
              className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border ${BORDER_SOFT} bg-[#FDF9F7] px-4 py-3`}
            >
              <div>
                <p className={`text-sm font-medium ${TEXT_PRIMARY}`}>
                  주변에 빈 거리 주차 공간이 있다고 제보됨 / Open street spots reported nearby
                </p>
                <p className={`text-xs ${TEXT_MUTED}`}>{formatAgo(tip.reportedAt)}</p>
              </div>
              <a
                href={tip.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-3 py-2 bg-[#1F7A4A] hover:bg-[#196640] text-white rounded-lg text-sm font-medium shrink-0"
              >
                🗺️ Maps
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * Street parking tips (live + poll) and a small form to capture GPS + “spaces nearby” for a scanned card.
 */
export function StreetParkingSection({
  cardId,
  onReportSaved,
}: {
  cardId: string | null;
  onReportSaved: (gps: string) => void;
}) {
  const { tips, loadError, initialLoadDone, refreshing, refreshHint, fetchTips } =
    useStreetParkingLive();

  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);
  const [spacesNearby, setSpacesNearby] = useState<'yes' | 'no' | 'unsure' | ''>('');
  const [geoWorking, setGeoWorking] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  /** Requests browser geolocation and stores lat/lng for the street-parking report. */
  const captureLocation = () => {
    setFormError(null);
    setFormSuccess(null);
    if (!navigator.geolocation) {
      setFormError('이 브라우저는 위치를 지원하지 않습니다 / Geolocation not supported.');
      return;
    }
    setGeoWorking(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude);
        setLng(pos.coords.longitude);
        setGeoWorking(false);
      },
      () => {
        setFormError('위치를 가져올 수 없습니다. 권한을 허용했는지 확인해 주세요 / Could not read location.');
        setGeoWorking(false);
      }
    );
  };

  /** POSTs the user’s street-parking report to the API and refreshes the tips list on success. */
  const submitReport = async () => {
    if (!cardId) return;
    if (lat == null || lng == null) {
      setFormError('먼저 현재 위치를 가져오세요 / Get your location first.');
      return;
    }
    if (!spacesNearby) {
      setFormError('주변 공간 여부를 선택해 주세요 / Please answer about nearby spaces.');
      return;
    }

    setFormError(null);
    setFormSuccess(null);
    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE_URL}/daniel-form/street-parking`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cardId,
          lat,
          lng,
          spacesNearby,
        }),
      });
      const data = (await res.json()) as { success?: boolean; message?: string; data?: { gps?: string } };
      if (!data.success) {
        setFormError(data.message || '저장에 실패했습니다 / Save failed.');
        return;
      }
      const gps = data.data?.gps ?? `${lat},${lng}`;
      onReportSaved(gps);
      setFormSuccess(
        spacesNearby === 'yes'
          ? '감사합니다! 다른 분들에게도 표시됩니다 / Thank you! Others can see this tip.'
          : '등록되었습니다. 개인 주차 위치는 저장되었습니다 / Saved. Your spot is stored.'
      );
      void fetchTips(true);
    } catch {
      setFormError('네트워크 오류입니다 / Network error.');
    } finally {
      setSubmitting(false);
    }
  };

  const mapsPreview =
    lat != null && lng != null
      ? `https://www.google.com/maps?q=${lat},${lng}`
      : null;

  return (
    <section
      className={`mb-8 p-6 bg-white/80 backdrop-blur ${BORDER_SOFT} shadow-lg rounded-lg`}
      aria-labelledby="street-parking-heading"
    >
      <h2 id="street-parking-heading" className={`text-lg font-semibold ${TEXT_PRIMARY} mb-3`}>
        거리 주차 · Street parking
      </h2>
      <p className={`${TEXT_MUTED} text-sm mb-4 leading-relaxed`}>
        교회 주차장에 자리가 없으셨다면 정말 죄송합니다.{' '}
        <span className="font-medium text-[#6B1E2B]">
          가까운 거리 주차를 이용해 주시고, 가능하면 아래에서 위치를 남겨 주세요.
        </span>{' '}
        다른 분들이 빈 자리를 찾는 데 큰 도움이 됩니다. / If our lots are full, we are sorry. Please
        consider street parking nearby—and if you can, share your spot below. It helps others find
        spaces.
      </p>

      <h3 className={`text-sm font-semibold ${TEXT_PRIMARY} mb-2`}>
        최근 제보 (주변에 빈 자리 있음) / Recent tips (open spots nearby)
      </h3>
      <TipsList
        tips={tips}
        loadError={loadError}
        initialLoadDone={initialLoadDone}
        refreshing={refreshing}
        refreshHint={refreshHint}
      />

      <div className={`mt-6 pt-6 border-t ${BORDER_SOFT}`}>
        <h3 className={`text-sm font-semibold ${TEXT_PRIMARY} mb-2`}>
          내 위치 제보 · Share your spot
        </h3>
        {!cardId ? (
          <p className={`${TEXT_MUTED} text-sm`}>
            카드를 스캔한 뒤 이 섹션에서 위치를 제보할 수 있습니다 / Scan your card to report your
            location.
          </p>
        ) : (
          <>
            <ol className={`list-decimal list-inside space-y-3 text-sm ${TEXT_MUTED} mb-4`}>
              <li>
                <span className="text-[#6B1E2B]">현재 위치 가져오기</span> — 거리에 주차한 곳에서 눌러 주세요 / Get
                location where you parked on the street.
              </li>
              <li>
                <span className="text-[#6B1E2B]">주변에 빈 주차 공간이 보이나요?</span> / Do you see open parking
                spaces near this spot?
              </li>
              <li>
                제출하면 <span className="text-[#6B1E2B]">내 주차 위치</span>도 함께 저장됩니다 / Your saved parking
                location is updated too.
              </li>
            </ol>

            {formError && (
              <div
                className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-red-800 text-sm"
                role="alert"
              >
                {formError}
              </div>
            )}
            {formSuccess && (
              <div
                className="mb-4 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-green-900 text-sm"
                role="status"
              >
                {formSuccess}
              </div>
            )}

            <div className="flex flex-wrap gap-2 mb-4">
              <button
                type="button"
                onClick={captureLocation}
                disabled={geoWorking}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#7A1F2B] hover:bg-[#681A24] disabled:opacity-50 text-white rounded-lg text-sm font-medium"
              >
                {geoWorking ? '위치 확인 중… / Getting location…' : '📍 현재 위치 가져오기 / Get my location'}
              </button>
              {mapsPreview && (
                <a
                  href={mapsPreview}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#E3C8CF] rounded-lg text-sm font-medium text-[#6B1E2B] hover:bg-[#FDF9F7]"
                >
                  미리보기 / Preview in Maps
                </a>
              )}
            </div>

            {lat != null && lng != null && (
              <p className={`text-xs ${TEXT_MUTED} mb-4 font-mono`}>
                {lat.toFixed(5)}, {lng.toFixed(5)}
              </p>
            )}

            <fieldset className="mb-4">
              <legend className={`text-sm font-medium ${TEXT_PRIMARY} mb-2`}>
                주변에 빈 주차 공간이 보이나요? / Open spaces visible nearby?
              </legend>
              <div className="flex flex-col sm:flex-row gap-2">
                {(
                  [
                    ['yes', '예, 보입니다 / Yes'],
                    ['no', '아니요 / No'],
                    ['unsure', '잘 모르겠어요 / Not sure'],
                  ] as const
                ).map(([value, label]) => (
                  <label
                    key={value}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg border cursor-pointer ${
                      spacesNearby === value ? 'border-[#7A1F2B] bg-[#FDF9F7]' : `${BORDER_SOFT} bg-white`
                    }`}
                  >
                    <input
                      type="radio"
                      name="spacesNearby"
                      value={value}
                      checked={spacesNearby === value}
                      onChange={() => setSpacesNearby(value)}
                      className="accent-[#7A1F2B]"
                    />
                    <span className={`text-sm ${TEXT_PRIMARY}`}>{label}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <button
              type="button"
              onClick={() => void submitReport()}
              disabled={submitting || lat == null || lng == null}
              className="px-6 py-3 bg-[#1F7A4A] hover:bg-[#196640] disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg font-medium"
            >
              {submitting ? '저장 중… / Saving…' : '제보하기 · Save & share'}
            </button>
          </>
        )}
      </div>
    </section>
  );
}
