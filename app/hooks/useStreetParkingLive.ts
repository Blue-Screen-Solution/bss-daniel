import { useCallback, useEffect, useRef, useState } from 'react';
import type { StreetParkingTip } from '../types/streetParking';
import { useStreetParkingRealtime } from './useStreetParkingRealtime';

const API_BASE_URL =
  import.meta.env.VITE_API_URL || (import.meta.env.PROD ? '' : 'http://localhost:5050') + '/api';

const STREET_POLL_FAST_MS = 5_000;
const STREET_POLL_BACKUP_MS = 15_000;

/** Parses a `fetch` JSON body into `{ ok, data }` for street-parking API responses. */
async function parseResponse(response: Response) {
  const data = (await response.json().catch(() => ({}))) as {
    success?: boolean;
    message?: string;
    data?: unknown;
  };
  return { ok: response.ok, data };
}

/** Validates and returns only well-formed “open spots nearby” tips from API payload rows. */
function normalizeTips(raw: unknown): StreetParkingTip[] {
  if (!Array.isArray(raw)) return [];
  const out: StreetParkingTip[] = [];
  for (const row of raw) {
    const r = row as StreetParkingTip;
    if (
      typeof r.id === 'number' &&
      typeof r.lat === 'number' &&
      typeof r.lng === 'number' &&
      r.spacesNearby === 'yes' &&
      typeof r.mapsUrl === 'string'
    ) {
      out.push({
        id: r.id,
        lat: r.lat,
        lng: r.lng,
        spacesNearby: 'yes',
        mapsUrl: r.mapsUrl,
        reportedAt: r.reportedAt ?? null,
      });
    }
  }
  return out;
}

/**
 * Loads street-parking tips over HTTP on an interval, merges with Socket.IO updates when connected,
 * and exposes refresh state and hints for the UI.
 */
export function useStreetParkingLive() {
  const [tips, setTips] = useState<StreetParkingTip[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [initialLoadDone, setInitialLoadDone] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const applySocketTips = useCallback((next: StreetParkingTip[]) => {
    setTips(next);
    setLoadError(null);
    setInitialLoadDone(true);
  }, []);

  const { realtimeConnected } = useStreetParkingRealtime(applySocketTips);

  const pollMs = realtimeConnected ? STREET_POLL_BACKUP_MS : STREET_POLL_FAST_MS;
  const refreshHint = realtimeConnected
    ? `다른 분이 제보하면 바로 반영됩니다 · ${STREET_POLL_BACKUP_MS / 1000}s마다 HTTP로 재확인 / Updates when someone shares; HTTP backup every ${STREET_POLL_BACKUP_MS / 1000}s.`
    : `최근 제보(공간 있음)만 표시됩니다 · ${STREET_POLL_FAST_MS / 1000}s HTTP 새로고침 / Recent “open spots” tips (${STREET_POLL_FAST_MS / 1000}s refresh; connecting for live updates…).`;

  const fetchTips = useCallback(async (isPoll: boolean) => {
    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;
    if (isPoll) setRefreshing(true);

    try {
      const response = await fetch(`${API_BASE_URL}/daniel-form/street-parking`, {
        signal: ac.signal,
      });
      const { ok, data } = await parseResponse(response);

      if (!ok || !data?.success || !Array.isArray(data.data)) {
        throw new Error(
          typeof data?.message === 'string' ? data.message : 'Could not load street parking tips'
        );
      }

      setTips(normalizeTips(data.data));
      setLoadError(null);
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') return;
      setLoadError(e instanceof Error ? e.message : 'Failed to load street parking tips');
    } finally {
      setInitialLoadDone(true);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void fetchTips(false);
    const id = window.setInterval(() => void fetchTips(true), pollMs);
    return () => {
      window.clearInterval(id);
      abortRef.current?.abort();
    };
  }, [fetchTips, pollMs]);

  return {
    tips,
    loadError,
    initialLoadDone,
    refreshing,
    refreshHint,
    fetchTips,
    realtimeConnected,
  };
}
