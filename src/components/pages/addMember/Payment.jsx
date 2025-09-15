import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { doc, setDoc, getDoc, collection, query, orderBy, limit, getDocs, where } from 'firebase/firestore';
import { db } from '../../../firebase/config';
import { ChevronLeft, Calendar, CreditCard, CheckCircle, X } from 'lucide-react';

const Payment = () => {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    dateOfJoining: new Date().toISOString().split('T')[0], // Today's date by default
    membershipId: '',
    payingMembershipAmount: '',
    membershipType: '',
    paymentStatus: 'due', // 'paid' or 'due'
    notes: ''
  });

  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [currentMemberPhone, setCurrentMemberPhone] = useState('');

  useEffect(() => {
    const phone = localStorage.getItem('currentMemberPhone') || '';
    setCurrentMemberPhone(phone);
  }, []);

  useEffect(() => {
    const loadExisting = async () => {
      if (!currentMemberPhone) return;
      try {
        const ref = doc(db, 'members', currentMemberPhone);
        const snap = await getDoc(ref);
        if (snap.exists()) {
          const data = snap.data();
          if (data && data.payment) {
            setFormData(prev => ({
              ...prev,
              ...data.payment
            }));
          }
        }
      } catch (e) {
        console.error('Failed to load existing payment data:', e);
      }
    };
    loadExisting();
  }, [currentMemberPhone]);

  // Generate unique membership ID based on year and sequential order
  useEffect(() => {
    const generateMembershipId = async () => {
      if (!formData.dateOfJoining || !currentMemberPhone) return;
      // Do not auto-generate if user already has provided/edited an ID
      if (formData.membershipId && formData.membershipId.trim() !== '') return;
      
      try {
        // Check if this member already has a membership ID
        const memberRef = doc(db, 'members', currentMemberPhone);
        const memberSnap = await getDoc(memberRef);
        
        if (memberSnap.exists()) {
          const memberData = memberSnap.data();
          if (memberData.payment && memberData.payment.membershipId) {
            // Member already has an ID, use it
            setFormData(prev => ({
              ...prev,
              membershipId: memberData.payment.membershipId
            }));
            return;
          }
        }

        // Extract year from joining date
        const joiningDate = new Date(formData.dateOfJoining);
        const year = joiningDate.getFullYear();
        
        // Get ALL membership IDs to find the highest number for this year
        const membersRef = collection(db, 'members');
        const q = query(
          membersRef,
          where('payment.membershipId', '!=', null)
        );
        
        const querySnapshot = await getDocs(q);
        let maxNumberForYear = 0;
        
        querySnapshot.forEach((doc) => {
          const data = doc.data();
          if (data.payment && data.payment.membershipId) {
            const membershipId = data.payment.membershipId;
            // Check if this ID matches the pattern YYYY-XXX
            const match = membershipId.match(/^(\d{4})-(\d{3})$/);
            if (match) {
              const idYear = parseInt(match[1]);
              const idNumber = parseInt(match[2]);
              if (idYear === year) {
                maxNumberForYear = Math.max(maxNumberForYear, idNumber);
              }
            }
          }
        });
        
        // Generate the next sequential number for this year
        const nextNumber = maxNumberForYear + 1;
        
        // Format: YYYY-XXX (e.g., 2025-001, 2025-002, 2026-001, etc.)
        const membershipId = `${year}-${nextNumber.toString().padStart(3, '0')}`;
        
        setFormData(prev => ({
          ...prev,
          membershipId
        }));
        
      } catch (error) {
        console.error('Error generating membership ID:', error);
        // Fallback: use year-based ID with timestamp
        const joiningDate = new Date(formData.dateOfJoining);
        const year = joiningDate.getFullYear();
        const timestamp = Date.now();
        const fallbackId = `${year}-${timestamp.toString().slice(-3)}`;
        
        setFormData(prev => ({
          ...prev,
          membershipId: fallbackId
        }));
      }
    };

    generateMembershipId();
  }, [formData.dateOfJoining, currentMemberPhone, formData.membershipId]);

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  const validate = () => {
    const newErrors = {};
    
    if (!formData.payingMembershipAmount.trim()) {
      newErrors.payingMembershipAmount = 'Membership amount is required';
    }
    
    if (!formData.membershipType.trim()) {
      newErrors.membershipType = 'Membership type is required';
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const saveToFirestore = async () => {
    if (!currentMemberPhone) return { ok: false, reason: 'MISSING_PHONE' };
    
    try {
      const memberDocRef = doc(db, 'members', currentMemberPhone);
      const firestoreData = {
        payment: {
          dateOfJoining: formData.dateOfJoining,
          membershipId: formData.membershipId,
          payingMembershipAmount: formData.payingMembershipAmount,
          membershipType: formData.membershipType,
          paymentStatus: formData.paymentStatus,
          notes: formData.notes
        },
        updatedAt: new Date(),
        completedAt: new Date() // Mark as completed
      };
      
      await setDoc(memberDocRef, firestoreData, { merge: true });
      return { ok: true };
    } catch (e) {
      console.error('Error saving payment to Firestore:', e);
      return { ok: false, reason: 'FIRESTORE' };
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!validate()) return;
    
    if (!currentMemberPhone) {
      setErrors(prev => ({
        ...prev,
        submit: 'No member selected. Please fill Personal details first.'
      }));
      return;
    }

    setIsSubmitting(true);
    const result = await saveToFirestore();
    setIsSubmitting(false);

    if (result.ok) {
      setShowSuccess(true);
    } else if (result.reason === 'MISSING_PHONE') {
      setErrors(prev => ({ 
        ...prev, 
        submit: 'Missing member phone. Go back and save Personal details.' 
      }));
    } else {
      setErrors(prev => ({ 
        ...prev, 
        submit: 'Failed to save data. Please try again.' 
      }));
    }
  };

  const handleGoToDashboard = () => {
    // Clear localStorage to prevent data persistence
    localStorage.removeItem('currentMemberPhone');
    navigate('/admin');
  };

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-white via-yellow-50 to-yellow-100 flex items-start justify-center py-10">
      <div className="relative w-full max-w-4xl mx-4 md:mx-6 lg:mx-12 bg-white/85 backdrop-blur-sm rounded-2xl shadow-2xl border border-yellow-200 overflow-hidden">
        {/* Top bar */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-yellow-200 sticky top-0 bg-white/75 backdrop-blur-sm z-20">
          <div className="flex items-center space-x-3">
            <div className="p-2 rounded-lg bg-gradient-to-br from-yellow-500 to-yellow-700 text-white shadow-md">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg md:text-2xl font-bold text-yellow-800">Membership Payment</h1>
              <p className="text-xs md:text-sm text-yellow-600">Complete the membership registration</p>
            </div>
          </div>

          <div className="hidden md:flex items-center bg-yellow-50 rounded-lg px-3 py-2 shadow-sm text-sm border border-yellow-200">
            <div className="text-yellow-500">Financial</div>
            <div className="mx-2 text-yellow-400">•</div>
            <div className="text-yellow-500">Personal</div>
            <div className="mx-2 text-yellow-400">•</div>
            <div className="text-yellow-500">Insurance</div>
            <div className="mx-2 text-yellow-400">•</div>
            <div className="flex items-center mr-3">
              <div className="w-7 h-7 rounded-full bg-gradient-to-br from-yellow-500 to-yellow-700 text-white flex items-center justify-center text-sm font-medium">4</div>
              <div className="ml-2 text-sm font-medium text-yellow-700">Payment</div>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} autoComplete="off" className="p-6 md:p-8 lg:p-10 space-y-6">
          {/* Date of Joining */}
          <div className="p-6 rounded-xl border border-yellow-200 shadow-sm bg-white">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-yellow-800 flex items-center">
                <span className="mr-2 p-2 rounded-md bg-yellow-50 text-yellow-700">
                  <Calendar className="w-4 h-4" />
                </span>
                Membership Details
              </h2>
              <p className="text-xs text-yellow-500">Registration information</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-yellow-800 mb-1">Date of Joining</label>
                <input
                  type="date"
                  value={formData.dateOfJoining}
                  onChange={(e) => handleInputChange('dateOfJoining', e.target.value)}
                  className="w-full px-3 py-2 border border-yellow-300 rounded-lg transition focus:ring-2 focus:ring-yellow-200 outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-yellow-800 mb-1">Membership ID</label>
                <input
                  type="text"
                  value={formData.membershipId}
                  onChange={(e) => handleInputChange('membershipId', e.target.value)}
                  className="w-full px-3 py-2 border border-yellow-300 rounded-lg transition focus:ring-2 focus:ring-yellow-200 outline-none"
                  placeholder="Auto-generated or enter manually"
                />
                <p className="text-xs text-gray-500 mt-1">You can edit this ID if needed. If left empty, it will auto-generate in format YYYY-XXX (e.g., 2025-001).</p>
              </div>
            </div>
          </div>

          {/* Payment Details */}
          <div className="p-6 rounded-xl border border-yellow-200 shadow-sm bg-white">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-yellow-800 flex items-center">
                <span className="mr-2 p-2 rounded-md bg-yellow-50 text-yellow-700">
                  <CreditCard className="w-4 h-4" />
                </span>
                Payment Information
              </h2>
              <p className="text-xs text-yellow-500">Membership fees & status</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-yellow-800 mb-1">Paying Membership Amount *</label>
                <input
                  type="number"
                  value={formData.payingMembershipAmount}
                  onChange={(e) => handleInputChange('payingMembershipAmount', e.target.value)}
                  className={`w-full px-3 py-2 border rounded-lg transition focus:ring-2 focus:ring-yellow-200 outline-none ${errors.payingMembershipAmount ? 'border-red-400' : 'border-yellow-300'}`}
                  placeholder="Enter amount"
                  min="0"
                />
                {errors.payingMembershipAmount && <span className="text-xs text-red-500">{errors.payingMembershipAmount}</span>}
              </div>

              <div>
                <label className="block text-sm font-medium text-yellow-800 mb-1">Membership Type *</label>
                <select
                  value={formData.membershipType}
                  onChange={(e) => handleInputChange('membershipType', e.target.value)}
                  className={`w-full px-3 py-2 border rounded-lg transition focus:ring-2 focus:ring-yellow-200 outline-none ${errors.membershipType ? 'border-red-400' : 'border-yellow-300'}`}
                >
                  <option value="">Select Membership Type</option>
                  <option value="basic">Basic Membership</option>
                  <option value="premium">Premium Membership</option>
                  <option value="gold">Gold Membership</option>
                  <option value="platinum">Platinum Membership</option>
                  <option value="lifetime">Lifetime Membership</option>
                </select>
                {errors.membershipType && <span className="text-xs text-red-500">{errors.membershipType}</span>}
              </div>
            </div>

            <div className="mt-6">
              <label className="block text-sm font-medium text-yellow-800 mb-2">Payment Status</label>
              <div className="flex space-x-6">
                {[
                  { value: 'paid', label: 'Paid', color: 'text-green-600' },
                  { value: 'due', label: 'Due', color: 'text-red-600' }
                ].map(option => (
                  <label key={option.value} className="flex items-center cursor-pointer select-none">
                    <input
                      type="radio"
                      name="paymentStatus"
                      value={option.value}
                      checked={formData.paymentStatus === option.value}
                      onChange={() => handleInputChange('paymentStatus', option.value)}
                      className="w-4 h-4 text-yellow-600 accent-yellow-600"
                    />
                    <span className={`ml-2 text-sm font-medium ${option.color}`}>
                      {option.label}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          </div>

          {/* Notes */}
          <div className="p-6 rounded-xl border border-yellow-200 shadow-sm bg-white">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-yellow-800">Additional Notes</h2>
              <p className="text-xs text-yellow-500">Optional information</p>
            </div>
            
            <textarea
              value={formData.notes}
              onChange={(e) => handleInputChange('notes', e.target.value)}
              rows={4}
              placeholder="Write any additional notes or comments here..."
              className="w-full px-3 py-2 border border-yellow-300 rounded-lg transition focus:ring-2 focus:ring-yellow-200 outline-none resize-none"
            />
          </div>

          {/* Error message */}
          {errors.submit && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-red-600 text-sm">{errors.submit}</p>
            </div>
          )}

          {/* Bottom actions */}
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => navigate('/insurance')}
              className="flex items-center text-yellow-800 hover:text-yellow-900 bg-white border border-yellow-300 rounded-lg px-4 py-2 shadow-sm transition"
            >
              <ChevronLeft className="w-5 h-5 mr-2" /> Back
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className={`flex items-center bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white font-semibold py-3 px-8 rounded-lg shadow-lg transition transform hover:-translate-y-0.5 ${isSubmitting ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              {isSubmitting ? 'Processing...' : 'Confirm & Complete'}
            </button>
          </div>
        </form>
      </div>

      {/* Success Modal */}
      {showSuccess && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl p-8 max-w-md mx-4 text-center shadow-2xl transform animate-bounce-in">
            {/* Success Icon */}
            <div className="mx-auto w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mb-6">
              <CheckCircle className="w-12 h-12 text-green-600" />
            </div>
            
            {/* Success Message */}
            <h3 className="text-2xl font-bold text-gray-900 mb-2">Success!</h3>
            <p className="text-gray-600 mb-6">
              Member registration completed successfully. The member has been added to the system.
            </p>
            
            {/* Membership ID Display */}
            <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-6">
              <p className="text-sm text-green-800 font-medium">Membership ID</p>
              <p className="text-lg font-bold text-green-900">{formData.membershipId}</p>
            </div>
            
            {/* Action Button */}
            <button
              onClick={handleGoToDashboard}
              className="w-full bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white font-semibold py-3 px-6 rounded-lg shadow-lg transition transform hover:-translate-y-0.5"
            >
              Go to Dashboard
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Payment;