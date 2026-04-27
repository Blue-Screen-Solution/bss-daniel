import type { Route } from "./+types/campus-map";
import { ChurchCampusMapWithFloorPlans } from "../components/ChurchCampusMapWithFloorPlans";

const TEXT_PRIMARY = "text-[#6B1E2B]";

/** Document metadata for the dedicated full-height campus map tab. */
export function meta({}: Route.MetaArgs) {
  return [
    { title: "Campus Map / 교회 캠퍼스 지도 — Daniel" },
    {
      name: "description",
      content: "Interactive campus map with building floor plans.",
    },
  ];
}

/** Minimal chrome page that shows only the interactive campus map (fills the viewport). */
export default function CampusMap() {
  return (
    <div className="min-h-[100dvh] flex flex-col bg-[#F8F2EE]">
      <div className="flex-shrink-0 flex items-center justify-center px-4 py-3 bg-white/80 backdrop-blur border-b border-[#E3C8CF]">
        <h1 className={`text-lg font-semibold ${TEXT_PRIMARY}`}>
          교회 캠퍼스 지도 / Campus map
        </h1>
      </div>
      <div className="flex-1 min-h-0 p-2 sm:p-4 flex flex-col">
        <div className="flex-1 min-h-0 rounded-lg overflow-hidden">
          <ChurchCampusMapWithFloorPlans fullHeight />
        </div>
      </div>
    </div>
  );
}
