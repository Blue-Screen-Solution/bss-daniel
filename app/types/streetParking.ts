/** Row from GET /api/daniel-form/street-parking (only spacesNearby === yes in list). */
export type StreetParkingTip = {
  id: number;
  lat: number;
  lng: number;
  spacesNearby: 'yes';
  mapsUrl: string;
  reportedAt: string | null;
};
