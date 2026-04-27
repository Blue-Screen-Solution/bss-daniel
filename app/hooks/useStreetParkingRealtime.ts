import { useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import type { StreetParkingTip } from '../types/streetParking';
import { getCheckinSocketOrigin } from './useParkingZonesRealtime';

type Payload = { success?: boolean; data?: unknown };

/** Parses socket payload rows into validated street-parking tips, or `null` if invalid. */
function normalizeTips(data: unknown): StreetParkingTip[] | null {
  if (!Array.isArray(data)) return null;
  const out: StreetParkingTip[] = [];
  for (const row of data) {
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
 * Subscribes to `street-parking:update` over Socket.IO and forwards normalized tips to `onUpdate`.
 * Tracks whether a realtime connection is currently active.
 */
export function useStreetParkingRealtime(onUpdate: (tips: StreetParkingTip[]) => void) {
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const onUpdateRef = useRef(onUpdate);
  onUpdateRef.current = onUpdate;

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

    /** Handles `street-parking:update` events and forwards normalized tips when the envelope is valid. */
    const onPayload = (payload: Payload) => {
      const tips = normalizeTips(payload?.data);
      if (payload?.success && tips) onUpdateRef.current(tips);
    };

    socket.on('connect', () => {
      setRealtimeConnected(true);
      socket.emit('street-parking:subscribe');
    });
    socket.on('disconnect', () => setRealtimeConnected(false));
    socket.on('connect_error', () => setRealtimeConnected(false));
    socket.on('street-parking:update', onPayload);

    return () => {
      socket.off('street-parking:update', onPayload);
      socket.disconnect();
    };
  }, []);

  return { realtimeConnected };
}
