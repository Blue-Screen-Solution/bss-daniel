import { useCallback, useEffect, useRef, useState } from "react";
import { useParkingZonesRealtime } from "../hooks/useParkingZonesRealtime";
import type { ParkingZoneRow } from "../types/parkingZone";

const API_BASE_URL =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD ? "" : "http://localhost:5050") + "/api";

const POLL_FAST_MS = 3000;
const POLL_BACKUP_MS = 60_000;

export type { ParkingZoneRow };

async function parseJsonResponse(response: Response) {
  const data = (await response.json().catch(() => ({}))) as {
    success?: boolean;
    message?: string;
    data?: unknown;
  };
  return { ok: response.ok, data };
}

export function ParkingManager() {
  const [zones, setZones] = useState<ParkingZoneRow[]>([]);
  const [initialLoadDone, setInitialLoadDone] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [resetPending, setResetPending] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const applySocketZones = useCallback((next: ParkingZoneRow[]) => {
    setZones(next);
    setLoadError(null);
    setInitialLoadDone(true);
  }, []);

  const { realtimeConnected } = useParkingZonesRealtime(applySocketZones);
  const pollMs = realtimeConnected ? POLL_BACKUP_MS : POLL_FAST_MS;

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

      setZones(
        data.data.map((z: ParkingZoneRow) => ({
          id: z.id,
          name: z.name,
          capacity: z.capacity,
          available_spots: z.available_spots,
        }))
      );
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
        setZones(
          data.data.map((z: ParkingZoneRow) => ({
            id: z.id,
            name: z.name,
            capacity: z.capacity,
            available_spots: z.available_spots,
          }))
        );
      } else {
        await fetchZones();
      }
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Action failed");
    }
  };

  const handleIn = (id: string) => {
    setPendingId(id);
    void postZoneAction(`/${encodeURIComponent(id)}/in`).finally(() =>
      setPendingId(null)
    );
  };

  const handleOut = (id: string) => {
    setPendingId(id);
    void postZoneAction(`/${encodeURIComponent(id)}/out`).finally(() =>
      setPendingId(null)
    );
  };

  const handleMarkFull = (id: string) => {
    setPendingId(id);
    void postZoneAction(`/${encodeURIComponent(id)}/full`).finally(() =>
      setPendingId(null)
    );
  };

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

        <ul className="flex flex-col gap-6">
          {zones.map((z) => {
            const full = z.available_spots <= 0;
            const emptyLot = z.available_spots >= z.capacity;
            const busy = pendingId === z.id;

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
                    <span className="text-2xl sm:text-3xl font-bold tabular-nums text-[#4A3036]">
                      {full ? (
                        <span className="text-[#8B1538]">FULL</span>
                      ) : (
                        <>
                          {z.available_spots}{" "}
                          <span className="text-lg font-semibold text-[#7A5A5F]">
                            spots
                          </span>
                        </>
                      )}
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
              </li>
            );
          })}
        </ul>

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
