import type { Route } from "./+types/admin-parking-registrations";
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import type { ParkingRegistrationRow } from "../types/parkingRegistration";
import { normalizeParkingRegistrationRow } from "../types/parkingRegistration";

const API_BASE_URL =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD ? "" : "http://localhost:5050") + "/api";

type JsonEnvelope = {
  success?: boolean;
  message?: string;
  data?: unknown;
};

/** Parses JSON API envelopes from `fetch` responses with a safe empty fallback. */
async function parseJsonResponse(response: Response) {
  const data = (await response.json().catch(() => ({}))) as JsonEnvelope;
  return { ok: response.ok, data };
}

/** SEO metadata for the paginated parking registrations search admin page. */
export function meta({}: Route.MetaArgs) {
  return [
    { title: "Parking registrations — Daniel" },
    {
      name: "description",
      content: "Parking admin list of names, license plates, and phone numbers.",
    },
  ];
}

const PAGE_SIZE = 10;

/**
 * Fetches all parking registrations, supports client-side search with plate relevance ordering,
 * and paginates results for display in a table.
 */
export default function AdminParkingRegistrationsRoute() {
  const [searchParams] = useSearchParams();
  const initialQ = (searchParams.get("q") ?? "").trim();
  const [q, setQ] = useState(initialQ);
  const [page, setPage] = useState(1);

  useEffect(() => {
    setQ(initialQ);
    setPage(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQ]);

  const [registrations, setRegistrations] = useState<
    ParkingRegistrationRow[]
  >([]);
  const [initialLoadDone, setInitialLoadDone] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    const run = async () => {
      try {
        setLoadError(null);
        const response = await fetch(`${API_BASE_URL}/daniel-form/registrations`);
        const { ok, data } = await parseJsonResponse(response);

        if (!ok || !data?.success || !Array.isArray(data.data)) {
          throw new Error(
            typeof data?.message === "string"
              ? data.message
              : "Could not load registrations"
          );
        }

        const normalized = (data.data as unknown[])
          .map(normalizeParkingRegistrationRow)
          .filter((r): r is ParkingRegistrationRow => r != null);

        setRegistrations(normalized);
      } catch (e) {
        setLoadError(e instanceof Error ? e.message : "Failed to load registrations");
      } finally {
        setInitialLoadDone(true);
      }
    };

    void run();
  }, []);

  const sortedRegistrations = useMemo(() => {
    return [...registrations].sort(
      (a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0)
    );
  }, [registrations]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return sortedRegistrations;

    const matches = sortedRegistrations.filter((r) => {
      const haystacks = [
        r.registrantName,
        r.licensePlate,
        r.phoneNumber,
        r.cardId,
      ]
        .filter(Boolean)
        .map((s) => String(s).toLowerCase());

      return haystacks.some((s) => s.includes(term));
    });

    // Sort by relevance: plates starting with term first, then plates containing it, then other matches
    return matches.sort((a, b) => {
      const plateA = (a.licensePlate ?? "").toLowerCase();
      const plateB = (b.licensePlate ?? "").toLowerCase();
      const scoreA = plateA.startsWith(term) ? 2 : plateA.includes(term) ? 1 : 0;
      const scoreB = plateB.startsWith(term) ? 2 : plateB.includes(term) ? 1 : 0;
      if (scoreA !== scoreB) return scoreB - scoreA; // higher score first
      return (b.createdAtMs || 0) - (a.createdAtMs || 0); // then by newest
    });
  }, [q, sortedRegistrations]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageClamped = Math.max(1, Math.min(page, totalPages));

  const pageItems = useMemo(() => {
    const start = (pageClamped - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, pageClamped]);

  return (
    <div className="min-h-[100dvh] bg-[#F8F2EE] text-[#3D2A2E] px-4 py-8">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between gap-3 mb-6">
          <div>
            <h1 className="text-2xl font-bold text-[#6B1E2B]">
              Parking registrations
            </h1>
            <p className="text-sm text-[#7A5A5F] mt-1">
              {initialLoadDone
                ? `Total: ${registrations.length}`
                : "Loading…"}
            </p>
          </div>

          <Link
            to="/admin/parking"
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#6B1E2B] border border-[#E3C8CF] rounded-lg hover:bg-[#FDF9F7] transition"
          >
            Back to manager
          </Link>
        </div>

        {!initialLoadDone ? (
          <p className="text-sm text-[#7A5A5F]">Loading…</p>
        ) : loadError ? (
          <p
            className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-red-800 text-sm"
            role="alert"
          >
            {loadError}
          </p>
        ) : (
          <>
            <div className="mb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex-1">
                <label className="text-xs font-semibold text-[#7A5A5F]">
                  Search
                </label>
                <input
                  value={q}
                  onChange={(e) => {
                    setQ(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Name, plate, phone, or card ID…"
                  className="mt-1 w-full rounded-lg border border-[#E3C8CF] bg-white/90 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#6B1E2B]/20"
                />
              </div>

              <div className="text-sm text-[#7A5A5F] tabular-nums">
                Showing {pageItems.length} / {filtered.length} matched
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[#E3C8CF] bg-white/90 shadow-sm">
              <table className="w-full text-sm">
                <thead className="bg-[#FDF9F7] text-[#7A5A5F]">
                  <tr>
                    <th className="text-left px-4 py-3 font-semibold">Name</th>
                    <th className="text-left px-4 py-3 font-semibold">
                      License plate
                    </th>
                    <th className="text-left px-4 py-3 font-semibold">Phone</th>
                    <th className="text-left px-4 py-3 font-semibold">Card ID</th>
                  </tr>
                </thead>
                <tbody>
                  {pageItems.length === 0 ? (
                    <tr>
                      <td
                        colSpan={4}
                        className="px-4 py-6 text-center text-[#7A5A5F]"
                      >
                        No matching registrations found.
                      </td>
                    </tr>
                  ) : (
                    pageItems.map((r) => (
                      <tr
                        key={r.cardId}
                        className="border-t border-[#E3C8CF]/50"
                      >
                        <td className="px-4 py-3 font-medium">
                          {r.registrantName || "—"}
                        </td>
                        <td className="px-4 py-3 font-semibold text-[#6B1E2B] tabular-nums">
                          {r.licensePlate || "—"}
                        </td>
                        <td className="px-4 py-3 tabular-nums text-[#3D2A2E]">
                          {r.phoneNumber || "—"}
                        </td>
                        <td className="px-4 py-3 tabular-nums text-[#7A5A5F]">
                          {r.cardId}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex items-center justify-between gap-3">
              <button
                type="button"
                disabled={pageClamped <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-4 py-2 rounded-lg border border-[#E3C8CF] text-[#6B1E2B] font-medium disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Prev
              </button>

              <div className="text-sm text-[#7A5A5F] tabular-nums">
                Page {pageClamped} / {totalPages}
              </div>

              <button
                type="button"
                disabled={pageClamped >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="px-4 py-2 rounded-lg border border-[#E3C8CF] text-[#6B1E2B] font-medium disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Next
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

