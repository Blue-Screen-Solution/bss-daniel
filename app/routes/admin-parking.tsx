import type { Route } from "./+types/admin-parking";
import { ParkingManager } from "../components/ParkingManager";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Parking Manager (Admin)" },
    {
      name: "description",
      content: "Staff parking lot IN / OUT controls",
    },
  ];
}

export default function AdminParkingRoute() {
  return <ParkingManager />;
}
