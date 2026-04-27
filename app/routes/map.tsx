import type { Route } from "./+types/map";
import { ChurchMap } from "../components/ChurchMap";

/** SEO title/description for the standalone church location map route. */
export function meta({}: Route.MetaArgs) {
  return [
    { title: "Church Location Map - Daniel Prayer" },
    {
      name: "description",
      content: "A non-satellite interactive map centered on the church location.",
    },
  ];
}

/** Full-page wrapper around `ChurchMap` (image or OSM) with heading copy. */
export default function MapRoute() {
  return (
    <div className="min-h-screen bg-white py-8 px-4">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-8">
          <h1 className="text-2xl md:text-3xl font-semibold mb-2 text-[#6B4B4B]">
            Korean Community Presbyterian Church of Atlanta (아틀란타 연합장로교회)
          </h1>
          <p className="text-[#8B6B6B]">Pan and zoom the map (non-satellite)</p>
        </div>

        <div className="p-6 bg-white border border-[#E8CFCF] shadow-sm rounded-lg">
          <ChurchMap />
        </div>
      </div>
    </div>
  );
}

