import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParkingZonesRealtime } from "../hooks/useParkingZonesRealtime";
import type { ParkingZoneRow } from "../types/parkingZone";
import type { ParkingRegistrationRow } from "../types/parkingRegistration";
import { normalizeParkingRegistrationRow } from "../types/parkingRegistration";
import { Link } from "react-router";

const API_BASE_URL =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD ? "" : "http://localhost:5050") + "/api";

const POLL_FAST_MS = 3000;
const POLL_BACKUP_MS = 60_000;

export type { ParkingZoneRow };

type RecommendationDraft = {
  is_recommended: boolean;
  recommendation_level: "best" | "high" | "medium" | "low";
};

type LotDescriptionDraft = {
  convenient_for: string;
  directions: string;
};

/** Reads JSON from a `Response`, returning HTTP ok flag plus parsed envelope fields. */
async function parseJsonResponse(response: Response) {
  const data = (await response.json().catch(() => ({}))) as {
    success?: boolean;
    message?: string;
    data?: unknown;
  };
  return { ok: response.ok, data };
}

/** Normalizes one parking zone row for consistent numeric and boolean fields in the UI. */
function normalizeZone(z: ParkingZoneRow): ParkingZoneRow {
  return {
    id: z.id,
    name: z.name,
    capacity: z.capacity,
    available_spots: z.available_spots,
    in_process_count: z.in_process_count != null ? Number(z.in_process_count) : 0,
    lat: z.lat != null ? Number(z.lat) : null,
    lng: z.lng != null ? Number(z.lng) : null,
    is_recommended: Boolean(z.is_recommended),
    recommended_priority: z.recommended_priority != null ? Number(z.recommended_priority) : null,
    recommended_reason: typeof z.recommended_reason === "string" ? z.recommended_reason : null,
    recommended_directions:
      typeof z.recommended_directions === "string" ? z.recommended_directions : null,
    recommended_start_at:
      typeof z.recommended_start_at === "string" ? z.recommended_start_at : null,
    recommended_end_at:
      typeof z.recommended_end_at === "string" ? z.recommended_end_at : null,
    is_active_recommendation: Boolean(z.is_active_recommendation),
    leaving_soon: Boolean(z.leaving_soon),
    leaving_soon_count:
      z.leaving_soon_count != null && !Number.isNaN(Number(z.leaving_soon_count))
        ? Number(z.leaving_soon_count)
        : Array.isArray(z.leaving_soon_estimates)
          ? z.leaving_soon_estimates.length
          : 0,
    leaving_soon_estimates: Array.isArray(z.leaving_soon_estimates)
      ? z.leaving_soon_estimates.map((n) => Number(n)).filter((n) => !Number.isNaN(n))
      : [],
    leaving_soon_minutes:
      z.leaving_soon_minutes != null && !Number.isNaN(Number(z.leaving_soon_minutes))
        ? Number(z.leaving_soon_minutes)
        : null,
  };
}

/** Maps API recommendation priority (1–4) to UI level labels for the recommendation dropdown. */
function priorityToLevel(priority: number | null | undefined): RecommendationDraft["recommendation_level"] {
  if (priority === 1) return "best";
  if (priority === 2) return "high";
  if (priority === 3) return "medium";
  return "low";
}

/** Maps UI recommendation level back to API numeric priority for PATCH requests. */
function levelToPriority(level: RecommendationDraft["recommendation_level"]): number {
  if (level === "best") return 1;
  if (level === "high") return 2;
  if (level === "medium") return 3;
  return 4;
}

/**
 * Staff/admin UI: live and polled zone counts, IN/OUT/full actions, recommendation and lot copy,
 * reset-all, and a short list of parking registrations with link to the full admin list.
 */
export function ParkingManager() {
  const [zones, setZones] = useState<ParkingZoneRow[]>([]);
  const [initialLoadDone, setInitialLoadDone] = useState(false);
  const [registrations, setRegistrations] = useState<ParkingRegistrationRow[]>(
    []
  );
  const [registrationsInitialLoadDone, setRegistrationsInitialLoadDone] =
    useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [registrationsLoadError, setRegistrationsLoadError] = useState<
    string | null
  >(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [resetPending, setResetPending] = useState(false);
  const [recommendationPendingId, setRecommendationPendingId] = useState<string | null>(null);
  const [lotDescriptionPendingId, setLotDescriptionPendingId] = useState<string | null>(null);
  const [recommendationDrafts, setRecommendationDrafts] = useState<
    Record<string, RecommendationDraft>
  >({});
  const [lotDescriptionDrafts, setLotDescriptionDrafts] = useState<
    Record<string, LotDescriptionDraft>
  >({});
  const abortRef = useRef<AbortController | null>(null);

  const applySocketZones = useCallback((next: ParkingZoneRow[]) => {
    setZones(next.map((z) => normalizeZone(z)));
    setLoadError(null);
    setInitialLoadDone(true);
  }, []);

  const { realtimeConnected } = useParkingZonesRealtime(applySocketZones);
  const pollMs = realtimeConnected ? POLL_BACKUP_MS : POLL_FAST_MS;

  /** Loads all parking zones from the REST API and updates local state (aborts in-flight requests). */
  const fetchZones = useCallback(async () => {
    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;

    try {
      const response = await fetch(`${API_BASE_URL}/parking-zones`, {
        signal: ac.signal,
      });
      const { ok, data } = await parseJsonResponse(response);

      if (!ok || !data?.success || !Array.isArray(data.data)) {
        throw new Error(
          typeof data?.message === "string"
            ? data.message
            : "Could not load parking zones"
        );
      }

      setZones(data.data.map((z: ParkingZoneRow) => normalizeZone(z)));
      setLoadError(null);
      setInitialLoadDone(true);
    } catch (e) {
      if (e instanceof Error && e.name === "AbortError") return;
      setLoadError(e instanceof Error ? e.message : "Failed to load zones");
      setInitialLoadDone(true);
    }
  }, []);

  useEffect(() => {
    fetchZones();
    const id = window.setInterval(fetchZones, pollMs);
    return () => {
      window.clearInterval(id);
      abortRef.current?.abort();
    };
  }, [fetchZones, pollMs]);

  /** Loads Daniel-form parking registrations for the preview list on this page. */
  const fetchRegistrations = useCallback(async () => {
    try {
      const response = await fetch(
        `${API_BASE_URL}/daniel-form/registrations`
      );
      const { ok, data } = await parseJsonResponse(response);

      if (!ok || !data?.success || !Array.isArray(data.data)) {
        throw new Error(
          typeof data?.message === "string"
            ? data.message
            : "Could not load parking registrations"
        );
      }

      const normalized = (data.data as unknown[])
        .map(normalizeParkingRegistrationRow)
        .filter((r): r is ParkingRegistrationRow => r != null);

      setRegistrations(normalized);
      setRegistrationsLoadError(null);
      setRegistrationsInitialLoadDone(true);
    } catch (e) {
      setRegistrationsLoadError(
        e instanceof Error ? e.message : "Failed to load registrations"
      );
      setRegistrationsInitialLoadDone(true);
    }
  }, []);

  useEffect(() => {
    void fetchRegistrations();
  }, [fetchRegistrations]);

  const PREVIEW_LIMIT = 5;
  const sortedRegistrations = useMemo(() => {
    return [...registrations].sort(
      (a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0)
    );
  }, [registrations]);
  const previewRegistrations = sortedRegistrations.slice(0, PREVIEW_LIMIT);

  /** POSTs to a parking-zones sub-path; optionally replaces all zones from the response body. */
  const postZoneAction = async (
    path: string,
    options?: { reloadAll?: boolean }
  ) => {
    setActionError(null);
    try {
      const response = await fetch(`${API_BASE_URL}/parking-zones${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const { ok, data } = await parseJsonResponse(response);

      if (!ok || !data?.success) {
        throw new Error(
          typeof data?.message === "string"
            ? data.message
            : "Request failed"
        );
      }

      if (options?.reloadAll && Array.isArray(data.data)) {
        setZones(data.data.map((z: ParkingZoneRow) => normalizeZone(z)));
      } else {
        await fetchZones();
      }
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Action failed");
    }
  };

  /** Records a vehicle entering the given zone (decrements available spots server-side). */
  const handleIn = (id: string) => {
    setPendingId(id);
    void postZoneAction(`/${encodeURIComponent(id)}/in`).finally(() =>
      setPendingId(null)
    );
  };

  /** Records a vehicle leaving the given zone (increments available spots server-side). */
  const handleOut = (id: string) => {
    setPendingId(id);
    void postZoneAction(`/${encodeURIComponent(id)}/out`).finally(() =>
      setPendingId(null)
    );
  };

  /** Marks the zone as full on the server so the public board shows no remaining spots. */
  const handleMarkFull = (id: string) => {
    setPendingId(id);
    void postZoneAction(`/${encodeURIComponent(id)}/full`).finally(() =>
      setPendingId(null)
    );
  };

  /** After confirmation, resets all zones so available spots equal capacity on the server. */
  const handleResetAll = () => {
    if (
      !window.confirm(
        "Reset every zone so available spots equal capacity?"
      )
    ) {
      return;
    }
    setResetPending(true);
    void postZoneAction("/reset", { reloadAll: true }).finally(() =>
      setResetPending(false)
    );
  };

  useEffect(() => {
    setRecommendationDrafts(() => {
      const next: Record<string, RecommendationDraft> = {};
      for (const z of zones) {
        next[z.id] = {
          is_recommended: Boolean(z.is_recommended),
          recommendation_level: priorityToLevel(z.recommended_priority),
        };
      }
      return next;
    });
    setLotDescriptionDrafts(() => {
      const next: Record<string, LotDescriptionDraft> = {};
      for (const z of zones) {
        next[z.id] = {
          convenient_for: z.recommended_reason ?? "",
          directions: z.recommended_directions ?? "",
        };
      }
      return next;
    });
  }, [zones]);

  /** Merges partial recommendation UI state for one zone id into local draft state. */
  const updateRecommendationDraft = (
    id: string,
    changes: Partial<RecommendationDraft>
  ) => {
    setRecommendationDrafts((prev) => ({
      ...prev,
      [id]: {
        ...(prev[id] || {
          is_recommended: false,
          recommendation_level: "medium",
        }),
        ...changes,
      },
    }));
  };

  /** Merges partial “convenient for / directions” copy for one zone into local draft state. */
  const updateLotDescriptionDraft = (id: string, changes: Partial<LotDescriptionDraft>) => {
    setLotDescriptionDrafts((prev) => ({
      ...prev,
      [id]: {
        ...(prev[id] || { convenient_for: "", directions: "" }),
        ...changes,
      },
    }));
  };

  /** PATCHes recommendation flags/priority for a zone, then refreshes zone list from the server. */
  const handleSaveRecommendation = (id: string) => {
    const draft = recommendationDrafts[id];
    if (!draft) return;
    setRecommendationPendingId(id);
    setActionError(null);
    void (async () => {
      try {
        const response = await fetch(
          `${API_BASE_URL}/parking-zones/${encodeURIComponent(id)}/recommendation`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              isRecommended: draft.is_recommended,
              recommendedPriority: draft.is_recommended
                ? levelToPriority(draft.recommendation_level)
                : null,
              recommendedStartAt: null,
              recommendedEndAt: null,
            }),
          }
        );
        const { ok, data } = await parseJsonResponse(response);
        if (!ok || !data?.success) {
          throw new Error(
            typeof data?.message === "string"
              ? data.message
              : "Failed to save recommendation"
          );
        }
        await fetchZones();
      } catch (e) {
        setActionError(e instanceof Error ? e.message : "Failed to save recommendation");
      } finally {
        setRecommendationPendingId(null);
      }
    })();
  };

  /** PATCHes lot description fields shown on the live parking page for a zone. */
  const handleSaveLotDescription = (id: string) => {
    const draft = lotDescriptionDrafts[id];
    if (!draft) return;
    setLotDescriptionPendingId(id);
    setActionError(null);
    void (async () => {
      try {
        const response = await fetch(
          `${API_BASE_URL}/parking-zones/${encodeURIComponent(id)}/lot-description`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              convenientFor: draft.convenient_for || null,
              directions: draft.directions || null,
            }),
          }
        );
        const { ok, data } = await parseJsonResponse(response);
        if (!ok || !data?.success) {
          throw new Error(
            typeof data?.message === "string"
              ? data.message
              : "Failed to save lot description"
          );
        }
        await fetchZones();
      } catch (e) {
        setActionError(e instanceof Error ? e.message : "Failed to save lot description");
      } finally {
        setLotDescriptionPendingId(null);
      }
    })();
  };

  return (
    <div className="min-h-[100dvh] bg-[#F8F2EE] text-[#3D2A2E] px-4 py-8 pb-[max(2rem,env(safe-area-inset-bottom))] pt-[max(2rem,env(safe-area-inset-top))]">
      <div className="max-w-lg mx-auto">
        <header className="mb-8 text-center">
          <h1 className="text-2xl sm:text-3xl font-bold text-[#6B1E2B] tracking-tight">
            Parking manager
          </h1>
          <p className="mt-2 text-sm text-[#7A5A5F]">
            Tap IN when a car enters, OUT when it leaves.
            {realtimeConnected
              ? ` Live sync active; HTTP backup every ${POLL_BACKUP_MS / 1000}s.`
              : ` Polling every ${POLL_FAST_MS / 1000}s (connecting for live updates…).`}
          </p>
        </header>

        {loadError && (
          <div
            className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-red-800 text-sm"
            role="alert"
          >
            {loadError}
          </div>
        )}

        {actionError && (
          <div
            className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900 text-sm"
            role="alert"
          >
            {actionError}
          </div>
        )}

        {registrationsLoadError && (
          <div
            className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900 text-sm"
            role="alert"
          >
            Registrations: {registrationsLoadError}
          </div>
        )}

        <ul className="flex flex-col gap-6">
          {zones.map((z) => {
            const full = z.available_spots <= 0;
            const emptyLot = z.available_spots >= z.capacity;
            const busy = pendingId === z.id;
            const inProcess = z.in_process_count ?? 0;
            const recommendationDraft = recommendationDrafts[z.id];
            const lotDescDraft = lotDescriptionDrafts[z.id];
            const inProcessLabelClass =
              inProcess > 0
                ? 'block text-xs sm:text-sm font-bold text-[#C2410C] mt-1 tabular-nums'
                : 'block text-xs sm:text-sm font-semibold text-[#7A5A5F] mt-1 tabular-nums';

            return (
              <li
                key={z.id}
                className="rounded-2xl border border-[#E3C8CF] bg-white/90 shadow-sm p-4 sm:p-5"
              >
                <div className="text-center mb-4">
                  <h2 className="text-lg font-semibold text-[#6B1E2B]">
                    {z.name}
                  </h2>
                  <p className="text-xs uppercase tracking-wide text-[#7A5A5F] mt-0.5">
                    Zone {z.id}
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-stretch gap-3 sm:gap-4">
                  <button
                    type="button"
                    disabled={full || busy}
                    onClick={() => handleIn(z.id)}
                    aria-label={`Car entered ${z.name}`}
                    className="flex-1 min-h-[4.5rem] rounded-xl text-xl font-bold text-white bg-[#C41E3A] hover:bg-[#A01830] disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.98] transition shadow-md border border-[#9B1830]"
                  >
                    IN
                  </button>

                  <div className="flex flex-1 min-h-[4.5rem] items-center justify-center rounded-xl bg-[#F3E8E6] border border-[#E3C8CF] px-3">
                    <span className="text-center text-2xl sm:text-3xl font-bold tabular-nums text-[#4A3036]">
                      {full ? (
                        <span className="text-[#8B1538]">FULL</span>
                      ) : (
                        <span>
                          {z.available_spots} / {z.capacity}
                        </span>
                      )}
                      <span
                        className={inProcessLabelClass}
                        aria-label={`${inProcess} in parking process, 주차 진행 중 ${inProcess}명`}
                      >
                        {inProcess} in process · 주차 중 {inProcess}명
                      </span>
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={emptyLot || busy}
                    onClick={() => handleOut(z.id)}
                    aria-label={`Car left ${z.name}`}
                    className="flex-1 min-h-[4.5rem] rounded-xl text-xl font-bold text-white bg-[#1F7A4A] hover:bg-[#196640] disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.98] transition shadow-md border border-[#145C36]"
                  >
                    OUT
                  </button>
                </div>

                <div className="mt-3 flex justify-center">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleMarkFull(z.id)}
                    className="text-sm font-medium text-[#7A5A5F] underline-offset-2 hover:underline disabled:opacity-40"
                  >
                    Mark full
                  </button>
                </div>

                <div className="mt-4 rounded-xl border border-[#E3C8CF] bg-[#FDF9F7] p-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#7A5A5F]">
                    실시간 주차 안내용 설명 / Live parking description
                  </p>
                  <p className="mt-1 text-xs text-[#7A5A5F]">
                    이용자 실시간 주차 화면에 이 구역 설명으로 표시됩니다 (추천 설정과 무관합니다). / Shown on
                    the user live parking screen for this lot (not tied to recommendation).
                  </p>
                  <div className="mt-3 grid gap-2">
                    <input
                      type="text"
                      maxLength={120}
                      value={lotDescDraft?.convenient_for ?? ""}
                      onChange={(e) =>
                        updateLotDescriptionDraft(z.id, { convenient_for: e.target.value })
                      }
                      placeholder="누구에게 가장 편한가요? (예: 유아 동반 가족, 어르신) / Most convenient for who? (e.g. families with children, elderly)"
                      className="w-full rounded-lg border-2 border-[#E3C8CF] bg-white px-3 py-2 text-sm"
                    />
                    <input
                      type="text"
                      maxLength={220}
                      value={lotDescDraft?.directions ?? ""}
                      onChange={(e) =>
                        updateLotDescriptionDraft(z.id, { directions: e.target.value })
                      }
                      placeholder="오시는 방법 (예: 동문으로 들어와 B구역 표지판 따라오기) / How to get there? (e.g. Enter from east gate, follow signs to Zone B)"
                      className="w-full rounded-lg border-2 border-[#E3C8CF] bg-white px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="mt-3">
                    <button
                      type="button"
                      disabled={lotDescriptionPendingId === z.id}
                      onClick={() => handleSaveLotDescription(z.id)}
                      className="rounded-lg border-2 border-[#6B1E2B] bg-white px-3 py-2 text-sm font-semibold text-[#6B1E2B] disabled:opacity-40"
                    >
                      {lotDescriptionPendingId === z.id
                        ? "저장 중… / Saving..."
                        : "주차장 설명 저장 / Save lot description"}
                    </button>
                  </div>
                </div>

                <div className="mt-4 rounded-xl border border-[#E3C8CF] bg-[#FDF9F7] p-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#7A5A5F]">
                    추천 설정 / Recommendation settings
                  </p>
                  <label className="mt-2 inline-flex items-center gap-2 text-sm text-[#3D2A2E]">
                    <input
                      type="checkbox"
                      checked={Boolean(recommendationDraft?.is_recommended)}
                      onChange={(e) =>
                        updateRecommendationDraft(z.id, {
                          is_recommended: e.target.checked,
                        })
                      }
                    />
                    이 주차장을 사용자에게 추천 / Recommend this lot to users
                  </label>
                  {recommendationDraft?.is_recommended && (
                    <div className="mt-3 grid gap-2">
                      <select
                        value={recommendationDraft.recommendation_level}
                        onChange={(e) =>
                          updateRecommendationDraft(z.id, {
                            recommendation_level: e.target.value as RecommendationDraft["recommendation_level"],
                          })
                        }
                        className="rounded-lg border border-[#E3C8CF] bg-white px-3 py-2 text-sm"
                      >
                        <option value="best">Best recommended</option>
                        <option value="high">High recommendation</option>
                        <option value="medium">Medium recommendation</option>
                        <option value="low">Low recommendation</option>
                      </select>
                    </div>
                  )}
                  <div className="mt-3">
                    <button
                      type="button"
                      disabled={recommendationPendingId === z.id}
                      onClick={() => handleSaveRecommendation(z.id)}
                      className="rounded-lg bg-[#6B1E2B] px-3 py-2 text-sm font-semibold text-white disabled:opacity-40"
                    >
                      {recommendationPendingId === z.id
                        ? "저장 중… / Saving..."
                        : "추천 저장 / Save recommendation"}
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>

        <div className="mt-10 rounded-2xl border border-[#E3C8CF] bg-white/90 shadow-sm p-4 sm:p-5">
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-sm sm:text-base font-semibold text-[#6B1E2B]">
              Parking registrations (preview)
            </p>
            <Link
              to="/admin/parking/registrations"
              className="text-xs font-medium text-[#6B1E2B] underline underline-offset-2"
            >
              View all ({registrations.length})
            </Link>
          </div>

          {!registrationsInitialLoadDone ? (
            <p className="text-xs text-[#7A5A5F] mt-2">Loading…</p>
          ) : registrationsLoadError ? (
            <p className="text-xs text-red-800 mt-2">
              Could not load registrations
            </p>
          ) : registrations.length === 0 ? (
            <p className="text-xs text-[#7A5A5F] mt-2">
              No registrations yet.
            </p>
          ) : (
            <>
              <ul className="mt-3 space-y-2">
                {previewRegistrations.map((r) => (
                  <li key={r.cardId} className="text-xs text-[#3D2A2E]">
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-medium">
                        {r.registrantName || "—"}
                      </span>
                      <span className="text-[#6B1E2B] font-semibold tabular-nums">
                        {r.licensePlate || "—"}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#7A5A5F] tabular-nums">
                      {r.phoneNumber || "—"}
                    </div>
                  </li>
                ))}
              </ul>
              {registrations.length > PREVIEW_LIMIT && (
                <p className="text-[11px] text-[#7A5A5F] mt-2">
                  +{registrations.length - PREVIEW_LIMIT} more
                </p>
              )}
            </>
          )}
        </div>

        {initialLoadDone && zones.length === 0 && !loadError && (
          <p className="text-center text-[#7A5A5F] mt-8">
            No zones configured yet.
          </p>
        )}

        <div className="mt-10 flex justify-center">
          <button
            type="button"
            disabled={resetPending || zones.length === 0}
            onClick={handleResetAll}
            className="min-h-12 px-6 rounded-xl border-2 border-[#6B1E2B] text-[#6B1E2B] font-semibold hover:bg-[#6B1E2B] hover:text-[#F8F2EE] disabled:opacity-40 disabled:cursor-not-allowed transition"
          >
            Reset all zones
          </button>
        </div>
      </div>
    </div>
  );
}
