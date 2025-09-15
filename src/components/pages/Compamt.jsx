import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../../firebase/config';

const months = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
];

function Compamt() {
  const [members, setMembers] = useState([]);
  const [companyTransactions, setCompanyTransactions] = useState([]);
  const navigate = useNavigate();

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'members'), (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setMembers(data);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'companyTransactions'), (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setCompanyTransactions(data);
    });
    return () => unsub();
  }, []);

  // Registration amounts captured during member registration (final step Payment.jsx)
  const registrationRows = useMemo(() => {
    return members
      .map((m) => {
        const payment = m.payment || {};
        const amount = parseFloat(payment.payingMembershipAmount || 0) || 0;
        if (amount <= 0) return null;
        return {
          name: m.name || '',
          phone: m.phoneNo || m.mobile || '',
          membershipId: payment.membershipId || '',
          dateOfJoining: payment.dateOfJoining || '',
          amount,
        };
      })
      .filter(Boolean);
  }, [members]);

  const fineRows = useMemo(() => {
    const rows = [];
    members.forEach((m) => {
      // Prefer fines stored under activities -> investment (new), fallback to legacy payments fine
      const activities = m.activities || {};
      Object.keys(activities).forEach((yearKey) => {
        const yearMap = activities[yearKey] || {};
        months.forEach((mon) => {
          const act = yearMap[mon];
          const inv = act?.investment || (act?.type === 'investment' ? act : null);
          const fine = inv ? parseFloat(inv.fine || 0) || 0 : 0;
          if (fine > 0) {
            rows.push({
              name: m.name || '',
              phone: m.phoneNo || m.mobile || '',
              year: yearKey,
              month: mon,
              fine,
            });
          }
        });
      });
      // Legacy path: payments[year][month].fine
      const payments = m.payments || {};
      Object.keys(payments).forEach((yearKey) => {
        const yearMap = payments[yearKey] || {};
        months.forEach((mon) => {
          const val = yearMap[mon];
          if (val && typeof val === 'object' && (parseFloat(val.fine || 0) || 0) > 0) {
            rows.push({
              name: m.name || '',
              phone: m.phoneNo || m.mobile || '',
              year: yearKey,
              month: mon,
              fine: parseFloat(val.fine || 0) || 0,
            });
          }
        });
      });
    });
    return rows.sort((a, b) => {
      if (Number(a.year) !== Number(b.year)) return Number(a.year) - Number(b.year);
      return months.indexOf(a.month) - months.indexOf(b.month);
    });
  }, [members]);

  const totalFine = fineRows.reduce((sum, r) => sum + (r.fine || 0), 0);
  const totalRegistration = registrationRows.reduce((sum, r) => sum + (r.amount || 0), 0);
  
  // Calculate company balance from transactions
  const companyBalance = useMemo(() => {
    return companyTransactions.reduce((balance, transaction) => {
      if (transaction.type === 'investment') {
        return balance - transaction.amount; // Company pays out investment
      }
      return balance;
    }, totalRegistration); // Start with registration amounts
  }, [companyTransactions, totalRegistration]);

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-7xl mx-auto p-6">
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 mb-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div>
                <h1 className="text-xl font-bold text-slate-900">Company Amount Overview</h1>
                <p className="text-sm text-slate-600">Registration fees and late payment fines</p>
              </div>
            </div>
            <div className="text-right space-y-1">
              <div>
                <div className="text-xs text-slate-500">Total Registration Amount</div>
                <div className="text-2xl font-extrabold text-emerald-600">₹{totalRegistration.toFixed(2)}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Total Fine Amount</div>
                <div className="text-2xl font-extrabold text-rose-600">₹{totalFine.toFixed(2)}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Company Balance</div>
                <div className={`text-2xl font-extrabold ${companyBalance >= 0 ? 'text-blue-600' : 'text-red-600'}`}>
                  ₹{companyBalance.toFixed(2)}
                </div>
              </div>
            </div>
          </div>
          <div className="mt-4">
            <button
              onClick={() => navigate('/admin')}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium px-4 py-2"
            >
              Back to Dashboard
            </button>
          </div>
        </div>

        {/* Registration Amount Section */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden mb-6">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-800">Registration Amount</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead className="bg-slate-100 text-slate-700 text-sm">
                <tr>
                  <th className="px-4 py-3 text-left font-semibold">Name</th>
                  <th className="px-4 py-3 text-left font-semibold">Mobile Number</th>
                  <th className="px-4 py-3 text-left font-semibold">Membership ID</th>
                  <th className="px-4 py-3 text-left font-semibold">Date of Joining</th>
                  <th className="px-4 py-3 text-left font-semibold">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {registrationRows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-slate-500">No registration payments recorded</td>
                  </tr>
                ) : (
                  registrationRows.map((r, idx) => (
                    <tr key={`${r.membershipId}-${r.phone}-${idx}`} className="hover:bg-slate-50">
                      <td className="px-4 py-3 text-sm text-slate-900">{r.name}</td>
                      <td className="px-4 py-3 text-sm text-slate-700">{r.phone}</td>
                      <td className="px-4 py-3 text-sm text-slate-700">{r.membershipId}</td>
                      <td className="px-4 py-3 text-sm text-slate-700">{r.dateOfJoining}</td>
                      <td className="px-4 py-3 text-sm font-semibold text-emerald-600">₹{r.amount.toFixed(2)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Company Transactions Section */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden mb-6">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-800">Company Transactions</h2>
            <p className="text-xs text-slate-500">Company member (SMDB-1) investment transactions</p>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead className="bg-slate-100 text-slate-700 text-sm">
                <tr>
                  <th className="px-4 py-3 text-left font-semibold">Date</th>
                  <th className="px-4 py-3 text-left font-semibold">Member</th>
                  <th className="px-4 py-3 text-left font-semibold">Type</th>
                  <th className="px-4 py-3 text-left font-semibold">Amount</th>
                  <th className="px-4 py-3 text-left font-semibold">Fine</th>
                  <th className="px-4 py-3 text-left font-semibold">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {companyTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-slate-500">No company transactions recorded</td>
                  </tr>
                ) : (
                  companyTransactions
                    .sort((a, b) => {
                      const dateA = a.createdAt?.toDate ? a.createdAt.toDate() : new Date(a.createdAt);
                      const dateB = b.createdAt?.toDate ? b.createdAt.toDate() : new Date(b.createdAt);
                      return dateB - dateA;
                    })
                    .map((transaction, idx) => (
                      <tr key={transaction.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 text-sm text-slate-700">
                          {transaction.createdAt?.toDate 
                            ? transaction.createdAt.toDate().toLocaleDateString()
                            : new Date(transaction.createdAt).toLocaleDateString()
                          }
                        </td>
                        <td className="px-4 py-3 text-sm text-slate-900">{transaction.memberName}</td>
                        <td className="px-4 py-3 text-sm text-slate-700">
                          <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                            {transaction.type}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm font-semibold text-red-600">
                          -₹{transaction.amount?.toFixed(2) || '0.00'}
                        </td>
                        <td className="px-4 py-3 text-sm text-slate-700">₹{transaction.fine?.toFixed(2) || '0.00'}</td>
                        <td className="px-4 py-3 text-sm text-slate-700">{transaction.customReceipt || '—'}</td>
                      </tr>
                    ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Fine Amount Section */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-800">Fine Amount</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead className="bg-slate-100 text-slate-700 text-sm">
                <tr>
                  <th className="px-4 py-3 text-left font-semibold">Name</th>
                  <th className="px-4 py-3 text-left font-semibold">Mobile Number</th>
                  <th className="px-4 py-3 text-left font-semibold">Year</th>
                  <th className="px-4 py-3 text-left font-semibold">Month</th>
                  <th className="px-4 py-3 text-left font-semibold">Fine Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {fineRows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-slate-500">No fines recorded</td>
                  </tr>
                ) : (
                  fineRows.map((r, idx) => (
                    <tr key={`${r.name}-${r.phone}-${r.year}-${r.month}-${idx}`} className="hover:bg-slate-50">
                      <td className="px-4 py-3 text-sm text-slate-900">{r.name}</td>
                      <td className="px-4 py-3 text-sm text-slate-700">{r.phone}</td>
                      <td className="px-4 py-3 text-sm text-slate-700">{r.year}</td>
                      <td className="px-4 py-3 text-sm text-slate-700">{r.month}</td>
                      <td className="px-4 py-3 text-sm font-semibold text-rose-600">₹{r.fine.toFixed(2)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Compamt;

