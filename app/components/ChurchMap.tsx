import { ChurchImageMap } from "./ChurchImageMap";
import { ChurchOsmMap } from "./ChurchOsmMap";
import { useSearchParams } from "react-router";

export function ChurchMap() {
  const [searchParams] = useSearchParams();
  const mode = searchParams.get("mode");

  if (mode === "osm") return <ChurchOsmMap />;
  return <ChurchImageMap />;
}

