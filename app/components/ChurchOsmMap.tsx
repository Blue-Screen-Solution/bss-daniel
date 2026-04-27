import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";

// OSM lookup target: 2534 Duluth Hwy, Duluth, GA 30097
// const CHURCH_LAT = 33.9816176;
const CHURCH_LAT = 33.9815164;
// const CHURCH_LNG = -84.1183289;
const CHURCH_LNG = -84.1162422;

const CHURCH_LABEL =
  "KPCP Korean Community Presbyterian Church of Atlanta (아틀란타 연합장로교회)";

// Leaflet's default marker icons are referenced with relative paths.
// In bundled SSR/React Router apps those assets can 404 unless we explicitly set them.
const MARKER_ICON_URL = new URL(
  "leaflet/dist/images/marker-icon.png",
  import.meta.url
).toString();
const MARKER_ICON_RETINA_URL = new URL(
  "leaflet/dist/images/marker-icon-2x.png",
  import.meta.url
).toString();
const MARKER_SHADOW_URL = new URL(
  "leaflet/dist/images/marker-shadow.png",
  import.meta.url
).toString();


/** Leaflet map centered on the church with OSM tiles, default marker icons patched for bundlers, and a marker. */
export function ChurchOsmMap({
  zoom = 17,
}: {
  zoom?: number;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<any>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    if (mapRef.current) return;

    // Leaflet touches `window`, so load it only in the browser.
    if (typeof window === "undefined") return;

    let map: any = null;

    (async () => {
      const leafletMod: any = await import("leaflet");
      const L = leafletMod?.default ?? leafletMod;
      const isMobile = window.matchMedia("(max-width: 768px)").matches;

      // Ensure marker icons load correctly in production (avoids 404s).
      L.Icon.Default.mergeOptions({
        iconUrl: MARKER_ICON_URL,
        iconRetinaUrl: MARKER_ICON_RETINA_URL,
        shadowUrl: MARKER_SHADOW_URL,
      });

      map = L.map(containerRef.current, {
        center: [CHURCH_LAT, CHURCH_LNG],
        zoom,
        scrollWheelZoom: false,
        zoomControl: true,
        // Let page scroll win on mobile to avoid "stuck" scroll near map.
        dragging: !isMobile,
        touchZoom: !isMobile,
        doubleClickZoom: !isMobile,
        tap: !isMobile,
      }).setView([CHURCH_LAT, CHURCH_LNG], zoom);

      // Non-satellite "streets" look using standard OSM tiles.
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(map);

      // Add a single church marker with label/popup.
      const marker = L.marker([CHURCH_LAT, CHURCH_LNG]).addTo(map);
      marker.bindTooltip(CHURCH_LABEL, { direction: "top", offset: [0, -10] });
      marker.bindPopup(CHURCH_LABEL);

      // Ensure layout is correct for embedded containers.
      window.setTimeout(() => {
        map?.invalidateSize();
      }, 0);

      mapRef.current = map;
    })();

    return () => {
      map?.remove?.();
      mapRef.current = null;
    };
  }, [zoom]);

  return (
    <div
      ref={containerRef}
      className="church-map-container h-[38dvh] sm:h-[55dvh] w-full overflow-hidden rounded-lg"
      aria-label="Church location map (OpenStreetMap)"
      role="region"
    />
  );
}

