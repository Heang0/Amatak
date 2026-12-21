'use client';

import { AdminPageTitle } from '@/components/dashboard/AdminPageTitle';
import { useTranslationPair } from '@/lib/hooks/useTranslationPair';

import React from 'react';
import { createPortal } from 'react-dom';
import { useState, useEffect } from 'react';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { Plus, Trash2, Tag, Edit2, X, AlertTriangle } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { getCachedAdminData, setCachedAdminData } from '@/lib/cache/adminCache';

interface Category {
  _id: string;
  name: string;
  nameKm?: string;
  slug: string;
  parentCategory?: string | null;
  createdAt: string;
}

export default function AdminCategories() {
  const user = useAuthStore((state) => state.user);
  const t = useTranslations('AdminCategories');
  const locale = useLocale();
  const initialCatCache = user?._id ? getCachedAdminData<Category[]>(`categories:${user._id}`) : null;
  const [categories, setCategories] = useState<Category[]>(initialCatCache || []);
  const [loading, setLoading] = useState(!initialCatCache);
  
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryNameKm, setNewCategoryNameKm] = useState('');
  const [newCategoryParent, setNewCategoryParent] = useState('');
  const [categoryType, setCategoryType] = useState<'main' | 'sub'>('main');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [editCategoryName, setEditCategoryName] = useState('');
  const [editCategoryNameKm, setEditCategoryNameKm] = useState('');
  const [editCategoryParent, setEditCategoryParent] = useState('');
  const createNames = useTranslationPair(isAddModalOpen ? 'new' : undefined, newCategoryName, newCategoryNameKm, setNewCategoryName, setNewCategoryNameKm);
  const editNames = useTranslationPair(editingCategory?._id, editCategoryName, editCategoryNameKm, setEditCategoryName, setEditCategoryNameKm);

  const [deleteModal, setDeleteModal] = useState<{
    isOpen: boolean;
    categoryId: string | null;
    categoryName: string;
    hasProductsError: string | null;
    loading: boolean;
  }>({
    isOpen: false,
    categoryId: null,
    categoryName: '',
    hasProductsError: null,
    loading: false
  });

  const getCategoryName = (category: Category) =>
    locale === 'km' && category.nameKm ? category.nameKm : category.name;
  const getSecondaryCategoryName = (category: Category) =>
    locale === 'km' ? category.name : category.nameKm;

  const fetchCategories = async () => {
    const cacheKey = user?._id ? `categories:${user._id}` : '';
    const cached = cacheKey ? getCachedAdminData<Category[]>(cacheKey) : null;
    if (cached) {
      setCategories(cached);
      setLoading(false);
    }
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/categories`, {
        headers: { Authorization: `Bearer ${user?.token}` }
      });
      const data = await res.json();
      const list = Array.isArray(data) ? data : [];
      setCategories(list);
      if (cacheKey && res.ok) setCachedAdminData(cacheKey, list);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.token) fetchCategories();
  }, [user]);

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;

    setSubmitting(true);
    setErrorMsg('');
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/categories`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${user?.token}`
        },
        body: JSON.stringify({ name: newCategoryName, nameKm: newCategoryNameKm, parentCategory: newCategoryParent || null })
      });
      
      if (res.ok) {
        setNewCategoryName('');
        setNewCategoryNameKm('');
        setNewCategoryParent('');
        setIsAddModalOpen(false);
        fetchCategories();
      } else {
        const data = await res.json();
        setErrorMsg(data.message || t('failed_create'));
      }
    } catch (err: any) {
      setErrorMsg(err.message || t('failed_create'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateCategory = async (id: string) => {
    if (!editCategoryName.trim()) return;

    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/categories/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${user?.token}`
        },
        body: JSON.stringify({ name: editCategoryName, nameKm: editCategoryNameKm, parentCategory: editCategoryParent || null })
      });
      
      if (res.ok) {
        setEditingCategory(null);
        setEditCategoryName('');
        setEditCategoryNameKm('');
        setEditCategoryParent('');
        fetchCategories();
      } else {
        const data = await res.json();
        alert(data.message || t('failed_update'));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const openDeleteModal = (category: Category) => {
    setDeleteModal({
      isOpen: true,
      categoryId: category._id,
      categoryName: getCategoryName(category),
      hasProductsError: null,
      loading: false
    });
  };

  const confirmDeleteCategory = async () => {
    if (!deleteModal.categoryId) return;

    setDeleteModal(prev => ({ ...prev, loading: true }));
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/categories/${deleteModal.categoryId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${user?.token}` }
      });
      
      if (res.ok) {
        setCategories(categories.filter(c => c._id !== deleteModal.categoryId));
        setDeleteModal({
          isOpen: false,
          categoryId: null,
          categoryName: '',
          hasProductsError: null,
          loading: false
        });
      } else {
        const data = await res.json();
        setDeleteModal(prev => ({
          ...prev,
          loading: false,
          hasProductsError: data.message || t('failed_delete')
        }));
      }
    } catch (err) {
      console.error(err);
      setDeleteModal(prev => ({
        ...prev,
        loading: false,
        hasProductsError: t('failed_delete')
      }));
    }
  };

  const [dragged,setDragged] = useState('');
  const [sorting,setSorting] = useState(false);
  const [sortError,setSortError] = useState(false);
  async function move(id:string, target: Category) {
    const source = categories.find(c=>c._id===id);
    if (!source || sorting || !user || source===target || (source.parentCategory||null)!==(target.parentCategory||null)) return;
    const next = categories.filter(c=>c!==source);
    next.splice(categories.indexOf(target),0,source);
    setSorting(true);
    setSortError(false);
    try {
      const res = await fetch((process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000')+'/api/merchant/categories',{
        method:'PUT',headers:{Authorization:'Bearer '+user.token,'Content-Type':'application/json'},
        body:JSON.stringify({ids:next.map(c=>c._id)}),
      });
      if(!res.ok) throw Error();
      setCategories(next);
      setCachedAdminData('categories:'+user._id,next);
    } catch {setSortError(true)} finally {setSorting(false)}
  }

  function translateNames(pair: ReturnType<typeof useTranslationPair>) {
    return <div className="flex flex-wrap gap-3 text-sm font-semibold text-[#d93d30] dark:text-red-300">
      {(['en','km'] as const).map(lang => (
        <button type="button" key={lang} disabled={!!pair.busy || !pair[lang].input.value.trim()}
          onClick={pair[lang].translate} className="py-2 hover:underline disabled:opacity-40">
          {pair.busy && pair.busy!==lang ? '…' : lang==='en' ? 'EN → បកប្រែជាខ្មែរ' : 'KM → Translate to English'}
        </button>
      ))}
    </div>;
  }

  const renderCategoryRow = (category: Category, isSub: boolean = false) => {
    const siblings=categories.filter(c=>(c.parentCategory||null)===(category.parentCategory||null));
    const index=siblings.indexOf(category);
    const isEditing = editingCategory?._id === category._id;
    return (
      <tr key={category._id} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();void move(dragged,category)}} className={`border-b border-gray-100 dark:border-gray-800 transition-colors ${isSub ? 'bg-gray-50/50 dark:bg-[#121212] dark:border dark:border-white/10/20' : 'hover:bg-gray-50 dark:hover:bg-[#111C44]/50'}`}>
        <td className="px-6 py-4">
          <div className={`flex items-center ${isSub ? 'ml-8' : ''}`}>
            <div className="mr-3 flex items-center">
              <span draggable={!sorting} className="cursor-grab px-2 text-lg" onDragStart={e=>{setDragged(category._id);e.dataTransfer.setData('text/plain',category._id)}} onDragEnd={()=>setDragged('')}>⠿</span>
              {[-1,1].map(step=><button key={step} type="button" disabled={sorting || !siblings[index+step]}
                aria-label={(step<0?(locale==='km'?'ឡើង':'Move up'):(locale==='km'?'ចុះ':'Move down'))+' '+getCategoryName(category)}
                className="h-10 w-8 disabled:opacity-25" onClick={()=>move(category._id,siblings[index+step])}>{step<0?'↑':'↓'}</button>)}
            </div>
            {isSub && (
              <div className="w-4 h-4 border-l-2 border-b-2 border-gray-300 dark:border-gray-700 rounded-none mr-3 -mt-3" />
            )}
            
            {isEditing ? (
              <div className="flex flex-col gap-2 w-full max-w-sm">
                <div className="flex gap-2">
                  <input
                    type="text"
                    {...editNames.en.input}
                    className="w-full px-3 py-1.5 text-sm border border-gray-300 dark:border-gray-700 rounded-none bg-white dark:bg-gray-900 text-gray-900 dark:text-[#fafafa] focus:ring-2 focus:ring-[#E84C3D] outline-none"
                    autoFocus
                  />
                  <input
                    type="text"
                    {...editNames.km.input}
                    className="w-full px-3 py-1.5 text-sm border border-gray-300 dark:border-gray-700 rounded-none bg-white dark:bg-gray-900 text-gray-900 dark:text-[#fafafa] focus:ring-2 focus:ring-[#E84C3D] outline-none"
                  />
                </div>
                {isSub && (
                  <select
                    value={editCategoryParent}
                    onChange={(e) => setEditCategoryParent(e.target.value)}
                    className="w-full px-3 py-1.5 text-sm border border-gray-300 dark:border-gray-700 rounded-none bg-white dark:bg-gray-900 text-gray-900 dark:text-[#fafafa] focus:ring-2 focus:ring-[#E84C3D] outline-none"
                  >
                    <option value="">{locale === 'km' ? 'គ្មានប្រភេទមេ' : 'No Parent'}</option>
                    {categories.filter(c => !c.parentCategory && c._id !== category._id).map(c => (
                      <option key={c._id} value={c._id}>{getCategoryName(c)}</option>
                    ))}
                  </select>
                )}
                {translateNames(editNames)}
                <div className="flex flex-wrap gap-2">
                  {editNames.error && <span role="alert" className="text-red-500">{editNames.error}</span>}
                  <button disabled={!!editNames.busy} onClick={() => handleUpdateCategory(category._id)} className="text-xs bg-green-100 text-green-700 px-3 py-1.5 rounded-none font-bold hover:bg-green-200 transition-colors">{t('save')}</button>
                  <button onClick={() => setEditingCategory(null)} className="text-xs bg-gray-200 text-gray-700 px-3 py-1.5 rounded-none font-bold hover:bg-gray-300 transition-colors">{t('cancel')}</button>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <div className={`w-8 h-8 rounded-none flex items-center justify-center shrink-0 ${isSub ? 'bg-gray-100 dark:bg-gray-800 text-gray-500' : 'bg-[#F4F7FE] dark:bg-[#000000] text-gray-900 dark:text-[#fafafa]'}`}>
                  <Tag size={14} />
                </div>
                <div>
                  <p className="font-bold text-gray-900 dark:text-[#fafafa] text-sm">
                    {getCategoryName(category)}
                    {getSecondaryCategoryName(category) && (
                      <span className="text-gray-600 dark:text-[#a1a1aa] font-normal ml-2 text-xs">{getSecondaryCategoryName(category)}</span>
                    )}
                  </p>
                  <p className="text-[11px] text-gray-600 dark:text-[#a1a1aa] font-mono mt-0.5">/{category.slug}</p>
                </div>
              </div>
            )}
          </div>
        </td>
        <td className="px-6 py-4 whitespace-nowrap text-right">
          <div className="flex items-center justify-end gap-2">
            {editingCategory?._id !== category._id && (
              <button
                onClick={() => {
                  setEditingCategory(category);
                  setEditCategoryName(category.name);
                  setEditCategoryNameKm(category.nameKm || '');
                  setEditCategoryParent(category.parentCategory || '');
                }}
                className="p-2 text-gray-600 dark:text-[#a1a1aa] hover:text-gray-900 dark:text-[#fafafa] dark:hover:text-white transition-colors rounded-none hover:bg-gray-100 dark:hover:bg-white/5"
                title={t('edit')}
              >
                <Edit2 size={16} />
              </button>
            )}
            <button
              onClick={() => openDeleteModal(category)}
              className="p-2 text-gray-600 dark:text-[#a1a1aa] hover:text-red-600 transition-colors rounded-none hover:bg-red-50 dark:hover:bg-red-950/20"
              title={t('delete')}
            >
              <Trash2 size={16} />
            </button>
          </div>
        </td>
      </tr>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 pb-2">
        <div>
          <AdminPageTitle>{t('title')}</AdminPageTitle>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{locale === 'km' ? 'គ្រប់គ្រងប្រភេទផលិតផលរបស់អ្នក' : 'Manage your product categories'}</p>
        </div>
        <button
          onClick={() => setIsAddModalOpen(true)}
          className="h-10 px-5 bg-[#E84C3D] hover:bg-red-600 text-white text-sm font-bold rounded-none flex items-center justify-center gap-2 transition-all shadow-sm shadow-red-500/20 whitespace-nowrap shrink-0"
        >
          <Plus size={18} />
          {t('create_new')}
        </button>
      </div>

      {loading ? (
        <div className="bg-white dark:bg-[#111111] rounded-none p-12 flex flex-col items-center gap-3 border border-gray-100 dark:border-gray-800">
          <div className="w-8 h-8 border-2 border-[#E84C3D] border-t-transparent rounded-none animate-spin" />
        </div>
      ) : categories.length === 0 ? (
        <div className="bg-white dark:bg-[#111111] rounded-none p-16 text-center border border-gray-100 dark:border-gray-800">
          <div className="w-16 h-16 bg-red-50 dark:bg-red-950/30 rounded-none flex items-center justify-center mx-auto mb-4 text-[#E84C3D]">
            <Tag className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">{t('no_categories')}</h3>
          <p className="text-gray-500 dark:text-gray-400 text-sm mb-6 max-w-sm mx-auto">{t('no_categories_desc')}</p>
          <button
            onClick={() => setIsAddModalOpen(true)}
            className="h-10 px-5 bg-[#E84C3D] hover:bg-red-600 text-white text-sm font-bold rounded-none flex items-center justify-center gap-2 transition-all mx-auto shadow-sm shadow-red-500/20 whitespace-nowrap shrink-0"
          >
            <Plus size={18} />
            {t('create_new')}
          </button>
        </div>
      ) : (
        <div className="bg-white dark:bg-[#111111] rounded-none border border-gray-100 dark:border-gray-800 overflow-hidden">
          {sortError && <p role="alert" className="p-3 text-red-600">{locale==='km'?'មិនអាចរក្សាទុកលំដាប់បានទេ។':'Could not save order. Refresh and retry.'}</p>}
          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead>
                <tr className="border-b border-gray-100 dark:border-gray-800 bg-[#F4F7FE]/50 dark:bg-[#000000]/30">
                  <th className="px-6 py-4 text-left text-[11px] font-bold text-gray-600 dark:text-[#a1a1aa] uppercase tracking-widest">{t('title')}</th>
                  <th className="px-6 py-4 text-right text-[11px] font-bold text-gray-600 dark:text-[#a1a1aa] uppercase tracking-widest">{locale === 'km' ? 'សកម្មភាព' : 'Action'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {categories.filter(c => !c.parentCategory).map((mainCategory) => (
                  <React.Fragment key={mainCategory._id}>
                    {renderCategoryRow(mainCategory)}
                    {categories.filter(c => c.parentCategory === mainCategory._id).map((subCategory) => (
                      renderCategoryRow(subCategory, true)
                    ))}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Modal */}
      {isAddModalOpen && typeof window !== 'undefined' && createPortal(
        <div className={`fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 ${locale === 'km' ? 'font-khmer' : ''}`}>
          <div className="bg-white dark:bg-[#121212] dark:border dark:border-white/10 w-full max-w-md rounded-none shadow-[0_18px_40px_rgba(112,144,176,0.12)] dark:shadow-none max-h-[95vh] overflow-y-auto flex flex-col">
            <div className="p-6 border-b border-gray-100 dark:border-white/10 flex items-center justify-between">
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">{t('create_new')}</h2>
              <button onClick={() => setIsAddModalOpen(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-white transition-colors">
                <X size={20} />
              </button>
            </div>
            
            <form onSubmit={handleCreateCategory} className="p-6 space-y-4">
              {errorMsg && (
                <div className="p-3 bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400 rounded-none text-sm">{errorMsg}</div>
              )}
              
              <div className="flex gap-2 mb-2 bg-[#F4F7FE] dark:bg-black p-1 rounded-none w-full">
                <button
                  type="button"
                  onClick={() => {
                    setCategoryType('main');
                    setNewCategoryParent('');
                  }}
                  className={`flex-1 py-1.5 text-sm font-bold rounded-none transition-colors ${categoryType === 'main' ? 'bg-white dark:bg-[#1f1f1f] text-[#E84C3D] shadow-sm' : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'}`}
                >
                  {locale === 'km' ? 'ប្រភេទចម្បង' : 'Main Category'}
                </button>
                <button
                  type="button"
                  onClick={() => setCategoryType('sub')}
                  className={`flex-1 py-1.5 text-sm font-bold rounded-none transition-colors ${categoryType === 'sub' ? 'bg-white dark:bg-[#1f1f1f] text-[#E84C3D] shadow-sm' : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'}`}
                >
                  {locale === 'km' ? 'ប្រភេទរង' : 'Subcategory'}
                </button>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {createNames.error && <span role="alert" className="block text-red-500">{createNames.error}</span>}
                  Name (EN) <span className="text-[#E84C3D]">*</span>
                </label>
                <input
                  type="text"
                  required
                  {...createNames.en.input}
                  placeholder="e.g. Clothing & Fashion"
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-none focus:outline-none focus:ring-2 focus:ring-[#E84C3D] dark:bg-gray-900 text-gray-900 dark:text-white text-sm"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  ឈ្មោះជាភាសាខ្មែរ (KM)
                </label>
                <input
                  type="text"
                  {...createNames.km.input}
                  placeholder="ឧ. សម្លៀកបំពាក់ & ម៉ូដ"
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-none focus:outline-none focus:ring-2 focus:ring-[#E84C3D] dark:bg-gray-900 text-gray-900 dark:text-white text-sm"
                />
                {translateNames(createNames)}
              </div>

              {categoryType === 'sub' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Parent Category <span className="text-[#E84C3D]">*</span>
                  </label>
                  <select
                    required
                    value={newCategoryParent}
                    onChange={(e) => setNewCategoryParent(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-none focus:outline-none focus:ring-2 focus:ring-[#E84C3D] dark:bg-gray-900 text-gray-900 dark:text-white text-sm"
                  >
                    <option value="" disabled>{locale === 'km' ? 'ជ្រើសរើសប្រភេទមេ...' : 'Select Parent Category...'}</option>
                    {categories.filter(c => !c.parentCategory).map(c => (
                      <option key={c._id} value={c._id}>{getCategoryName(c)}</option>
                    ))}
                  </select>
                </div>
              )}

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={!!createNames.busy || submitting || !newCategoryName.trim() || (categoryType === 'sub' && !newCategoryParent)}
                  className="w-full py-2.5 bg-[#E84C3D] hover:bg-red-600 text-white rounded-none font-bold transition-all shadow-md shadow-red-500/20 disabled:opacity-50 flex items-center justify-center gap-2 text-sm"
                >
                  {submitting ? (
                    <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-none animate-spin"></span>
                  ) : (
                    t('add')
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.getElementById('app-root') || document.body
      )}

      {/* Delete Modal */}
      {deleteModal.isOpen && typeof window !== 'undefined' && createPortal(
        <div className={`fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 ${locale === 'km' ? 'font-khmer' : ''}`}>
          <div className="bg-white dark:bg-[#121212] dark:border dark:border-white/10 rounded-none max-w-md w-full shadow-[0_18px_40px_rgba(112,144,176,0.12)] dark:shadow-none p-6 relative overflow-hidden">
            {deleteModal.hasProductsError ? (
              <div className="text-center">
                <div className="w-14 h-14 rounded-none bg-amber-50 dark:bg-amber-950/30 text-amber-500 flex items-center justify-center mx-auto mb-4">
                  <AlertTriangle size={28} />
                </div>
                <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">Cannot Delete Category</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">{deleteModal.hasProductsError}</p>
                <button onClick={() => setDeleteModal(prev => ({ ...prev, isOpen: false }))} className="w-full py-2.5 bg-gray-900 dark:bg-white text-white dark:text-black rounded-none font-bold text-sm">Okay</button>
              </div>
            ) : (
              <div className="text-center">
                <div className="w-14 h-14 rounded-none bg-red-50 dark:bg-red-950/30 text-red-500 flex items-center justify-center mx-auto mb-4">
                  <Trash2 size={28} />
                </div>
                <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">Delete Category</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">Are you sure you want to delete &quot;{deleteModal.categoryName}&quot;?</p>
                <div className="flex gap-3">
                  <button onClick={() => setDeleteModal(prev => ({ ...prev, isOpen: false }))} className="flex-1 py-2.5 bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 rounded-none font-bold text-sm hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors">Cancel</button>
                  <button onClick={confirmDeleteCategory} className="flex-1 py-2.5 bg-[#E84C3D] hover:bg-red-600 text-white rounded-none font-bold text-sm flex justify-center items-center shadow-md shadow-red-500/20 transition-all">
                    {deleteModal.loading ? <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-none animate-spin"></span> : 'Delete'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>,
        document.getElementById('app-root') || document.body
      )}
    </div>
  );
}
