import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { ChurchInteractiveCampusMap, type CampusZone } from "./ChurchInteractiveCampusMap";

const TEXT_PRIMARY = "text-[#6B1E2B]";

/** Portal modal that locks body scroll and shows one or more floor-plan images with a close control. */
function FloorPlanModal({
  title,
  onClose,
  images,
  compact = false,
}: {
  title: string;
  onClose: () => void;
  images: { src: string; alt: string }[];
  compact?: boolean;
}) {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const modal = (
    <div
      className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/80 p-4 overflow-hidden"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="relative flex flex-col max-h-[90vh] max-w-4xl w-full rounded-lg bg-white shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex-shrink-0 flex items-center justify-between border-b border-[#E3C8CF] bg-white px-4 py-2">
          <h3 className={`text-lg font-medium ${TEXT_PRIMARY}`}>{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-[#6B1E2B] hover:bg-[#E3C8CF]/60"
            aria-label="Close"
          >
            ✕
          </button>
        </div>
        <div
          className={`flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain p-4 space-y-4 ${compact ? "flex flex-col items-center" : ""}`}
          style={
            {
              WebkitOverflowScrolling: "touch",
              touchAction: "pan-y",
            } as React.CSSProperties
          }
        >
          {images.map((img, i) => (
            <img
              key={i}
              src={img.src}
              alt={img.alt}
              className={compact ? "w-full max-w-sm max-h-[28vh] sm:max-w-md sm:max-h-[40vh] object-contain" : "w-full"}
            />
          ))}
        </div>
      </div>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(modal, document.body) : null;
}

/** Interactive zoned campus map plus modals that open building-specific floor plan images on zone tap. */
export function ChurchCampusMapWithFloorPlans({
  debugMap = false,
  fullHeight = false,
}: {
  debugMap?: boolean;
  fullHeight?: boolean;
}) {
  const [showBondangFloorPlan, setShowBondangFloorPlan] = useState(false);
  const [showEducationFloorPlan, setShowEducationFloorPlan] = useState(false);
  const [showJvcFloorPlan, setShowJvcFloorPlan] = useState(false);
  const [showCommunityFloorPlan, setShowCommunityFloorPlan] = useState(false);

  /** Opens the correct floor-plan modal when a clickable campus zone is selected on the map. */
  const handleZoneSelect = (zone: CampusZone) => {
    if (zone.id === "sanctuary") {
      setShowBondangFloorPlan(true);
    } else if (zone.id === "education") {
      setShowEducationFloorPlan(true);
    } else if (zone.id === "jvc") {
      setShowJvcFloorPlan(true);
    } else if (zone.id === "community") {
      setShowCommunityFloorPlan(true);
    }
  };

  return (
    <>
      <ChurchInteractiveCampusMap
        onZoneSelect={handleZoneSelect}
        debugMap={debugMap}
        fullHeight={fullHeight}
        standalone={fullHeight}
      />

      {showBondangFloorPlan && (
        <FloorPlanModal
          title="본당 (Main Hall) Floor Plan"
          onClose={() => setShowBondangFloorPlan(false)}
          images={[
            {
              src: "/daniel-form/assets/bondang-floor-plan.png",
              alt: "본당 floor plan",
            },
          ]}
        />
      )}

      {showEducationFloorPlan && (
        <FloorPlanModal
          title="교육관 1층 (Education Center 1st Floor)"
          onClose={() => setShowEducationFloorPlan(false)}
          images={[
            {
              src: "/daniel-form/assets/education-floor-plan.png",
              alt: "교육관 1층 floor plan",
            },
          ]}
        />
      )}

      {showJvcFloorPlan && (
        <FloorPlanModal
          title="JVC Center / JVC 센터"
          onClose={() => setShowJvcFloorPlan(false)}
          compact
          images={[
            {
              src: "/daniel-form/assets/jvc-floor-plan-1.png",
              alt: "JVC Center 2F - Love Chapel, Classrooms R201-R207",
            },
            {
              src: "/daniel-form/assets/jvc-floor-plan-2.png",
              alt: "JVC Center 1F - Faith Chapel, Hope Chapel, Classrooms",
            },
          ]}
        />
      )}

      {showCommunityFloorPlan && (
        <FloorPlanModal
          title="커뮤니티센터 / Community Center"
          onClose={() => setShowCommunityFloorPlan(false)}
          compact
          images={[
            {
              src: "/daniel-form/assets/community-floor-plan.png",
              alt: "Community Center floor plan - M114, Vision Hall, Kitchen, Offices",
            },
          ]}
        />
      )}
    </>
  );
}
