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

function normalizeZones(data: unknown): ParkingZoneRow[] | null {
  if (!Array.isArray(data)) return null;
  return data.map((z: ParkingZoneRow) => ({
    id: z.id,
    name: z.name,
    capacity: z.capacity,
    available_spots: z.available_spots,
    lat: z.lat != null ? Number(z.lat) : null,
    lng: z.lng != null ? Number(z.lng) : null,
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

  useEffect(() => {
    const url = getCheckinSocketOrigin();
    const socket: Socket = io(url, {
      path: '/socket.io/',
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 12,
      reconnectionDelay: 1500,
    });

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
