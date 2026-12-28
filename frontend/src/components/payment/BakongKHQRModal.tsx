"use client";

import { QRCodeSVG } from "qrcode.react";
import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { X, CheckCircle2, Clock, ShieldCheck } from "lucide-react";

interface BakongKHQRModalProps {
  qrString?: string;
  paymentUrl?: string;
  deepLink?: string;
  expiresIn?: number;
  amount: number;
  currency: string;
  merchantName?: string;
  paymentProvider?: string;
  isPaid: boolean;
  isFailed?: boolean;
  locale?: string;
  mode?: "order" | "subscription";
  onClose: () => void;
  onSuccessClose?: () => void;
  onSimulatePay?: () => void;
}

export default function BakongKHQRModal({
  qrString,
  paymentUrl,
  deepLink,
  expiresIn = 300,
  amount,
  currency,
  merchantName = "Amatak Merchant",
  isPaid,
  isFailed = false,
  locale = "en",
  mode = "order",
  onClose,
  onSuccessClose,
}: BakongKHQRModalProps) {
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [timeLeft, setTimeLeft] = useState(expiresIn);
  const [mounted, setMounted] = useState(false);
  const isKm = locale === "km";
  const paymentLink = deepLink || paymentUrl;
  const openTelegramPayment = (
    event: React.MouseEvent<HTMLAnchorElement>,
    url: string,
  ) => {
    const webApp = window.Telegram?.WebApp;
    if (webApp?.openLink && /^https:\/\//i.test(url)) {
      try {
        webApp.openLink(url);
        event.preventDefault();
      } catch {
        /* Keep normal link navigation as fallback. */
      }
    }
  };

  useEffect(() => {
    setMounted(true);
  }, []);

  const khmerFont = {
    fontFamily: "var(--font-kantumruy), 'Kantumruy Pro', sans-serif",
  };
  const numFont = { fontFamily: 'var(--font-nunito-sans), "Nunito Sans", "Inter", sans-serif' };

  const text = {
    cancelPayment: isKm ? "បោះបង់ការទូទាត់?" : "Cancel Payment?",
    cancelConfirm: isKm
      ? "តើអ្នកប្រាកដជាចង់បោះបង់ប្រតិបត្តិការនេះមែនទេ?"
      : "Are you sure you want to cancel this transaction?",
    no: isKm ? "ទេ" : "No, keep it",
    yes: isKm ? "បាទ/ចាស, បោះបង់" : "Yes, cancel",
    paymentSuccessful:
      mode === "subscription"
        ? isKm
          ? "ការទិញសេវាកម្មជោគជ័យ!"
          : "Upgrade Successful!"
        : isKm
          ? "ការទូទាត់បានជោគជ័យ!"
          : "Payment Successful!",
    verified:
      mode === "subscription"
        ? isKm
          ? "អ្នកបានទិញគម្រោងនេះដោយជោគជ័យ។"
          : "Your plan has been upgraded successfully."
        : isKm
          ? "ប្រតិបត្តិការរបស់អ្នកត្រូវបានផ្ទៀងផ្ទាត់និងបញ្ជាក់ដោយជោគជ័យ។"
          : "Your payment has been verified and confirmed.",
    orderConfirmed:
      mode === "subscription"
        ? isKm
          ? "ការជាវបានបញ្ជាក់"
          : "Subscription Confirmed"
        : isKm
          ? "ការបញ្ជាទិញបានបញ្ជាក់"
          : "Order Confirmed",
    continue:
      mode === "subscription"
        ? isKm
          ? "ត្រឡប់ទៅកាន់ផ្ទាំងគ្រប់គ្រង"
          : "Back to Dashboard"
        : isKm
          ? "បន្តទិញទំនិញ"
          : "Continue Shopping",
    expiresIn: isKm ? "ផុតកំណត់ក្នុង" : "Expires in",
    expired: isKm ? "បានផុតកំណត់" : "Expired",
    awaitingPayment: isKm ? "កំពុងរង់ចាំការទូទាត់..." : "Awaiting payment...",
    securePayment: isKm ? "ការទូទាត់មានសុវត្ថិភាព" : "Secure Payment",
    openHostedCheckout: isKm
      ? "បង់ប្រាក់តាម ABA ឬស្កេន KHQR"
      : "Pay with ABA or scan KHQR",
    openAbaMobile: isKm
      ? "បើកទំព័រទូទាត់ / ធនាគារ"
      : "Open Payment Page / Bank App",
    hostedCheckoutHelp: isKm
      ? "ទំព័រទូទាត់ដែលមានសុវត្ថិភាពនឹងបើកនៅផ្ទាំងថ្មី។"
      : "Secure hosted checkout opens in a new tab.",
    paymentUnavailable: isKm
      ? "មិនអាចបង្ហាញកូដ QR បានទេ។ សូមព្យាយាមម្តងទៀត។"
      : "Payment QR is unavailable. Please try again.",
    paymentFailed: isKm
      ? "ការទូទាត់បានផុតកំណត់ ឬបរាជ័យ"
      : "Payment expired or failed",
    paymentFailedHelp: isKm
      ? "សូមបិទបង្អួចនេះ ហើយព្យាយាម checkout ម្តងទៀត។"
      : "Close this window and try checkout again.",
    close: isKm ? "បិទ" : "Close",
  };

  useEffect(() => {
    setTimeLeft(expiresIn);
  }, [expiresIn]);

  useEffect(() => {
    if (isPaid || isFailed || timeLeft <= 0) return;
    const timer = setInterval(() => setTimeLeft((prev) => prev - 1), 1000);
    return () => clearInterval(timer);
  }, [isFailed, isPaid, timeLeft]);

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  if (!mounted) return null;

  return createPortal(
    <div className="fixed inset-0 z-[9999] bg-black/60 flex flex-col items-center justify-center p-4">
      {/* Main Container */}
      <div className="relative flex flex-col items-center">
        {/* KHQR Card */}
        <div
          className="bg-white rounded-2xl relative overflow-hidden flex flex-col"
          style={{
            width: "330px",
            height: "540px",
            fontFamily: isKm ? khmerFont.fontFamily : numFont.fontFamily,
            boxShadow: "0 0 16px rgba(0,0,0,0.1)",
          }}
        >
          {/* Header */}
          <div className="h-[57px] bg-[#E1232E] w-full shrink-0 flex items-center justify-end px-4 relative z-10">
            {/* Centered Logo */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo/KHQR Logo.png"
              alt="KHQR"
              className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-5 object-contain brightness-0 invert"
            />

            <button
              onClick={() => setShowCancelConfirm(true)}
              className="text-white/80 hover:text-white transition-colors relative z-20"
            >
              <X size={24} />
            </button>
            {/* Downward Tail */}
            <div className="absolute top-full right-0 border-t-[20px] border-t-[#E1232E] border-l-[28px] border-l-transparent pointer-events-none"></div>
          </div>

          {/* Body */}
          <div className="flex-1 flex flex-col pt-[24px] pb-[24px] px-[48px] relative z-0">
            {/* Text Alignment Left strictly enforced */}
            <div className="text-left w-full mb-auto">
              <div
                className="text-[#000000] text-[14px] font-normal mb-1 truncate"
                style={isKm ? khmerFont : numFont}
              >
                {merchantName}
              </div>
              <div className="flex items-baseline gap-1">
                <span
                  className="text-[#000000] text-[31px] font-bold leading-none tracking-[0px]"
                  style={numFont}
                >
                  {amount.toFixed(2)}
                </span>
                <span
                  className="text-[#000000] text-[14px] font-normal leading-none tracking-[0px]"
                  style={numFont}
                >
                  {currency}
                </span>
              </div>
            </div>

            {/* Dashed Line Separator */}
            <div className="w-full border-t-[2px] border-dashed border-gray-300/80 my-2"></div>

            {/* QR Code Section */}
            {qrString ? (
              <div className="w-full flex flex-col items-center mt-4">
                <div className="w-full aspect-square relative mx-auto max-w-[234px] flex items-center justify-center bg-white">
                  <QRCodeSVG value={qrString} size={234} level="H" />
                  <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[38px] h-[38px] bg-[#000000] rounded-full flex items-center justify-center border-[2.5px] border-[#FFFFFF] box-content">
                    <span
                      className="text-white font-bold text-xl leading-none pt-0.5"
                      style={numFont}
                    >
                      $
                    </span>
                  </div>
                </div>
                {paymentLink && (
                  <a
                    href={paymentLink}
                    onClick={(event) => openTelegramPayment(event, paymentLink)}
                    target={
                      paymentLink.startsWith("http") ? "_blank" : undefined
                    }
                    rel={
                      paymentLink.startsWith("http")
                        ? "noopener noreferrer"
                        : undefined
                    }
                    className="w-full mt-3 text-center bg-[#E1232E] hover:bg-red-700 text-white font-semibold rounded-xl px-4 py-3 transition-colors"
                    style={isKm ? khmerFont : numFont}
                  >
                    {text.openAbaMobile}
                  </a>
                )}
              </div>
            ) : paymentUrl ? (
              <div className="w-full flex flex-col items-center justify-center gap-4 py-8">
                <p
                  className="text-sm text-gray-500 text-center"
                  style={isKm ? khmerFont : numFont}
                >
                  {text.hostedCheckoutHelp}
                </p>
                <a
                  href={paymentUrl}
                  onClick={(event) => openTelegramPayment(event, paymentUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full text-center bg-[#E1232E] hover:bg-red-700 text-white font-semibold rounded-xl px-4 py-4 transition-colors"
                  style={isKm ? khmerFont : numFont}
                >
                  {text.openHostedCheckout}
                </a>
              </div>
            ) : (
              <div className="w-full flex items-center justify-center py-8">
                <p
                  className="text-sm text-gray-500 text-center"
                  style={isKm ? khmerFont : numFont}
                >
                  {text.paymentUnavailable}
                </p>
              </div>
            )}

            {!isPaid && !isFailed && (qrString || paymentUrl) && (
              <div
                className={`mt-2 flex items-center justify-center gap-1.5 text-xs font-semibold ${
                  timeLeft <= 30 ? "text-red-600" : "text-gray-500"
                }`}
                aria-live="polite"
                style={isKm ? khmerFont : numFont}
              >
                <Clock size={14} />
                <span>
                  {timeLeft <= 0
                    ? text.expired
                    : `${text.expiresIn} ${formatTime(timeLeft)}`}
                </span>
              </div>
            )}
          </div>

          {/* Overlays inside the card structure */}

          {showCancelConfirm && !isPaid && (
            <div className="absolute inset-0 bg-white/95 z-20 flex flex-col items-center justify-center p-8 text-center animate-in fade-in zoom-in duration-200">
              <h3
                className="text-xl font-bold text-gray-900 mb-2"
                style={isKm ? khmerFont : numFont}
              >
                {text.cancelPayment}
              </h3>
              <p
                className="text-sm text-gray-500 mb-8"
                style={isKm ? khmerFont : numFont}
              >
                {text.cancelConfirm}
              </p>
              <div className="flex w-full gap-3">
                <button
                  onClick={() => setShowCancelConfirm(false)}
                  className="flex-1 py-3 bg-gray-100 text-gray-900 font-bold rounded-xl hover:bg-gray-200 transition-colors text-sm"
                  style={isKm ? khmerFont : numFont}
                >
                  {text.no}
                </button>
                <button
                  onClick={onClose}
                  className="flex-1 py-3 bg-[#E1232E] text-white font-bold rounded-xl hover:bg-red-700 transition-colors text-sm"
                  style={isKm ? khmerFont : numFont}
                >
                  {text.yes}
                </button>
              </div>
            </div>
          )}

          {isFailed && !isPaid && (
            <div className="absolute inset-0 bg-white z-30 flex flex-col items-center justify-center p-8 text-center">
              <h3
                className="text-xl font-bold text-gray-900 mb-2"
                style={isKm ? khmerFont : numFont}
              >
                {text.paymentFailed}
              </h3>
              <p
                className="text-sm text-gray-500 mb-8"
                style={isKm ? khmerFont : numFont}
              >
                {text.paymentFailedHelp}
              </p>
              <button
                onClick={onClose}
                className="w-full py-4 bg-[#E1232E] hover:bg-red-700 text-white font-semibold rounded-xl transition-colors text-sm"
                style={isKm ? khmerFont : numFont}
              >
                {text.close}
              </button>
            </div>
          )}

          {/* Success Overlay */}
          {isPaid && (
            <div className="absolute inset-0 bg-white z-30 flex flex-col items-center justify-center p-8 text-center">
              {/* Animated success ring */}
              <div className="relative mb-6">
                <div className="w-24 h-24 rounded-full bg-[#E1232E]/10 flex items-center justify-center">
                  <CheckCircle2
                    size={52}
                    className="text-[#E1232E]"
                    strokeWidth={1.8}
                  />
                </div>
                <div className="absolute inset-0 rounded-full border-4 border-[#E1232E]/30 animate-ping opacity-30" />
              </div>

              <span
                className="inline-block bg-[#E1232E]/10 text-[#E1232E] text-xs font-bold uppercase tracking-widest px-3 py-1 rounded-full mb-3"
                style={numFont}
              >
                {text.orderConfirmed}
              </span>

              <h3
                className="text-2xl font-bold text-gray-900 mb-2"
                style={isKm ? khmerFont : numFont}
              >
                {text.paymentSuccessful}
              </h3>

              <p
                className="text-sm text-gray-500 mb-2 leading-relaxed"
                style={isKm ? khmerFont : numFont}
              >
                {text.verified}
              </p>

              <div
                className="flex items-center gap-1.5 text-xs text-gray-400 mb-8"
                style={numFont}
              >
                <ShieldCheck size={12} className="text-green-400" />
                <span>{text.securePayment}</span>
              </div>

              <button
                onClick={onSuccessClose || onClose}
                className="w-full py-4 bg-[#E1232E] hover:bg-red-700 text-white font-semibold rounded-xl transition-colors shadow-sm text-sm"
                style={isKm ? khmerFont : numFont}
              >
                {text.continue}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.getElementById("store-dialogs") ||
      document.getElementById("app-root") ||
      document.body,
  );
}
