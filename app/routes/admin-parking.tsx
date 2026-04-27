import type { Route } from "./+types/admin-parking";
import { ParkingManager } from "../components/ParkingManager";

/** Meta tags for the staff parking IN/OUT manager page. */
export function meta({}: Route.MetaArgs) {
  return [
    { title: "Parking Manager (Admin)" },
    {
      name: "description",
      content: "Staff parking lot IN / OUT controls",
    },
  ];
}

/** Admin route that renders `ParkingManager` for volunteer/staff parking counts. */
export default function AdminParkingRoute() {
  return <ParkingManager />;
}
