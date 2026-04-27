import { ChurchImageMap } from "./ChurchImageMap";
import { ChurchOsmMap } from "./ChurchOsmMap";
import { useSearchParams } from "react-router";

/** Renders raster campus image map by default, or OSM street map when `?mode=osm` is present. */
export function ChurchMap() {
  const [searchParams] = useSearchParams();
  const mode = searchParams.get("mode");

  if (mode === "osm") return <ChurchOsmMap />;
  return <ChurchImageMap />;
}

