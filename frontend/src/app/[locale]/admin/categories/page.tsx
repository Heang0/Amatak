'use client';

import { AdminPageTitle } from '@/components/dashboard/AdminPageTitle';
import { useTranslationPair } from '@/lib/hooks/useTranslationPair';

import React from 'react';
import { createPortal } from 'react-dom';
import { useState, useEffect } from 'react';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { Plus, Trash2, Tag, Edit2, X, AlertTriangle, Search, RefreshCw, Download, SlidersHorizontal, FolderTree } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { getCachedAdminData, getOrFetchAdminData, setCachedAdminData } from '@/lib/cache/adminCache';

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
  const [categorySearch, setCategorySearch] = useState('');
  const [categoryView, setCategoryView] = useState<'all' | 'main' | 'sub'>('all');
  const [showColumnSettings, setShowColumnSettings] = useState(false);
  const [showSecondaryNames, setShowSecondaryNames] = useState(true);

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

  const filteredCategories = categories.filter((category) => {
    const query = categorySearch.trim().toLowerCase();
    const matchesQuery = !query || [category.name, category.nameKm, category.slug]
      .some(value => value?.toLowerCase().includes(query));
    const matchesView = categoryView === 'all'
      || (categoryView === 'main' && !category.parentCategory)
      || (categoryView === 'sub' && Boolean(category.parentCategory));
    return matchesQuery && matchesView;
  });
  const mainCategoryCount = categories.filter(category => !category.parentCategory).length;
  const subCategoryCount = categories.filter(category => Boolean(category.parentCategory)).length;

  const exportCategories = () => {
    const rows = [['Name', 'Khmer Name', 'Slug', 'Parent']];
    filteredCategories.forEach(category => rows.push([
      category.name,
      category.nameKm || '',
      category.slug,
      category.parentCategory || '',
    ]));
    const csv = rows.map(row => row.map(value => `"${value.replaceAll('"', '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'categories.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const fetchCategories = async () => {
    const cacheKey = user?._id ? `categories:${user._id}` : '';
    const cached = cacheKey ? getCachedAdminData<Category[]>(cacheKey) : null;
    if (cached) {
      setCategories(cached);
      setLoading(false);
    }
    try {
      const list = await getOrFetchAdminData<Category[]>(cacheKey || 'categories:anonymous', async () => {
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/categories`, {
          headers: { Authorization: `Bearer ${user?.token}` }
        });
        if (!res.ok) throw new Error('Failed to load categories');
        const data = await res.json();
        return Array.isArray(data) ? data : [];
      });
      setCategories(list);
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
  const renderCategoryRow = (category: Category, isSub: boolean = false) => {
    const siblings=categories.filter(c=>(c.parentCategory||null)===(category.parentCategory||null));
    const index=siblings.indexOf(category);
    const isEditing = editingCategory?._id === category._id;
    return (
      <tr key={category._id} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();void move(dragged,category)}} className={`border-b border-gray-200/80 dark:border-gray-800 transition-colors ${isSub ? 'bg-gray-50/50 dark:bg-white/[0.02]' : 'hover:bg-gray-50 dark:hover:bg-white/[0.04]'}`}>
        <td className="px-6 py-4">
          <div className={`flex items-center ${isSub ? 'ml-8' : ''}`}>
            <div className="mr-3 flex items-center">
              <span draggable={!sorting} className="cursor-grab px-2 text-lg" onDragStart={e=>{setDragged(category._id);e.dataTransfer.setData('text/plain',category._id)}} onDragEnd={()=>setDragged('')}>⠿</span>
              {[-1,1].map(step=><button key={step} type="button" disabled={sorting || !siblings[index+step]}
                aria-label={(step<0?(locale==='km'?'ឡើង':'Move up'):(locale==='km'?'ចុះ':'Move down'))+' '+getCategoryName(category)}
                className="h-10 w-8 disabled:opacity-25 rounded-xl" onClick={()=>move(category._id,siblings[index+step])}>{step<0?'↑':'↓'}</button>)}
            </div>
            {isSub && (
              <div className="w-4 h-4 border-l-2 border-b-2 border-gray-300 dark:border-gray-700 rounded-xl mr-3 -mt-3" />
            )}
            
            {isEditing ? (
              <div className="flex flex-col gap-2 w-full max-w-sm">
                <div className="flex gap-2">
                  <input
                    type="text"
                    {...editNames.en.input}
                    className="w-full px-3 py-1.5 text-sm border border-gray-300 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-900 text-gray-900 dark:text-[#fafafa] focus:ring-2 focus:ring-[#F97316] outline-none"
                    autoFocus
                  />
                  <input
                    type="text"
                    {...editNames.km.input}
                    className="w-full px-3 py-1.5 text-sm border border-gray-300 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-900 text-gray-900 dark:text-[#fafafa] focus:ring-2 focus:ring-[#F97316] outline-none"
                  />
                </div>
                {isSub && (
                  <select
                    value={editCategoryParent}
                    onChange={(e) => setEditCategoryParent(e.target.value)}
                    className="w-full px-3 py-1.5 text-sm border border-gray-300 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-900 text-gray-900 dark:text-[#fafafa] focus:ring-2 focus:ring-[#F97316] outline-none"
                  >
                    <option value="">{locale === 'km' ? 'គ្មានប្រភេទមេ' : 'No Parent'}</option>
                    {categories.filter(c => !c.parentCategory && c._id !== category._id).map(c => (
                      <option key={c._id} value={c._id}>{getCategoryName(c)}</option>
                    ))}
                  </select>
                )}
                <div className="flex flex-wrap gap-2">
                  {editNames.error && <span role="alert" className="text-red-500">{editNames.error}</span>}
                  <button disabled={!!editNames.busy} onClick={() => handleUpdateCategory(category._id)} className="text-xs bg-green-100 text-green-700 px-3 py-1.5 rounded-xl font-bold hover:bg-green-200 transition-colors">{t('save')}</button>
                  <button onClick={() => setEditingCategory(null)} className="text-xs bg-gray-200 text-gray-700 px-3 py-1.5 rounded-xl font-bold hover:bg-gray-300 transition-colors">{t('cancel')}</button>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${isSub ? 'bg-gray-100 dark:bg-white/[0.06] text-gray-500' : 'bg-gray-100 dark:bg-white/[0.06] text-gray-900 dark:text-[#fafafa]'}`}>
                  <Tag size={14} />
                </div>
                <div>
                  <p className="font-bold text-gray-900 dark:text-[#fafafa] text-sm">
                    {getCategoryName(category)}
                    {showSecondaryNames && getSecondaryCategoryName(category) && (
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
                className="p-2 text-gray-600 dark:text-[#a1a1aa] hover:text-gray-900 dark:text-[#fafafa] dark:hover:text-white transition-colors rounded-xl hover:bg-gray-100 dark:hover:bg-white/5"
                title={t('edit')}
              >
                <Edit2 size={16} />
              </button>
            )}
            <button
              onClick={() => openDeleteModal(category)}
              className="p-2 text-gray-600 dark:text-[#a1a1aa] hover:text-red-600 transition-colors rounded-xl hover:bg-red-50 dark:hover:bg-red-950/20"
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
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-[#F97316]/10 text-[#F97316]">
              <FolderTree size={20} />
            </span>
            <AdminPageTitle>{t('title')}</AdminPageTitle>
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{locale === 'km' ? 'គ្រប់គ្រងប្រភេទផលិតផលរបស់អ្នក' : 'Manage your product categories'}</p>
          <button
            onClick={() => setIsAddModalOpen(true)}
            className="mt-4 h-10 px-5 bg-[#F97316] hover:bg-orange-600 text-white text-sm font-semibold rounded-xl flex items-center justify-center gap-2 transition-all shadow-sm whitespace-nowrap shrink-0"
          >
            <Plus size={18} />
            {t('create_new')}
          </button>
        </div>
        <div className="flex w-full md:w-auto">
          <div className="relative w-full md:w-72">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              value={categorySearch}
              onChange={event => setCategorySearch(event.target.value)}
              placeholder={locale === 'km' ? 'ស្វែងរកប្រភេទ...' : 'Search categories...'}
              className="h-10 w-full rounded-xl border border-gray-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-[#F97316] focus:ring-2 focus:ring-[#F97316]/10 dark:border-white/10 dark:bg-[#111111]"
            />
          </div>
        </div>
      </div>

      {loading ? (
        <div className="bg-white dark:bg-[#111111] rounded-xl p-12 flex flex-col items-center gap-3 border border-gray-200 dark:border-white/10">
          <div className="w-8 h-8 border-2 border-[#F97316] border-t-transparent rounded-xl animate-spin" />
        </div>
      ) : categories.length === 0 ? (
        <div className="bg-white dark:bg-[#111111] rounded-xl p-16 text-center border border-gray-200 dark:border-white/10">
          <div className="w-16 h-16 bg-[#F97316]/10 rounded-xl flex items-center justify-center mx-auto mb-4 text-[#F97316]">
            <Tag className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">{t('no_categories')}</h3>
          <p className="text-gray-500 dark:text-gray-400 text-sm mb-6 max-w-sm mx-auto">{t('no_categories_desc')}</p>
          <button
            onClick={() => setIsAddModalOpen(true)}
            className="h-10 px-5 bg-[#F97316] hover:bg-orange-600 text-white text-sm font-semibold rounded-xl flex items-center justify-center gap-2 transition-all mx-auto shadow-sm whitespace-nowrap shrink-0"
          >
            <Plus size={18} />
            {t('create_new')}
          </button>
        </div>
      ) : (
        <div className="bg-white dark:bg-[#111111] rounded-xl border border-gray-200 dark:border-white/10 overflow-hidden shadow-sm">
          <div className="flex flex-col gap-3 border-b border-gray-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between dark:border-white/10">
            <div className="flex items-center gap-1 overflow-x-auto">
              {([
                ['all', locale === 'km' ? 'ទាំងអស់' : 'All', categories.length],
                ['main', locale === 'km' ? 'ប្រភេទចម្បង' : 'Main', mainCategoryCount],
                ['sub', locale === 'km' ? 'ប្រភេទរង' : 'Sub', subCategoryCount],
              ] as const).map(([value, label, count]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setCategoryView(value)}
                  className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${categoryView === value ? 'bg-[#F97316]/10 text-[#F97316]' : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-white/5 dark:hover:text-white'}`}
                >
                  {label}<span className="rounded-md bg-gray-100 px-1.5 py-0.5 text-[10px] dark:bg-white/10">{count}</span>
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => void fetchCategories()} title="Refresh" className="grid size-9 place-items-center rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50 hover:text-gray-900 dark:border-white/10 dark:hover:bg-white/5 dark:hover:text-white">
                <RefreshCw size={16} />
              </button>
              <button type="button" onClick={exportCategories} title="Export CSV" className="grid size-9 place-items-center rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50 hover:text-gray-900 dark:border-white/10 dark:hover:bg-white/5 dark:hover:text-white">
                <Download size={16} />
              </button>
              <div className="relative">
                <button type="button" onClick={() => setShowColumnSettings(open => !open)} title="Column settings" className="grid size-9 place-items-center rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50 hover:text-gray-900 dark:border-white/10 dark:hover:bg-white/5 dark:hover:text-white">
                  <SlidersHorizontal size={16} />
                </button>
                {showColumnSettings && (
                  <label className="absolute right-0 top-11 z-20 flex w-48 items-center gap-2 rounded-lg border border-gray-200 bg-white p-3 text-sm shadow-lg dark:border-white/10 dark:bg-[#111111]">
                    <input type="checkbox" checked={showSecondaryNames} onChange={event => setShowSecondaryNames(event.target.checked)} />
                    {locale === 'km' ? 'បង្ហាញឈ្មោះភាសាទីពីរ' : 'Show secondary names'}
                  </label>
                )}
              </div>
            </div>
          </div>
          {sortError && <p role="alert" className="p-3 text-red-600">{locale==='km'?'មិនអាចរក្សាទុកលំដាប់បានទេ។':'Could not save order. Refresh and retry.'}</p>}
          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead>
                <tr className="border-b border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/[0.03]">
                  <th className="px-6 py-4 text-left text-[11px] font-bold text-gray-600 dark:text-[#a1a1aa] uppercase tracking-widest">{t('title')}</th>
                  <th className="px-6 py-4 text-right text-[11px] font-bold text-gray-600 dark:text-[#a1a1aa] uppercase tracking-widest">{locale === 'km' ? 'សកម្មភាព' : 'Action'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {categoryView === 'sub'
                  ? filteredCategories.filter(c => c.parentCategory).map(subCategory =>
                      renderCategoryRow(subCategory, true))
                  : filteredCategories.filter(c => !c.parentCategory).map((mainCategory) => (
                      <React.Fragment key={mainCategory._id}>
                        {renderCategoryRow(mainCategory)}
                        {filteredCategories.filter(c => c.parentCategory === mainCategory._id).map((subCategory) => (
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
          <div className="bg-white dark:bg-[#121212] dark:border dark:border-white/10 w-full max-w-md rounded-xl shadow-2xl max-h-[95vh] overflow-y-auto flex flex-col">
            <div className="p-6 border-b border-gray-200 dark:border-white/10 flex items-center justify-between">
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">{t('create_new')}</h2>
              <button onClick={() => setIsAddModalOpen(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-white transition-colors">
                <X size={20} />
              </button>
            </div>
            
            <form onSubmit={handleCreateCategory} className="p-6 space-y-4">
              {errorMsg && (
                <div className="p-3 bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400 rounded-xl text-sm">{errorMsg}</div>
              )}
              
              <div className="grid grid-cols-2 gap-1.5 rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    setCategoryType('main');
                    setNewCategoryParent('');
                  }}
                  className={`h-9 text-sm font-bold rounded-xl border transition-colors ${categoryType === 'main' ? 'border-[#F97316] bg-[#F97316]/[0.08] text-[#F97316]' : 'border-gray-200 dark:border-white/10 text-gray-500 dark:text-gray-400 hover:border-gray-300 dark:hover:border-white/20'}`}
                >
                  {locale === 'km' ? 'ប្រភេទចម្បង' : 'Main Category'}
                </button>
                <button
                  type="button"
                  onClick={() => setCategoryType('sub')}
                  className={`h-9 text-sm font-bold rounded-xl border transition-colors ${categoryType === 'sub' ? 'border-[#F97316] bg-[#F97316]/[0.08] text-[#F97316]' : 'border-gray-200 dark:border-white/10 text-gray-500 dark:text-gray-400 hover:border-gray-300 dark:hover:border-white/20'}`}
                >
                  {locale === 'km' ? 'ប្រភេទរង' : 'Subcategory'}
                </button>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {createNames.error && <span role="alert" className="block text-red-500">{createNames.error}</span>}
                  Name (EN) <span className="text-[#F97316]">*</span>
                </label>
                <input
                  type="text"
                  required
                  {...createNames.en.input}
                  placeholder="e.g. Clothing & Fashion"
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#F97316] dark:bg-gray-900 text-gray-900 dark:text-white text-sm"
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
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#F97316] dark:bg-gray-900 text-gray-900 dark:text-white text-sm"
                />
              </div>

              {categoryType === 'sub' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Parent Category <span className="text-[#F97316]">*</span>
                  </label>
                  <select
                    required
                    value={newCategoryParent}
                    onChange={(e) => setNewCategoryParent(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#F97316] dark:bg-gray-900 text-gray-900 dark:text-white text-sm"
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
                  className="w-full py-2.5 bg-[#F97316] hover:bg-orange-600 text-white rounded-xl font-bold transition-all shadow-md shadow-orange-500/20 disabled:opacity-50 flex items-center justify-center gap-2 text-sm rounded-xl"
                >
                  {submitting ? (
                    <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-xl animate-spin"></span>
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
          <div className="bg-white dark:bg-[#121212] dark:border dark:border-white/10 rounded-xl max-w-md w-full shadow-2xl p-6 relative overflow-hidden">
            {deleteModal.hasProductsError ? (
              <div className="text-center">
                <div className="w-14 h-14 rounded-xl bg-amber-50 dark:bg-amber-950/30 text-amber-500 flex items-center justify-center mx-auto mb-4">
                  <AlertTriangle size={28} />
                </div>
                <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">Cannot Delete Category</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">{deleteModal.hasProductsError}</p>
                <button onClick={() => setDeleteModal(prev => ({ ...prev, isOpen: false }))} className="w-full py-2.5 bg-gray-900 dark:bg-white text-white dark:text-black rounded-xl font-bold text-sm">Okay</button>
              </div>
            ) : (
              <div className="text-center">
                <div className="w-14 h-14 rounded-xl bg-red-50 dark:bg-red-950/30 text-red-500 flex items-center justify-center mx-auto mb-4">
                  <Trash2 size={28} />
                </div>
                <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">Delete Category</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">Are you sure you want to delete &quot;{deleteModal.categoryName}&quot;?</p>
                <div className="flex gap-3">
                  <button onClick={() => setDeleteModal(prev => ({ ...prev, isOpen: false }))} className="flex-1 py-2.5 bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 rounded-xl font-bold text-sm hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors">Cancel</button>
                  <button onClick={confirmDeleteCategory} className="flex-1 py-2.5 bg-[#F97316] hover:bg-orange-600 text-white rounded-xl font-bold text-sm flex justify-center items-center shadow-md shadow-orange-500/20 transition-all rounded-xl">
                    {deleteModal.loading ? <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-xl animate-spin"></span> : 'Delete'}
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
