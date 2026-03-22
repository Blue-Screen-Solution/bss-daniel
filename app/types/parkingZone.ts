export type ParkingZoneRow = {
  id: string;
  name: string;
  capacity: number;
  available_spots: number;
  lat?: number | null;
  lng?: number | null;
};
