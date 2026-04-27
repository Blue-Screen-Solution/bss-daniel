import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";

const OVERLAY_SRC = "/daniel-form/assets/church-campus-zoned.png";

/**
 * Zone definitions: polygon points in IMAGE pixel space [y, x] (y=vertical, x=horizontal).
 * These are converted to Leaflet CRS.Simple when the image loads: lat = height - y (ImageOverlay
 * maps image top to north/large-lat), lng = x. Coordinates must fit within image bounds.
 */
const ZONES = [
  {
    id: "jvc",
    label: "JVC 센터",
    labelEn: "JVC Center",
    coords: [
      [51, 283],
      [51, 526],
      [256, 526],
      [256, 283],
    ] as [number, number][],
  },
  {
    id: "education",
    label: "교육관 본부",
    labelEn: "Education Center Headquarters",
    // Shifted down and left for full green coverage
    coords: [
      [330, 210],
      [330, 325],
      [720, 325],
      [720, 210],
    ] as [number, number][],
  },
  {
    id: "community",
    label: "커뮤니티센터",
    labelEn: "Community Center",
    // Top edge moved down from 205 to 320 to exclude parking lot above the building
    coords: [
      [320, 364],
      [320, 688],
      [563, 688],
      [563, 364],
    ] as [number, number][],
  },
  {
    id: "sanctuary",
    label: "본당",
    labelEn: "Main Hall (Sanctuary)",
    details: ["강사 대기실", "밴드 대기실", "찬양팀 대기실"],
    coords: [
      [512, 405],
      [512, 769],
      [942, 769],
      [942, 405],
    ] as [number, number][],
  },
];

export type CampusZoneId = "jvc" | "education" | "community" | "sanctuary";

export type CampusZone = {
  id: CampusZoneId;
  label: string;
  labelEn: string;
  details?: string[];
};

/**
 * Leaflet CRS.Simple map over a zoned campus image: clickable polygons, popups, and optional debug styling.
 * Disables touch zoom on embedded mobile unless `standalone` enables full interaction.
 */
export function ChurchInteractiveCampusMap({
  onZoneSelect,
  debugMap = false,
  fullHeight = false,
  standalone = false,
}: {
  onZoneSelect?: (zone: CampusZone) => void;
  debugMap?: boolean;
  fullHeight?: boolean;
  /** When true (e.g. full-screen new tab), enables zoom/pan on mobile. */
  standalone?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<any>(null);
  const onZoneSelectRef = useRef(onZoneSelect);
  onZoneSelectRef.current = onZoneSelect;

  useEffect(() => {
    if (!containerRef.current) return;
    if (mapRef.current) return;
    if (typeof window === "undefined") return;

    let map: any = null;
    let cleanupView: (() => void) | null = null;
    let cleanupWheel: (() => void) | null = null;

    (async () => {
      const leafletMod: any = await import("leaflet");
      const L = leafletMod?.default ?? leafletMod;
      if (!containerRef.current) return;
      const isMobile = window.matchMedia("(max-width: 768px)").matches;
      const interactive = standalone || !isMobile;

      // CRS.Simple needs minZoom < 0 to fit large images in small containers.
      // Without this, getBoundsZoom clamps to 0 and the map stays too zoomed in.
      map = L.map(containerRef.current, {
        crs: L.CRS.Simple,
        minZoom: -5,
        scrollWheelZoom: interactive,
        zoomControl: interactive,
        dragging: interactive,
        touchZoom: interactive,
        tap: interactive,
        boxZoom: false,
        keyboard: interactive,
        doubleClickZoom: interactive,
      });

      // On embedded mobile view, disable zoom so scroll passes through to page
      if (isMobile && !standalone) {
        map.scrollWheelZoom?.disable?.();
        map.touchZoom?.disable?.();
        map.doubleClickZoom?.disable?.();
        map.boxZoom?.disable?.();
        // Block wheel events from reaching Leaflet (some mobile browsers synthesize them from touch)
        const blockWheel = (e: WheelEvent) => {
          e.stopPropagation();
        };
        containerRef.current.addEventListener("wheel", blockWheel, { passive: true, capture: true });
        cleanupWheel = () => {
          containerRef.current?.removeEventListener("wheel", blockWheel);
        };
      }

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

        const overlayBounds = L.latLngBounds(bounds as any);
        map.setMaxBounds(overlayBounds);
        map.on("drag", () => {
          map.panInsideBounds(overlayBounds, { animate: false });
        });

        // Fit full campus so it fills the container (buildings + parking lots visible).
        const applyView = () => {
          if (!map) return;
          map.invalidateSize();
          const size = map.getSize();
          if (size.y < 50) return; // Container not ready
          const zoomFit = map.getBoundsZoom(bounds as any, false);
          // Embedded mobile: lock zoom to fit. Standalone/desktop: allow zoom in.
          const lockZoom = isMobile && !standalone;
          map.setMinZoom(lockZoom ? zoomFit : -5);
          map.setMaxZoom(lockZoom ? zoomFit : Math.max(zoomFit + 4, 4));
          // No maxZoom cap = use natural fit so campus fills the container.
          map.fitBounds(overlayBounds, {
            padding: [16, 16],
            animate: false,
          });
        };

        // Apply when container has valid size; re-apply on resize to fix layout timing.
        const tryApply = () => {
          const size = map?.getSize();
          if (size && size.y >= 50) {
            applyView();
          }
        };

        const ro = new ResizeObserver(() => {
          map?.invalidateSize();
          tryApply();
        });
        ro.observe(containerRef.current!);

        // Initial attempts (rAF + short delay) for when ResizeObserver fires before layout
        const id1 = requestAnimationFrame(() => requestAnimationFrame(tryApply));
        const id2 = window.setTimeout(tryApply, 150);
        const id3 = window.setTimeout(tryApply, 400);

        cleanupView = () => {
          ro.disconnect();
          cancelAnimationFrame(id1);
          window.clearTimeout(id2);
          window.clearTimeout(id3);
        };

        // Convert zone coords [imageY, imageX] to Leaflet CRS.Simple.
        // 1) Y-flip: ImageOverlay maps image top to north (lat=height), bottom to south (lat=0).
        // 2) Scale X: zone coords were designed for ~942px width, image is 809px.
        //    Education zone uses raw x (no scale) - it was defined in image pixel space.
        const designWidth = 942;
        const scaleX = width / designWidth;
        const toLeafletCoords = (coords: [number, number][], zoneId: string) =>
          coords.map(([y, x]) =>
            [height - y, zoneId === "education" ? x : x * scaleX] as [number, number]
          );

        // Add clickable polygon overlays for each zone
        ZONES.forEach((zone) => {
          const polygon = L.polygon(toLeafletCoords(zone.coords, zone.id) as any, {
            color: debugMap && zone.id === "education" ? "red" : "transparent",
            fillColor: debugMap && zone.id === "education" ? "red" : "transparent",
            fillOpacity: debugMap && zone.id === "education" ? 0.3 : 0,
            weight: debugMap && zone.id === "education" ? 2 : 0,
            interactive: true,
          }).addTo(map);

          const popupContent = zone.details
            ? `${zone.label} (${zone.labelEn})<br><small>${zone.details.join(" · ")}</small>`
            : `${zone.label} (${zone.labelEn})`;

          polygon.bindPopup(popupContent, {
            className: "church-zone-popup",
          });

          polygon.on("click", () => {
            if (zone.id === "sanctuary" || zone.id === "education" || zone.id === "jvc" || zone.id === "community") {
              setTimeout(() => polygon.closePopup(), 0); // Hide Leaflet popup when showing floor plan modal
            }
            onZoneSelectRef.current?.({
              id: zone.id as CampusZoneId,
              label: zone.label,
              labelEn: zone.labelEn,
              details: zone.details,
            });
          });

          polygon.on("mouseover", function (this: any) {
            this.setStyle({ fillOpacity: 0.15, fillColor: "#4a90d9" });
            this.bringToFront();
          });
          polygon.on("mouseout", function (this: any) {
            this.setStyle({ fillOpacity: 0, fillColor: "transparent" });
          });
        });
      };

      mapRef.current = map;
    })();

    return () => {
      cleanupWheel?.();
      cleanupView?.();
      map?.remove?.();
      mapRef.current = null;
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="church-map-container w-full overflow-hidden rounded-lg"
      style={{
        touchAction: "pan-y",
        height: fullHeight ? "100%" : "clamp(280px, 65dvh, 90vh)",
      }}
      aria-label="Interactive church campus map"
      role="region"
    />
  );
}
