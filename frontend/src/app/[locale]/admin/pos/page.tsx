'use client';

import { getOptimizedImageUrl } from '@/lib/optimizedImageUrl';
import { createPortal } from 'react-dom';
import { useState, useEffect, useRef, useMemo } from 'react';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { useLocale, useTranslations } from 'next-intl';
import Image from 'next/image';
import { QRCodeSVG } from 'qrcode.react';
import { getDiscountedPrice } from '@/lib/productPricing';

interface Product {
 _id: string;
 title: string;
 titleKm?: string;
 price: number;
 discountPercentage?: number;
 stock: number;
 barcode?: string;
 sku?: string;
 imageUrl: string;
 category?: string | { _id: string; name?: string; nameKm?: string };
}

interface CartItem extends Product {
 quantity: number;
}

export default function POSPage() {
 const user = useAuthStore((state) => state.user);
 const locale = useLocale();
 const t = useTranslations('AdminProducts'); // Reusing some translations

 const [products, setProducts] = useState<Product[]>([]);
 const [store, setStore] = useState<any>(null);
 
 const [cart, setCart] = useState<CartItem[]>([]);
 const [searchQuery, setSearchQuery] = useState('');
 const [visibleProductCount, setVisibleProductCount] = useState(24);
 
 // Checkout States
 const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'KHQR'>('CASH');
 const [cashReceived, setCashReceived] = useState<string>('');
 const [isCheckingOut, setIsCheckingOut] = useState(false);
 const [lastOrder, setLastOrder] = useState<any>(null);
 const [qrData, setQrData] = useState<{ qrString?: string; paymentUrl?: string; deepLink?: string; md5: string; orderId: string; totalAmount: number } | null>(null);

 // Barcode scanner buffer
 const barcodeBuffer = useRef('');
 const barcodeTimeout = useRef<NodeJS.Timeout | null>(null);

 useEffect(() => {
 fetchStoreAndProducts();
 }, [user]);

 const fetchStoreAndProducts = async () => {
 try {
  const storeRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/stores`, {
  headers: { Authorization: `Bearer ${user?.token}` }
  });
  const storeData = await storeRes.json();
  const myStore = storeData.find((s: any) => s.ownerId._id === user?._id || s.ownerId === user?._id);
  
  if (myStore) {
  setStore(myStore);
  const prodRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/products/store/${myStore._id}?limit=1000&summary=1`);
  const prodData = await prodRes.json();
  setProducts(prodData.products || []);
  }
 } catch (err) {
  console.error(err);
 }
 };

 // Barcode Scanner Listener
 useEffect(() => {
 const handleKeyDown = (e: KeyboardEvent) => {
  // Ignore if typing in an input
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
  return;
  }

  if (e.key === 'Enter') {
  if (barcodeBuffer.current.length > 0) {
   handleBarcodeScanned(barcodeBuffer.current);
   barcodeBuffer.current = '';
  }
  } else {
  if (e.key.length === 1) { // Only printable characters
   barcodeBuffer.current += e.key;
  }
  
  if (barcodeTimeout.current) clearTimeout(barcodeTimeout.current);
  barcodeTimeout.current = setTimeout(() => {
   barcodeBuffer.current = ''; // Clear buffer if typing is too slow (human)
  }, 50); // Scanners type very fast (<20ms per char)
  }
 };

 window.addEventListener('keydown', handleKeyDown);
 return () => window.removeEventListener('keydown', handleKeyDown);
 }, [products, cart]);

 const handleBarcodeScanned = (code: string) => {
 const product = products.find(p => p.barcode === code);
 if (product) {
  addToCart(product);
 } else {
  alert(`Barcode not found: ${code}`);
 }
 };

 const addToCart = (product: Product) => {
 if ((product.stock ?? 0) <= 0) {
  alert(`"${getProductName(product)}" is out of stock.`);
  return;
 }
 setCart(prev => {
  const existing = prev.find(item => item._id === product._id);
  if (existing) {
  if (existing.quantity >= product.stock) {
   alert(`Only ${product.stock} in stock for "${getProductName(product)}".`);
   return prev;
  }
  return prev.map(item => 
   item._id === product._id 
   ? { ...item, quantity: item.quantity + 1 } 
   : item
  );
  }
  return [...prev, { ...product, price: getDiscountedPrice(product.price, product.discountPercentage), quantity: 1 }];
 });
 };

 const updateQuantity = (id: string, delta: number) => {
 setCart(prev => prev.map(item => {
  if (item._id === id) {
  const newQ = item.quantity + delta;
  if (newQ > item.stock) {
   alert(`Only ${item.stock} in stock for "${getProductName(item)}".`);
   return item;
  }
  return newQ > 0 ? { ...item, quantity: newQ } : item;
  }
  return item;
 }).filter(item => item.quantity > 0));
 };

 const removeFromCart = (id: string) => {
 setCart(prev => prev.filter(item => item._id !== id));
 };

 const filteredProducts = useMemo(() => {
 if (!searchQuery) return products;
 const lowerQ = searchQuery.toLowerCase();
 return products.filter(p => 
  p.title.toLowerCase().includes(lowerQ) || 
  (p.titleKm && p.titleKm.toLowerCase().includes(lowerQ)) ||
  (p.barcode && p.barcode.toLowerCase().includes(lowerQ)) ||
  (p.sku && p.sku.toLowerCase().includes(lowerQ))
 );
 }, [products, searchQuery]);
 const visibleProducts = filteredProducts.slice(0, visibleProductCount);

 useEffect(() => {
  setVisibleProductCount(24);
 }, [searchQuery]);

 const totalAmount = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
 const change = (Number(cashReceived) - totalAmount);

 const handleCheckout = async () => {
 if (cart.length === 0) return;
 if (paymentMethod === 'CASH' && Number(cashReceived) < totalAmount) {
  alert('Cash received is less than total amount!');
  return;
 }

 setIsCheckingOut(true);
 try {
  const payload = {
  storeId: store._id,
  items: cart.map(c => ({
   productId: c._id,
   quantity: c.quantity,
   price: c.price
  })),
  totalAmount,
  orderSource: 'POS',
  paymentMethod,
  cashReceived: paymentMethod === 'CASH' ? Number(cashReceived) : undefined,
  changeGiven: paymentMethod === 'CASH' ? change : undefined,
  guestInfo: { name: 'Walk-in Customer' } // Default POS customer
  };

  const applyCartStockDeduction = (soldItems: CartItem[]) => {
  const soldByProduct = new Map<string, number>();
  soldItems.forEach((item) => {
   soldByProduct.set(item._id, (soldByProduct.get(item._id) || 0) + item.quantity);
  });
  setProducts((prev) =>
   prev.map((p) => {
    const sold = soldByProduct.get(p._id);
    return sold ? { ...p, stock: Math.max(0, (p.stock || 0) - sold) } : p;
   })
  );
  };

  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/orders`, {
  method: 'POST',
  headers: { 
   'Content-Type': 'application/json',
   Authorization: `Bearer ${user?.token}`
  },
  body: JSON.stringify(payload)
  });

  const data = await res.json();
  
  if (res.ok) {
  if (paymentMethod === 'CASH') {
   // Finish and Print Receipt
   const soldItems = [...cart];
   setLastOrder({ ...payload, items: soldItems, orderId: data.orderId, date: new Date() });
   applyCartStockDeduction(soldItems);
   setCart([]);
   setCashReceived('');
   // Trigger print dialog after state updates render the receipt
   setTimeout(() => window.print(), 500); 
  } else {
   // KHQR
   setQrData(data);
   pollPaymentStatus(data.orderId, data.md5);
  }
  } else {
  alert(data.message);
  }
 } catch (err) {
  console.error(err);
 }
 setIsCheckingOut(false);
 };

 const pollIntervalRef = useRef<any>(null);

 const clearPolling = () => {
 if (pollIntervalRef.current) {
  clearInterval(pollIntervalRef.current);
  pollIntervalRef.current = null;
 }
 };

 const pollPaymentStatus = (orderId: string, md5: string) => {
 clearPolling();
 pollIntervalRef.current = setInterval(async () => {
  try {
  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/orders/${orderId}/verify`, {
   method: 'POST',
   headers: { 'Content-Type': 'application/json' },
   body: JSON.stringify({ md5 })
  });
  const data = await res.json();
  if (data.status === 'PAID') {
   clearPolling();
   setQrData(null);
   const soldItems = [...cart];
   setLastOrder({ orderId, items: soldItems, totalAmount, paymentMethod: 'KHQR', date: new Date() });
   setProducts((prev) =>
    prev.map((p) => {
     const sold = soldItems.filter((item) => item._id === p._id).reduce((s, i) => s + i.quantity, 0);
     return sold ? { ...p, stock: Math.max(0, (p.stock || 0) - sold) } : p;
    })
   );
   setCart([]);
   setTimeout(() => window.print(), 500); 
  }
  } catch (err) {
  console.error(err);
  }
 }, 3000);

 // Stop polling if user closes QR (handled elsewhere) or after 5 mins
 setTimeout(() => clearPolling(), 300000);
 };

 const getProductName = (p: Product) => locale === 'km' && p.titleKm ? p.titleKm : p.title;

 return (
 <div className="flex h-[calc(100vh-100px)] -mt-6 -mx-6 bg-gray-100 dark:bg-[#080808]">
  {/* LEFT PANEL - PRODUCTS */}
  <div className="flex-1 flex flex-col p-6 overflow-hidden">
  <div className="mb-4 flex gap-4 items-center">
   <input 
   type="text"
   placeholder="Search products, SKU, or Barcode..."
   value={searchQuery}
   onChange={(e) => setSearchQuery(e.target.value)}
   className="flex-1 px-4 py-3 bg-white dark:bg-gray-900 border-none rounded-none shadow-[0_18px_40px_rgba(112,144,176,0.12)] dark:shadow-none focus:ring-2 focus:ring-[#E84C3D]"
   />
   <div className="bg-white dark:bg-gray-900 px-4 py-3 rounded-none shadow-[0_18px_40px_rgba(112,144,176,0.12)] dark:shadow-none text-sm font-medium text-gray-600 dark:text-gray-400">
   Scanner Ready 🟢
   </div>
  </div>

  <div className="flex-1 overflow-y-auto pr-2 pb-20">
   <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
   {visibleProducts.map(product => {
    const isOutOfStock = (product.stock ?? 0) <= 0;
    return (
    <div 
    key={product._id} 
    onClick={() => addToCart(product)}
    className={`bg-white dark:bg-[#121212] dark:border dark:border-white/10 rounded-none shadow-[0_18px_40px_rgba(112,144,176,0.12)] dark:shadow-none overflow-hidden border border-transparent transition-all ${
     isOutOfStock
     ? 'opacity-50 cursor-not-allowed'
     : 'hover:shadow-md cursor-pointer hover:border-[#E84C3D]'
    }`}
    >
    <div className="h-32 w-full relative bg-gray-100">
     <Image src={getOptimizedImageUrl(product.imageUrl, 150)} alt={product.title} fill className="object-cover" />
     {isOutOfStock && (
      <span className="absolute top-2 left-2 bg-red-600 text-white text-[10px] font-bold px-2 py-0.5 uppercase">
       Out of Stock
      </span>
     )}
    </div>
    <div className="p-3">
     <h3 className="font-semibold text-gray-900 dark:text-white text-sm line-clamp-2">{getProductName(product)}</h3>
     <div className="mt-2 flex justify-between items-center">
     <span className="text-[#E84C3D] font-bold">${getDiscountedPrice(product.price, product.discountPercentage).toFixed(2)}</span>
     {Number(product.discountPercentage) > 0 && (
      <span className="text-[10px] font-bold text-red-600">{locale === 'km' ? `បញ្ចុះ ${product.discountPercentage}%` : `${product.discountPercentage}% OFF`}</span>
     )}
     <span className={`text-xs ${isOutOfStock ? 'text-red-500 font-semibold' : 'text-gray-600 dark:text-gray-400'}`}>
      {isOutOfStock ? '0 in stock' : `${product.stock} in stock`}
     </span>
     </div>
    </div>
    </div>
    );
   })}
   </div>
   {filteredProducts.length > visibleProductCount && (
    <div className="mt-6 flex justify-center">
     <button type="button" onClick={() => setVisibleProductCount(count => Math.min(count + 24, filteredProducts.length))} className="px-5 py-2.5 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-sm font-semibold text-gray-800 dark:text-gray-200">
      {locale === 'km' ? 'មើលបន្ថែម' : 'Load more products'}
     </button>
    </div>
   )}
  </div>
  </div>

  {/* RIGHT PANEL - CART */}
  <div className="w-[400px] bg-white dark:bg-[#121212] dark:border dark:border-white/10 shadow-[0_18px_40px_rgba(112,144,176,0.12)] dark:shadow-none flex flex-col border-l border-none border-none z-10">
  <div className="p-4 border-b border-none border-none">
   <h2 className="text-xl font-bold text-gray-900 dark:text-white">Current Order</h2>
  </div>
  
  <div className="flex-1 overflow-y-auto p-4 space-y-4">
   {cart.length === 0 ? (
   <div className="h-full flex flex-col items-center justify-center text-gray-600 dark:text-gray-400">
    <span className="text-4xl mb-2">🛒</span>
    <p>Cart is empty</p>
   </div>
   ) : (
   cart.map(item => (
    <div key={item._id} className="flex gap-3 bg-[#F4F7FE] dark:bg-gray-900 p-3 rounded-none ">
    <div className="w-12 h-12 relative rounded-none overflow-hidden shrink-0">
     <Image src={getOptimizedImageUrl(item.imageUrl, 150)} alt={item.title} fill className="object-cover" />
    </div>
    <div className="flex-1">
     <h4 className="text-sm font-semibold text-gray-900 dark:text-white line-clamp-1">{getProductName(item)}</h4>
     <div className="text-[#E84C3D] text-sm font-medium">${item.price.toFixed(2)}</div>
    </div>
    <div className="flex flex-col items-end justify-between">
     <button onClick={() => removeFromCart(item._id)} className="text-gray-600 dark:text-gray-400 hover:text-red-500">✕</button>
     <div className="flex items-center gap-2 bg-white dark:bg-gray-800 rounded-none px-1">
     <button onClick={() => updateQuantity(item._id, -1)} className="w-6 h-6 flex items-center justify-center text-gray-600 dark:text-gray-400">-</button>
     <span className="text-sm font-medium w-4 text-center">{item.quantity}</span>
     <button onClick={() => updateQuantity(item._id, 1)} className="w-6 h-6 flex items-center justify-center text-gray-600 dark:text-gray-400">+</button>
     </div>
    </div>
    </div>
   ))
   )}
  </div>

  <div className="p-4 border-t border-none border-none bg-[#F4F7FE] dark:bg-[#121212] dark:border dark:border-white/10">
   <div className="flex justify-between mb-4">
   <span className="text-gray-600 dark:text-gray-400 text-lg">Total</span>
   <span className="text-2xl font-bold text-gray-900 dark:text-white">${totalAmount.toFixed(2)}</span>
   </div>

   <div className="grid grid-cols-2 gap-2 mb-4">
   <button 
    onClick={() => setPaymentMethod('CASH')}
    className={`py-3 rounded-none font-medium transition-colors border ${paymentMethod === 'CASH' ? 'bg-[#E84C3D] text-white border-[#E84C3D]' : 'bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300 border-gray-300 dark:border-gray-700'}`}
   >
    💵 Cash
   </button>
   <button 
    onClick={() => setPaymentMethod('KHQR')}
    className={`py-3 rounded-none font-medium transition-colors border ${paymentMethod === 'KHQR' ? 'bg-[#E84C3D] text-white border-[#E84C3D]' : 'bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300 border-gray-300 dark:border-gray-700'}`}
   >
    📱 KHQR
   </button>
   </div>

   {paymentMethod === 'CASH' && (
   <div className="mb-4 p-3 bg-white dark:bg-gray-900 rounded-none border-none">
    <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">Cash Received</label>
    <input 
    type="number" 
    value={cashReceived}
    onChange={e => setCashReceived(e.target.value)}
    placeholder="0.00"
    className="w-full text-xl font-bold bg-transparent border-none focus:ring-0 p-0 text-gray-900 dark:text-white"
    />
    {Number(cashReceived) >= totalAmount && (
    <div className="flex justify-between mt-2 pt-2 border-t border-none border-none">
     <span className="text-sm text-gray-600 dark:text-gray-400">Change</span>
     <span className="text-sm font-bold text-green-600">${change.toFixed(2)}</span>
    </div>
    )}
   </div>
   )}

   <button 
   onClick={handleCheckout}
   disabled={cart.length === 0 || isCheckingOut || (paymentMethod === 'CASH' && Number(cashReceived) < totalAmount)}
   className="w-full py-4 bg-[#E84C3D] text-white rounded-none font-bold text-lg hover:bg-red-600 transition-all shadow-md shadow-red-500/20 disabled:opacity-50 disabled:cursor-not-allowed"
   >
   {isCheckingOut ? 'Processing...' : `Pay $${totalAmount.toFixed(2)}`}
   </button>
  </div>
  </div>

  {/* KHQR MODAL */}
  {qrData && typeof window !== 'undefined' && createPortal(
  <div className={`fixed inset-0 bg-black/60 z-50 flex items-center justify-center ${locale === 'km' ? 'font-khmer' : ''}`}>
   <div className="bg-white rounded-none p-8 max-w-sm w-full text-center">
   <h3 className="text-xl font-bold mb-4 text-black">
    {qrData.paymentUrl
     ? (locale === 'km' ? 'បង់ប្រាក់តាម KHPay' : 'Complete payment with KHPay')
     : 'Scan to Pay'}
   </h3>
   {qrData.qrString ? (
    <>
     <QRCodeSVG value={qrData.qrString} size={240} className="mx-auto mb-4" />
     {qrData.deepLink && (
      <a href={qrData.deepLink} className="block w-full bg-[#E84C3D] px-4 py-3 mb-4 font-bold text-white">
       {locale === 'km' ? 'បើកកម្មវិធី ABA Mobile' : 'Open ABA Mobile'}
      </a>
     )}
    </>
   ) : qrData.paymentUrl ? (
    <a
     href={qrData.paymentUrl}
     target="_blank"
     rel="noopener noreferrer"
     className="block w-full bg-[#E84C3D] px-4 py-3 mb-4 font-bold text-white"
    >
     {locale === 'km' ? 'បើកការទូទាត់ KHPay' : 'Open KHPay Checkout'}
    </a>
   ) : null}
   <p className="text-xl font-bold text-[#E84C3D] mb-4">${qrData.totalAmount.toFixed(2)}</p>
   <p className="text-sm text-gray-600 dark:text-gray-400 mb-6">Awaiting payment confirmation...</p>
   <button onClick={() => { setQrData(null); clearPolling(); }} className="text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:text-gray-100">Cancel</button>
   </div>
  </div>,
  document.getElementById('app-root') || document.body
  )}

  {/* HIDDEN RECEIPT (For Printing) */}
  <div className="hidden print:block fixed inset-0 bg-white z-[9999] p-4 text-black" style={{ width: '80mm', margin: '0 auto' }}>
  {lastOrder && (
   <div className="font-mono text-sm">
   <div className="text-center mb-4">
    <h1 className="text-xl font-bold">{store?.name}</h1>
    <p className="text-xs">{store?.domain}</p>
    <p className="text-xs mt-2">{new Date(lastOrder.date).toLocaleString()}</p>
    <p className="text-xs">Order ID: {lastOrder.orderId}</p>
   </div>
   
   <div className="border-t border-b border-black py-2 mb-2">
    <table className="w-full text-xs">
    <thead>
     <tr className="text-left">
     <th>Item</th>
     <th className="text-center">Qty</th>
     <th className="text-right">Price</th>
     </tr>
    </thead>
    <tbody>
     {lastOrder.items && lastOrder.items.length > 0 ? lastOrder.items.map((item: any, idx: number) => (
     <tr key={idx}>
      <td className="py-1 break-words max-w-[40mm]">{getProductName(item)}</td>
      <td className="py-1 text-center">{item.quantity}</td>
      <td className="py-1 text-right">${(item.price * item.quantity).toFixed(2)}</td>
     </tr>
     )) : (
     <tr><td colSpan={3} className="text-center">Items printed</td></tr>
     )}
    </tbody>
    </table>
   </div>

   <div className="flex justify-between font-bold mb-2">
    <span>TOTAL</span>
    <span>${lastOrder.totalAmount.toFixed(2)}</span>
   </div>

   {lastOrder.paymentMethod === 'CASH' ? (
    <>
    <div className="flex justify-between text-xs">
     <span>CASH</span>
     <span>${Number(lastOrder.cashReceived).toFixed(2)}</span>
    </div>
    <div className="flex justify-between text-xs">
     <span>CHANGE</span>
     <span>${Number(lastOrder.changeGiven).toFixed(2)}</span>
    </div>
    </>
   ) : (
    <div className="flex justify-between text-xs">
    <span>PAID VIA</span>
    <span>KHQR</span>
    </div>
   )}

   <div className="text-center mt-6 text-xs">
    <p>Thank you for shopping with us!</p>
    <p className="mt-2">Powered by Amatak POS</p>
   </div>
   </div>
  )}
  </div>
 </div>
 );
}
