'use client';

import { AdminPageTitle } from '@/components/dashboard/AdminPageTitle';
import { AdminDataToolbar, AdminToolbarIconButton } from '@/components/dashboard/AdminDataToolbar';
import { getOptimizedImageUrl } from '@/lib/optimizedImageUrl';
import { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams } from 'next/navigation';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { AlertCircle, CheckCircle2, XCircle, PackageX, Package, Layers, Plus, Minus, RefreshCw, Download } from 'lucide-react';
import { useDebounce } from '@/hooks/useDebounce';
import { loadAdminCatalog } from '@/lib/adminCatalog';
import { getMyStore, getCachedAdminData, setCachedAdminData } from '@/lib/cache/adminCache';

interface Product {
  _id: string;
  title: string;
  titleKm?: string;
  sku?: string;
  barcode?: string;
  stock: number;
  imageUrl: string;
  price: number;
}

export default function InventoryPage() {
  const user = useAuthStore((state) => state.user);
  const params = useParams();
  const isKm = params?.locale === 'km';
  const cacheKey = user?._id ? `inventory:${user._id}` : '';
  const initialCached = cacheKey ? getCachedAdminData<Product[]>(cacheKey) : null;
  const [products, setProducts] = useState<Product[]>(initialCached || []);
  const [draftStocks, setDraftStocks] = useState<Record<string, string>>(() => {
    if (!initialCached) return {};
    const map: Record<string, string> = {};
    initialCached.forEach((p) => { map[p._id] = String(p.stock ?? 0); });
    return map;
  });
  const [loading, setLoading] = useState(!initialCached);
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'low' | 'out'>('all');
  const [visibleProductCount, setVisibleProductCount] = useState(50);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState<Set<string>>(new Set());
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const debouncedSearch = useDebounce(searchQuery, 300);

  const syncDrafts = (list: Product[]) => {
    const next: Record<string, string> = {};
    list.forEach((p) => {
      next[p._id] = String(p.stock ?? 0);
    });
    setDraftStocks(next);
  };

  const fetchProducts = useCallback(async () => {
    if (!user?._id || !user?.token) return;
    try {
      const myStore = await getMyStore(user.token, user._id);

      if (myStore?._id) {
        const list = await loadAdminCatalog<Product>(myStore._id);
        setProducts(list);
        syncDrafts(list);
        if (cacheKey) setCachedAdminData(cacheKey, list);
      }
    } catch (err) {
      setErrorMsg(isKm ? 'មិនអាចផ្ទុកទំនិញបានទេ' : 'Could not load inventory. Please refresh.');
      console.error('Failed to fetch products for inventory:', err);
    } finally {
      setLoading(false);
    }
  }, [user, cacheKey, isKm]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const handleStockChange = async (productId: string, rawNewStock: number) => {
    if (!user?.token || saving.has(productId)) return;
    const newStock = Math.max(0, Math.floor(rawNewStock));
    const currentProduct = products.find((p) => p._id === productId);
    if (!currentProduct) return;
    if (currentProduct && currentProduct.stock === newStock) {
      setDraftStocks((prev) => ({ ...prev, [productId]: String(newStock) }));
      return;
    }

    const restoreStock = () => {
      const stock = currentProduct?.stock ?? 0;
      setProducts(prev => prev.map(p => p._id === productId ? { ...p, stock } : p));
      setDraftStocks(prev => ({ ...prev, [productId]: String(stock) }));
    };
    setErrorMsg(null);
    setProducts((prev) => prev.map((p) => (p._id === productId ? { ...p, stock: newStock } : p)));
    setDraftStocks((prev) => ({ ...prev, [productId]: String(newStock) }));
    setSaving(prev => new Set(prev).add(productId));

    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/products/${productId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${user.token}`
        },
        body: JSON.stringify({ stock: newStock, expectedStock: currentProduct.stock })
      });

      if (res.ok) {
        window.dispatchEvent(new Event('stockAdjusted'));
      }
      if (res.ok && cacheKey) {
        const cached = getCachedAdminData<Product[]>(cacheKey);
        if (cached) setCachedAdminData(cacheKey, cached.map(p => p._id === productId ? { ...p, stock: newStock } : p));
      }
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        setErrorMsg(errData.message || (isKm ? 'បរាជ័យក្នុងការធ្វើបច្ចុប្បន្នភាពស្តុក' : 'Failed to update stock'));
        restoreStock();
        if (res.status === 409) await fetchProducts();
      }
    } catch (error) {
      console.error(error);
      setErrorMsg(isKm ? 'មិនអាចភ្ជាប់ទៅម៉ាស៊ីនមេបានទេ' : 'Network error updating stock');
      restoreStock();
    } finally {
      setSaving(prev => { const next = new Set(prev); next.delete(productId); return next; });
    }
  };

  const getStockStatus = (stock: number) => {
    if (stock <= 0) {
      return {
        label: isKm ? 'អស់ពីស្តុក' : 'Out of Stock',
        color: 'text-red-600 bg-red-50 dark:text-red-400 dark:bg-red-500/10',
        icon: <XCircle size={14} />
      };
    }
    if (stock <= 5) {
      return {
        label: isKm ? 'ស្តុកជិតអស់' : 'Low Stock',
        color: 'text-[#F97316] bg-[#F97316]/10 dark:text-[#F97316] dark:bg-[#F97316]/10',
        icon: <AlertCircle size={14} />
      };
    }
    return {
      label: isKm ? 'មានក្នុងស្តុក' : 'In Stock',
      color: 'text-emerald-600 bg-emerald-50 dark:text-emerald-400 dark:bg-emerald-500/10',
      icon: <CheckCircle2 size={14} />
    };
  };

  const stats = useMemo(() => {
    const totalProducts = products.length;
    const totalUnits = products.reduce((sum, p) => sum + Math.max(0, p.stock || 0), 0);
    const lowStock = products.filter((p) => p.stock > 0 && p.stock <= 5).length;
    const outOfStock = products.filter((p) => p.stock <= 0).length;
    return { totalProducts, totalUnits, lowStock, outOfStock };
  }, [products]);

  const filteredProducts = useMemo(() => {
    const query = debouncedSearch.trim().toLowerCase();
    return products.filter((p) => {
      const matchesSearch =
        !query ||
        p.title.toLowerCase().includes(query) ||
        (p.titleKm && p.titleKm.toLowerCase().includes(query)) ||
        (p.sku && p.sku.toLowerCase().includes(query)) ||
        (p.barcode && p.barcode.toLowerCase().includes(query));

      let matchesFilter = true;
      if (filter === 'low') matchesFilter = p.stock > 0 && p.stock <= 5;
      if (filter === 'out') matchesFilter = p.stock <= 0;

      return matchesSearch && matchesFilter;
    });
  }, [products, debouncedSearch, filter]);
  const visibleProducts = filteredProducts.slice(0, visibleProductCount);

  const exportInventory = () => {
    const cell = (value: string | number) => {
      const text = String(value);
      return `"${(/^\s*[=+@-]/.test(text) ? "'" : '') + text.replaceAll('"', '""')}"`;
    };
    const rows = [
      ['Product', 'SKU', 'Barcode', 'Available stock'],
      ...filteredProducts.map(product => [
        product.title,
        product.sku || '',
        product.barcode || '',
        product.stock,
      ]),
    ];
    const csv = rows.map(row => row.map(cell).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'inventory.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  useEffect(() => {
    setVisibleProductCount(50);
  }, [debouncedSearch, filter]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-start">
        <div>
          <AdminPageTitle>{isKm ? 'ការគ្រប់គ្រងស្តុក' : 'Inventory Management'}</AdminPageTitle>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {isKm
              ? 'តាមដាន និងធ្វើបច្ចុប្បន្នភាពចំនួនស្តុកទំនិញរបស់អ្នក។ ស្តុកនឹងកាត់ដោយស្វ័យប្រវត្តិពេលអតិថិជនទូទាត់ប្រាក់រួច។'
              : 'Track and restock your products. Stock deducts automatically when orders are paid and restores on cancellation.'}
          </p>
        </div>
      </div>
      {errorMsg && (
        <div className="bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 text-red-700 dark:text-red-400 px-4 py-3 rounded-xl text-sm flex items-center justify-between">
          <span>{errorMsg}</span>
          <button onClick={() => setErrorMsg(null)} className="text-xs font-semibold underline">
            {isKm ? 'បិទ' : 'Dismiss'}
          </button>
        </div>
      )}

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <button
          type="button"
          onClick={() => setFilter('all')}
          className={`text-left bg-white dark:bg-[#111111] p-6 rounded-xl border transition-shadow shadow-sm dark:shadow-none hover:shadow-lg ${
            filter === 'all' ? 'border-[#F97316]' : 'border-gray-200/80 dark:border-white/10'
          }`}
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-1">
                {isKm ? 'ផលិតផលសរុប' : 'Total Products'}
              </p>
              <h3 className="text-3xl font-extrabold text-gray-900 dark:text-white tracking-tight">{stats.totalProducts}</h3>
            </div>
            <div className="p-3 rounded-xl bg-[#F97316]/10 dark:bg-[#F97316]/10 text-[#F97316]">
              <Package size={22} />
            </div>
          </div>
        </button>

        <div className="bg-white dark:bg-[#111111] p-6 rounded-xl border border-gray-200/80 dark:border-white/10 shadow-sm dark:shadow-none">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-1">
                {isKm ? 'ស្តុកសរុបទាំងអស់' : 'Total Units'}
              </p>
              <h3 className="text-3xl font-extrabold text-emerald-600 dark:text-emerald-400 tracking-tight">{stats.totalUnits}</h3>
            </div>
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <Layers size={22} />
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setFilter('low')}
          className={`text-left bg-white dark:bg-[#111111] p-6 rounded-xl border transition-shadow shadow-sm dark:shadow-none hover:shadow-lg ${
            filter === 'low' ? 'border-[#F97316]' : 'border-gray-200/80 dark:border-white/10'
          }`}
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-1">
                {isKm ? 'ស្តុកជិតអស់ (≤ 5)' : 'Low Stock (≤ 5)'}
              </p>
              <h3 className="text-3xl font-extrabold text-[#F97316] tracking-tight">{stats.lowStock}</h3>
            </div>
            <div className="p-3 rounded-xl bg-[#F97316]/10 dark:bg-[#F97316]/10 text-[#F97316]">
              <AlertCircle size={22} />
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setFilter('out')}
          className={`text-left bg-white dark:bg-[#111111] p-6 rounded-xl border transition-shadow shadow-sm dark:shadow-none hover:shadow-lg ${
            filter === 'out' ? 'border-red-500' : 'border-gray-200/80 dark:border-white/10'
          }`}
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-1">
                {isKm ? 'អស់ពីស្តុក' : 'Out of Stock'}
              </p>
              <h3 className="text-3xl font-extrabold text-red-600 dark:text-red-400 tracking-tight">{stats.outOfStock}</h3>
            </div>
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400">
              <XCircle size={22} />
            </div>
          </div>
        </button>
      </div>

      {/* Controls */}
      <AdminDataToolbar
        search={{
          value: searchQuery,
          onChange: setSearchQuery,
          placeholder: isKm ? 'ស្វែងរកតាមឈ្មោះ SKU ឬ Barcode...' : 'Search by name, SKU, or barcode...',
          ariaLabel: isKm ? 'ស្វែងរកស្តុក' : 'Search inventory',
        }}
        actions={
          <>
            <AdminToolbarIconButton
              label={isKm ? 'ផ្ទុកឡើងវិញ' : 'Refresh'}
              loading={refreshing}
              onClick={() => {
                setRefreshing(true);
                void fetchProducts().finally(() => setRefreshing(false));
              }}
            >
              <RefreshCw size={14} />
            </AdminToolbarIconButton>
            <AdminToolbarIconButton label={isKm ? 'នាំចេញ CSV' : 'Export CSV'} onClick={exportInventory} disabled={!filteredProducts.length}>
              <Download size={14} />
            </AdminToolbarIconButton>
          </>
        }
      >
        <div className="flex flex-nowrap overflow-x-auto rounded-md bg-slate-50 p-1">
          <button
            onClick={() => setFilter('all')}
            className={`shrink-0 whitespace-nowrap rounded-md px-2 sm:px-3 py-1.5 text-xs font-medium transition-colors ${filter === 'all' ? 'bg-orange-50 text-[#F97316]' : 'text-slate-600 hover:text-slate-900'}`}
          >
            {isKm ? 'ទំនិញទាំងអស់' : 'All Items'}
          </button>
          <button
            onClick={() => setFilter('low')}
            className={`shrink-0 whitespace-nowrap rounded-md px-2 sm:px-3 py-1.5 text-xs font-medium transition-colors ${filter === 'low' ? 'bg-orange-50 text-[#F97316]' : 'text-[#F97316] hover:text-[#EA580C]'}`}
          >
            {isKm ? 'ស្តុកជិតអស់' : 'Low Stock'}
          </button>
          <button
            onClick={() => setFilter('out')}
            className={`shrink-0 whitespace-nowrap rounded-md px-2 sm:px-3 py-1.5 text-xs font-medium transition-colors ${filter === 'out' ? 'bg-orange-50 text-[#F97316]' : 'text-red-500 hover:text-red-600'}`}
          >
            {isKm ? 'អស់ពីស្តុក' : 'Out of Stock'}
          </button>
        </div>

      </AdminDataToolbar>

      {/* Data Table */}
      <div className="bg-white dark:bg-[#121212] rounded-xl border border-gray-200/80 dark:border-white/10 shadow-sm dark:shadow-none overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-100 dark:divide-white/10">
            <thead className="bg-gray-50/50 dark:bg-[#080808]">
              <tr>
                <th className="px-6 py-4 text-left text-[11px] font-bold text-gray-600 dark:text-gray-400 uppercase tracking-widest">{isKm ? 'ផលិតផល' : 'Product'}</th>
                <th className="px-6 py-4 text-left text-[11px] font-bold text-gray-600 dark:text-gray-400 uppercase tracking-widest">{isKm ? 'SKU / បាកូដ' : 'SKU / Barcode'}</th>
                <th className="px-6 py-4 text-left text-[11px] font-bold text-gray-600 dark:text-gray-400 uppercase tracking-widest">{isKm ? 'ស្ថានភាព' : 'Status'}</th>
                <th className="px-6 py-4 text-left text-[11px] font-bold text-gray-600 dark:text-gray-400 uppercase tracking-widest">{isKm ? 'ចំនួនស្តុកមាន' : 'Available Stock'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-white/10">
              {loading ? (
                <tr>
                  <td colSpan={4} className="px-6 py-12 text-center text-sm text-gray-500 dark:text-gray-400">
                    {isKm ? 'កំពុងផ្ទុកទិន្នន័យស្តុក...' : 'Loading inventory data...'}
                  </td>
                </tr>
              ) : filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-6 py-12 text-center">
                    <div className="flex flex-col items-center justify-center text-gray-400">
                      <PackageX size={48} className="mb-4 opacity-20" />
                      <p className="text-sm">{isKm ? 'រកមិនឃើញផលិតផលដែលត្រូវនឹងការស្វែងរករបស់អ្នកទេ។' : 'No products found matching your criteria.'}</p>
                    </div>
                  </td>
                </tr>
              ) : (
                visibleProducts.map((product) => {
                  const status = getStockStatus(product.stock);
                  const isUpdating = saving.has(product._id);
                  const draftVal = draftStocks[product._id] ?? String(product.stock ?? 0);

                  return (
                    <tr key={product._id} className="hover:bg-gray-50/70 dark:hover:bg-gray-800/30 transition-colors group">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <div className="h-11 w-11 flex-shrink-0 rounded-xl bg-gray-100 dark:bg-gray-800 overflow-hidden border border-gray-200/80 dark:border-white/10">
                            {product.imageUrl ? (
                              <img className="h-11 w-11 object-cover" src={getOptimizedImageUrl(product.imageUrl, 150)} alt="" loading="lazy" />
                            ) : (
                              <div className="h-full w-full flex items-center justify-center text-gray-400">
                                <PackageX size={16} />
                              </div>
                            )}
                          </div>
                          <div className="ml-4">
                            <div className="text-sm font-semibold text-gray-900 dark:text-white truncate max-w-[220px]">
                              {isKm && product.titleKm ? product.titleKm : product.title}
                            </div>
                            <div className="text-xs font-bold text-gray-500 dark:text-gray-400">${product.price.toFixed(2)}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-xs text-gray-500 dark:text-gray-400 font-mono">
                        <div>{product.sku || '—'}</div>
                        {product.barcode && <div className="text-[11px] opacity-75">{product.barcode}</div>}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-bold ${status.color}`}>
                          {status.icon}
                          {status.label}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleStockChange(product._id, Math.max(0, (product.stock || 0) - 1))}
                            disabled={isUpdating || (product.stock || 0) <= 0}
                            className="w-8 h-8 flex items-center justify-center rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-[#080808] text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-40"
                            title="-1"
                          >
                            <Minus size={14} />
                          </button>

                          <input
                            type="number"
                            inputMode="numeric"
                            min="0"
                            disabled={isUpdating} value={draftVal}
                            onChange={(e) =>
                              setDraftStocks((prev) => ({ ...prev, [product._id]: e.target.value }))
                            }
                            onBlur={() => {
                              const val = parseInt(draftVal, 10);
                              if (!isNaN(val) && val >= 0) {
                                handleStockChange(product._id, val);
                              } else {
                                setDraftStocks((prev) => ({ ...prev, [product._id]: String(product.stock ?? 0) }));
                              }
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                (e.target as HTMLInputElement).blur();
                              }
                            }}
                            className={`w-20 px-2.5 py-1.5 text-base lg:text-sm text-center font-bold border rounded-xl outline-none transition-all ${
                              isUpdating
                                ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400'
                                : 'border-gray-300 dark:border-gray-700 bg-white dark:bg-[#080808] text-gray-900 dark:text-white focus:border-[#F97316] focus:ring-1 focus:ring-[#F97316]'
                            }`}
                          />

                          <button
                            type="button"
                            disabled={isUpdating}
                            onClick={() => handleStockChange(product._id, (product.stock || 0) + 1)}
                            className="w-8 h-8 flex items-center justify-center rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-[#080808] text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800"
                            title="+1"
                          >
                            <Plus size={14} />
                          </button>

                          <button
                            type="button"
                            disabled={isUpdating}
                            onClick={() => handleStockChange(product._id, (product.stock || 0) + 10)}
                            className="px-2.5 h-8 text-xs font-bold rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-800"
                            title={isKm ? 'បន្ថែម ១០' : 'Restock +10'}
                          >
                            +10
                          </button>

                          {isUpdating && <CheckCircle2 size={16} className="text-emerald-500 ml-1" />}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        {!loading && filteredProducts.length > visibleProductCount && (
          <div className="py-4 flex justify-center border-t border-gray-200/80 dark:border-white/10">
            <button type="button" onClick={() => setVisibleProductCount(count => Math.min(count + 50, filteredProducts.length))} className="px-5 py-2.5 border border-gray-200 dark:border-gray-700 text-sm font-semibold text-gray-800 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-white/5">
              {isKm ? 'មើលបន្ថែម' : 'Load more products'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
