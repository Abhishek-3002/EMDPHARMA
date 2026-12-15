import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  MessageSquare,
  PackageCheck,
  ShoppingBag,
  X,
} from 'lucide-react';
import {
  buildStoreOrderWhatsAppMessage,
  buildWhatsAppSupportUrl,
  formatCurrencyINR,
  SUPPORT_WHATSAPP,
} from '../../lib/businessLogic';
import type { SiteContent } from '../../types/emd';

export interface SubmittedOrderSummary {
  orderCode: string;
  orderDateIso: string;
  customerName: string;
  pharmacyName: string;
  phone?: string;
  deliveryCity?: string;
  deliveryPincode?: string;
  totalAmount: number;
  itemCount: number;
  itemsSummary: string;
  status: string;
}

interface OrderConfirmationOverlayProps {
  order: SubmittedOrderSummary | null;
  siteContent: SiteContent;
  onClose: () => void;
}

export function OrderConfirmationOverlay({
  order,
  siteContent,
  onClose,
}: OrderConfirmationOverlayProps) {
  const [secondsLeft, setSecondsLeft] = useState(5);

  useEffect(() => {
    if (!order) return;
    setSecondsLeft(5);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => {
      window.clearInterval(interval);
      document.body.style.overflow = prevOverflow;
    };
  }, [order]);

  if (!order) return null;

  const whatsappNum = siteContent.whatsappNumber || SUPPORT_WHATSAPP;
  const whatsappUrl = buildWhatsAppSupportUrl(
    buildStoreOrderWhatsAppMessage({
      orderCode: order.orderCode,
      customerName: order.customerName,
      pharmacyName: order.pharmacyName,
      phone: order.phone,
      deliveryCity: order.deliveryCity,
      deliveryPincode: order.deliveryPincode,
      totalAmount: order.totalAmount,
      itemCount: order.itemCount,
      itemsSummary: order.itemsSummary,
    }),
    whatsappNum
  );

  const formattedDate = new Date(order.orderDateIso).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const progressPercent = ((5 - secondsLeft) / 5) * 100;

  return (
    <div
      data-testid="order-confirmation-green-popup"
      role="dialog"
      aria-modal="true"
      aria-label="Order Successfully Submitted"
      className="fixed inset-0 w-screen h-screen min-h-[100dvh] z-[100] bg-gradient-to-br from-[#0F7A38] via-[#159447] to-[#0B5929] text-white flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
    >
      <div className="max-w-xl w-full space-y-6 my-auto">
        {/* Top Brand Bar */}
        <div className="flex items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 text-xs font-bold tracking-wider uppercase text-emerald-100">
            <ShoppingBag className="w-4 h-4" />
            <span>EMD STORE · Powered by {siteContent.companyName || 'EMD PHARMA'}</span>
          </div>
          {secondsLeft === 0 && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close confirmation"
              className="p-2 rounded-lg bg-white/15 hover:bg-white/25 text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Animated Success Checkmark & Headline */}
        <div className="text-center space-y-3">
          <div className="mx-auto w-20 h-20 rounded-full bg-white text-[#159447] flex items-center justify-center shadow-xl ring-8 ring-white/20">
            <CheckCircle2 className="w-11 h-11" />
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
            Your Order Has Been Successfully Submitted!
          </h1>
          <p className="text-sm text-emerald-100 max-w-md mx-auto">
            Saved securely to EMD PHARMA backend. Our wholesale team will verify your details and confirm dispatch.
          </p>
        </div>

        {/* Crisp Order Summary Receipt Card */}
        <div className="bg-white text-[#0F1F2E] rounded-2xl p-6 sm:p-7 shadow-2xl space-y-4">
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200">
            <div className="flex items-center gap-2">
              <PackageCheck className="w-5 h-5 text-[#159447]" />
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                EMD STORE Order Receipt
              </span>
            </div>
            <span className="px-2.5 py-1 text-xs font-bold rounded-md bg-[#EAF7EE] text-[#159447]">
              {order.status}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Order ID
              </p>
              <p
                data-testid="confirm-order-id"
                className="font-mono text-base font-extrabold text-[#1769AA] mt-0.5"
              >
                {order.orderCode}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Order Date
              </p>
              <p className="font-semibold text-[#0F1F2E] mt-0.5">{formattedDate}</p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Customer Name
              </p>
              <p className="font-semibold text-[#0F1F2E] mt-0.5">{order.customerName}</p>
              {order.pharmacyName && (
                <p className="text-xs text-slate-500">{order.pharmacyName}</p>
              )}
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Total Amount (Est.)
              </p>
              <p className="text-xl font-extrabold text-[#159447] tabular-nums mt-0.5">
                {formatCurrencyINR(order.totalAmount)}
              </p>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 text-xs text-slate-600 space-y-1">
            <p>
              <strong>Items ({order.itemCount}):</strong> {order.itemsSummary}
            </p>
            {(order.deliveryCity || order.deliveryPincode) && (
              <p>
                <strong>Delivery Zone:</strong> {order.deliveryCity}
                {order.deliveryPincode ? ` — ${order.deliveryPincode}` : ''}
              </p>
            )}
          </div>
        </div>

        {/* 5-Second Visibility Countdown -> Continue on WhatsApp */}
        <div className="bg-black/20 backdrop-blur-xs border border-white/20 rounded-2xl p-5 space-y-3.5">
          {secondsLeft > 0 ? (
            <>
              <div className="flex items-center justify-between gap-3 text-sm font-semibold text-white">
                <span className="inline-flex items-center gap-2">
                  <Clock className="w-4 h-4 text-emerald-200 animate-pulse" />
                  Preparing WhatsApp confirmation link...
                </span>
                <span
                  data-testid="confirm-countdown"
                  className="font-mono text-base font-extrabold text-emerald-100 tabular-nums"
                >
                  {secondsLeft}s
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-white/20 overflow-hidden">
                <div
                  className="h-full bg-white transition-all duration-1000 ease-linear"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <p className="text-xs text-emerald-100">
                Please note your Order ID <span className="font-mono font-bold">{order.orderCode}</span>. The &ldquo;Continue on WhatsApp&rdquo; button unlocks automatically in {secondsLeft} second{secondsLeft === 1 ? '' : 's'}.
              </p>
            </>
          ) : (
            <div className="space-y-3">
              <a
                data-testid="continue-on-whatsapp-btn"
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3.5 px-5 rounded-xl bg-white text-[#0F7A38] hover:bg-emerald-50 font-extrabold text-sm sm:text-base flex items-center justify-center gap-2.5 shadow-lg transition-colors"
              >
                <MessageSquare className="w-5 h-5" />
                <span>Continue on WhatsApp ({whatsappNum})</span>
                <ExternalLink className="w-4 h-4" />
              </a>
              <button
                type="button"
                onClick={onClose}
                className="w-full py-2.5 px-4 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs sm:text-sm transition-colors"
              >
                Return to EMD STORE
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
