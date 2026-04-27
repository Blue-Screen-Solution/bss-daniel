/** One parking lot zone as returned by `/api/parking-zones` and socket updates (counts, coords, recommendations). */
export type ParkingZoneRow = {
  id: string;
  name: string;
  capacity: number;
  available_spots: number;
  in_process_count?: number;
  lat?: number | null;
  lng?: number | null;
  is_recommended?: boolean;
  recommended_priority?: number | null;
  recommended_reason?: string | null;
  recommended_directions?: string | null;
  recommended_start_at?: string | null;
  recommended_end_at?: string | null;
  is_active_recommendation?: boolean;
  /** Anonymous aggregate: drivers who tapped "Leaving soon" in this lot */
  leaving_soon?: boolean;
  /** Exact number of drivers (one row per estimate in leaving_soon_estimates) */
  leaving_soon_count?: number;
  /** Sorted list of minute choices (5/10/15/20), one per driver — anonymous */
  leaving_soon_estimates?: number[];
  /** Soonest estimate among drivers (convenience; same as min of estimates) */
  leaving_soon_minutes?: number | null;
};
