'use client';

import { useState, useEffect } from 'react';
import { useAuthStore } from '@/lib/store/useAuthStore';

interface Plan {
 _id: string;
 name: string;
 price: number;
 annualDiscountPercentage?: number;
 durationDays: number;
 hasAnalytics: boolean;
 hasCustomDomain: boolean;
 hasPrioritySupport: boolean;
 maxCategories?: number;
 maxProducts: number;
 maxOrders?: number;
}

const defaultPlanLimits: Record<string, { maxCategories: number; maxProducts: number; maxOrders: number }> = {
 Free: { maxCategories: 5, maxProducts: 20, maxOrders: 50 },
 Pro: { maxCategories: 20, maxProducts: 99, maxOrders: 100 },
 Premium: { maxCategories: 99, maxProducts: 999, maxOrders: 999 },
};

const getPlanLimits = (plan: Plan) => ({
 maxCategories: plan.maxCategories ?? defaultPlanLimits[plan.name]?.maxCategories ?? 0,
 maxProducts: plan.maxProducts ?? defaultPlanLimits[plan.name]?.maxProducts ?? 0,
 maxOrders: plan.maxOrders ?? defaultPlanLimits[plan.name]?.maxOrders ?? 0,
});

export default function PlansManagement() {
 const user = useAuthStore((state) => state.user);
 const [plans, setPlans] = useState<Plan[]>([]);
 const [loadFailed, setLoadFailed] = useState(false);
 const [loading, setLoading] = useState(true);

 // Modal State
 const [isModalOpen, setIsModalOpen] = useState(false);
 const [editingPlan, setEditingPlan] = useState<Plan | null>(null);
 const [formData, setFormData] = useState({
  hasAnalytics: false, hasCustomDomain: false, hasPrioritySupport: false,
  name: '',
  price: 0,
  annualDiscountPercentage: 0,
  durationDays: 30,
  maxCategories: 5,
  maxProducts: 20,
  maxOrders: 50,
 });

 useEffect(() => {
  fetchPlans();
 }, [user?.token]);

 const fetchPlans = async () => {
  try {
   const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/superadmin/plans`, {
    headers: { Authorization: `Bearer ${user?.token}` }
   });
   const data = await res.json();
   if (!res.ok) throw new Error("Could not load plans");
   setLoadFailed(false);
   setPlans(data.sort((a: Plan, b: Plan) => a.price - b.price));
  } catch (err) {
   setLoadFailed(true);
   console.error(err);
  } finally {
   setLoading(false);
  }
 };

 const handleOpenModal = (plan?: Plan) => {
  if (plan) {
   setEditingPlan(plan);
   const limits = getPlanLimits(plan);
   setFormData({
    hasAnalytics: plan.hasAnalytics, hasCustomDomain: plan.hasCustomDomain, hasPrioritySupport: plan.hasPrioritySupport,
    name: plan.name,
    price: plan.price,
    annualDiscountPercentage: Number(plan.annualDiscountPercentage) || 0,
    durationDays: plan.durationDays,
    ...limits
   });
  } else {
   setEditingPlan(null);
   setFormData({ hasAnalytics: false, hasCustomDomain: false, hasPrioritySupport: false, name: '', price: 0, annualDiscountPercentage: 0, durationDays: 30, maxCategories: 5, maxProducts: 20, maxOrders: 50 });
  }
  setIsModalOpen(true);
 };

 const handleSubmit = async (e: React.FormEvent) => {
  e.preventDefault();
  try {
   const url = editingPlan 
    ? `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/superadmin/plans/${editingPlan._id}`
    : `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/superadmin/plans`;
    
   const method = editingPlan ? 'PUT' : 'POST';

   const res = await fetch(url, {
    method,
    headers: {
     'Content-Type': 'application/json',
     Authorization: `Bearer ${user?.token}`
    },
    body: JSON.stringify(formData)
   });

   if (res.ok) {
    setIsModalOpen(false);
    fetchPlans();
   } else {
    const data = await res.json();
    alert(data.message || 'Error saving plan');
   }
  } catch (err) {
   console.error(err);
   alert('Network error');
  }
 };


 return (
  <div className="space-y-6 max-w-5xl mx-auto">
   <div className="flex justify-between items-center">
    <h2 className="text-3xl font-bold text-gray-900 dark:text-white">Manage Plans</h2>
   </div>

   {loading ? (
    <p className="text-gray-600 dark:text-gray-400">Loading plans...</p>
   ) : loadFailed ? (
    <p role="alert">Could not load plans. <button className="underline" onClick={fetchPlans}>Retry</button></p>
   ) : (
    <div className="bg-white dark:bg-[#121212] dark:border dark:border-white/10 rounded-none shadow-[0_18px_40px_rgba(112,144,176,0.12)] dark:shadow-none border border-none border-none overflow-x-auto">
     <table className="min-w-full divide-y divide-[#F4F7FE] dark:divide-white/10">
      <thead className="bg-[#F4F7FE] dark:bg-[#000000]">
       <tr>
        <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider">Plan Name</th>
        <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider">Price (USD)</th>
         <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider">Annual Discount</th>
        <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider">Duration</th>
        <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider">Limits</th>
        <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider">Actions</th>
       </tr>
      </thead>
      <tbody className="divide-y divide-[#F4F7FE] dark:divide-white/10">
       {plans.map((plan) => (
        <tr key={plan._id} className="hover:bg-[#F4F7FE] dark:hover:bg-gray-800/50 transition-colors">
         <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-gray-900 dark:text-white">{plan.name}</td>
         <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-[#a1a1aa] dark:text-gray-300 font-medium">${plan.price.toFixed(2)}</td>
         <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-[#a1a1aa] dark:text-gray-300">{Number(plan.annualDiscountPercentage) || 0}%</td>
         <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-[#a1a1aa] dark:text-gray-300">{plan.durationDays} Days</td>
         <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-[#a1a1aa] dark:text-gray-300">
          {getPlanLimits(plan).maxCategories} Categories · {getPlanLimits(plan).maxProducts} Products · {plan.price === 0 ? '0 online orders/month' : `${getPlanLimits(plan).maxOrders} paid transactions/month`}
         </td>
         <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
          <button onClick={() => handleOpenModal(plan)} className="text-gray-600 dark:text-gray-400 hover:text-[#F97316] mr-4 transition-colors">Edit Plan</button>
         </td>
        </tr>
       ))}
       {plans.length === 0 && (
        <tr>
         <td colSpan={6} className="px-6 py-8 text-center text-sm text-gray-600 dark:text-gray-400">
          No plans found. Create one to get started.
         </td>
        </tr>
       )}
      </tbody>
     </table>
    </div>
   )}

   {/* Modal */}
   {isModalOpen && (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
     <div className="bg-white dark:bg-gray-900 rounded-none shadow-2xl p-8 max-w-xl max-h-[90vh] overflow-y-auto w-full border border-none border-none">
      <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">
       Edit Plan
      </h3>
      <form onSubmit={handleSubmit} className="space-y-4">
       <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Plan Name</label>
        <input
         type="text"
         required
         value={formData.name}
         disabled
         className="w-full px-4 py-2 border border-gray-300 dark:border-gray-700 rounded-none bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 focus:ring-2 focus:ring-[#F97316] outline-none cursor-not-allowed"
        />
       </div>
       <div className="grid grid-cols-2 gap-4">
        <div>
         <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Price (USD)</label>
         <input
          type="number"
          min={formData.name === "Free" ? 0 : 0.01} step="0.01"
          required
          value={formData.price}
          onChange={(e) => setFormData({ ...formData, price: parseFloat(e.target.value) || 0 })}
          disabled={formData.name === 'Free'}
          className="w-full px-4 py-2 border border-gray-300 dark:border-gray-700 rounded-none bg-[#F4F7FE] dark:bg-[#121212] dark:border dark:border-white/10 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#F97316] outline-none disabled:opacity-50 disabled:cursor-not-allowed"
         />
        </div>
        <div>
         <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Duration (Days)</label>
         <input
          type="number"
          required
          min="1" value={formData.durationDays}
          onChange={(e) => setFormData({ ...formData, durationDays: parseInt(e.target.value) || 0 })}
          className="w-full px-4 py-2 border border-gray-300 dark:border-gray-700 rounded-none bg-[#F4F7FE] dark:bg-[#121212] dark:border dark:border-white/10 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#F97316] outline-none"
         />
        </div>
        </div>
        <div>
         <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Annual Discount (%)</label>
         <input
          type="number"
          min="0"
          max="100"
          step="0.01"
          required
          value={formData.annualDiscountPercentage}
          onChange={(e) => setFormData({ ...formData, annualDiscountPercentage: Math.min(100, Math.max(0, parseFloat(e.target.value) || 0)) })}
          className="w-full px-4 py-2 border border-gray-300 dark:border-gray-700 rounded-none bg-[#F4F7FE] dark:bg-[#121212] dark:border dark:border-white/10 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#F97316] outline-none"
         />
         <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Applied to the annual 12-month price.</p>
       </div>
       <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
         <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Max Categories</label>
         <input
          type="number"
          min="0"
          step="1"
          required
          value={formData.maxCategories}
          onChange={(e) => setFormData({ ...formData, maxCategories: parseInt(e.target.value) || 0 })}
          className="w-full px-4 py-2 border border-gray-300 dark:border-gray-700 rounded-none bg-[#F4F7FE] dark:bg-[#121212] dark:border dark:border-white/10 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#F97316] outline-none"
         />
        </div>
        <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Max Products</label>
        <input
         type="number"
         min="0"
         step="1"
         required
         value={formData.maxProducts}
         onChange={(e) => setFormData({ ...formData, maxProducts: parseInt(e.target.value) || 0 })}
         className="w-full px-4 py-2 border border-gray-300 dark:border-gray-700 rounded-none bg-[#F4F7FE] dark:bg-[#121212] dark:border dark:border-white/10 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#F97316] outline-none"
        />
        </div>
        <div>
         <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Monthly Sales / Transactions</label>
         <input
          type="number"
          min="0"
          step="1"
          required
          value={formData.maxOrders}
          onChange={(e) => setFormData({ ...formData, maxOrders: parseInt(e.target.value) || 0 })}
          className="w-full px-4 py-2 border border-gray-300 dark:border-gray-700 rounded-none bg-[#F4F7FE] dark:bg-[#121212] dark:border dark:border-white/10 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#F97316] outline-none"
         />
        </div>
       </div>
       
       <p className="text-xs text-gray-500 dark:text-gray-400">Free plans show 0 online orders and do not accept ABA/KHQR online checkout. Paid-plan limits count paid transactions created this calendar month (UTC), excluding cancellations.</p>
       <fieldset className="space-y-2">
        <legend className="text-sm font-semibold mb-2">Included features</legend>
        {([['hasAnalytics', 'Advanced analytics'], ['hasCustomDomain', 'Custom domain'], ['hasPrioritySupport', 'Priority support']] as const).map(([key, label]) => (
         <label key={key} className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={formData[key]} onChange={e => setFormData({ ...formData, [key]: e.target.checked })} />
          {label}
         </label>
        ))}
       </fieldset>
       <div className="mt-8 flex justify-end space-x-3">
        <button
         type="button"
         onClick={() => setIsModalOpen(false)}
         className="px-5 py-2 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:text-[#fafafa] dark:hover:text-white font-medium"
        >
         Cancel
        </button>
        <button
         type="submit"
         className="px-5 py-2 bg-[#F97316] text-white rounded-none font-medium hover:bg-orange-600 transition-colors shadow-[0_18px_40px_rgba(112,144,176,0.12)] dark:shadow-none"
        >
         Save Changes
        </button>
       </div>
      </form>
     </div>
    </div>
   )}
  </div>
 );
}
