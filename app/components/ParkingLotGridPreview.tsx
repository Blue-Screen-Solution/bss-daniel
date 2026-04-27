/**
 * Example top-down grid: one cell per logical parking space, numbered 1…capacity.
 * Occupancy is derived from aggregate counts (first `occupied` spots shown as taken).
 */
export function ParkingLotGridPreview({
  capacity,
  availableSpots,
}: {
  capacity: number;
  availableSpots: number;
}) {
  const safeCap = Math.max(0, Math.floor(Number(capacity)) || 0);
  const safeAvail = Math.max(0, Math.min(safeCap, Math.floor(Number(availableSpots)) || 0));
  const occupied = safeCap - safeAvail;

  if (safeCap === 0) {
    return (
      <p className="text-xs text-[#7A5A5F] py-2">No spaces configured for this zone.</p>
    );
  }

  return (
    <div className="mt-2">
      <p className="text-[11px] text-[#7A5A5F] mb-2">
        Example layout — numbers are stall IDs. Green = free, rose = occupied (from totals, not GPS).
        <span className="block sm:inline sm:before:content-['_']">
          예시 배치 — 번호는 주차면 번호입니다.
        </span>
      </p>
      <div
        className="max-h-52 overflow-y-auto rounded-lg border border-[#E3C8CF] bg-[#FDF9F7] p-2"
        role="img"
        aria-label={`Parking grid: ${occupied} occupied, ${safeAvail} free of ${safeCap}`}
      >
        <div
          className="grid gap-1"
          style={{
            gridTemplateColumns: 'repeat(auto-fill, minmax(2rem, 1fr))',
          }}
        >
          {Array.from({ length: safeCap }, (_, i) => {
            const n = i + 1;
            const isOccupied = n <= occupied;
            return (
              <div
                key={n}
                className={[
                  'flex h-8 items-center justify-center rounded text-[10px] sm:text-xs font-semibold tabular-nums',
                  isOccupied
                    ? 'bg-[#E8B4BC] text-[#5C1F28] border border-[#D48B96]'
                    : 'bg-[#C8E6D4] text-[#145C36] border border-[#8FBCA3]',
                ].join(' ')}
                title={isOccupied ? `Spot ${n} (occupied)` : `Spot ${n} (free)`}
              >
                {n}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
