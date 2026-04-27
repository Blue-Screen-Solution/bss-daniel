import { useState } from "react";
import type { ParkingZoneRow } from "../types/parkingZone";
import { ParkingLotGridPreview } from "./ParkingLotGridPreview";

const TEXT_PRIMARY = "text-[#6B1E2B]";
const TEXT_MUTED = "text-[#7A5A5F]";
const BORDER_SOFT = "border-[#E3C8CF]";

/**
 * Collapsible block that shows an example stall grid for one zone’s capacity vs availability.
 * Starts expanded; stays toggleable when parent re-renders (e.g. live counts).
 */
function SpotGridAccordion({
  capacity,
  availableSpots,
}: {
  capacity: number;
  availableSpots: number;
}) {
  const [open, setOpen] = useState(true);
  return (
    <details
      className="mt-3 group"
      open={open}
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary
        className={`cursor-pointer list-none text-sm font-medium ${TEXT_PRIMARY} underline-offset-2 hover:underline marker:content-none flex items-center gap-2`}
      >
        <span className="inline-block transition-transform group-open:rotate-90" aria-hidden>
          ▸
        </span>
        Spot grid (example) · 자리 격자 예시
      </summary>
      <ParkingLotGridPreview capacity={capacity} availableSpots={availableSpots} />
    </details>
  );
}

/** Public-facing live parking board: recommendations, per-zone counts, progress, directions link, and example grid. */
export function LiveParkingSection({
  zones,
  loadError,
  initialLoadDone,
  isRefreshing,
  refreshHint: _refreshHint,
}: {
  zones: ParkingZoneRow[];
  loadError: string | null;
  initialLoadDone: boolean;
  isRefreshing: boolean;
  refreshHint: string;
}) {
  const recommendedZones = zones
    .filter((z) => z.is_active_recommendation)
    .sort((a, b) => {
      const pa = a.recommended_priority ?? Number.MAX_SAFE_INTEGER;
      const pb = b.recommended_priority ?? Number.MAX_SAFE_INTEGER;
      if (pa !== pb) return pa - pb;
      return a.id.localeCompare(b.id);
    });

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
        <p className={`${TEXT_MUTED} text-center py-6`}>
          구역 정보가 아직 없습니다 / No zones configured.
        </p>
      )}

      {!loadError && recommendedZones.length > 0 && (
        <div className="mb-4 rounded-xl border border-[#E7C8A3] bg-[#FFF7ED] p-4">
          <h3 className={`text-base font-semibold ${TEXT_PRIMARY}`}>
            Recommended for you
          </h3>
          <ul className="mt-2 space-y-2">
            {recommendedZones.map((z) => (
              <li key={`rec-${z.id}`} className="text-sm text-[#4A3036]">
                <span className="font-semibold">{z.name}</span>
                <span className="text-[#7A5A5F]"> · Zone {z.id}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <ul className="flex flex-col gap-4">
        {zones.map((z) => {
          const full = z.available_spots <= 0;
          const occupied = Math.max(0, z.capacity - z.available_spots);
          const pct =
            z.capacity > 0 ? Math.min(100, Math.round((occupied / z.capacity) * 100)) : 0;
          const hasCoords =
            z.lat != null &&
            z.lng != null &&
            !Number.isNaN(Number(z.lat)) &&
            !Number.isNaN(Number(z.lng));
          const directionsUrl = hasCoords
            ? `https://www.google.com/maps/dir/?api=1&destination=${z.lat},${z.lng}`
            : null;
          const inProc = z.in_process_count ?? 0;
          const inProcessLineClass =
            inProc > 0
              ? "text-xs font-semibold text-[#C2410C] tabular-nums"
              : `text-xs ${TEXT_MUTED} tabular-nums`;

          return (
            <li
              key={z.id}
              className={`rounded-xl border ${BORDER_SOFT} bg-[#FDF9F7] px-4 py-3 sm:px-5 sm:py-4`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className={`font-semibold ${TEXT_PRIMARY}`}>
                        {z.name}
                        {z.is_active_recommendation && (
                          <span className="ml-2 rounded-full bg-[#7A1F2B] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                            Recommended
                          </span>
                        )}
                      </h3>
                      <p className={`text-xs uppercase tracking-wide ${TEXT_MUTED} mt-0.5`}>
                        Zone {z.id}
                      </p>
                      {z.recommended_reason ? (
                        <p className={`mt-2 text-sm ${TEXT_PRIMARY}`}>
                          <span className="font-medium">
                            가장 편한 대상 / Most convenient for:{" "}
                          </span>
                          {z.recommended_reason}
                        </p>
                      ) : null}
                      {z.recommended_directions ? (
                        <p className={`mt-1 text-sm ${TEXT_MUTED}`}>
                          <span className="font-medium text-[#6B1E2B]">
                            오시는 방법 / How to get there:{" "}
                          </span>
                          {z.recommended_directions}
                        </p>
                      ) : null}
                      {z.leaving_soon &&
                      (z.leaving_soon_count ?? 0) > 0 &&
                      Array.isArray(z.leaving_soon_estimates) &&
                      z.leaving_soon_estimates.length > 0 ? (
                        <div
                          className="mt-2 rounded-lg border border-amber-200 bg-amber-50/90 px-3 py-2 text-sm text-[#5C4033]"
                          role="status"
                        >
                          <p className="font-medium text-[#92400E]">
                            곧 출차 예정 · 운전자 {z.leaving_soon_count}명 (익명) / Leaving soon ·{" "}
                            {z.leaving_soon_count} driver{z.leaving_soon_count === 1 ? "" : "s"}{" "}
                            (anonymous)
                          </p>
                          <p className="mt-1 text-xs text-[#7A5A5F]">
                            각각의 예상 출차 시간 (이름 비공개) / Estimated departure for each (no names)
                          </p>
                          <ul className="mt-2 list-disc list-inside space-y-0.5 tabular-nums">
                            {z.leaving_soon_estimates.map((m, i) => (
                              <li key={`${z.id}-ls-${i}`}>
                                약 {m}분 후 · ~{m} min
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                    </div>
                    <div className="text-right">
                      {full ? (
                        <span className="text-lg font-bold text-[#8B1538]" aria-label="Lot full">
                          FULL
                        </span>
                      ) : (
                        <span className={`text-lg font-bold tabular-nums ${TEXT_PRIMARY}`}>
                          {z.available_spots}{" "}
                          <span className="text-sm font-semibold text-[#7A5A5F]">spots left</span>
                        </span>
                      )}
                      <p className={`text-xs ${TEXT_MUTED} mt-0.5`}>
                        {occupied} / {z.capacity} occupied
                      </p>
                      <p
                        className={inProcessLineClass}
                        aria-label={`${inProc} in parking process, 주차 진행 중 ${inProc}명`}
                      >
                        {inProc} in process · 주차 중 {inProc}명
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
                        full ? "bg-[#C41E3A]" : "bg-[#1F7A4A]"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <SpotGridAccordion capacity={z.capacity} availableSpots={z.available_spots} />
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
