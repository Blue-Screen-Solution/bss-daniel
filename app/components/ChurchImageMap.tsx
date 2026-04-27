import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";

const OVERLAY_SRC = "/daniel-form/assets/church-campus-map.png";

/** Simple non-interactive-on-mobile Leaflet image map of the static church campus PNG overlay. */
export function ChurchImageMap() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<any>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    if (mapRef.current) return; // prevent creating multiple maps

    // Leaflet touches `window`, so load it only in the browser.
    if (typeof window === "undefined") return;

    let map: any = null;

    (async () => {
      const leafletMod: any = await import("leaflet");
      const L = leafletMod?.default ?? leafletMod;
      const isMobile = window.matchMedia("(max-width: 768px)").matches;

      map = L.map(containerRef.current, {
        crs: L.CRS.Simple,
        scrollWheelZoom: false,
        zoomControl: true,

        // Let page scroll win on mobile to avoid "stuck" scroll near map.
        dragging: !isMobile,
        touchZoom: !isMobile,
        tap: !isMobile,
        boxZoom: false,
        keyboard: false,
        doubleClickZoom: !isMobile,
      });

      const img = new Image();
      img.src = OVERLAY_SRC;

      img.onload = () => {
        const width = img.width;
        const height = img.height;
        const bounds: [number, number][] = [
          [0, 0],
          [height, width],
        ];

        L.imageOverlay(OVERLAY_SRC, bounds).addTo(map);

        // "Cover" the container (crop edges) to avoid grey empty borders.
        const center: [number, number] = [height / 2, width / 2];
        const zoomCover = map.getBoundsZoom(bounds as any, false);

        // Prevent dragging/panning outside the image bounds (no white space).
        const overlayBounds = L.latLngBounds(bounds as any);
        map.setMaxBounds(overlayBounds);
        map.on("drag", () => {
          map.panInsideBounds(overlayBounds, { animate: false });
        });

        map.setMinZoom(zoomCover);
        map.setMaxZoom(zoomCover + 4);
        map.setView(center, zoomCover, { animate: false });

        window.setTimeout(() => {
          map?.invalidateSize();
        }, 0);
      };

      mapRef.current = map;
    })();

    return () => {
      map?.remove?.();
      mapRef.current = null;
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="church-map-container h-[38dvh] sm:h-[55dvh] w-full overflow-hidden rounded-lg"
      aria-label="Church campus map"
      role="region"
    />
  );
}

