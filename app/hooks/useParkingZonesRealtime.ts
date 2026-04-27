import { useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import type { ParkingZoneRow } from '../types/parkingZone';

/** API origin for Socket.IO (no `/api` suffix). */
export function getCheckinSocketOrigin(): string {
  const raw = import.meta.env.VITE_API_URL?.replace(/\/api\/?$/i, '')?.trim();
  if (raw) return raw.replace(/\/$/, '');
  if (import.meta.env.PROD && typeof window !== 'undefined') return window.location.origin;
  return 'http://localhost:5050';
}

type ZonesPayload = { success?: boolean; data?: unknown };

/** Coerces raw API zone objects into a consistent `ParkingZoneRow` shape (numbers, booleans, arrays). */
function normalizeZones(data: unknown): ParkingZoneRow[] | null {
  if (!Array.isArray(data)) return null;
  return data.map((z: ParkingZoneRow) => ({
    id: z.id,
    name: z.name,
    capacity: z.capacity,
    available_spots: z.available_spots,
    in_process_count: z.in_process_count != null ? Number(z.in_process_count) : 0,
    lat: z.lat != null ? Number(z.lat) : null,
    lng: z.lng != null ? Number(z.lng) : null,
    is_recommended: Boolean(z.is_recommended),
    recommended_priority: z.recommended_priority != null ? Number(z.recommended_priority) : null,
    recommended_reason: typeof z.recommended_reason === 'string' ? z.recommended_reason : null,
    recommended_directions:
      typeof z.recommended_directions === 'string' ? z.recommended_directions : null,
    recommended_start_at: typeof z.recommended_start_at === 'string' ? z.recommended_start_at : null,
    recommended_end_at: typeof z.recommended_end_at === 'string' ? z.recommended_end_at : null,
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
  }));
}

/**
 * Subscribes to `parking-zones:update` over Socket.IO. Use HTTP polling as fallback
 * when `realtimeConnected` is false (see longer intervals in parent).
 */
export function useParkingZonesRealtime(onUpdate: (zones: ParkingZoneRow[]) => void) {
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const onUpdateRef = useRef(onUpdate);
  onUpdateRef.current = onUpdate;

  // Socket.IO connection setup and subscription handling
  useEffect(() => {
    const url = getCheckinSocketOrigin();
    const socket: Socket = io(url, {
      path: '/socket.io/',
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1500,
      timeout: 10000,
    });

    /** Applies a `parking-zones:update` socket payload to the latest `onUpdate` callback when valid. */
    const onZonesPayload = (payload: ZonesPayload) => {
      const zones = normalizeZones(payload?.data);
      if (payload?.success && zones) onUpdateRef.current(zones);
    };

    socket.on('connect', () => {
      setRealtimeConnected(true);
      socket.emit('parking-zones:subscribe');
    });
    socket.on('disconnect', () => setRealtimeConnected(false));
    socket.on('connect_error', () => setRealtimeConnected(false));
    socket.on('parking-zones:update', onZonesPayload);

    return () => {
      socket.off('parking-zones:update', onZonesPayload);
      socket.disconnect();
    };
  }, []);

  return { realtimeConnected };
}
