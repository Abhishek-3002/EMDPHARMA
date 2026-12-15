import React, { useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  MapPin,
  MessageSquare,
  Search,
  Truck,
  XCircle,
} from 'lucide-react';
import {
  buildWhatsAppSupportUrl,
  checkDeliveryAvailability,
  SUPPORT_WHATSAPP,
  t,
  type DeliveryCheckResult,
} from '../../lib/businessLogic';
import type { LanguageCode, SiteContent } from '../../types/emd';

interface DeliveryTrackerWidgetProps {
  siteContent: SiteContent;
  lang: LanguageCode;
  compact?: boolean;
  onZoneChecked?: (result: DeliveryCheckResult, query: string) => void;
}

const QUICK_CHECKS = [
  { label: 'Bikaner (334001)', value: '334001' },
  { label: 'Bikaner City (334004)', value: '334004' },
  { label: 'Nokha (334803)', value: '334803' },
  { label: 'Nokha Mandi (334801)', value: '334801' },
];

export function DeliveryTrackerWidget({
  siteContent,
  lang,
  compact = false,
  onZoneChecked,
}: DeliveryTrackerWidgetProps) {
  const [query, setQuery] = useState('');
  const [result, setResult] = useState<DeliveryCheckResult | null>(null);

  const runCheck = (val: string) => {
    const trimmed = val.trim();
    if (!trimmed) {
      setResult(null);
      return;
    }
    const res = checkDeliveryAvailability(
      trimmed,
      siteContent.deliveryCities,
      siteContent.deliveryPincodes
    );
    setResult(res);
    onZoneChecked?.(res, trimmed);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runCheck(query);
  };

  return (
    <div
      data-testid="delivery-tracker-widget"
      className={`rounded-2xl border border-[#159447]/25 bg-gradient-to-br from-white via-[#EAF7EE]/45 to-white ${
        compact ? 'p-5 space-y-4' : 'p-6 sm:p-8 space-y-5 shadow-xs'
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#159447]">
            <Truck className="w-4 h-4 shrink-0" />
            <span>{t(lang, 'deliveryBadge')}</span>
          </div>
          <h2 className={`${compact ? 'text-lg' : 'text-2xl'} font-bold tracking-tight text-[#0F1F2E]`}>
            {t(lang, 'deliveryTitle')}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 max-w-2xl">
            {t(lang, 'deliverySubtitle')}
          </p>
        </div>

        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#EAF7EE] border border-[#159447]/25 text-xs font-semibold text-[#159447] self-start shrink-0">
          <MapPin className="w-3.5 h-3.5 shrink-0" />
          <span>{t(lang, 'onlyBikanerNokhaNote')}</span>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t(lang, 'deliveryPlaceholder')}
            aria-label="Check delivery PIN code or city"
            data-testid="delivery-tracker-input"
            className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#159447]"
          />
        </div>
        <button
          type="submit"
          data-testid="delivery-tracker-submit"
          className="px-5 py-2.5 text-sm font-semibold text-white bg-[#159447] hover:bg-[#107638] rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          {t(lang, 'checkDeliveryBtn')}
        </button>
      </form>

      {/* Quick Test Buttons */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-slate-500 font-medium">
          {lang === 'hi' ? 'त्वरित जांच:' : 'Quick check:'}
        </span>
        {QUICK_CHECKS.map((item) => (
          <button
            key={item.value}
            type="button"
            onClick={() => {
              setQuery(item.value);
              runCheck(item.value);
            }}
            className="px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:border-[#159447] hover:text-[#159447] text-slate-700 font-medium transition-colors"
          >
            {item.label}
          </button>
        ))}
      </div>

      {result && (
        <div
          role="status"
          data-testid="delivery-tracker-result"
          className={`rounded-xl p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
            result.available
              ? 'bg-[#EAF7EE] border-[#159447]/35 text-[#0F1F2E]'
              : 'bg-amber-50/90 border-amber-300 text-[#0F1F2E]'
          }`}
        >
          <div className="flex items-start gap-3">
            {result.available ? (
              <CheckCircle2 className="w-5 h-5 text-[#159447] shrink-0 mt-0.5" />
            ) : (
              <XCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            )}
            <div className="space-y-1">
              <p className="text-sm font-bold">
                {result.available
                  ? lang === 'hi'
                    ? `डिलीवरी उपलब्ध है — ${result.zone}`
                    : `Wholesale Delivery Available — ${result.zone}`
                  : lang === 'hi'
                  ? 'इस क्षेत्र में वर्तमान में डिलीवरी उपलब्ध नहीं है'
                  : 'Delivery Currently Not Available in This Area'}
              </p>
              <p className="text-xs text-slate-700 leading-relaxed">
                {lang === 'hi' ? result.messageHi : result.messageEn}
              </p>
              {result.available && (
                <p className="text-xs font-medium text-[#159447]">
                  {lang === 'hi' ? 'अनुमानित डिस्पैच:' : 'Dispatch Schedule:'} {result.dispatchWindow}
                </p>
              )}
            </div>
          </div>

          {!result.available && (
            <a
              href={buildWhatsAppSupportUrl(
                `Hello EMD PHARMA, I checked wholesale delivery availability for "${query}". Please let me know if special transport or future expansion covers our pharmacy.`,
                siteContent.whatsappNumber
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#159447] hover:bg-[#107638] rounded-lg whitespace-nowrap shrink-0"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              WhatsApp ({siteContent.whatsappNumber || SUPPORT_WHATSAPP})
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
      )}
    </div>
  );
}
