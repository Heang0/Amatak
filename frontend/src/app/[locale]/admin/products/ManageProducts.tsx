'use client';

import { ProductTools } from '@/components/dashboard/ProductTools';
import { AdminPageTitle } from '@/components/dashboard/AdminPageTitle';
import { AdminDataToolbar, AdminToolbarIconButton } from '@/components/dashboard/AdminDataToolbar';
import VariantPresets, { type Preset } from './VariantPresets';
import { useTranslationPair } from '@/lib/hooks/useTranslationPair';

import { getOptimizedImageUrl } from '@/lib/optimizedImageUrl';
import { useState, useEffect, useRef } from 'react';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { useRouter } from '@/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { ArrowLeft, Download, LockKeyhole, Plus, RefreshCw } from 'lucide-react';
import { getMyStore, getCachedAdminData, getOrFetchAdminData, setCachedAdminData } from '@/lib/cache/adminCache';
import { getDiscountedPrice } from '@/lib/productPricing';

interface Product {
 _id: string;
 title: string;
 titleKm?: string;
 price: number;
 discountPercentage?: number;
 stock: number;
 sku?: string;
 imageUrl: string;
 images?: string[];
 category?: string | { _id: string };
 isBestSeller?: boolean;
}

interface ProductDetails extends Product {
 description?: string;
 descriptionKm?: string;
 variants?: { name: string; options: string[] | string }[];
 storeId?: string | { _id: string };
}

type ProductFormMode = 'list' | 'create' | 'edit';

export function ManageProducts({ formMode = 'list', productId }: {
 formMode?: ProductFormMode;
 productId?: string;
}) {
 const user = useAuthStore((state) => state.user);
 const router = useRouter();
 const t = useTranslations('AdminProducts');
 const locale = useLocale();
 const km = locale === 'km';
 const initialProductsCache = user?._id ? getCachedAdminData<any>(`products:${user._id}:1`) : null;
 const initialCategoryCache = user?._id ? getCachedAdminData<any[]>(`categories:${user._id}`) : null;
 const [checked,setChecked]=useState<string[]>([]);
 const [products, setProducts] = useState<Product[]>(initialProductsCache?.products || []);
 const [storeId, setStoreId] = useState<string | null>(initialProductsCache?.storeId || null);
 const [presets, setPresets] = useState<Preset[]>([]);
 const [predefinedVariants, setPredefinedVariants] = useState<{ name: string, options: string[] }[]>([]);

 const [currentPage, setCurrentPage] = useState(1);
 const [totalPages, setTotalPages] = useState(initialProductsCache?.totalPages || 1);
 const [, setStoreCategory] = useState<string>('General Retail');

 // Form State
 const [editingProduct, setEditingProduct] = useState<Product | null>(null);
 const productForm = useRef<HTMLFormElement>(null);
 const [editRequest, setEditRequest] = useState(0);
 const [loadingProduct, setLoadingProduct] = useState(formMode === 'edit');
 const [productLoadError, setProductLoadError] = useState('');

 useEffect(() => {
 if (formMode === 'list') return;
  const form = productForm.current;
  if (!form) return;
  form.focus({ preventScroll: true });
 }, [editRequest, formMode]);
 const [title, setTitle] = useState('');
 const [titleKm, setTitleKm] = useState('');
 const [description, setDescription] = useState('');
 const [descriptionKm, setDescriptionKm] = useState('');
 const [price, setPrice] = useState('');
 const [discountPercentage, setDiscountPercentage] = useState('0');
 const [stock, setStock] = useState('');
 const [categoryId, setCategoryId] = useState('');
 const [categories, setCategories] = useState<any[]>(initialCategoryCache || []);
 const [imageUrl, setImageUrl] = useState('');
 const [images, setImages] = useState<string[]>([]);
 const [variants, setVariants] = useState<{ name: string, options: string }[]>([]);
 const [isBestSeller, setIsBestSeller] = useState(false);
 const formKey = formMode === 'list' ? undefined : editingProduct?._id || productId || 'new';
 const titles = useTranslationPair(formKey, title, titleKm, setTitle, setTitleKm);
 const descriptions = useTranslationPair(formKey, description, descriptionKm, setDescription, setDescriptionKm);

 const [searchQuery, setSearchQuery] = useState('');
 const [filterCategoryId, setFilterCategoryId] = useState('');
 const [refreshing, setRefreshing] = useState(false);
 const [deletingId, setDeletingId] = useState<string | null>(null);
 const [deleteError, setDeleteError] = useState('');

 const getCategoryName = (category: any) =>
 locale === 'km' && category.nameKm ? category.nameKm : category.name;

 const exportProducts = () => {
  const cell = (value: string | number) => {
   const text = String(value);
   return `"${(/^\s*[=+@-]/.test(text) ? "'" : '') + text.replaceAll('"', '""')}"`;
  };
  const rows = [
   ['Product', 'Product KM', 'SKU', 'Price', 'Discount %', 'Stock', 'Category'],
   ...products.map(product => [
    product.title,
    product.titleKm || '',
    product.sku || '',
    product.price,
    product.discountPercentage || 0,
    product.stock,
    categories.find(category => category._id === (typeof product.category === 'object' ? product.category?._id : product.category))?.name || '',
   ]),
  ];
  const csv = rows.map(row => row.map(cell).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'products.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
 };

 const fetchMyStore = async () => {
 if (!user?.token || !user?._id) return;
 try {
  const myStore = await getMyStore(user.token, user._id);
  if (myStore) {
  setStoreId(myStore._id);
  setPresets(myStore.variantPresets || []);
  const cat = myStore.category || 'General Retail';
  setStoreCategory(cat);
  if (myStore.predefinedVariants && myStore.predefinedVariants.length > 0) {
   setPredefinedVariants(myStore.predefinedVariants);
  } else {
   if (cat === 'Clothing') {
   setPredefinedVariants([
    { name: 'Size', options: ['S', 'M', 'L', 'XL'] },
    { name: 'Color', options: ['Black', 'White', 'Red', 'Blue'] }
   ]);
   } else if (cat === 'Food & Beverage') {
   setPredefinedVariants([
    { name: 'Size', options: ['Small', 'Medium', 'Large'] },
    { name: 'Add-ons', options: ['Extra Cheese', 'No Onion'] }
   ]);
   } else if (cat === 'Electronics') {
   setPredefinedVariants([
    { name: 'Storage', options: ['64GB', '128GB', '256GB'] },
    { name: 'Color', options: ['Black', 'Silver', 'Gold'] }
   ]);
   } else if (cat === 'Supplements') {
   setPredefinedVariants([
    { name: 'Flavor (រសជាតិ)', options: ['Vanilla', 'Chocolate', 'Strawberry', 'Unflavored'] },
    { name: 'Size (ទំហំ/ទម្ងន់)', options: ['30 Servings', '60 Servings', '1KG', '2KG'] }
   ]);
   }
  }
  }
 } catch (err) {
  console.error(err);
 }
 };

 useEffect(() => {
 // 1. Get store ID
 fetchMyStore();

 // 2. Fetch categories with shared cache/deduplication
 if (user?.token && user?._id) {
  getOrFetchAdminData<any[]>(`categories:${user._id}`, async () => {
   const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/categories`, {
    headers: { Authorization: `Bearer ${user.token}` }
   });
   if (!res.ok) throw new Error('Failed to load categories');
   const data = await res.json();
   return Array.isArray(data) ? data : [];
  }).then(setCategories).catch(console.error);
 }
 }, [user]);

 useEffect(() => {
  if (formMode !== 'edit' || !productId || !storeId || !user?.token) return;
  let active = true;

  const loadProduct = async () => {
   try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/products/${encodeURIComponent(productId)}`, {
     headers: { Authorization: `Bearer ${user.token}` },
     cache: 'no-store',
    });
    const product = await res.json() as ProductDetails & { message?: string };
    if (!res.ok) throw new Error(product.message || (km ? 'មិនអាចផ្ទុកទំនិញបានទេ។' : 'Could not load product.'));
    const productStoreId = typeof product.storeId === 'object' ? product.storeId?._id : product.storeId;
    if (productStoreId !== storeId) {
     throw new Error(km ? 'ទំនិញនេះមិនមានក្នុងហាងរបស់អ្នកទេ។' : 'This product does not belong to your store.');
    }

    if (!active) return;
    setEditingProduct(product);
    setTitle(product.title || '');
    setTitleKm(product.titleKm || '');
    setDescription(product.description || '');
    setDescriptionKm(product.descriptionKm || '');
    setPrice((product.price || 0).toString());
    setDiscountPercentage((product.discountPercentage || 0).toString());
    setStock((product.stock || 0).toString());
    setImageUrl(product.imageUrl === '/product-placeholder.svg' ? '' : product.imageUrl || '');
    setImages(product.images || []);
    setIsBestSeller(product.isBestSeller || false);
    const productCategory = typeof product.category === 'object' ? product.category?._id : product.category;
    setCategoryId(productCategory ? String(productCategory) : '');
    setVariants((product.variants || []).map(variant => ({
     name: variant.name,
     options: Array.isArray(variant.options) ? variant.options.join(', ') : variant.options,
    })));
    setEditRequest(request => request + 1);
   } catch (error) {
    if (active) {
     setProductLoadError(error instanceof Error ? error.message : (km ? 'មិនអាចផ្ទុកទំនិញបានទេ។' : 'Could not load product.'));
    }
   } finally {
    if (active) setLoadingProduct(false);
   }
  };

  void loadProduct();
  return () => { active = false; };
 }, [formMode, productId, storeId, user?.token, km]);

 const productRequest = useRef<AbortController | null>(null);
 useEffect(()=>setChecked([]),[currentPage,searchQuery,filterCategoryId]);
 const previousSearch = useRef(searchQuery);
 const fetchProducts = async (sid: string, page: number = 1, search: string = searchQuery, catId: string = filterCategoryId) => {
 productRequest.current?.abort();
 const request = new AbortController();
 productRequest.current = request;
 try {
  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/products/store/${sid}?page=${page}&limit=10&search=${encodeURIComponent(search)}&categoryId=${encodeURIComponent(catId)}`, { signal: request.signal, cache: 'no-store' });
  const data = await res.json();
  if (request.signal.aborted) return;
  if (res.ok) {
  setProducts(data.products || []);
  setTotalPages(data.totalPages || 1);
  if (page === 1 && !search && !catId && user?._id) {
   setCachedAdminData(`products:${user._id}:1`, {
   storeId: sid,
   products: data.products || [],
   totalPages: data.totalPages || 1,
   });
  }
  }
 } catch (err) {
  if (!request.signal.aborted) console.error(err);
 }
 };

 // Debounce typing only. Page and category changes should load immediately.
 useEffect(() => {
  if (formMode !== 'list' || !storeId) return;
  const typing = searchQuery && previousSearch.current !== searchQuery;
  previousSearch.current = searchQuery;
  const load = () => fetchProducts(storeId, currentPage, searchQuery, filterCategoryId);
  const timer = typing ? setTimeout(load, 300) : undefined;
  if (!typing) void load();
  return () => {
   clearTimeout(timer);
   productRequest.current?.abort();
  };
 }, [formMode, storeId, currentPage, searchQuery, filterCategoryId]);

 const [pendingCover, setPendingCover] = useState<{ file: File; url: string } | null>(null);
 const [pendingGallery, setPendingGallery] = useState<{ files: File[]; urls: string[] } | null>(null);
 const [uploadError, setUploadError] = useState('');
 const [savingProduct, setSavingProduct] = useState(false);
 const productPreviewUrls = useRef(new Set<string>());
 useEffect(() => () => {
  productPreviewUrls.current.forEach(url => URL.revokeObjectURL(url));
  productPreviewUrls.current.clear();
 }, []);

 const uploadPhotos = (e: React.ChangeEvent<HTMLInputElement>, gallery: boolean) => {
  const files = Array.from(e.target.files || []).slice(0, gallery ? 3 - images.length - (pendingGallery?.files.length || 0) : 1);
  e.target.value = '';
  if (!files.length || savingProduct) return;
  setUploadError('');
  const urls = files.map(file => URL.createObjectURL(file));
  urls.forEach(url => productPreviewUrls.current.add(url));
  if (gallery) {
   setPendingGallery(current => ({
    files: [...(current?.files || []), ...files],
    urls: [...(current?.urls || []), ...urls],
   }));
  } else {
   if (pendingCover) {
    URL.revokeObjectURL(pendingCover.url);
    productPreviewUrls.current.delete(pendingCover.url);
   }
   setPendingCover({ file: files[0], url: urls[0] });
  }
 };

 const removeGalleryPreview = (index: number) => {
  if (pendingGallery && index >= images.length) {
   const pendingIndex = index - images.length;
   const urls = pendingGallery.urls.filter((_, itemIndex) => itemIndex !== pendingIndex);
   const files = pendingGallery.files.filter((_, itemIndex) => itemIndex !== pendingIndex);
   URL.revokeObjectURL(pendingGallery.urls[pendingIndex]);
   productPreviewUrls.current.delete(pendingGallery.urls[pendingIndex]);
   setPendingGallery(urls.length ? { files, urls } : null);
   return;
  }
  setImages(images.filter((_, itemIndex) => itemIndex !== index));
 };

 const removePendingCover = () => {
  if (pendingCover) {
   URL.revokeObjectURL(pendingCover.url);
   productPreviewUrls.current.delete(pendingCover.url);
   setPendingCover(null);
  } else {
   setImageUrl('');
  }
 };

 const previewCover = pendingCover?.url || imageUrl;
 const previewGallery = [...images, ...(pendingGallery?.urls || [])];

 const handleCreateOrUpdateProduct = async (e: React.FormEvent) => {
 e.preventDefault();
 if (savingProduct) return;
 if (!storeId) {
   router.push('/admin/setup');
   return;
 }

 try {
  setSavingProduct(true);
  let finalImageUrl = imageUrl;
  let finalImages = images;
  if (pendingCover) {
   const body = new FormData();
   body.append('image', pendingCover.file);
   const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/upload?type=product`, {
    method: 'POST', headers: { Authorization: 'Bearer ' + user?.token }, body,
   });
   const data = await response.json() as { url?: unknown; code?: string; message?: string };
   if (!response.ok || typeof data.url !== 'string') throw new Error(data.code || data.message || 'Upload failed');
   finalImageUrl = data.url;
  }
  if (pendingGallery) {
   const uploaded = await Promise.all(pendingGallery.files.map(async file => {
    const body = new FormData();
    body.append('image', file);
    const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/upload?type=product`, {
     method: 'POST', headers: { Authorization: 'Bearer ' + user?.token }, body,
    });
    const data = await response.json() as { url?: unknown; code?: string; message?: string };
    if (!response.ok || typeof data.url !== 'string') throw new Error(data.code || data.message || 'Upload failed');
    return data.url;
   }));
   finalImages = [...images, ...uploaded];
  }
  const parsedVariants = variants
  .filter(v => v.name && v.options)
  .map(v => ({
   name: v.name,
   options: v.options.split(',').map(s => s.trim()).filter(Boolean)
  }));

  const payload = {
  storeId,
  categoryId: categoryId || null,
  title,
  titleKm,
  description,
  descriptionKm,
  price: Number(price),
  discountPercentage: Number(discountPercentage) || 0,
  stock: Math.max(0, Number(stock) || 0),

  imageUrl: finalImageUrl,
  images: finalImages,
  isBestSeller,
  variants: parsedVariants
  };

  const url = editingProduct
  ? `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/products/${editingProduct._id}`
  : `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/products`;

  const method = editingProduct ? 'PUT' : 'POST';

  const res = await fetch(url, {
  method,
  headers: {
   'Content-Type': 'application/json',
   Authorization: `Bearer ${user?.token}`
  },
  body: JSON.stringify(payload),
  });

  if (res.ok) {
  if (pendingCover) {
   URL.revokeObjectURL(pendingCover.url);
   productPreviewUrls.current.delete(pendingCover.url);
  }
  pendingGallery?.urls.forEach(url => {
   URL.revokeObjectURL(url);
   productPreviewUrls.current.delete(url);
  });
  setPendingCover(null);
  setPendingGallery(null);
  window.dispatchEvent(new Event('storeUpdated'));
  void fetchProducts(storeId, 1, '', '');
  void fetchMyStore();
  router.replace('/admin/products');
  } else {
  const data = await res.json();
  alert(data.message);
  }
 } catch (err) {
  console.error(err);
  const code = err instanceof Error ? err.message : '';
  if (code === 'UPLOAD_PERMISSION') setUploadError(km
   ? 'Cloudinary មិនអនុញ្ញាតឱ្យបង្ហោះរូបភាពទេ។ សូមពិនិត្យសិទ្ធិថត amatak។'
   : 'Cloudinary denied the upload. Check permissions for the amatak folder.');
  else if (code === 'UPLOAD_CREDENTIALS') setUploadError(km
   ? 'សូមពិនិត្យការកំណត់ API Key របស់ Cloudinary នៅលើម៉ាស៊ីនមេ។'
   : 'Check the Cloudinary credentials on the server.');
  else if (code === 'UPLOAD_PROVIDER') setUploadError(km
   ? 'សេវាផ្ទុករូបភាពមានបញ្ហា។ សូមសាកល្បងម្ដងទៀត។'
   : 'Image storage failed. Please retry or check the server logs.');
  else setUploadError(km
   ? 'មានរូបភាពបង្ហោះមិនបានជោគជ័យ។ សូមពិនិត្យរូបភាព ហើយសាកល្បងម្តងទៀត។'
   : code || 'Image upload failed. Please try again.');
 } finally {
  setSavingProduct(false);
 }
 };

 const handleDelete = async (id: string) => {
 if (deletingId) return;
 if (!confirm(t('confirm_delete'))) return;
 setDeleteError('');
 setDeletingId(id);
 try {
  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/products/${encodeURIComponent(id)}`, {
  method: 'DELETE',
  headers: { Authorization: `Bearer ${user?.token}` }
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
  if (data?.code === 'PRODUCT_IN_ORDERS') {
   setDeleteError(km
    ? 'មិនអាចលុបផលិតផលនេះបានទេ ព្រោះវាមានក្នុងការបញ្ជាទិញ។ អ្នកអាចកំណត់ស្តុកទៅ 0 ជំនួសវិញ។'
    : 'This product cannot be deleted because it is used in existing orders. You can set its stock to 0 instead.');
  } else {
   setDeleteError(data?.message || (km
    ? 'មិនអាចលុបផលិតផលបានទេ។ សូមព្យាយាមម្ដងទៀត។'
    : 'Could not delete product. Please try again.'));
  }
  return;
  }
  setChecked(ids => ids.filter(checkedId => checkedId !== id));
  window.dispatchEvent(new Event('storeUpdated'));
  if (storeId) {
  const nextPage = products.length === 1 && currentPage > 1 ? currentPage - 1 : currentPage;
  if (nextPage !== currentPage) setCurrentPage(nextPage);
  else await fetchProducts(storeId, nextPage);
  }
 } catch (err) {
  console.error(err);
  setDeleteError(km
   ? 'មិនអាចភ្ជាប់ទៅម៉ាស៊ីនមេបានទេ។ សូមព្យាយាមម្ដងទៀត។'
   : 'Could not connect to the server. Please try again.');
 } finally {
  setDeletingId(null);
 }
 };

 const handleToggleFlag = async (productId: string, flag: 'isBestSeller', currentValue: boolean) => {
 try {
  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/products/${productId}`, {
  method: 'PUT',
  headers: {
   'Content-Type': 'application/json',
   Authorization: `Bearer ${user?.token}`
  },
  body: JSON.stringify({
   [flag]: !currentValue
  }),
  });

  if (res.ok && storeId) {
  fetchProducts(storeId, currentPage);
  }
 } catch (err) {
  console.error(err);
 }
 };

 const handleEdit = (product: Product) => {
  router.push(`/admin/products/${encodeURIComponent(product._id)}/edit`);
 };

 return (
 <div className="space-y-4">
  <div className={`flex gap-2 ${formMode === 'list' ? 'flex-col sm:flex-row sm:items-start sm:justify-between sm:gap-3' : 'min-w-0 items-center justify-between'}`}>
  <div className={formMode === 'list' ? '' : 'min-w-0 flex-1'}>
   <AdminPageTitle>{formMode === 'list' ? t('title') : formMode === 'edit' ? t('edit_product') : t('create_product')}</AdminPageTitle>
   {formMode === 'list' && <p className="mt-1 text-sm text-slate-500">{km?'គ្រប់គ្រងទំនិញក្នុងហាងរបស់អ្នក':'Manage your store products'}</p>}
  </div>
   {formMode === 'list' ? (
    <button
     onClick={() => router.push('/admin/products/new')}
     className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-md bg-[#F97316] px-4 text-sm font-medium text-white hover:bg-orange-600 sm:min-h-10"
    >
     <Plus size={14} />
     {t('add_product')}
    </button>
   ) : (
    <button
     type="button"
     onClick={() => router.replace('/admin/products')}
     className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1 rounded-md border border-slate-200 bg-white px-2 text-[11px] font-medium text-slate-700 hover:bg-slate-50 sm:min-h-8 sm:gap-1.5 sm:px-3 sm:text-xs"
    >
     <ArrowLeft size={14} />
     <span className="sm:hidden">{km ? 'ត្រឡប់' : 'Back'}</span>
     <span className="hidden sm:inline">{km ? 'ត្រឡប់ទៅទំនិញ' : 'Back to products'}</span>
    </button>
   )}
   </div>

  {formMode === 'list' && deleteError && (
   <div role="alert" className="flex items-start justify-between gap-3 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/40 dark:bg-red-950/40 dark:text-red-300">
    <span>{deleteError}</span>
    <button
     type="button"
     onClick={() => setDeleteError('')}
     className="shrink-0 text-xs font-semibold underline underline-offset-2"
    >
     {km ? 'បិទ' : 'Dismiss'}
    </button>
   </div>
  )}
  {formMode === 'list' && storeId && user?.token && <ProductTools km={km} token={user.token}
    selected={products.filter(p=>checked.includes(p._id)).map(p=>p._id)}
    onSaved={()=>{setChecked([]);fetchProducts(storeId,currentPage)}}/>}
  {formMode !== 'list' && (loadingProduct || (formMode === 'edit' && !storeId)) ? (
   <div role="status" className="flex min-h-40 items-center justify-center rounded-md border border-slate-200 bg-white text-sm text-slate-500">
    {km ? 'កំពុងផ្ទុកទំនិញ…' : 'Loading product…'}
   </div>
  ) : null}
  {formMode !== 'list' && productLoadError && (
   <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
    <p>{productLoadError}</p>
   </div>
  )}
  {formMode !== 'list' && !loadingProduct && !productLoadError && (formMode !== 'edit' || editingProduct) && (
  <form ref={productForm} tabIndex={-1} onSubmit={handleCreateOrUpdateProduct} className="min-w-0 rounded-md border border-slate-200/80 bg-white p-3 dark:border-white/10 dark:bg-[#121212] sm:p-5 space-y-4">
   <div className="grid min-w-0 grid-cols-1 gap-3 sm:gap-4 md:grid-cols-2">
   <div className="min-w-0">
    <div className="flex justify-between items-center mb-1">
    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">{t('product_title')} (EN)</label>
    </div>
    <input type="text" required {...titles.en.input} className="w-full min-w-0 rounded-xl border border-gray-300 bg-white px-3 py-2.5 transition-colors focus:border-[#F97316] focus:ring-2 focus:ring-[#F97316] dark:border-gray-700 dark:bg-gray-900 sm:px-4" />
   </div>
   <div className="min-w-0">
    <div className="flex justify-between items-center mb-1">
    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">{t('product_title')} (KM)</label>
    </div>
    <input type="text" {...titles.km.input} className="w-full min-w-0 rounded-xl border border-gray-300 bg-white px-3 py-2.5 transition-colors focus:border-[#F97316] focus:ring-2 focus:ring-[#F97316] dark:border-gray-700 dark:bg-gray-900 sm:px-4" />
   </div>
   <div className="min-w-0">
    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('price')}</label>
    <input type="number" step="0.01" required value={price} onChange={e => setPrice(e.target.value)} className="w-full min-w-0 rounded-xl border border-gray-300 bg-white px-3 py-2.5 transition-colors focus:border-[#F97316] focus:ring-2 focus:ring-[#F97316] dark:border-gray-700 dark:bg-gray-900 sm:px-4" />
   </div>
   <div className="min-w-0">
    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('discount_percentage')}</label>
    <input type="number" min="0" max="100" step="0.1" value={discountPercentage} onChange={e => setDiscountPercentage(e.target.value)} className="w-full min-w-0 rounded-xl border border-gray-300 bg-white px-3 py-2.5 transition-colors focus:border-[#F97316] focus:ring-2 focus:ring-[#F97316] dark:border-gray-700 dark:bg-gray-900 sm:px-4" />
    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{locale === 'km' ? 'កំណត់ ០ ដើម្បីបិទការបញ្ចុះតម្លៃ។' : 'Set to 0 to remove the discount.'}</p>
   </div>
   <div className="min-w-0">
    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('stock')}</label>
    <input type="number" inputMode="numeric" min="0" required value={stock} onChange={e => setStock(e.target.value)} className="w-full min-w-0 rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-base sm:text-sm transition-colors focus:border-[#F97316] focus:ring-2 focus:ring-[#F97316] dark:border-gray-700 dark:bg-gray-900 sm:px-4" />
   </div>
   <div className="min-w-0">
    <label htmlFor="product-sku" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{km ? 'កូដទំនិញ (SKU)' : 'SKU'}</label>
    <output id="product-sku" className="flex min-h-10 min-w-0 items-center gap-2 rounded-md bg-gray-50 px-3 py-2 text-sm text-gray-600 dark:bg-gray-900 dark:text-gray-300 sm:px-4">
     <LockKeyhole size={15} aria-hidden="true" className="shrink-0" />
     <span className="break-all">{editingProduct
      ? editingProduct.sku || '—'
      : km ? 'បង្កើតដោយស្វ័យប្រវត្តិពេលរក្សាទុក' : 'Assigned automatically when saved'}</span>
    </output>
   </div>
   <div className="min-w-0">
    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('custom_category')}</label>
    <select value={categoryId} onChange={e => setCategoryId(e.target.value)} className="w-full min-w-0 rounded-xl border border-gray-300 bg-white px-3 py-2.5 transition-colors focus:border-[#F97316] focus:ring-2 focus:ring-[#F97316] dark:border-gray-700 dark:bg-gray-900 sm:px-4">
    <option value="">{t('no_category')}</option>
    {categories.map(cat => (
     <option key={cat._id} value={cat._id}>{getCategoryName(cat)}</option>
    ))}
    </select>
   </div>
   <div className="min-w-0">
    <label className="block text-sm font-medium mb-2">{t('image_upload')} ({km ? 'រូបភាពចម្បង' : 'Main'})
     <input type="file" accept="image/jpeg,image/png,image/webp" disabled={savingProduct} onChange={e => uploadPhotos(e, false)} className="mt-2 block w-full text-xs file:mr-3 file:border-0 file:bg-red-50 file:px-3 file:py-2 file:text-red-700" />
    </label>
    {previewCover && <div className="relative aspect-square w-32 max-w-full rounded-md bg-gray-100 dark:bg-gray-800 sm:w-40">
     <img src={getOptimizedImageUrl(previewCover, 600)} alt={km ? 'រូបភាពចម្បង' : 'Main preview'} className="w-full h-full object-contain" />
     <button type="button" disabled={savingProduct} aria-label={km ? 'លុបរូបភាពចម្បង' : 'Remove main image'} onClick={removePendingCover} className="absolute right-1 top-1 grid size-9 place-items-center rounded-md bg-black/70 text-white">✕</button>
    </div>}
   </div>
   <div className="min-w-0">
    <label className="block text-sm font-medium mb-2">{t('gallery_images')} ({previewGallery.length}/3)
     <input type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={e => uploadPhotos(e, true)} disabled={savingProduct || previewGallery.length >= 3} className="mt-2 block w-full text-xs file:mr-3 file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:text-blue-700 disabled:opacity-50" />
    </label>
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
     {previewGallery.map((img, i) => (
      <div key={img + i} className="relative aspect-square bg-gray-100 dark:bg-gray-800">
       <img src={getOptimizedImageUrl(img, 150)} alt={(km ? 'រូបភាព ' : 'Gallery preview ') + (i + 1)} className="w-full h-full object-contain" />
       <button type="button" disabled={savingProduct} aria-label={(km ? 'លុបរូបភាព ' : 'Remove image ') + (i + 1)} onClick={() => removeGalleryPreview(i)} className="absolute right-1 top-1 grid size-9 place-items-center rounded-md bg-black/70 text-white">✕</button>
      </div>
     ))}
    </div>
    {!previewCover && previewGallery.length > 0 && <p className="mt-2 text-xs">{km ? 'រូបភាពទីមួយនឹងក្លាយជារូបភាពចម្បង' : 'The first gallery photo will be the main image.'}</p>}
   </div>
   {(pendingCover || pendingGallery) && <p role="status" className="md:col-span-2 text-sm">{km ? 'រូបភាពមើលជាមុន—នឹងបង្ហោះពេលចុចរក្សាទុក' : 'Image preview — uploads when you save the product.'}</p>}
   {uploadError && <p role="alert" className="md:col-span-2 text-red-600 text-sm">{uploadError}</p>}
   <div className="col-span-1 min-w-0 md:col-span-2">
    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">{t('flags')}</label>
    <div className="flex flex-wrap gap-6">
    <label className="flex items-center gap-3 cursor-pointer">
     <input type="checkbox" checked={isBestSeller} onChange={(e) => setIsBestSeller(e.target.checked)} className="w-4 h-4 rounded-xl border-gray-300 text-[#F97316] focus:ring-[#F97316]" />
     <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{t('best_seller')}</span>
    </label>
    </div>
   </div>

   <div className="col-span-1 min-w-0 md:col-span-2">
    <div className="flex justify-between items-center mb-1">
    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">{t('description')} (EN)</label>
    </div>
    <textarea rows={3} {...descriptions.en.input} className="w-full px-4 py-2 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-xl focus:ring-2 focus:ring-[#F97316] focus:border-[#F97316] transition-colors"></textarea>
   </div>
   <div className="col-span-1 md:col-span-2">
    <div className="flex justify-between items-center mb-1">
    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">{t('description')} (KM)</label>
    </div>
    <textarea rows={3} {...descriptions.km.input} className="w-full px-4 py-2 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-xl focus:ring-2 focus:ring-[#F97316] focus:border-[#F97316] transition-colors"></textarea>
   </div>

   <div className="col-span-1 min-w-0 border-t border-none border-none mt-2 pt-4 sm:pt-6 md:col-span-2">
    <div className="flex justify-between items-center mb-4">
    <label className="block text-sm font-semibold text-gray-900 dark:text-white">{t('variants_optional')}</label>
    <button type="button" onClick={() => setVariants([...variants, { name: '', options: '' }])} className="min-h-10 rounded-md px-2 text-sm font-medium text-[#F97316] hover:text-[#EA580C]">
     {t('add_variant')}
    </button>
    </div>
    
    {storeId && user && <VariantPresets km={locale === "km"} storeId={storeId} token={user.token} presets={presets} setPresets={setPresets} rows={variants} apply={setVariants} />}
    {predefinedVariants.length > 0 && (
    <div className="flex flex-wrap items-center gap-5 mb-5">
     {predefinedVariants.map((pv, idx) => {
     const isChecked = variants.some(v => v.name.toLowerCase() === pv.name.toLowerCase());
     return (
      <label key={idx} className="flex items-center gap-2 cursor-pointer">
      <input
       type="checkbox"
       checked={isChecked}
       onChange={(e) => {
       if (e.target.checked) {
        setVariants([...variants, { name: pv.name, options: pv.options.join(', ') }]);
       } else {
        setVariants(variants.filter(v => v.name.toLowerCase() !== pv.name.toLowerCase()));
       }
       }}
       className="w-4 h-4 rounded-xl border-gray-300 text-[#F97316] focus:ring-[#F97316]"
      />
      <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{pv.name}</span>
      </label>
     );
     })}
    </div>
    )}

    <div className="space-y-4">
    {variants.map((variant, index) => {
     const predefinedMatch = predefinedVariants.find(pv => pv.name.toLowerCase() === variant.name.toLowerCase());
     const currentOptionsList = variant.options.split(',').map(s => s.trim()).filter(Boolean);

     return (
     <div key={index} className="flex min-w-0 flex-col gap-3 rounded-xl border border-none bg-gray-50 p-3 dark:border-gray-700 dark:bg-gray-800/50 sm:p-4">
      <div className="grid min-w-0 items-end gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto]">
      <div className="min-w-0">
       <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">{t('variant_name')}</label>
       <input type="text" value={variant.name} onChange={e => { const newV = [...variants]; newV[index].name = e.target.value; setVariants(newV); }} className="w-full px-3 py-2 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-xl focus:ring-2 focus:ring-[#F97316] text-sm" />
      </div>
      <div className="min-w-0 flex-[2]">
       <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">{t('variant_options')}</label>
       <input type="text" value={variant.options} onChange={e => { const newV = [...variants]; newV[index].options = e.target.value; setVariants(newV); }} placeholder="e.g. S, M, L or custom" className="w-full px-3 py-2 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-xl focus:ring-2 focus:ring-[#F97316] text-sm" />
      </div>
      <button type="button" aria-label={(km ? 'លុប ' : 'Remove ') + (variant.name || t('variant_name'))} onClick={() => { const newV = variants.filter((_, i) => i !== index); setVariants(newV); }} className="grid min-h-10 min-w-10 shrink-0 place-items-center justify-self-end rounded-md p-2 text-gray-600 hover:text-red-500 dark:text-gray-400 sm:justify-self-start">
       ✕
      </button>
      </div>

      {(predefinedMatch || currentOptionsList.length > 0) && (
      <div className="flex flex-wrap gap-3 pl-1 pt-1 border-t border-none dark:border-gray-700">
       <span className="text-[11px] uppercase font-bold text-gray-600 dark:text-gray-400 mt-0.5">{locale === 'km' ? 'ជ្រើសរើសជម្រើស' : 'Choose options'}</span>
       {Array.from(new Set([
       ...(predefinedMatch ? predefinedMatch.options.map(o => o.trim()) : []),
       ...currentOptionsList
       ])).map((opt, optIdx) => {
       if (!opt) return null;
       const isOptChecked = currentOptionsList.some(o => o.toLowerCase() === opt.toLowerCase());
       return (
        <label key={optIdx} className="flex items-center gap-1.5 cursor-pointer">
        <input
         type="checkbox"
         checked={isOptChecked}
         onChange={(e) => {
         let newOptionsList = [...currentOptionsList];
         if (e.target.checked) {
          if (!isOptChecked) newOptionsList.push(opt);
         } else {
          newOptionsList = newOptionsList.filter(o => o.toLowerCase() !== opt.toLowerCase());
         }
         const newV = [...variants];
         newV[index].options = newOptionsList.join(', ');
         setVariants(newV);
         }}
         className="w-3.5 h-3.5 rounded-xl border-gray-300 text-[#F97316] focus:ring-[#F97316]"
        />
        <span className="text-xs font-medium text-gray-600 dark:text-gray-400">{opt}</span>
        </label>
       );
       })}
      </div>
      )}
     </div>
     );
    })}
    {variants.length === 0 && (
     <p className="text-sm text-gray-600 dark:text-gray-400 italic">{t('no_variants')}</p>
    )}
    </div>
   </div>
   </div>
   {(titles.error || descriptions.error) && <p role="alert" className="text-sm text-red-600">{titles.error || descriptions.error}</p>}
   <button type="submit" disabled={!!(savingProduct || titles.busy || descriptions.busy)} className="min-h-11 w-full rounded-md bg-[#F97316] px-4 py-2.5 font-bold text-white shadow-md shadow-orange-500/20 transition-all hover:bg-orange-600 disabled:opacity-50 sm:w-auto sm:px-6">
   {savingProduct ? (km ? 'កំពុងរក្សាទុក…' : 'Saving…') : t('save_product')}
   </button>
  </form>
  )}

  {formMode === 'list' && <>
  {/* Search and Category Filter Bar */}
  <AdminDataToolbar
   search={{
    value: searchQuery,
    onChange: value => { setSearchQuery(value); setCurrentPage(1); },
    placeholder: locale === 'km' ? 'ស្វែងរកផលិតផល...' : 'Search products by name...',
    ariaLabel: locale === 'km' ? 'ស្វែងរកផលិតផល' : 'Search products',
   }}
   actions={
    <>
     {storeId && <AdminToolbarIconButton
      label={locale === 'km' ? 'ផ្ទុកឡើងវិញ' : 'Refresh'}
      loading={refreshing}
      onClick={() => {
       setRefreshing(true);
       void fetchProducts(storeId, currentPage, searchQuery, filterCategoryId).finally(() => setRefreshing(false));
      }}
     >
      <RefreshCw size={14} />
     </AdminToolbarIconButton>}
     <AdminToolbarIconButton label={locale === 'km' ? 'នាំចេញ CSV' : 'Export CSV'} onClick={exportProducts} disabled={!products.length}>
      <Download size={14} />
     </AdminToolbarIconButton>
    </>
   }
  >
   <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
    {locale === 'km' ? 'ប្រភេទ' : 'Category'}
    <select
     value={filterCategoryId}
     onChange={event => { setFilterCategoryId(event.target.value); setCurrentPage(1); }}
     className="h-8 max-w-48 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-700"
    >
     <option value="">{locale === 'km' ? 'ទាំងអស់' : 'All categories'}</option>
     {categories.map(category => <option key={category._id} value={category._id}>{getCategoryName(category)}</option>)}
    </select>
   </label>
  </AdminDataToolbar>

  <div className="bg-white dark:bg-[#121212] dark:border dark:border-white/10 rounded-xl shadow-sm dark:shadow-none dark:shadow-none border-none overflow-hidden">
  <div className="overflow-x-auto">
  <table className="min-w-full">
   <thead>
   <tr className="border-b border-none border-none bg-gray-50/50 dark:bg-[#080808]">
    <th className="px-6 py-4 text-left text-[11px] font-bold text-gray-600 dark:text-gray-400 uppercase tracking-widest">{t('product')}</th>
    <th className="px-6 py-4 text-left text-[11px] font-bold text-gray-600 dark:text-gray-400 uppercase tracking-widest">{t('custom_category')}</th>
    <th className="px-6 py-4 text-left text-[11px] font-bold text-gray-600 dark:text-gray-400 uppercase tracking-widest">{t('price')}</th>
    <th className="px-6 py-4 text-left text-[11px] font-bold text-gray-600 dark:text-gray-400 uppercase tracking-widest">{t('stock')}</th>
    <th className="px-6 py-4 text-left text-[11px] font-bold text-gray-600 dark:text-gray-400 uppercase tracking-widest">{locale === 'km' ? 'លក់ដាច់បំផុត' : 'Best Seller'}</th>
    <th className="px-6 py-4 text-right text-[11px] font-bold text-gray-600 dark:text-gray-400 uppercase tracking-widest">{t('actions')}</th>
   </tr>
   </thead>
   <tbody className="divide-y divide-gray-50 dark:divide-white/10/50">
   {products.map((product) => {
    const productCategoryObj = categories.find(c => c._id === (typeof product.category === 'object' ? product.category?._id : product.category));
    return (
    <tr key={product._id} className="hover:bg-gray-50/70 dark:hover:bg-gray-800/30 transition-colors duration-150 group">
    <td className="px-6 py-4 max-w-[220px] sm:max-w-[280px] lg:max-w-[320px]">
     <div className="flex items-center gap-3 min-w-0">
     <input type="checkbox" aria-label={product.title} className="h-4 w-4 shrink-0 accent-[#F97316]" checked={checked.includes(product._id)}
       onChange={()=>setChecked(ids=>ids.includes(product._id)?ids.filter(id=>id!==product._id):[...ids,product._id])}/>
     <div className="flex-shrink-0 h-11 w-11 rounded-xl overflow-hidden border border-none dark:border-gray-700 shadow-sm dark:shadow-none">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="h-full w-full object-cover" src={getOptimizedImageUrl(product.imageUrl, 150)} alt="" loading="lazy" />
     </div>
     <div className="min-w-0 flex-1 font-semibold text-sm text-gray-900 dark:text-white">
      <div
       className="truncate"
       title={locale === 'km' && product.titleKm ? product.titleKm : product.title}
      >
       {locale === 'km' && product.titleKm ? product.titleKm : product.title}
      </div>
      {product.sku && <div className="text-[11px] font-mono text-gray-400 truncate">SKU: {product.sku}</div>}
     </div>
     </div>
    </td>
    <td className="px-6 py-4 whitespace-nowrap">
     {productCategoryObj ? (
     <span className="inline-flex items-center px-2.5 py-1 rounded-xl text-[11px] font-bold bg-gray-100 text-gray-600 dark:text-gray-400 dark:bg-gray-800">
      {getCategoryName(productCategoryObj)}
     </span>
     ) : (
     <span className="text-gray-300 text-xs">—</span>
     )}
    </td>
    <td className="px-6 py-4 whitespace-nowrap">
     <div className="flex flex-col items-start">
      {Number(product.discountPercentage) > 0 && (
       <span className="text-xs text-gray-500 dark:text-gray-400 line-through">${product.price.toFixed(2)}</span>
      )}
      <span className="text-sm font-black text-gray-900 dark:text-white">${getDiscountedPrice(product.price, product.discountPercentage).toFixed(2)}</span>
      {Number(product.discountPercentage) > 0 && (
       <span className="text-[10px] font-bold text-red-600 dark:text-red-400">{t('discount_off', { percent: Number(product.discountPercentage) })}</span>
      )}
     </div>
    </td>
    <td className="px-6 py-4 whitespace-nowrap">
     <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-bold ${ product.stock > 10 ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400' : product.stock > 0 ? 'bg-amber-50 text-amber-700 dark:bg-amber-900/20 dark:text-amber-400' : 'bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-400' }`}>
     <span className={`w-1.5 h-1.5 rounded-xl inline-block ${product.stock > 10 ? 'bg-emerald-500' : product.stock > 0 ? 'bg-amber-400' : 'bg-red-500'}`} />
     {product.stock}
     </span>
    </td>
    <td className="px-6 py-4 whitespace-nowrap">
     <button
     onClick={() => handleToggleFlag(product._id, 'isBestSeller', product.isBestSeller || false)}
     className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors ${ product.isBestSeller ? 'bg-yellow-100 dark:bg-yellow-900/20 text-yellow-700 dark:text-yellow-400 border border-yellow-200 dark:border-yellow-800' : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 border-none' }`}
     >
     {product.isBestSeller ? (locale === 'km' ? 'បាទ/ចាស' : 'Yes') : (locale === 'km' ? 'ទេ' : 'No')}
     </button>
    </td>
    <td className="px-6 py-4 whitespace-nowrap text-right">
     <div className="flex items-center justify-end gap-2">
     <button onClick={() => handleEdit(product)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-colors">{t('edit')}</button>
     <button
      onClick={() => handleDelete(product._id)}
      disabled={deletingId === product._id}
      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 disabled:opacity-50 transition-colors"
     >
      {deletingId === product._id ? (km ? 'កំពុងលុប...' : 'Deleting...') : t('delete')}
     </button>
     </div>
    </td>
    </tr>
   );
   })}
   {products.length === 0 && (
    <tr>
    <td colSpan={6} className="px-6 py-8 text-center text-sm text-gray-600 dark:text-gray-400">
     {t('no_products')}
    </td>
    </tr>
   )}
   </tbody>
  </table>
  </div>
  {totalPages > 1 && (
   <div className="px-6 py-4 border-t border-none border-none flex items-center justify-between bg-gray-50 dark:bg-[#121212] dark:border dark:border-white/10">
   <button
    onClick={() => {
    const newPage = Math.max(1, currentPage - 1);
    setCurrentPage(newPage);
    }}
    disabled={currentPage === 1}
    className="px-4 py-2 border border-gray-300 dark:border-gray-700 rounded-xl text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 transition-colors"
   >
    {t('previous')}
   </button>
   <span className="text-sm text-gray-600 dark:text-gray-400">
    {t('page')} <span className="font-semibold text-gray-900 dark:text-white">{currentPage}</span> {t('of')} <span className="font-semibold text-gray-900 dark:text-white">{totalPages}</span>
   </span>
   <button
    onClick={() => {
    const newPage = Math.min(totalPages, currentPage + 1);
    setCurrentPage(newPage);
    }}
    disabled={currentPage === totalPages}
    className="px-4 py-2 border border-gray-300 dark:border-gray-700 rounded-xl text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 transition-colors"
   >
    {t('next')}
   </button>
   </div>
  )}
  </div>
  </>}
 </div>
 );
}
