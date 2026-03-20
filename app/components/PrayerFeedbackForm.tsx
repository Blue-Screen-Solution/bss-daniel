import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
// import { RegExpMatcher, TextCensor, englishDataset, englishRecommendedTransformers } from 'obscenity';


// Backend API URL - use relative path in production, localhost in development
const API_BASE_URL = import.meta.env.VITE_API_URL || 
  (import.meta.env.PROD ? '' : 'http://localhost:5050') + '/api';

// Solid cream + deeper maroon/burgundy theme (Daniel Prayer-style)
const PAGE_BG_CREAM =
  "min-h-[100dvh] bg-[#F8F2EE] pt-[calc(2rem+env(safe-area-inset-top,0px))] px-4 pb-[calc(2rem+env(safe-area-inset-bottom,0px))]";
const TEXT_PRIMARY = "text-[#6B1E2B]";
const TEXT_MUTED = "text-[#7A5A5F]";
const BORDER_SOFT = "border-[#E3C8CF]";

// Rose gradient theme (kept for reference - do not delete)
// const PAGE_BG_ROSE =
//   "min-h-screen bg-gradient-to-br from-[#F3E8E6] via-[#E8CFCF] to-[#D6A9A9] py-8 px-4";
// const PRIMARY_BUTTON_ROSE =
//   "bg-gradient-to-r from-[#D6A9A9] to-[#C99999]";

export function PrayerFeedbackForm() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  
  const [formData, setFormData] = useState({
    cardId: '',
    parentName: '',
    church: '',
    gifting: '',
    prayerFeedback: '',
  });

  // Church EasyTithe URL mapping
  const churchTitheUrls: { [key: string]: string } = {
    'KCPC': 'https://app.easytithe.com/App/Form/be9af967-a9a9-45f2-a996-e2c2e73d30d2',
    'Atlanta Bethel Church': '#', // Template - to be updated
    'Johns Creek Korean Church': '#', // Template - to be updated
    '아틀란타 한인교회': '#', // Template - to be updated
    'Atlanta Promise Church': '#', // Template - to be updated
    '애틀랜타 섬기는 교회': '#', // Template - to be updated
  };

  // Get the EasyTithe URL for the selected church
  const getTitheUrl = () => {
    if (!formData.church || formData.church === 'Other') {
      return null; // No tithe link for "Other" or no selection
    }
    const url = churchTitheUrls[formData.church];
    // Return null if URL is '#' (not set up) or undefined
    return url && url !== '#' ? url : null;
  };

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<{
    type: 'success' | 'error' | null;
    message: string;
  }>({ type: null, message: '' });


  // check for profanities in the prayer requests and thankfulness
  // const checkProfanities = (text: string) => {
  //   const matcher = new RegExpMatcher(englishDataset, englishRecommendedTransformers);
  //   return matcher.hasProfanity(text);
  // };

  // Check if card exists in DB when cardId is provided
  useEffect(() => {
    const cardIdFromUrl = searchParams.get('uid') || searchParams.get('cardId');
    
    if (cardIdFromUrl) {
      // Verify card exists in DB and fetch parent name for display
      const checkCardStatus = async () => {
        try {
          const response = await fetch(`${API_BASE_URL}/daniel-form/check-card/${encodeURIComponent(cardIdFromUrl)}`);
          const data = await response.json();
          
          if (data.success) {
            // Card is in use if status is 'active' or 'assigned_no_children'
            const isInUse = data.status === 'active' || data.status === 'assigned_no_children';
            if (!isInUse) {
              // Card is NOT in DB → Redirect to registration form
              const cardIdParam = searchParams.get('uid') ? 'uid' : 'cardId';
              navigate(`/?${cardIdParam}=${encodeURIComponent(cardIdFromUrl)}`);
              return;
            }

            // Card IS in DB → Stay on prayer feedback form (we're already here)
            // Auto-fill cardId, parentName, and church (owner of the card)
            setFormData(prev => ({
              ...prev,
              cardId: decodeURIComponent(cardIdFromUrl),
              parentName: data.data?.parentName || '',
              church: data.data?.church || '',
            }));
          } else {
            // If check fails, redirect to registration form to be safe
            const cardIdParam = searchParams.get('uid') ? 'uid' : 'cardId';
            navigate(`/?${cardIdParam}=${encodeURIComponent(cardIdFromUrl)}`);
          }
        } catch (error) {
          console.error('Failed to check card status:', error);
          // If check fails, redirect to registration form to be safe
          const cardIdParam = searchParams.get('uid') ? 'uid' : 'cardId';
          navigate(`/?${cardIdParam}=${encodeURIComponent(cardIdFromUrl)}`);
        }
      };
      
      checkCardStatus();
    }
  }, [searchParams, navigate]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validate that cardId is provided
    if (!formData.cardId.trim()) {
      setSubmitStatus({
        type: 'error',
        message: 'Card ID is required. Please scan your card again.',
      });
      return;
    }

    setIsSubmitting(true);
    setSubmitStatus({ type: null, message: '' });

    try {
      const response = await fetch(`${API_BASE_URL}/daniel-form/prayer-feedback`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          cardId: formData.cardId.trim(),
          uid: formData.cardId.trim(), // Also send as uid for consistency
          gifting: formData.gifting.trim() || null,
          prayerRequests: formData.prayerFeedback.trim() || null,
          thankfulness: null,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Submission failed');
      }

      // Success! Show success message and reset form
      setSubmitStatus({
        type: 'success',
        message: 'Thank you for your submission! Your prayer feedback has been recorded.',
      });

      // Reset form after 3 seconds
      setTimeout(() => {
        setFormData(prev => ({
          ...prev,
          gifting: '',
          prayerFeedback: '',
        }));
        setSubmitStatus({ type: null, message: '' });
      }, 3000);
    } catch (error) {
      setSubmitStatus({
        type: 'error',
        message: error instanceof Error ? error.message : 'An error occurred. Please try again.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={PAGE_BG_CREAM}>
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-white/80 backdrop-blur rounded-full mb-4 shadow-lg">
            🙏
          </div>
          <h1 className={`text-3xl md:text-4xl mb-2 ${TEXT_PRIMARY}`}>
            Parking Registration
          </h1>
          <p className={TEXT_MUTED}>기도제목/감사 / Prayer Requests & Thankfulness</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Card Owner / Card Info Display */}
          {formData.cardId && (
            <div className={`p-6 bg-white/80 backdrop-blur ${BORDER_SOFT} shadow-lg rounded-lg`}>
              <div>
                {formData.parentName ? (
                  <>
                    <p className={`${TEXT_PRIMARY} font-medium`}>
                      등록 보호자 / Card Owner
                    </p>
                    <p className="mt-1 text-lg font-semibold text-[#6B1E2B]">
                      {formData.parentName}
                    </p>
                    <p className="mt-1 text-xs text-[#7A5A5F]">
                      이 기도제목은 해당 보호자에게 연결됩니다 / This prayer feedback will be linked to this parent.
                    </p>
                  </>
                ) : (
                  <>
                    <label htmlFor="cardId" className={`${TEXT_PRIMARY} font-medium`}>
                      카드 ID / Card ID
                    </label>
                    <input
                      id="cardId"
                      name="cardId"
                      type="text"
                      value={formData.cardId}
                      readOnly
                      className="mt-1 w-full border border-[#E3C8CF] rounded px-3 py-2 text-[#6B1E2B] bg-green-50 border-green-300 font-mono text-sm"
                    />
                    <p className="mt-1 text-xs text-[#7A5A5F]">
                      Your card ID is automatically detected
                    </p>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Gifting Section */}
          <div className={`p-6 bg-white/80 backdrop-blur ${BORDER_SOFT} shadow-lg rounded-lg`}>
            <h2 className={`${TEXT_PRIMARY} mb-4`}>헌금/감사 / Giving & Gifting</h2>
            {formData.church && (
              <div className="mb-4">
                <p className={`${TEXT_PRIMARY} mb-3 font-medium`}>온라인 헌금 / Online Giving</p>
                {getTitheUrl() ? (
                  <a
                    href={getTitheUrl() || '#'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-6 py-3 bg-[#7A1F2B] hover:bg-[#681A24] text-white rounded-lg shadow-lg transition-colors font-medium"
                  >
                    <span>💝</span>
                    <span>온라인 헌금 / Give Online via EasyTithe</span>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                    </svg>
                  </a>
                ) : (
                  <button
                    type="button"
                    disabled
                    className="inline-flex items-center gap-2 px-6 py-3 bg-[#7A1F2B] text-white rounded-lg shadow-lg opacity-50 cursor-not-allowed font-medium"
                  >
                    <span>💝</span>
                    <span>온라인 헌금 / Give Online via EasyTithe</span>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                    </svg>
                  </button>
                )}
                {getTitheUrl() ? (
                  <p className="mt-2 text-xs text-[#7A5A5F]">
                    Click the button above to make a donation or gift online to {formData.church}
                  </p>
                ) : (
                  <p className="mt-2 text-xs text-yellow-800">
                    {formData.church === 'Other'
                      ? 'Online giving is not available for other churches. Please contact the church directly for giving options.'
                      : 'Online giving link for this church is being set up. Please contact the church directly for giving options.'}
                  </p>
                )}
              </div>
            )}
            <div>
              <label htmlFor="gifting" className={TEXT_PRIMARY}>
                추가 헌금/감사 내용(선택) / Additional Gifting Information (Optional)
              </label>
              <textarea
                id="gifting"
                name="gifting"
                rows={4}
                value={formData.gifting}
                onChange={handleChange}
                placeholder="Enter any additional gifting information or notes..."
                className="mt-1 w-full rounded px-3 py-2 bg-white border border-[#E3C8CF] focus:border-[#7A1F2B] focus:ring-[#7A1F2B]/20 text-[#6B1E2B]"
              />
            </div>
          </div>

          {/* Prayer Requests Section */}
          <div className={`p-6 bg-white/80 backdrop-blur ${BORDER_SOFT} shadow-lg rounded-lg`}>
            <h2 className={`${TEXT_PRIMARY} mb-4`}>기도제목/감사(선택) / Prayer Requests & Thankfulness (Optional)</h2>
            <div>
              <label htmlFor="prayerFeedback" className={TEXT_PRIMARY}>
                기도제목/감사 공유(선택) / Share your prayer requests and/or thankfulness
              </label>
              <textarea
                id="prayerFeedback"
                name="prayerFeedback"
                rows={6}
                value={formData.prayerFeedback}
                onChange={handleChange}
                placeholder="Share what you would like us to pray for and/or what you are thankful for (optional)..."
                className="mt-1 w-full rounded px-3 py-2 bg-white border border-[#E3C8CF] focus:border-[#7A1F2B] focus:ring-[#7A1F2B]/20 text-[#6B1E2B]"
              />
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

        {/* Photo Gallery Section */}
        <div className={`mt-8 p-6 bg-white/80 backdrop-blur ${BORDER_SOFT} shadow-lg rounded-lg`}>
          <h2 className={`${TEXT_PRIMARY} mb-4`}>사진 갤러리 / Photo Gallery</h2>
          <p className={`${TEXT_MUTED} text-center py-8`}>Photos coming soon...</p>
        </div>
      </div>
    </div>
  );
}
