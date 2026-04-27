import { useState, useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { useSearchParams } from 'react-router';

// Backend API URL - use relative path in production, localhost in development
const API_BASE_URL = import.meta.env.VITE_API_URL || 
  (import.meta.env.PROD ? '' : 'http://localhost:5050') + '/api';

/**
 * Generates a unique ID for a parent
 * Format: PARENT-{timestamp}-{random}
 */
function generateUniqueId(): string {
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `PARENT-${timestamp}-${random}`;
}

/** Builds registration QR URLs from a generated parent code and/or NFC card id after server status check. */
export function QrCodeGenerator() {
  const [searchParams] = useSearchParams();
  const [uniqueId, setUniqueId] = useState<string>('');
  const [cardId, setCardId] = useState<string>('');
  const [qrUrl, setQrUrl] = useState<string>('');
  const [cardStatus, setCardStatus] = useState<{
    status: 'unassigned' | 'active' | 'assigned_no_children' | 'checking' | null;
    message: string;
  }>({ status: null, message: '' });

  // Check for cardId or uid from NFC (URL parameter) - do this FIRST
  useEffect(() => {
    // Support both 'uid' and 'cardId' parameters (uid is what NFC readers typically use)
    const cardIdFromUrl = searchParams.get('uid') || searchParams.get('cardId');
    if (cardIdFromUrl) {
      // NFC read the card - check status and use it if unassigned
      setCardId(cardIdFromUrl);
      checkCardStatus(cardIdFromUrl);
    } else {
      // Only generate default QR code if no cardId/uid in URL
      const newId = generateUniqueId();
      setUniqueId(newId);
      updateQrUrl(newId, '');
    }
  }, [searchParams]);

  // Update QR code when card status changes to unassigned
  useEffect(() => {
    if (cardStatus.status === 'unassigned' && cardId) {
      // Generate unique ID if not already set
      if (!uniqueId) {
        const newId = generateUniqueId();
        setUniqueId(newId);
      }
      // Update QR code with cardId as main parameter
      updateQrUrl(uniqueId || generateUniqueId(), cardId, true);
    } else if (cardStatus.status === null && !cardId) {
      // Reset to default if no card
      const newId = generateUniqueId();
      setUniqueId(newId);
      updateQrUrl(newId, '');
    }
  }, [cardStatus.status, cardId]);

  /** Composes the absolute registration URL for the SVG QR (`code` and/or `cardId` query params). */
  const updateQrUrl = (id: string, card: string, useCardIdAsMain: boolean = false) => {
    // Get the current origin and pathname (works in both dev and production)
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const pathname = typeof window !== 'undefined' ? window.location.pathname : '';
    // Remove /qr-generator if present, keep the base path (e.g., /daniel-form)
    const basePath = pathname.replace(/\/qr-generator.*$/, '') || '';
    
    // If card ID is provided and should be used as main parameter, use cardId
    // Otherwise, use the parent unique code
    let url;
    if (card.trim() && useCardIdAsMain) {
      // Use cardId as the main parameter for unassigned cards
      url = `${origin}${basePath}?cardId=${encodeURIComponent(card.trim())}`;
    } else {
      // Fallback to parent unique code format
      url = `${origin}${basePath}?code=${encodeURIComponent(id)}`;
      if (card.trim()) {
        url += `&cardId=${encodeURIComponent(card.trim())}`;
      }
    }
    setQrUrl(url);
  };

  /** Issues a new random parent code and refreshes the QR target URL (keeps current card id if any). */
  const handleGenerateNew = () => {
    const newId = generateUniqueId();
    setUniqueId(newId);
    updateQrUrl(newId, cardId);
  };

  /** Looks up whether a physical card can receive a new registration QR (unassigned vs active). */
  const checkCardStatus = async (cardIdToCheck: string) => {
    if (!cardIdToCheck.trim()) {
      setCardStatus({ status: null, message: '' });
      return;
    }

    setCardStatus({ status: 'checking', message: 'Checking card status...' });

    try {
      const response = await fetch(`${API_BASE_URL}/daniel-form/check-card/${encodeURIComponent(cardIdToCheck.trim())}`);
      const data = await response.json();

      if (data.success) {
        if (data.status === 'unassigned') {
          // Card is unassigned - allow QR generation
          setCardStatus({ status: 'unassigned', message: 'Card is unassigned - ready for registration' });
          setCardId(cardIdToCheck.trim());
          // Generate unique ID if not already set (for fallback, but we'll use cardId as main)
          if (!uniqueId) {
            const newId = generateUniqueId();
            setUniqueId(newId);
          }
          // Update URL with cardId as main parameter (useCardIdAsMain = true)
          updateQrUrl(uniqueId || generateUniqueId(), cardIdToCheck.trim(), true);
        } else if (data.status === 'active') {
          // Card is already active - deny
          setCardStatus({ 
            status: 'active', 
            message: `Card is already registered and active. This card is linked to a parent and cannot be used for new registration.` 
          });
          setCardId(''); // Clear card ID
        } else {
          // Other status
          setCardStatus({ 
            status: data.status as any, 
            message: data.message || 'Card status unknown' 
          });
        }
      } else {
        setCardStatus({ status: null, message: data.message || 'Failed to check card status' });
      }
    } catch (error) {
      console.error('Error checking card status:', error);
      setCardStatus({ status: null, message: 'Failed to check card status. Please try again.' });
    }
  };


  /** Copies the current registration URL to the clipboard for staff to paste elsewhere. */
  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(qrUrl);
      alert('URL copied to clipboard!');
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  /** Serializes the on-page SVG QR to a downloadable `.svg` file in the browser. */
  const handleDownloadQr = () => {
    const svg = document.getElementById('qr-code-svg');
    if (!svg) return;

    try {
      const svgData = new XMLSerializer().serializeToString(svg);
      const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(svgBlob);
      const a = document.createElement('a');
      a.href = url;
      // Include card ID in filename if available
      const filename = cardId.trim() 
        ? `qr-code-${cardId.trim()}-${uniqueId}.svg`
        : `qr-code-${uniqueId}.svg`;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Failed to download QR code:', err);
      alert('Failed to download QR code. Please try again.');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F3E8E6] via-[#E8CFCF] to-[#D6A9A9] py-8 px-4">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-white/80 backdrop-blur rounded-full mb-4 shadow-lg">
            📱
          </div>
          <h1 className="text-3xl md:text-4xl mb-2 text-[#6B4B4B]">
            QR Code Generator
          </h1>
          <p className="text-[#8B6B6B]">Generate QR codes for parent registration</p>
        </div>

        {/* Card ID Input - Always visible for manual entry */}
        <div className="p-6 bg-white/90 backdrop-blur border border-[#E8CFCF] shadow-lg rounded-lg mb-6">
          <div className="w-full mb-4">
            <label className="block text-sm font-medium text-[#6B4B4B] mb-2">
              Card Unique ID <span className="text-xs text-[#8B6B6B]">(Enter card ID from NFC reader)</span>:
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                id="cardIdInput"
                value={cardId}
                onChange={(e) => setCardId(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    if (cardId.trim()) {
                      checkCardStatus(cardId.trim());
                    }
                  }
                }}
                placeholder="Enter card ID from NFC reader (e.g., 080062A6EC)"
                className="flex-1 px-4 py-2 border border-[#E8CFCF] rounded bg-white text-[#6B4B4B] font-mono text-sm focus:border-[#D6A9A9] focus:ring-[#D6A9A9]/20"
              />
              <button
                type="button"
                onClick={() => {
                  if (cardId.trim()) {
                    checkCardStatus(cardId.trim());
                  } else {
                    alert('Please enter a card ID');
                  }
                }}
                disabled={!cardId.trim() || cardStatus.status === 'checking'}
                className="px-4 py-2 bg-[#D6A9A9] text-white rounded hover:bg-[#C99999] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {cardStatus.status === 'checking' ? 'Checking...' : 'Check Card'}
              </button>
            </div>
            
            {/* Card Status Message */}
            {cardStatus.status && (
              <div className={`mt-2 p-3 rounded text-sm ${
                cardStatus.status === 'unassigned'
                  ? 'bg-green-50 border border-green-200 text-green-800'
                  : cardStatus.status === 'active'
                  ? 'bg-red-50 border border-red-200 text-red-800'
                  : cardStatus.status === 'checking'
                  ? 'bg-blue-50 border border-blue-200 text-blue-800'
                  : 'bg-yellow-50 border border-yellow-200 text-yellow-800'
              }`}>
                {cardStatus.status === 'checking' && '⏳ '}
                {cardStatus.status === 'unassigned' && '✅ '}
                {cardStatus.status === 'active' && '❌ '}
                {cardStatus.message}
              </div>
            )}
            
            <p className="mt-1 text-xs text-[#8B6B6B]">
              Enter the card ID from your NFC reader. If the card is unassigned, a registration QR code will be generated below.
            </p>
          </div>
        </div>

        {/* QR Code Card - Only show if card is unassigned or no card scanned yet */}
        {(cardStatus.status === 'unassigned' || cardStatus.status === null) && (
          <div className="p-6 bg-white/90 backdrop-blur border border-[#E8CFCF] shadow-lg rounded-lg mb-6">
            <div className="flex flex-col items-center">
              <div className="mb-4 p-4 bg-white rounded-lg border-2 border-[#E8CFCF]">
                <QRCodeSVG
                  id="qr-code-svg"
                  value={qrUrl}
                  size={256}
                  level="H"
                  includeMargin={true}
                />
              </div>

              {/* Only show Parent Unique Code if NOT using cardId as main parameter */}
              {(!cardId || cardStatus.status !== 'unassigned') && (
                <div className="w-full mb-4">
                  <label className="block text-sm font-medium text-[#6B4B4B] mb-2">
                    Parent Unique Code:
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={uniqueId}
                      readOnly
                      className="flex-1 px-4 py-2 border border-[#E8CFCF] rounded bg-[#F3E8E6] text-[#6B4B4B] font-mono text-sm"
                    />
                    <button
                      onClick={handleCopyUrl}
                      className="px-4 py-2 bg-[#D6A9A9] text-white rounded hover:bg-[#C99999] transition-colors"
                    >
                      Copy URL
                    </button>
                  </div>
                </div>
              )}

              {/* URL Display */}
            <div className="w-full mb-4">
              <label className="block text-sm font-medium text-[#6B4B4B] mb-2">
                Registration URL:
              </label>
              <input
                type="text"
                value={qrUrl}
                readOnly
                className="w-full px-4 py-2 border border-[#E8CFCF] rounded bg-[#F3E8E6] text-[#6B4B4B] text-xs font-mono break-all"
              />
            </div>

              {/* Action Buttons */}
              <div className="flex gap-3 w-full">
                <button
                  onClick={handleGenerateNew}
                  className="flex-1 px-4 py-2 bg-gradient-to-r from-[#D6A9A9] to-[#C99999] text-white rounded shadow-lg hover:opacity-90 transition-opacity"
                >
                  Generate New Code
                </button>
                <button
                  onClick={handleDownloadQr}
                  className="flex-1 px-4 py-2 bg-[#8B6B6B] text-white rounded shadow-lg hover:bg-[#7A5A5A] transition-colors"
                >
                  Download QR Code
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Instructions */}
        <div className="p-6 bg-white/90 backdrop-blur border border-[#E8CFCF] shadow-lg rounded-lg">
          <h2 className="text-xl font-semibold text-[#6B4B4B] mb-3">Instructions</h2>
          <ol className="list-decimal list-inside space-y-2 text-[#6B4B4B]">
            <li>Use NFC reader to scan the physical card</li>
            <li>If card is unassigned (not found in database), a registration QR code will be generated automatically</li>
            <li>If card is already active, registration will be denied</li>
            <li>The QR code contains both the parent unique code and the card ID</li>
            <li>When parents scan the QR code, it opens the registration form with codes pre-filled</li>
            <li>Print or display the QR code for parents to scan</li>
            <li>After registration, the card becomes active and cannot be used for new registrations</li>
          </ol>
        </div>
      </div>
    </div>
  );
}
