// export function UserForm() {
//   return (
//     <header className="flex flex-col items-center justify-center p-4">
//     <h1 className="text-2xl font-bold">Atlanta Daniel Prayer Parent Registration Form</h1>
//   </header>
// );

// }


import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router';
import { ChurchCampusMapWithFloorPlans } from './ChurchCampusMapWithFloorPlans';
import { LiveParkingSection } from './LiveParkingSection';
import { useParkingZonesLive } from '../hooks/useParkingZonesLive';

// Backend API URL - use relative path in production, localhost in development
const API_BASE_URL = import.meta.env.VITE_API_URL || 
  (import.meta.env.PROD ? '' : 'http://localhost:5050') + '/api';

// Solid cream + deeper maroon/burgundy theme (Daniel Prayer-style)
const PAGE_BG_CREAM =
  "min-h-[100dvh] bg-[#F8F2EE] pt-[calc(2rem+env(safe-area-inset-top,0px))] px-4 pb-[calc(2rem+env(safe-area-inset-bottom,0px))]";
const TEXT_PRIMARY = "text-[#6B1E2B]";
const TEXT_MUTED = "text-[#7A5A5F]";
const BORDER_SOFT = "border-[#E3C8CF]";
const PRIMARY_MARoon = "#7A1F2B";
const PRIMARY_HOVER = "#681A24";

// Rose gradient theme (kept for reference - do not delete)
// const PAGE_BG_ROSE =
//   "min-h-screen bg-gradient-to-br from-[#F3E8E6] via-[#E8CFCF] to-[#D6A9A9] py-8 px-4";
// const PRIMARY_BUTTON_ROSE =
//   "bg-gradient-to-r from-[#D6A9A9] to-[#C99999]";

/**
 * Two-step vehicle reservation: intro with live parking + campus map, then registration POST to the API.
 * Redirects to parking info when an in-URL card is already registered.
 */
export function UserForm() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [formData, setFormData] = useState({
    parentName: '',
    phoneNumber: '',
    parentEmail: '',
    parentUniqueCode: '',
    cardId: '',
    licensePlate: '',
  });

  // Auto-fill parentUniqueCode and cardId from URL query parameters
  useEffect(() => {
    const codeFromUrl = searchParams.get('code');
    // Support both 'uid' and 'cardId' parameters (uid is what NFC readers typically use)
    const cardIdFromUrl = searchParams.get('uid') || searchParams.get('cardId');
    if (codeFromUrl || cardIdFromUrl) {
      setFormData(prev => ({
        ...prev,
        ...(codeFromUrl && { parentUniqueCode: decodeURIComponent(codeFromUrl) }),
        ...(cardIdFromUrl && { cardId: decodeURIComponent(cardIdFromUrl) }),
        // If only cardId/uid is provided (no code), use cardId as parentUniqueCode
        ...(cardIdFromUrl && !codeFromUrl && { parentUniqueCode: decodeURIComponent(cardIdFromUrl) }),
      }));
    }
  }, [searchParams]);

  // Check if card is already in use when uid/cardId is provided
  useEffect(() => {
    const cardIdFromUrl = searchParams.get('uid') || searchParams.get('cardId');
    
    if (cardIdFromUrl) {
      /** Determines if URL card is already assigned; redirects to `/prayer-feedback` when in use. */
      const checkCardStatus = async () => {
        setIsCheckingCard(true);
        try {
          const response = await fetch(`${API_BASE_URL}/daniel-form/check-card/${encodeURIComponent(cardIdFromUrl)}`);
          const data = await response.json();
          
          if (data.success) {
            // Card is in use if status is 'active' or 'assigned_no_children'
            const isInUse = data.status === 'active' || data.status === 'assigned_no_children';
            if (isInUse) {
              // Card IS in DB → Redirect to prayer feedback form
              const cardIdParam = searchParams.get('uid') ? 'uid' : 'cardId';
              navigate(`/prayer-feedback?${cardIdParam}=${encodeURIComponent(cardIdFromUrl)}`);
              return;
            }
            // Card is NOT in DB (unassigned) → Stay on registration form (we're already here)
            setCardStatus({
              isInUse: false,
              cardId: cardIdFromUrl,
              message: 'Card is available for registration',
            });
          } else {
            // If check fails, allow form to proceed (might be network issue)
            setCardStatus(null);
          }
        } catch (error) {
          // If check fails, allow form to proceed (might be network issue)
          console.error('Failed to check card status:', error);
          setCardStatus(null);
        } finally {
          setIsCheckingCard(false);
        }
      };
      
      checkCardStatus();
    } else {
      // No card ID in URL, reset status
      setCardStatus(null);
      setIsCheckingCard(false);
    }
  }, [searchParams, navigate]);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<{
    type: 'success' | 'error' | null;
    message: string;
  }>({ type: null, message: '' });
  
  // Card status checking - start true when cardId in URL so we don't mount map until check completes (avoids race)
  const [isCheckingCard, setIsCheckingCard] = useState(
    () => !!(searchParams.get('uid') || searchParams.get('cardId'))
  );
  const [cardStatus, setCardStatus] = useState<{
    isInUse: boolean;
    cardId: string | null;
    message: string;
  } | null>(null);

  const [step, setStep] = useState(1); // 1 = intro, 2 = form

  const {
    zones: parkingZones,
    parkingLoadError,
    parkingInitialLoad,
    parkingRefreshing,
    refreshHint,
  } = useParkingZonesLive();

  /** Validates and POSTs registration payload, then navigates to `/success` with optional `cardId`. */
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Prevent submission if card is already in use
    if (cardStatus && cardStatus.isInUse) {
      setSubmitStatus({
        type: 'error',
        message: 'This card ID is already in use. Please contact the administrator.',
      });
      return;
    }

    // Validate required fields
    // Either parentUniqueCode or cardId must be provided
    if (!formData.parentUniqueCode.trim() && !formData.cardId.trim()) {
      setSubmitStatus({
        type: 'error',
        message: 'Please provide a parent unique code or card ID',
      });
      return;
    }

    setIsSubmitting(true);
    setSubmitStatus({ type: null, message: '' });

    try {
      const response = await fetch(`${API_BASE_URL}/daniel-form/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          parentUniqueCode: formData.cardId.trim() || formData.parentUniqueCode.trim(),
          uid: formData.cardId.trim() || null,
          cardId: formData.cardId.trim() || null,
          parentName: formData.parentName.trim() || null,
          name: formData.parentName.trim() || null,
          phoneNumber: formData.phoneNumber.trim() || null,
          parentEmail: formData.parentEmail.trim() || null,
          email: formData.parentEmail.trim() || null,
          licensePlate: formData.licensePlate.trim() || null,
          vehicleNumber: formData.licensePlate.trim() || null,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Registration failed');
      }

      // Success! Navigate to success page with cardId for auto-redirect to prayer-feedback
      const cardIdForRedirect = formData.cardId.trim() || searchParams.get('uid') || searchParams.get('cardId') || '';
      navigate(cardIdForRedirect ? `/success?cardId=${encodeURIComponent(cardIdForRedirect)}` : '/success');
    } catch (error) {
      setSubmitStatus({
        type: 'error',
        message: error instanceof Error ? error.message : 'An error occurred. Please try again.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  /** Generic controlled-field updater for the registration form state object. */
  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    
    setFormData(prev => ({
      ...prev,
      [name]: value,
    }));
  };

  // Show loading state while checking card
  if (isCheckingCard) {
    return (
      <div className={PAGE_BG_CREAM}>
        <div className="max-w-3xl mx-auto">
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-white/80 backdrop-blur rounded-full mb-4 shadow-lg">
              🚗
            </div>
            <h1 className={`text-3xl md:text-4xl mb-2 ${TEXT_PRIMARY}`}>
              Vehicle Reservation
            </h1>
          </div>
          <div className={`p-6 bg-white/80 backdrop-blur ${BORDER_SOFT} shadow-lg rounded-lg text-center`}>
            <p className={TEXT_MUTED}>Checking card status...</p>
          </div>
        </div>
      </div>
    );
  }

  // Note: Card already in use now redirects to prayer-feedback form automatically
  if (cardStatus && cardStatus.isInUse) {
    return null; // Will redirect in useEffect
  }

  // Step 1: Intro page with Church Map and Next button
  if (step === 1) {
    return (
      <div className={`min-h-[100dvh] bg-[#F8F2EE] pt-[calc(2rem+env(safe-area-inset-top,0px))] pb-[calc(2rem+env(safe-area-inset-bottom,0px))]`}>
        <div className="px-4 max-w-3xl mx-auto">
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-white/80 backdrop-blur rounded-full mb-4 shadow-lg">
              🚗
            </div>
            <h1 className={`text-3xl md:text-4xl mb-2 ${TEXT_PRIMARY}`}>
              Vehicle Reservation
            </h1>
          </div>
          <div className={`p-8 bg-white/80 backdrop-blur ${BORDER_SOFT} shadow-lg rounded-lg text-center mb-6`}>
            <p className={`text-xl md:text-2xl ${TEXT_PRIMARY} mb-6 leading-relaxed`}>
              실시간 주차장 현황을 알고 싶으시면,<br />
              정보를 등록 하셔야 합니다
            </p>
            <button
              type="button"
              onClick={() => setStep(2)}
              className="w-full max-w-xs mx-auto bg-[#7A1F2B] hover:bg-[#681A24] text-white rounded-lg py-3 px-6 font-medium shadow-lg transition-colors"
            >
              다음 / Next
            </button>
          </div>

          <LiveParkingSection
            zones={parkingZones}
            loadError={parkingLoadError}
            initialLoadDone={parkingInitialLoad}
            isRefreshing={parkingRefreshing}
            refreshHint={refreshHint}
          />
        </div>

        {/* Church Map section - full viewport width on mobile, no side padding */}
        <div className="mt-8 w-full">
          <div className="text-center mb-4 px-4">
            <div className="inline-flex items-center justify-center w-14 h-14 bg-white/80 backdrop-blur rounded-full mb-2 shadow-lg">
              ⛪
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <h2 className={`text-2xl md:text-3xl ${TEXT_PRIMARY}`}>Church Map / 교회 지도</h2>
              <Link
                to="/campus-map"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#6B1E2B] border border-[#E3C8CF] rounded-lg hover:bg-[#FDF9F7] transition-colors"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
                  />
                </svg>
                Open map in new tab / 새 탭에서 열기
              </Link>
            </div>
          </div>
            <ChurchCampusMapWithFloorPlans
              debugMap={searchParams.get('debugMap') === '1'}
            />
        </div>

      </div>
    );
  }

  // Step 2: Registration form
  return (
    <div className={PAGE_BG_CREAM}>
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-white/80 backdrop-blur rounded-full mb-4 shadow-lg">
            🚗
          </div>
          <h1 className={`text-3xl md:text-4xl mb-2 ${TEXT_PRIMARY}`}>
          Vehicle Reservation
          </h1>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Parent Info */}
          <div className={`p-6 bg-white/80 backdrop-blur ${BORDER_SOFT} shadow-lg rounded-lg`}>
            <div className="space-y-4">
              <div>
                <label htmlFor="parentName" className={TEXT_PRIMARY}>
                  성명 / Name <span className="text-[#7A1F2B]">*</span>
                </label>
                <input
                  id="parentName"
                  name="parentName"
                  type="text"
                  value={formData.parentName}
                  onChange={handleChange}
                  placeholder="Enter your name"
                  required
                  className="mt-1 w-full rounded px-3 py-2 bg-white border border-[#E3C8CF] focus:border-[#7A1F2B] focus:ring-[#7A1F2B]/20 text-[#6B1E2B]"
                />
              </div>

              <div>
                <label htmlFor="phoneNumber" className={TEXT_PRIMARY}>
                  전화번호 / Phone Number <span className="text-[#7A1F2B]">*</span>
                </label>
                <input
                  id="phoneNumber"
                  name="phoneNumber"
                  type="tel"
                  value={formData.phoneNumber}
                  onChange={handleChange}
                  placeholder="(555) 123-4567"
                  required
                  className="mt-1 w-full rounded px-3 py-2 bg-white border border-[#E3C8CF] focus:border-[#7A1F2B] focus:ring-[#7A1F2B]/20 text-[#6B1E2B]"
                />
              </div>

              <div>
                <label htmlFor="parentEmail" className={TEXT_PRIMARY}>
                  이메일 / Email Address <span className="text-[#7A1F2B]">*</span>
                </label>
                <input
                  id="parentEmail"
                  name="parentEmail"
                  type="email"
                  value={formData.parentEmail}
                  onChange={handleChange}
                  placeholder="email@example.com"
                  required
                  className="mt-1 w-full rounded px-3 py-2 bg-white border border-[#E3C8CF] focus:border-[#7A1F2B] focus:ring-[#7A1F2B]/20 text-[#6B1E2B]"
                />
              </div>

              <div>
                <label htmlFor="licensePlate" className={TEXT_PRIMARY}>
                  차량번호 / License Plate{' '}
                  <span className="text-xs text-[#7A5A5F]">(optional)</span>
                </label>
                <input
                  id="licensePlate"
                  name="licensePlate"
                  type="text"
                  value={formData.licensePlate}
                  onChange={handleChange}
                  placeholder="12가 3456"
                  className="mt-1 w-full rounded px-3 py-2 bg-white border border-[#E3C8CF] focus:border-[#7A1F2B] focus:ring-[#7A1F2B]/20 text-[#6B1E2B]"
                />
              </div>

              {/* Hide when cardId/uid in URL (auto-filled); show when code in URL or no card in URL */}
              {(searchParams.get('code') || (!searchParams.get('cardId') && !searchParams.get('uid'))) && (
                <div>
                  <label htmlFor="parentUniqueCode" className={TEXT_PRIMARY}>
                    카드 ID / Card ID <span className="text-[#7A1F2B]">*</span>
                    {searchParams.get('code') && (
                      <span className="ml-2 text-xs text-green-600">QR코드에서 자동 입력</span>
                    )}
                    {searchParams.get('cardId') && !searchParams.get('code') && (
                      <span className="ml-2 text-xs text-green-600">카드 ID에서 자동 입력</span>
                    )}
                  </label>
                  <input
                    id="parentUniqueCode"
                    name="parentUniqueCode"
                    type="text"
                    value={formData.parentUniqueCode}
                    onChange={handleChange}
                    placeholder="Enter unique code or scan QR code"
                    required={!formData.cardId}
                    readOnly={!!(searchParams.get('code') || searchParams.get('cardId'))}
                    className={`mt-1 w-full rounded px-3 py-2 bg-white border border-[#E3C8CF] focus:border-[#7A1F2B] focus:ring-[#7A1F2B]/20 text-[#6B1E2B] ${
                      (searchParams.get('code') || searchParams.get('cardId')) ? 'bg-green-50 border-green-300' : ''
                    }`}
                  />
                </div>
              )}

            </div>
          </div>

          {/* Status Message */}
          {submitStatus.type && (
            <div
              className={`p-4 rounded-lg ${
                submitStatus.type === 'success'
                  ? 'bg-green-50 border border-green-200 text-green-800'
                  : 'bg-red-50 border border-red-200 text-red-800'
              }`}
            >
              <p className="font-medium">{submitStatus.message}</p>
            </div>
          )}

          {/* Buttons */}
          <div className="flex gap-3">
            <button
              type="submit"
              disabled={isSubmitting}
              className={`flex-1 bg-[#7A1F2B] hover:bg-[#681A24] text-white rounded-lg py-2 shadow-lg transition-colors ${
                isSubmitting ? 'opacity-50 cursor-not-allowed' : ''
              }`}
            >
              {isSubmitting ? '제출 중...' : '제출 / Submit'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}



