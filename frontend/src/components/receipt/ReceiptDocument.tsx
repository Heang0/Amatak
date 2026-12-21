'use client';

import { useState, useRef } from 'react';
import { UploadCloud, Printer, X } from 'lucide-react';

export interface ReceiptItem {
  quantity: number;
  description: string;
  variantText?: string;
  unitPrice: number;
  amount: number;
}

export interface ReceiptData {
  invoice?: boolean;
  receiptNumber: string;
  receiptDate: string | Date;
  companyName: string;
  companyAddressLine1?: string;
  companyAddressLine2?: string;
  logoUrl?: string;
  billedToName: string;
  billedToAddressLine1?: string;
  billedToAddressLine2?: string;
  items: ReceiptItem[];
  subtotal: number;
  discountAmount?: number;
  deliveryFee?: number;
  taxRatePercent?: number;
  taxAmount?: number;
  totalAmount: number;
  currency?: string;
  notes?: string;
}

interface ReceiptDocumentProps {
  data: ReceiptData;
  allowLogoUpload?: boolean;
  onLogoChange?: (dataUrl: string) => void;
}

const formatReceiptDate = (value: string | Date) => {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value || '');
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  });
};

const formatMoney = (value: number, currency = 'USD') => {
  const safe = Number.isFinite(value) ? value : 0;
  if (currency === 'KHR') {
    return `${Math.round(safe).toLocaleString()} ៛`;
  }
  return `$${safe.toFixed(2)}`;
};

export function ReceiptDocument({
  data,
  allowLogoUpload = true,
  onLogoChange,
}: ReceiptDocumentProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [localLogo, setLocalLogo] = useState<string>('');
  const activeLogo = localLogo || data.logoUrl || '';
  const currency = data.currency || 'USD';

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setLocalLogo(reader.result);
        onLogoChange?.(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const taxRate = data.taxRatePercent ?? 0;
  const taxAmount = data.taxAmount ?? 0;

  return (
    <div
      id="printable-receipt-card"
      className="w-full max-w-[540px] mx-auto bg-white text-black font-sans antialiased p-6 sm:p-8 shadow-[0_10px_30px_rgba(0,0,0,0.06)] border border-neutral-200/80 print:shadow-none print:border-none print:w-full print:max-w-[148mm] print:p-4"
      style={{ fontFamily: "'Inter', 'Helvetica Neue', Arial, sans-serif" }}
    >
      {/* Top Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-0.5 max-w-[230px]">
          <h1 className="text-base font-semibold text-black tracking-tight">
            {data.companyName || 'Store Name'}
          </h1>
          <p className="text-[11px] text-neutral-600 leading-snug">
            {data.companyAddressLine1 || 'Phnom Penh, Cambodia'}
          </p>
          {data.companyAddressLine2 && (
            <p className="text-[11px] text-neutral-600 leading-snug">
              {data.companyAddressLine2}
            </p>
          )}
        </div>

        {/* Right: Uploaded Logo or Monochrome "Upload Logo" Box */}
        <div className="shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileSelect}
            className="hidden"
          />
          {activeLogo ? (
            <div className="group relative w-28 h-16 border border-neutral-200 flex items-center justify-center p-1.5 bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activeLogo}
                alt={data.companyName || 'Company Logo'}
                className="max-h-full max-w-full object-contain grayscale contrast-125"
              />
              {allowLogoUpload && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="print:hidden opacity-0 group-hover:opacity-100 absolute inset-0 bg-black/70 text-white text-[10px] font-medium flex items-center justify-center transition-opacity"
                >
                  Change Logo
                </button>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => allowLogoUpload && fileInputRef.current?.click()}
              disabled={!allowLogoUpload}
              className="w-28 h-16 border border-dashed border-neutral-400 bg-neutral-50/60 hover:bg-neutral-100 transition-colors flex flex-col items-center justify-center gap-1 text-neutral-600 cursor-pointer disabled:cursor-default print:hidden"
            >
              <UploadCloud size={15} strokeWidth={1.75} className="text-neutral-500" />
              <span className="text-[10px] font-medium tracking-wide">Upload Logo</span>
            </button>
          )}
        </div>
      </div>

      {/* Document Title */}
      <div className="mt-5 mb-5 text-right">
        <h2 className="text-2xl font-bold uppercase tracking-[0.2em] text-black">
          {data.invoice ? 'PAID INVOICE' : 'RECEIPT'}
        </h2>
      </div>

      {/* Metadata Row */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-6">
        {/* Left: Billed To */}
        <div className="space-y-0.5 max-w-[230px]">
          <p className="text-[11px] font-bold text-black uppercase tracking-wider mb-1">
            Billed To
          </p>
          <p className="text-xs font-semibold text-black">
            {data.billedToName || 'Walk-in Customer'}
          </p>
          {data.billedToAddressLine1 && (
            <p className="text-[11px] text-neutral-600 leading-snug">
              {data.billedToAddressLine1}
            </p>
          )}
          {data.billedToAddressLine2 && (
            <p className="text-[11px] text-neutral-600 leading-snug">
              {data.billedToAddressLine2}
            </p>
          )}
        </div>

        {/* Right: Two-column Metadata */}
        <div className="w-full sm:w-52 space-y-1.5 text-[11px]">
          <div className="flex items-center justify-between gap-3">
            <span className="font-bold text-black">{data.invoice ? 'Invoice #' : 'Receipt #'}</span>
            <span className="text-neutral-800 font-mono">{data.receiptNumber}</span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="font-bold text-black">{data.invoice ? 'Invoice date' : 'Receipt date'}</span>
            <span className="text-neutral-800">{formatReceiptDate(data.receiptDate)}</span>
          </div>
        </div>
      </div>

      {/* Itemized Table */}
      <div className="w-full overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="bg-black text-white">
              <th className="py-2 px-3 text-[11px] font-bold uppercase tracking-wider w-14">
                QTY
              </th>
              <th className="py-2 px-3 text-[11px] font-bold uppercase tracking-wider">
                Description
              </th>
              <th className="py-2 px-3 text-[11px] font-bold uppercase tracking-wider text-right w-24">
                Unit Price
              </th>
              <th className="py-2 px-3 text-[11px] font-bold uppercase tracking-wider text-right w-24">
                Amount
              </th>
            </tr>
          </thead>
          <tbody>
            {data.items.length > 0 ? (
              data.items.map((item, idx) => (
                <tr key={idx} className="border-b border-neutral-200">
                  <td className="py-2.5 px-3 text-xs text-neutral-900 align-top">
                    {item.quantity}
                  </td>
                  <td className="py-2.5 px-3 text-xs text-neutral-900 align-top">
                    <div className="font-medium text-black">{item.description}</div>
                    {item.variantText && (
                      <div className="text-[11px] text-neutral-500 mt-0.5">{item.variantText}</div>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-xs text-neutral-800 text-right align-top tabular-nums">
                    {formatMoney(item.unitPrice, currency)}
                  </td>
                  <td className="py-2.5 px-3 text-xs font-medium text-black text-right align-top tabular-nums">
                    {formatMoney(item.amount, currency)}
                  </td>
                </tr>
              ))
            ) : (
              <tr className="border-b border-neutral-200">
                <td colSpan={4} className="py-5 px-3 text-center text-xs text-neutral-500">
                  No line items
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Totals Summary */}
      <div className="mt-5 flex justify-end">
        <div className="w-full sm:w-56 space-y-1.5 text-xs">
          <div className="flex items-center justify-between text-neutral-700">
            <span>Subtotal</span>
            <span className="tabular-nums text-black">{formatMoney(data.subtotal, currency)}</span>
          </div>

          {typeof data.deliveryFee === 'number' && data.deliveryFee > 0 && (
            <div className="flex items-center justify-between text-neutral-700">
              <span>Delivery</span>
              <span className="tabular-nums text-black">{formatMoney(data.deliveryFee, currency)}</span>
            </div>
          )}

          {typeof data.discountAmount === 'number' && data.discountAmount > 0 && (
            <div className="flex items-center justify-between text-neutral-700">
              <span>Discount</span>
              <span className="tabular-nums text-black">-{formatMoney(data.discountAmount, currency)}</span>
            </div>
          )}

          <div className="flex items-center justify-between text-neutral-700">
            <span>Sales Tax ({taxRate}%)</span>
            <span className="tabular-nums text-black">{formatMoney(taxAmount, currency)}</span>
          </div>

          <div className="flex items-center justify-between border-t border-b border-black py-2 mt-2 font-bold text-black text-sm">
            <span>Total ({currency})</span>
            <span className="tabular-nums">{formatMoney(data.totalAmount, currency)}</span>
          </div>
        </div>
      </div>

      {/* Footer Notes */}
      <div className="mt-7 pt-1 text-left">
        <p className="text-[11px] font-bold text-black uppercase tracking-wider mb-0.5">
          Notes
        </p>
        <p className="text-[11px] text-neutral-600">
          {data.notes || 'Thank you for your business.'}
        </p>
      </div>
    </div>
  );
}

export function ReceiptPreviewModal({
  isOpen,
  onClose,
  data,
}: {
  isOpen: boolean;
  onClose: () => void;
  data: ReceiptData | null;
}) {
  if (!isOpen || !data) return null;

  return (
    <div className="fixed inset-0 z-[9999] bg-[#F3F4F6] overflow-y-auto p-4 sm:p-8 print:static print:inset-auto print:bg-white print:p-0 print:overflow-visible">
      {/* Screen-only Action Toolbar */}
      <div className="max-w-[540px] mx-auto mb-4 flex items-center justify-between gap-3 print:hidden">
        <span className="text-xs font-semibold uppercase tracking-widest text-neutral-500">
          A5 {data.invoice ? 'Invoice' : 'Receipt'} Preview
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 bg-black text-white text-xs font-semibold hover:bg-neutral-800 transition-colors"
          >
            <Printer size={14} />
            <span>Print / Save PDF</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-neutral-300 text-neutral-800 text-xs font-semibold hover:bg-neutral-100 transition-colors"
          >
            <X size={14} />
            <span>Close</span>
          </button>
        </div>
      </div>

      <ReceiptDocument data={data} allowLogoUpload={true} />
    </div>
  );
}
