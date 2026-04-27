import { useCallback, useEffect, useRef, useState } from "react";
import type { ParkingZoneRow } from "../types/parkingZone";
import { useParkingZonesRealtime } from "./useParkingZonesRealtime";

const API_BASE_URL =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD ? "" : "http://localhost:5050") + "/api";

/** HTTP poll when Socket.IO is not connected. */
const PARKING_POLL_FAST_MS = 3_000;
/** HTTP backup poll while realtime is connected. */
const PARKING_POLL_BACKUP_MS = 10_000;

/** Parses parking-zones HTTP JSON into `{ ok, data }` for error handling and success checks. */
async function parseParkingZonesResponse(response: Response) {
  const data = (await response.json().catch(() => ({}))) as {
    success?: boolean;
    message?: string;
    data?: unknown;
  };
  return { ok: response.ok, data };
}

/** Returns a single zone with numeric/boolean fields normalized for display and logic. */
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

/**
 * Fetches parking zones on a poll interval, applies live Socket.IO updates when connected,
 * and exposes loading/error/refresh state for the public parking UI.
 */
export function useParkingZonesLive() {
  const [zones, setZones] = useState<ParkingZoneRow[]>([]);
  const [parkingLoadError, setParkingLoadError] = useState<string | null>(null);
  const [parkingInitialLoad, setParkingInitialLoad] = useState(false);
  const [parkingRefreshing, setParkingRefreshing] = useState(false);
  const parkingAbortRef = useRef<AbortController | null>(null);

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
      const response = await fetch(`${API_BASE_URL}/parking-zones`, {
        signal: ac.signal,
      });
      const { ok, data } = await parseParkingZonesResponse(response);

      if (!ok || !data?.success || !Array.isArray(data.data)) {
        throw new Error(
          typeof data?.message === "string"
            ? data.message
            : "Could not load parking zones"
        );
      }

      setZones(data.data.map((z: ParkingZoneRow) => normalizeZone(z)));
      setParkingLoadError(null);
    } catch (e) {
      if (e instanceof Error && e.name === "AbortError") return;
      setParkingLoadError(
        e instanceof Error ? e.message : "Failed to load parking info"
      );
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

  return {
    zones,
    parkingLoadError,
    parkingInitialLoad,
    parkingRefreshing,
    refreshHint,
    fetchParkingZones,
    realtimeConnected,
  };
}
