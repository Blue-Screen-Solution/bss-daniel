import type { Route } from "./+types/success";
import { useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router";

/** Document head metadata for the post-registration success screen. */
export function meta({}: Route.MetaArgs) {
  return [
    { title: "Registration Successful - Vehicle Reservation" },
    { name: "description", content: "Your registration has been successfully submitted" },
  ];
}

const REDIRECT_DELAY_MS = 3000;

/** Thanks the user and, when `cardId` is present, auto-redirects to the parking information page. */
export default function Success() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const cardId = searchParams.get("cardId");

  useEffect(() => {
    if (!cardId) return;
    const timer = setTimeout(() => {
      navigate(`/prayer-feedback?cardId=${encodeURIComponent(cardId)}`);
    }, REDIRECT_DELAY_MS);
    return () => clearTimeout(timer);
  }, [cardId, navigate]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F3E8E6] via-[#E8CFCF] to-[#D6A9A9] flex items-center justify-center py-8 px-4">
      <div className="max-w-md w-full">
        <div className="bg-white/90 backdrop-blur border border-[#E8CFCF] shadow-lg rounded-lg p-8 text-center">
          {/* Success Icon */}
          <div className="inline-flex items-center justify-center w-20 h-20 bg-green-100 rounded-full mb-6">
            <svg
              className="w-12 h-12 text-green-600"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M5 13l4 4L19 7"
              />
            </svg>
          </div>

          {/* Success Message */}
          <h1 className="text-3xl font-bold text-[#6B4B4B] mb-4">
            Form Was Successfully Completed
          </h1>

          <p className="text-[#8B6B6B] mb-4">
            Thank you for your registration. Your information has been submitted successfully.
          </p>

          {cardId && (
            <p className="text-[#7A5A5F] text-sm">
              Redirecting to parking information in {REDIRECT_DELAY_MS / 1000} seconds...
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
