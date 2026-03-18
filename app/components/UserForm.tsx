// export function UserForm() {
//   return (
//     <header className="flex flex-col items-center justify-center p-4">
//     <h1 className="text-2xl font-bold">Atlanta Daniel Prayer Parent Registration Form</h1>
//   </header>
// );

// }


import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router';

// Backend API URL - use relative path in production, localhost in development
const API_BASE_URL = import.meta.env.VITE_API_URL || 
  (import.meta.env.PROD ? '' : 'http://localhost:5050') + '/api';

export function UserForm() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  interface ChildData {
    name: string;
    grade: string;
    allergies: string;
  }

  const [formData, setFormData] = useState({
    parentName: '',
    phoneNumber: '',
    parentEmail: '',
    parentUniqueCode: '',
    cardId: '',
    church: '',
    otherChurch: '',
    liabilityAgreed: false,
    children: [] as ChildData[],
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
    }
  }, [searchParams, navigate]);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<{
    type: 'success' | 'error' | null;
    message: string;
  }>({ type: null, message: '' });
  
  // Card status checking
  const [isCheckingCard, setIsCheckingCard] = useState(false);
  const [cardStatus, setCardStatus] = useState<{
    isInUse: boolean;
    cardId: string | null;
    message: string;
  } | null>(null);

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

    // Validate children (optional - only validate if children are provided)
    const validChildren = formData.children.filter(
      child => child.name.trim() && child.grade.trim()
    );

    // Validate each child has required fields (only if children are provided)
    for (let i = 0; i < formData.children.length; i++) {
      const child = formData.children[i];
      // Only validate if child has any data entered
      if (child.name.trim() || child.grade.trim() || child.allergies.trim()) {
        if (!child.name.trim()) {
          setSubmitStatus({
            type: 'error',
            message: `Please enter name for Child ${i + 1}`,
          });
          return;
        }
        if (!child.grade.trim()) {
          setSubmitStatus({
            type: 'error',
            message: `Please enter grade for Child ${i + 1}`,
          });
          return;
        }
      }
    }

    // Only require liability agreement if children are being registered
    if (validChildren.length > 0 && !formData.liabilityAgreed) {
      setSubmitStatus({
        type: 'error',
        message: 'Please agree to the liability waiver',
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
          // If cardId is provided, use it as parentUniqueCode (backend will use cardId/uid as fageTag)
          // Otherwise use parentUniqueCode
          parentUniqueCode: formData.cardId.trim() || formData.parentUniqueCode.trim(),
          uid: formData.cardId.trim() || null, // Send as 'uid' (NFC standard) if provided
          cardId: formData.cardId.trim() || null, // Also include cardId for backward compatibility
          parentName: formData.parentName.trim() || null,
          phoneNumber: formData.phoneNumber.trim() || null,
          parentEmail: formData.parentEmail.trim() || null,
          church:
            formData.church === 'Other'
              ? formData.otherChurch.trim() || null
              : formData.church.trim() || null,
          children: validChildren.map(child => ({
            name: child.name.trim(),
            grade: child.grade.trim() || null,
            allergies: child.allergies.trim() || null,
          })),
          location: 'm001', // Default location - you can make this configurable
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Registration failed');
      }

      // Success! Navigate to success page
      navigate('/success');
    } catch (error) {
      setSubmitStatus({
        type: 'error',
        message: error instanceof Error ? error.message : 'An error occurred. Please try again.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target;
    const checked = (e.target as HTMLInputElement).checked;
    
    // Check if this is a child field (format: child_0_name, child_1_age, etc.)
    const childFieldMatch = name.match(/^child_(\d+)_(.+)$/);
    if (childFieldMatch) {
      const childIndex = parseInt(childFieldMatch[1], 10);
      const fieldName = childFieldMatch[2] as keyof ChildData;
      
      setFormData(prev => ({
        ...prev,
        children: prev.children.map((child, index) =>
          index === childIndex
            ? { ...child, [fieldName]: type === 'checkbox' ? checked : value }
            : child
        ),
      }));
      return;
    }
    
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const addChild = () => {
    setFormData(prev => ({
      ...prev,
      children: [...prev.children, { name: '', grade: '', allergies: '' }],
    }));
  };

  const removeChild = (index: number) => {
    setFormData(prev => ({
      ...prev,
      children: prev.children.filter((_, i) => i !== index),
    }));
  };

  // Show loading state while checking card
  if (isCheckingCard) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#F3E8E6] via-[#E8CFCF] to-[#D6A9A9] py-8 px-4">
        <div className="max-w-3xl mx-auto">
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-white/80 backdrop-blur rounded-full mb-4 shadow-lg">
              ⛪️
            </div>
            <h1 className="text-3xl md:text-4xl mb-2 text-[#6B4B4B]">
              디아스포라 다니엘기도회
            </h1>
            <p className="text-[#8B6B6B]">Registration Form</p>
          </div>
          <div className="p-6 bg-white/90 backdrop-blur border border-[#E8CFCF] shadow-lg rounded-lg text-center">
            <p className="text-[#6B4B4B]">Checking card status...</p>
          </div>
        </div>
      </div>
    );
  }

  // Note: Card already in use now redirects to prayer-feedback form automatically
  // This section is kept for backward compatibility but should not be reached
  if (cardStatus && cardStatus.isInUse) {
    return null; // Will redirect in useEffect
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F3E8E6] via-[#E8CFCF] to-[#D6A9A9] py-8 px-4">
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-white/80 backdrop-blur rounded-full mb-4 shadow-lg">
            ⛪️
          </div>
          <h1 className="text-3xl md:text-4xl mb-2 text-[#6B4B4B]">
          디아스포라 다니엘기도회
          </h1>
          <p className="text-[#8B6B6B]">Registration Form</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Parent Info */}
          <div className="p-6 bg-white/90 backdrop-blur border border-[#E8CFCF] shadow-lg rounded-lg">
            <h2 className="text-[#6B4B4B] mb-4">학부모/보호자 정보 (Parent/Guardian Information)</h2>

            <div className="space-y-4">
              <div>
                <label htmlFor="parentName" className="text-[#6B4B4B]">
                  Full Name <span className="text-[#D6A9A9]">*</span>
                </label>
                <input
                  id="parentName"
                  name="parentName"
                  type="text"
                  value={formData.parentName}
                  onChange={handleChange}
                  placeholder="Enter parent/guardian name"
                  required
                  className="mt-1 w-full border border-[#E8CFCF] focus:border-[#D6A9A9] focus:ring-[#D6A9A9]/20 rounded px-3 py-2 text-[#6B4B4B]"
                />
              </div>

              <div>
                <label htmlFor="phoneNumber" className="text-[#6B4B4B]">
                  Phone Number <span className="text-[#D6A9A9]">*</span>
                </label>
                <input
                  id="phoneNumber"
                  name="phoneNumber"
                  type="tel"
                  value={formData.phoneNumber}
                  onChange={handleChange}
                  placeholder="(555) 123-4567"
                  required
                  className="mt-1 w-full border border-[#E8CFCF] focus:border-[#D6A9A9] focus:ring-[#D6A9A9]/20 rounded px-3 py-2 text-[#6B4B4B]"
                />
              </div>

              <div>
                <label htmlFor="parentEmail" className="text-[#6B4B4B]">
                  Email Address <span className="text-[#D6A9A9]">*</span>
                </label>
                <input
                  id="parentEmail"
                  name="parentEmail"
                  type="email"
                  value={formData.parentEmail}
                  onChange={handleChange}
                  placeholder="parent@example.com"
                  required
                  className="mt-1 w-full border border-[#E8CFCF] focus:border-[#D6A9A9] focus:ring-[#D6A9A9]/20 rounded px-3 py-2 text-[#6B4B4B]"
                />
              </div>

              {/* Church Selection */}
              <div>
                <label htmlFor="church" className="text-[#6B4B4B] mb-2 block">
                  Select Church <span className="text-[#D6A9A9]">*</span>
                </label>
                <select
                  id="church"
                  name="church"
                  value={formData.church}
                  onChange={handleChange}
                  required
                  className="w-full border border-[#E8CFCF] focus:border-[#D6A9A9] focus:ring-[#D6A9A9]/20 rounded px-3 py-2 text-[#6B4B4B] bg-white"
                >
                  <option value="">-- Select a church --</option>
                  <option value="KCPC">아틀란타 연합장로교회 (KCPC)</option>
                  <option value="Atlanta Bethel Church">아틀란타 벧엘교회 (Atlanta Bethel Church)</option>
                  <option value="Johns Creek Korean Church">Johns Creek Korean Church</option>
                  <option value="아틀란타 한인교회">아틀란타 한인교회</option>
                  <option value="Atlanta Promise Church">Atlanta Promise Church</option>
                  <option value="애틀랜타 섬기는 교회">애틀랜타 섬기는 교회</option>
                  <option value="Other">Other</option>
                </select>

                {formData.church === 'Other' && (
                  <div className="mt-3">
                    <label htmlFor="otherChurch" className="text-[#6B4B4B] mb-2 block">
                      Please specify church name
                    </label>
                    <input
                      id="otherChurch"
                      name="otherChurch"
                      type="text"
                      value={formData.otherChurch}
                      onChange={handleChange}
                      placeholder="Enter church name..."
                      className="w-full border border-[#E8CFCF] focus:border-[#D6A9A9] focus:ring-[#D6A9A9]/20 rounded px-3 py-2 text-[#6B4B4B]"
                    />
                  </div>
                )}
              </div>

              {/* Only show parentUniqueCode field if code is in URL, or if cardId is not provided */}
              {(searchParams.get('code') || !formData.cardId) && (
                <div>
                  <label htmlFor="parentUniqueCode" className="text-[#6B4B4B]">
                    Parent Unique Code <span className="text-[#D6A9A9]">*</span>
                    {searchParams.get('code') && (
                      <span className="ml-2 text-xs text-green-600">(Auto-filled from QR code)</span>
                    )}
                    {searchParams.get('cardId') && !searchParams.get('code') && (
                      <span className="ml-2 text-xs text-green-600">(Auto-filled from card ID)</span>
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
                    className={`mt-1 w-full border border-[#E8CFCF] focus:border-[#D6A9A9] focus:ring-[#D6A9A9]/20 rounded px-3 py-2 text-[#6B4B4B] ${
                      (searchParams.get('code') || searchParams.get('cardId')) ? 'bg-green-50 border-green-300' : ''
                    }`}
                  />
                </div>
              )}

              {formData.cardId && (
                <div>
                  <label htmlFor="cardId" className="text-[#6B4B4B]">
                    Card Unique ID
                    {searchParams.get('cardId') && (
                      <span className="ml-2 text-xs text-green-600">(Auto-filled from QR code)</span>
                    )}
                  </label>
                  <input
                    id="cardId"
                    name="cardId"
                    type="text"
                    value={formData.cardId}
                    placeholder="Card ID from physical card"
                    readOnly
                    className={`mt-1 w-full border border-[#E8CFCF] rounded px-3 py-2 text-[#6B4B4B] bg-[#F3E8E6] ${
                      searchParams.get('cardId') ? 'bg-green-50 border-green-300' : ''
                    }`}
                  />
                  <p className="mt-1 text-xs text-[#8B6B6B]">
                    This card ID is associated with this registration
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Child Information */}
          <div className="p-6 bg-white/90 backdrop-blur border border-[#E8CFCF] shadow-lg rounded-lg">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-[#6B4B4B]">Child Information</h2>
              <button
                type="button"
                onClick={addChild}
                className="px-4 py-2 bg-[#D6A9A9] text-white rounded hover:bg-[#C99999] transition-colors text-sm"
              >
                + Add Child
              </button>
            </div>

            {formData.children.map((child, index) => (
              <div key={index} className="p-4 rounded-lg border border-[#E8CFCF] bg-[#F3E8E6]/50 mb-4">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-[#6B4B4B]">Child {index + 1}</h3>
                  <button
                    type="button"
                    onClick={() => removeChild(index)}
                    className="px-3 py-1 text-sm text-red-600 hover:text-red-800 hover:bg-red-50 rounded transition-colors"
                  >
                    Remove
                  </button>
                </div>

                <div className="space-y-4">
                  <div>
                    <label htmlFor={`child_${index}_name`} className="text-[#6B4B4B]">
                      Full Name
                    </label>
                    <input
                      id={`child_${index}_name`}
                      name={`child_${index}_name`}
                      type="text"
                      value={child.name}
                      onChange={handleChange}
                      placeholder="Enter child's name (optional)"
                      className="mt-1 w-full border border-[#E8CFCF] rounded px-3 py-2 bg-white text-[#6B4B4B]"
                    />
                  </div>

                  <div>
                    <label htmlFor={`child_${index}_grade`} className="text-[#6B4B4B]">
                      Grade
                    </label>
                    <select
                      id={`child_${index}_grade`}
                      name={`child_${index}_grade`}
                      value={child.grade}
                      onChange={handleChange}
                      className="mt-1 w-full border border-[#E8CFCF] rounded px-3 py-2 bg-white text-[#6B4B4B]"
                    >
                      <option value="">Select grade</option>
                      <option value="K">Kindergarten</option>
                      <option value="1">1st Grade</option>
                      <option value="2">2nd Grade</option>
                      <option value="3">3rd Grade</option>
                      <option value="4">4th Grade</option>
                      <option value="5">5th Grade</option>
                      <option value="6">6th Grade</option>
                      <option value="7">7th Grade</option>
                      <option value="8">8th Grade</option>
                      <option value="9">9th Grade</option>
                      <option value="10">10th Grade</option>
                      <option value="11">11th Grade</option>
                      <option value="12">12th Grade</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor={`child_${index}_allergies`} className="text-[#6B4B4B]">
                      Allergies / Health Concerns
                    </label>
                    <textarea
                      id={`child_${index}_allergies`}
                      name={`child_${index}_allergies`}
                      rows={3}
                      value={child.allergies}
                      onChange={handleChange}
                      placeholder="List allergies or write 'None'"
                      className="mt-1 w-full border border-[#E8CFCF] rounded px-3 py-2 bg-white text-[#6B4B4B]"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Liability - Only show if children are added */}
          {formData.children.length > 0 && (
            <div className="p-6 bg-white/90 backdrop-blur border border-[#E8CFCF] shadow-lg rounded-lg">
              <h2 className="text-[#6B4B4B] mb-4">Liability Waiver</h2>

              <div className="p-4 bg-[#F3E8E6] rounded-lg border border-[#E8CFCF] text-sm text-[#6B4B4B]">
                <p>
                  I hereby give permission for my child(ren) to participate in church youth events
                  and activities. I understand that every reasonable precaution will be taken
                  to ensure the safety of all participants.
                </p>
                <p className="mt-3">
                  In case of emergency, I give permission for my child(ren)
                  to receive medical treatment as deemed necessary.
                </p>
              </div>

              <div className="flex items-start gap-3 mt-4">
                <input
                  id="liability"
                  name="liabilityAgreed"
                  type="checkbox"
                  checked={formData.liabilityAgreed}
                  onChange={handleChange}
                  required
                  className="mt-1"
                />
                <label htmlFor="liability" className="text-[#6B4B4B]">
                  I agree to the liability waiver
                  <span className="text-[#D6A9A9]">*</span>
                </label>
              </div>
            </div>
          )}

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
              className={`flex-1 bg-gradient-to-r from-[#D6A9A9] to-[#C99999] text-white rounded py-2 shadow-lg transition-opacity ${
                isSubmitting ? 'opacity-50 cursor-not-allowed' : 'hover:opacity-90'
              }`}
            >
              {isSubmitting ? 'Submitting...' : 'Submit Registration'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}






// FIGMA TEMPLATE 
// import { useState } from 'react';
// import { useNavigate } from 'react-router';
// import { Card } from './ui/card';
// import { Input } from './ui/input';
// import { Label } from './ui/label';
// import { Button } from './ui/button';
// import { Textarea } from './ui/textarea';
// import { Checkbox } from './ui/checkbox';
// import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
// import { Heart, Users, Phone, FileText, Baby, AlertCircle } from 'lucide-react';
// import { toast } from 'sonner';

// interface FormData {
//   parentName: string;
//   phoneNumber: string;
//   liabilityAgreed: boolean;
//   children: ChildInfo[];
// }

// interface ChildInfo {
//   id: string;
//   name: string;
//   age: string;
//   grade: string;
//   allergies: string;
// }

// export function UserForm() {
//   const navigate = useNavigate();
//   const [formData, setFormData] = useState<FormData>({
//     parentName: '',
//     phoneNumber: '',
//     liabilityAgreed: false,
//     children: [{ id: '1', name: '', age: '', grade: '', allergies: '' }],
//   });

//   const addChild = () => {
//     setFormData({
//       ...formData,
//       children: [
//         ...formData.children,
//         { id: Date.now().toString(), name: '', age: '', grade: '', allergies: '' },
//       ],
//     });
//   };

//   const removeChild = (id: string) => {
//     if (formData.children.length > 1) {
//       setFormData({
//         ...formData,
//         children: formData.children.filter((child) => child.id !== id),
//       });
//     }
//   };

//   const updateChild = (id: string, field: keyof ChildInfo, value: string) => {
//     setFormData({
//       ...formData,
//       children: formData.children.map((child) =>
//         child.id === id ? { ...child, [field]: value } : child
//       ),
//     });
//   };

//   const handleSubmit = (e: React.FormEvent) => {
//     e.preventDefault();

//     // Validation
//     if (!formData.parentName.trim()) {
//       toast.error('Please enter parent/guardian name');
//       return;
//     }
//     if (!formData.phoneNumber.trim()) {
//       toast.error('Please enter phone number');
//       return;
//     }
//     if (!formData.liabilityAgreed) {
//       toast.error('Please agree to the liability waiver');
//       return;
//     }

//     const hasEmptyChild = formData.children.some(
//       (child) => !child.name.trim() || !child.age.trim() || !child.grade.trim()
//     );
//     if (hasEmptyChild) {
//       toast.error('Please fill in all required child information');
//       return;
//     }

//     // Success
//     toast.success('Registration submitted successfully!', {
//       description: `Registered ${formData.children.length} ${
//         formData.children.length === 1 ? 'child' : 'children'
//       }`,
//     });

//     // Navigate to check-in view
//     setTimeout(() => {
//       navigate('/checkin');
//     }, 1500);
//   };

//   return (
//     <div className="min-h-screen bg-gradient-to-br from-[#F3E8E6] via-[#E8CFCF] to-[#D6A9A9] py-8 px-4">
//       <div className="max-w-3xl mx-auto">
//         {/* Header */}
//         <div className="text-center mb-8">
//           <div className="inline-flex items-center justify-center w-16 h-16 bg-white/80 backdrop-blur rounded-full mb-4 shadow-lg">
//             <Heart className="size-8 text-[#D6A9A9]" />
//           </div>
//           <h1 className="text-3xl md:text-4xl mb-2 text-[#6B4B4B]">Church Youth Event</h1>
//           <p className="text-[#8B6B6B]">Registration Form</p>
//         </div>

//         <form onSubmit={handleSubmit} className="space-y-6">
//           {/* Parent/Guardian Information */}
//           <Card className="p-6 bg-white/90 backdrop-blur border-[#E8CFCF] shadow-lg">
//             <div className="flex items-center gap-2 mb-4">
//               <Users className="size-5 text-[#D6A9A9]" />
//               <h2 className="text-[#6B4B4B]">Parent/Guardian Information</h2>
//             </div>
//             <div className="space-y-4">
//               <div>
//                 <Label htmlFor="parentName" className="text-[#6B4B4B]">
//                   Full Name <span className="text-[#D6A9A9]">*</span>
//                 </Label>
//                 <Input
//                   id="parentName"
//                   value={formData.parentName}
//                   onChange={(e) => setFormData({ ...formData, parentName: e.target.value })}
//                   placeholder="Enter parent/guardian name"
//                   className="mt-1 border-[#E8CFCF] focus:border-[#D6A9A9] focus:ring-[#D6A9A9]/20"
//                   required
//                 />
//               </div>
//               <div>
//                 <Label htmlFor="phoneNumber" className="text-[#6B4B4B]">
//                   <Phone className="size-4 inline mr-1" />
//                   Phone Number <span className="text-[#D6A9A9]">*</span>
//                 </Label>
//                 <Input
//                   id="phoneNumber"
//                   type="tel"
//                   value={formData.phoneNumber}
//                   onChange={(e) => setFormData({ ...formData, phoneNumber: e.target.value })}
//                   placeholder="(555) 123-4567"
//                   className="mt-1 border-[#E8CFCF] focus:border-[#D6A9A9] focus:ring-[#D6A9A9]/20"
//                   required
//                 />
//               </div>
//             </div>
//           </Card>

//           {/* Liability Waiver */}
//           <Card className="p-6 bg-white/90 backdrop-blur border-[#E8CFCF] shadow-lg">
//             <div className="flex items-center gap-2 mb-4">
//               <FileText className="size-5 text-[#D6A9A9]" />
//               <h2 className="text-[#6B4B4B]">Liability Waiver</h2>
//             </div>
//             <div className="space-y-4">
//               <div className="p-4 bg-[#F3E8E6] rounded-lg border border-[#E8CFCF]">
//                 <p className="text-sm text-[#6B4B4B] leading-relaxed">
//                   I hereby give permission for my child(ren) to participate in church youth events
//                   and activities. I understand that every reasonable precaution will be taken to
//                   ensure the safety of all participants. I hereby release and hold harmless the
//                   church, its staff, and volunteers from any and all liability for injuries or
//                   accidents that may occur during participation in these activities.
//                 </p>
//                 <p className="text-sm text-[#6B4B4B] leading-relaxed mt-3">
//                   In case of emergency, I give permission for my child(ren) to receive medical
//                   treatment as deemed necessary by medical professionals.
//                 </p>
//               </div>
//               <div className="flex items-start gap-3">
//                 <Checkbox
//                   id="liability"
//                   checked={formData.liabilityAgreed}
//                   onCheckedChange={(checked) =>
//                     setFormData({ ...formData, liabilityAgreed: checked as boolean })
//                   }
//                   className="mt-1 border-[#D6A9A9] data-[state=checked]:bg-[#D6A9A9] data-[state=checked]:border-[#D6A9A9]"
//                   required
//                 />
//                 <Label htmlFor="liability" className="text-[#6B4B4B] cursor-pointer">
//                   I have read and agree to the liability waiver{' '}
//                   <span className="text-[#D6A9A9]">*</span>
//                 </Label>
//               </div>
//             </div>
//           </Card>

//           {/* Children Information */}
//           <Card className="p-6 bg-white/90 backdrop-blur border-[#E8CFCF] shadow-lg">
//             <div className="flex items-center justify-between mb-4">
//               <div className="flex items-center gap-2">
//                 <Baby className="size-5 text-[#D6A9A9]" />
//                 <h2 className="text-[#6B4B4B]">Child Information</h2>
//               </div>
//               <Button
//                 type="button"
//                 onClick={addChild}
//                 size="sm"
//                 className="bg-[#D6A9A9] hover:bg-[#C99999] text-white"
//               >
//                 + Add Child
//               </Button>
//             </div>

//             <div className="space-y-6">
//               {formData.children.map((child, index) => (
//                 <div
//                   key={child.id}
//                   className="p-4 rounded-lg border border-[#E8CFCF] bg-[#F3E8E6]/50"
//                 >
//                   <div className="flex items-center justify-between mb-4">
//                     <h3 className="text-[#6B4B4B]">Child {index + 1}</h3>
//                     {formData.children.length > 1 && (
//                       <Button
//                         type="button"
//                         onClick={() => removeChild(child.id)}
//                         variant="ghost"
//                         size="sm"
//                         className="text-[#D6A9A9] hover:text-[#C99999] hover:bg-[#E8CFCF]/30"
//                       >
//                         Remove
//                       </Button>
//                     )}
//                   </div>

//                   <div className="space-y-4">
//                     <div>
//                       <Label htmlFor={`childName-${child.id}`} className="text-[#6B4B4B]">
//                         Full Name <span className="text-[#D6A9A9]">*</span>
//                       </Label>
//                       <Input
//                         id={`childName-${child.id}`}
//                         value={child.name}
//                         onChange={(e) => updateChild(child.id, 'name', e.target.value)}
//                         placeholder="Enter child's name"
//                         className="mt-1 border-[#E8CFCF] focus:border-[#D6A9A9] focus:ring-[#D6A9A9]/20 bg-white"
//                         required
//                       />
//                     </div>

//                     <div className="grid grid-cols-2 gap-4">
//                       <div>
//                         <Label htmlFor={`childAge-${child.id}`} className="text-[#6B4B4B]">
//                           Age <span className="text-[#D6A9A9]">*</span>
//                         </Label>
//                         <Input
//                           id={`childAge-${child.id}`}
//                           type="number"
//                           min="6"
//                           max="18"
//                           value={child.age}
//                           onChange={(e) => updateChild(child.id, 'age', e.target.value)}
//                           placeholder="Age"
//                           className="mt-1 border-[#E8CFCF] focus:border-[#D6A9A9] focus:ring-[#D6A9A9]/20 bg-white"
//                           required
//                         />
//                       </div>
//                       <div>
//                         <Label htmlFor={`childGrade-${child.id}`} className="text-[#6B4B4B]">
//                           Grade <span className="text-[#D6A9A9]">*</span>
//                         </Label>
//                         <Select
//                           value={child.grade}
//                           onValueChange={(value) => updateChild(child.id, 'grade', value)}
//                           required
//                         >
//                           <SelectTrigger
//                             id={`childGrade-${child.id}`}
//                             className="mt-1 border-[#E8CFCF] focus:border-[#D6A9A9] focus:ring-[#D6A9A9]/20 bg-white"
//                           >
//                             <SelectValue placeholder="Select grade" />
//                           </SelectTrigger>
//                           <SelectContent>
//                             <SelectItem value="6">6th Grade</SelectItem>
//                             <SelectItem value="7">7th Grade</SelectItem>
//                             <SelectItem value="8">8th Grade</SelectItem>
//                             <SelectItem value="9">9th Grade</SelectItem>
//                             <SelectItem value="10">10th Grade</SelectItem>
//                             <SelectItem value="11">11th Grade</SelectItem>
//                             <SelectItem value="12">12th Grade</SelectItem>
//                           </SelectContent>
//                         </Select>
//                       </div>
//                     </div>

//                     <div>
//                       <Label htmlFor={`childAllergies-${child.id}`} className="text-[#6B4B4B]">
//                         <AlertCircle className="size-4 inline mr-1" />
//                         Allergies / Health Concerns
//                       </Label>
//                       <Textarea
//                         id={`childAllergies-${child.id}`}
//                         value={child.allergies}
//                         onChange={(e) => updateChild(child.id, 'allergies', e.target.value)}
//                         placeholder="Please list any allergies, medications, or health concerns (or write 'None')"
//                         className="mt-1 border-[#E8CFCF] focus:border-[#D6A9A9] focus:ring-[#D6A9A9]/20 bg-white resize-none"
//                         rows={3}
//                       />
//                     </div>
//                   </div>
//                 </div>
//               ))}
//             </div>
//           </Card>

//           {/* Submit Button */}
//           <div className="flex gap-3">
//             <Button
//               type="button"
//               variant="outline"
//               onClick={() => navigate('/checkin')}
//               className="flex-1 border-[#E8CFCF] text-[#6B4B4B] hover:bg-[#F3E8E6]"
//             >
//               Cancel
//             </Button>
//             <Button
//               type="submit"
//               className="flex-1 bg-gradient-to-r from-[#D6A9A9] to-[#C99999] hover:from-[#C99999] hover:to-[#B88888] text-white shadow-lg"
//             >
//               Submit Registration
//             </Button>
//           </div>
//         </form>
//       </div>
//     </div>
//   );
// }









    // <main className="flex items-center justify-center pt-16 pb-4">
    //   <div className="flex-1 flex flex-col items-center gap-16 min-h-0">
    //     <header className="flex flex-col items-center gap-9">
    //     </header>
    //     <div className="max-w-[300px] w-full space-y-6 px-4">
    //       <nav className="rounded-3xl border border-gray-200 p-6 dark:border-gray-700 space-y-4">
    //         <p className="leading-6 text-gray-700 dark:text-gray-200 text-center">
    //           Atlanta Daniel Prayer Starter 
    //         </p>
    //         <ul>
    //           {resources.map(({ href, text, icon }) => (
    //             <li key={href}>
    //               <a
    //                 className="group flex items-center gap-3 self-stretch p-3 leading-normal text-blue-700 hover:underline dark:text-blue-500"
    //                 href={href}
    //                 target="_blank"
    //                 rel="noreferrer"
    //               >
    //                 {icon}
    //                 {text}
    //               </a>
    //             </li>
    //           ))}
    //         </ul>
    //       </nav>
    //     </div>
    //   </div>
    // </main>



// const resources = [
//   {
//     href: "https://reactrouter.com/docs",
//     text: "React Router Docs",
//     icon: (
//       <svg
//         xmlns="http://www.w3.org/2000/svg"
//         width="24"
//         height="20"
//         viewBox="0 0 20 20"
//         fill="none"
//         className="stroke-gray-600 group-hover:stroke-current dark:stroke-gray-300"
//       >
//         <path
//           d="M9.99981 10.0751V9.99992M17.4688 17.4688C15.889 19.0485 11.2645 16.9853 7.13958 12.8604C3.01467 8.73546 0.951405 4.11091 2.53116 2.53116C4.11091 0.951405 8.73546 3.01467 12.8604 7.13958C16.9853 11.2645 19.0485 15.889 17.4688 17.4688ZM2.53132 17.4688C0.951566 15.8891 3.01483 11.2645 7.13974 7.13963C11.2647 3.01471 15.8892 0.951453 17.469 2.53121C19.0487 4.11096 16.9854 8.73551 12.8605 12.8604C8.73562 16.9853 4.11107 19.0486 2.53132 17.4688Z"
//           strokeWidth="1.5"
//           strokeLinecap="round"
//         />
//       </svg>
//     ),
//   },
//   {
//     href: "https://rmx.as/discord",
//     text: "Join Discord",
//     icon: (
//       <svg
//         xmlns="http://www.w3.org/2000/svg"
//         width="24"
//         height="20"
//         viewBox="0 0 24 20"
//         fill="none"
//         className="stroke-gray-600 group-hover:stroke-current dark:stroke-gray-300"
//       >
//         <path
//           d="M15.0686 1.25995L14.5477 1.17423L14.2913 1.63578C14.1754 1.84439 14.0545 2.08275 13.9422 2.31963C12.6461 2.16488 11.3406 2.16505 10.0445 2.32014C9.92822 2.08178 9.80478 1.84975 9.67412 1.62413L9.41449 1.17584L8.90333 1.25995C7.33547 1.51794 5.80717 1.99419 4.37748 2.66939L4.19 2.75793L4.07461 2.93019C1.23864 7.16437 0.46302 11.3053 0.838165 15.3924L0.868838 15.7266L1.13844 15.9264C2.81818 17.1714 4.68053 18.1233 6.68582 18.719L7.18892 18.8684L7.50166 18.4469C7.96179 17.8268 8.36504 17.1824 8.709 16.4944L8.71099 16.4904C10.8645 17.0471 13.128 17.0485 15.2821 16.4947C15.6261 17.1826 16.0293 17.8269 16.4892 18.4469L16.805 18.8725L17.3116 18.717C19.3056 18.105 21.1876 17.1751 22.8559 15.9238L23.1224 15.724L23.1528 15.3923C23.5873 10.6524 22.3579 6.53306 19.8947 2.90714L19.7759 2.73227L19.5833 2.64518C18.1437 1.99439 16.6386 1.51826 15.0686 1.25995ZM16.6074 10.7755L16.6074 10.7756C16.5934 11.6409 16.0212 12.1444 15.4783 12.1444C14.9297 12.1444 14.3493 11.6173 14.3493 10.7877C14.3493 9.94885 14.9378 9.41192 15.4783 9.41192C16.0471 9.41192 16.6209 9.93851 16.6074 10.7755ZM8.49373 12.1444C7.94513 12.1444 7.36471 11.6173 7.36471 10.7877C7.36471 9.94885 7.95323 9.41192 8.49373 9.41192C9.06038 9.41192 9.63892 9.93712 9.6417 10.7815C9.62517 11.6239 9.05462 12.1444 8.49373 12.1444Z"
//           strokeWidth="1.5"
//         />
//       </svg>
//     ),
//   },
// ];
