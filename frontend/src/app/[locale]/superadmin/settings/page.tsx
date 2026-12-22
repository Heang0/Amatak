'use client';

import { useEffect, useState } from 'react';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { User } from 'lucide-react';

export default function SuperadminSettings() {
 const user = useAuthStore((state) => state.user);
 const setUser = useAuthStore((state) => state.setUser);
 
 const [formData, setFormData] = useState({
  name: user?.name || '',
  password: '',
  profilePic: user?.profilePic || ''
 });
 
 const [loading, setLoading] = useState(false);
 const [successMsg, setSuccessMsg] = useState('');
 const [pendingImage, setPendingImage] = useState<{ file: File; previewUrl: string } | null>(null);

 useEffect(() => () => {
  if (pendingImage) URL.revokeObjectURL(pendingImage.previewUrl);
 }, [pendingImage]);

 const handleSubmit = async (e: React.FormEvent) => {
  e.preventDefault();
  setLoading(true);
  setSuccessMsg('');

  try {
   let profilePic = formData.profilePic;
   if (pendingImage) {
    const uploadData = new FormData();
    uploadData.append('image', pendingImage.file);
    const uploadRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/upload`, {
     method: 'POST',
     headers: { Authorization: `Bearer ${user?.token}` },
     body: uploadData,
    });
    const uploaded = await uploadRes.json() as { url?: unknown; message?: string };
    if (!uploadRes.ok || typeof uploaded.url !== 'string') throw new Error(uploaded.message || 'Image upload failed');
    profilePic = uploaded.url;
   }
   const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/users/profile`, {
    method: 'PUT',
    headers: {
     'Content-Type': 'application/json',
     Authorization: `Bearer ${user?.token}`
    },
    body: JSON.stringify({ ...formData, profilePic })
   });

   const data = await res.json();
   if (res.ok) {
    setSuccessMsg('Profile updated successfully!');
    // Update user store
    if (user) setUser({ ...user, ...data, token: user.token });
    setFormData(current => ({ ...current, profilePic: data.profilePic || profilePic }));
    setPendingImage(null);
   } else {
    throw new Error(data.message || 'Failed to update profile');
   }
  } catch (err) {
   console.error(err);
   alert(err instanceof Error ? err.message : 'Network error');
  } finally {
   setLoading(false);
  }
 };

 const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
  const file = e.target.files?.[0];
  if (!file) return;
  e.target.value = '';
  setPendingImage({ file, previewUrl: URL.createObjectURL(file) });
 };

 return (
  <div className="max-w-3xl mx-auto space-y-8">
   <h2 className="text-3xl font-bold text-gray-900 dark:text-white">Settings</h2>

   <div className="bg-white dark:bg-[#121212] dark:border dark:border-white/10 rounded-none shadow-[0_18px_40px_rgba(112,144,176,0.12)] dark:shadow-none border border-none border-none p-8">
    <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-6">Profile Information</h3>
    
    {successMsg && (
     <div className="mb-6 bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 p-4 rounded-none font-medium border border-green-200 dark:border-green-800/50">
      {successMsg}
     </div>
    )}

    <form onSubmit={handleSubmit} className="space-y-6">
     <div className="flex items-center space-x-6">
      <div className="shrink-0">
       <div className="h-24 w-24 rounded-none bg-gray-200 dark:bg-gray-800 flex items-center justify-center overflow-hidden border-2 border-none dark:border-gray-700">
        {pendingImage?.previewUrl || formData.profilePic ? (
         <img src={pendingImage?.previewUrl || formData.profilePic} alt="Profile" className="h-full w-full object-cover" />
        ) : (
         <User className="w-10 h-10 text-gray-600 dark:text-[#a1a1aa]" />
        )}
       </div>
      </div>
      <div>
       <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Profile Picture</label>
       <div className="flex items-center space-x-4">
        <label className="cursor-pointer bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 hover:bg-[#F4F7FE] dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 px-4 py-2 rounded-none font-medium transition-colors">
         Upload Image
         <input type="file" className="hidden" accept="image/*" onChange={handleFileUpload} disabled={loading} />
        </label>
        {pendingImage && <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">Preview only — click Save Changes to apply.</p>}
       </div>
      </div>
     </div>

     <div>
      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Full Name</label>
      <input
       type="text"
       required
       value={formData.name}
       onChange={(e) => setFormData({ ...formData, name: e.target.value })}
       className="w-full px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-none bg-[#F4F7FE] dark:bg-[#000000] text-gray-900 dark:text-white focus:ring-2 focus:ring-[#F97316] outline-none"
      />
     </div>

     <div>
      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">New Password (Optional)</label>
      <input
       type="password"
       placeholder="Leave blank to keep current password"
       value={formData.password}
       onChange={(e) => setFormData({ ...formData, password: e.target.value })}
       className="w-full px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-none bg-[#F4F7FE] dark:bg-[#000000] text-gray-900 dark:text-white focus:ring-2 focus:ring-[#F97316] outline-none"
      />
     </div>

     <div className="pt-4 border-t border-none border-none">
      <button
       type="submit"
       disabled={loading}
       className="bg-[#F97316] text-white px-6 py-3 rounded-none font-semibold hover:bg-orange-600 transition-colors shadow-[0_18px_40px_rgba(112,144,176,0.12)] dark:shadow-none disabled:opacity-50"
      >
       {loading ? 'Saving...' : 'Save Changes'}
      </button>
     </div>
    </form>
   </div>
  </div>
 );
}
