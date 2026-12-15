import React, { useState } from 'react';
import { CheckCircle2, ExternalLink, MessageSquare } from 'lucide-react';
import {
  buildWhatsAppSupportUrl,
  BUSINESS_TYPES,
  checkDeliveryAvailability,
  SUPPORT_WHATSAPP,
  validateConnectEnquiryInput,
} from '../../lib/businessLogic';
import { submitConnectEnquiry } from '../../lib/firestoreService';
import type { SiteContent, UserProfile } from '../../types/emd';

interface ConnectEmdFormProps {
  currentUserId?: string;
  profile?: UserProfile | null;
  siteContent?: SiteContent | null;
  onSubmitted?: () => void;
}

export function ConnectEmdForm({
  currentUserId,
  profile,
  siteContent,
  onSubmitted,
}: ConnectEmdFormProps) {
  const [pharmacyName, setPharmacyName] = useState(profile?.pharmacyName || '');
  const [ownerName, setOwnerName] = useState(profile?.ownerName || profile?.displayName || '');
  const [mobile, setMobile] = useState(profile?.phone || '');
  const [email, setEmail] = useState(profile?.email || '');
  const [city, setCity] = useState(profile?.city || 'Bikaner');
  const [fullAddress, setFullAddress] = useState(profile?.address || '');
  const [drugLicenceNumber, setDrugLicenceNumber] = useState(profile?.drugLicenceNumber || '');
  const [gstNumber, setGstNumber] = useState(profile?.gstNumber || '');
  const [businessType, setBusinessType] = useState(profile?.businessType || BUSINESS_TYPES[0]);
  const [message, setMessage] = useState('');

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    id: string;
    emailSent: boolean;
    emailMessage: string;
    whatsappUrl: string;
  } | null>(null);

  const whatsappNum = siteContent?.whatsappNumber || SUPPORT_WHATSAPP;
  const zoneCheck = city.trim()
    ? checkDeliveryAvailability(
        city,
        siteContent?.deliveryCities,
        siteContent?.deliveryPincodes
      )
    : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    const validation = validateConnectEnquiryInput({
      pharmacyName,
      ownerName,
      mobile,
      email,
      city,
      fullAddress,
      drugLicenceNumber,
      gstNumber,
      businessType,
      message,
    });
    setErrors(validation.errors);
    if (!validation.valid) return;

    setSubmitting(true);
    try {
      const res = await submitConnectEnquiry({
        pharmacyName: pharmacyName.trim(),
        ownerName: ownerName.trim(),
        mobile: mobile.trim(),
        email: email.trim(),
        city: city.trim(),
        fullAddress: fullAddress.trim(),
        drugLicenceNumber: drugLicenceNumber.trim(),
        gstNumber: gstNumber.trim(),
        businessType: businessType.trim(),
        message: message.trim(),
        userId: currentUserId || '',
      });
      setResult(res);
      setMessage('');
      onSubmitted?.();
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to submit enquiry. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (result) {
    return (
      <div className="bg-[#EAF7EE] border border-[#159447]/30 rounded-xl p-6 space-y-4">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-6 h-6 text-[#159447] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h3 className="text-base font-bold text-[#0F1F2E]">
              Wholesale Connection Enquiry Submitted
            </h3>
            <p className="text-sm text-slate-700">
              Reference ID: <span className="font-mono font-semibold text-[#159447]">{result.id}</span>
            </p>
          </div>
        </div>
        <p className="text-sm text-slate-700 leading-relaxed">
          Thank you for connecting with EMD PHARMA. Our Bikaner wholesale team will verify your Drug Licence details and contact you shortly.
        </p>
        <p className="text-xs text-slate-600">
          <strong>Notification Status:</strong> {result.emailMessage}
        </p>
        <div className="flex flex-wrap gap-3 pt-1">
          <a
            href={result.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#159447] hover:bg-[#107638] rounded-lg transition-colors"
          >
            <MessageSquare className="w-4 h-4" />
            WhatsApp Contact ({whatsappNum})
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <button
            type="button"
            onClick={() => setResult(null)}
            className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
          >
            Submit Another Enquiry
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {submitError && (
        <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
          {submitError}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label htmlFor="conn-pharmacy" className="block text-sm font-medium text-slate-700 mb-1">
            Pharmacy / Medical Store Name *
          </label>
          <input
            id="conn-pharmacy"
            type="text"
            value={pharmacyName}
            onChange={(e) => setPharmacyName(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#159447]"
            placeholder="e.g., Shree Balaji Medical Store"
          />
          {errors.pharmacyName && <p className="text-xs text-red-600 mt-1">{errors.pharmacyName}</p>}
        </div>

        <div>
          <label htmlFor="conn-owner" className="block text-sm font-medium text-slate-700 mb-1">
            Owner / Proprietor Name *
          </label>
          <input
            id="conn-owner"
            type="text"
            value={ownerName}
            onChange={(e) => setOwnerName(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#159447]"
            placeholder="Full name"
          />
          {errors.ownerName && <p className="text-xs text-red-600 mt-1">{errors.ownerName}</p>}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label htmlFor="conn-mobile" className="block text-sm font-medium text-slate-700 mb-1">
            Mobile Number *
          </label>
          <input
            id="conn-mobile"
            type="tel"
            value={mobile}
            onChange={(e) => setMobile(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#159447]"
            placeholder="10-digit mobile number"
          />
          {errors.mobile && <p className="text-xs text-red-600 mt-1">{errors.mobile}</p>}
        </div>

        <div>
          <label htmlFor="conn-email" className="block text-sm font-medium text-slate-700 mb-1">
            Email Address *
          </label>
          <input
            id="conn-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#159447]"
            placeholder="store@example.com"
          />
          {errors.email && <p className="text-xs text-red-600 mt-1">{errors.email}</p>}
        </div>

        <div>
          <label htmlFor="conn-city" className="block text-sm font-medium text-slate-700 mb-1">
            City / PIN Code *
          </label>
          <input
            id="conn-city"
            type="text"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#159447]"
            placeholder="Bikaner or Nokha"
          />
          {zoneCheck && (
            <p className={`text-[11px] mt-1 font-medium ${zoneCheck.available ? 'text-[#159447]' : 'text-amber-700'}`}>
              {zoneCheck.available
                ? `Active delivery zone: ${zoneCheck.zone}`
                : 'Note: Direct delivery is currently active only in Bikaner & Nokha.'}
            </p>
          )}
          {errors.city && <p className="text-xs text-red-600 mt-1">{errors.city}</p>}
        </div>
      </div>

      <div>
        <label htmlFor="conn-address" className="block text-sm font-medium text-slate-700 mb-1">
          Full Business Address *
        </label>
        <input
          id="conn-address"
          type="text"
          value={fullAddress}
          onChange={(e) => setFullAddress(e.target.value)}
          className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#159447]"
          placeholder="Shop number, road, landmark, pincode"
        />
        {errors.fullAddress && <p className="text-xs text-red-600 mt-1">{errors.fullAddress}</p>}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label htmlFor="conn-dl" className="block text-sm font-medium text-slate-700 mb-1">
            Drug Licence Number *
          </label>
          <input
            id="conn-dl"
            type="text"
            value={drugLicenceNumber}
            onChange={(e) => setDrugLicenceNumber(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-[#159447]"
            placeholder="Form 20/21 or 20B/21B No."
          />
          {errors.drugLicenceNumber && (
            <p className="text-xs text-red-600 mt-1">{errors.drugLicenceNumber}</p>
          )}
        </div>

        <div>
          <label htmlFor="conn-gst" className="block text-sm font-medium text-slate-700 mb-1">
            GST Number (if applicable)
          </label>
          <input
            id="conn-gst"
            type="text"
            value={gstNumber}
            onChange={(e) => setGstNumber(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-[#159447]"
            placeholder="Optional 15-digit GSTIN"
          />
          {errors.gstNumber && <p className="text-xs text-red-600 mt-1">{errors.gstNumber}</p>}
        </div>

        <div>
          <label htmlFor="conn-type" className="block text-sm font-medium text-slate-700 mb-1">
            Business Type *
          </label>
          <select
            id="conn-type"
            value={businessType}
            onChange={(e) => setBusinessType(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#159447]"
          >
            {BUSINESS_TYPES.map((bt) => (
              <option key={bt} value={bt}>
                {bt}
              </option>
            ))}
          </select>
          {errors.businessType && <p className="text-xs text-red-600 mt-1">{errors.businessType}</p>}
        </div>
      </div>

      <div>
        <label htmlFor="conn-message" className="block text-sm font-medium text-slate-700 mb-1">
          Message / Distribution Requirements
        </label>
        <textarea
          id="conn-message"
          rows={3}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#159447]"
          placeholder="Tell us about your pharmacy requirements or product categories of interest."
        />
        {errors.message && <p className="text-xs text-red-600 mt-1">{errors.message}</p>}
      </div>

      <div className="pt-2 flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={submitting}
          className="px-6 py-2.5 text-sm font-semibold text-white bg-[#159447] hover:bg-[#107638] disabled:opacity-60 rounded-lg transition-colors"
        >
          {submitting ? 'Submitting Enquiry...' : 'Submit Enquiry'}
        </button>
        <a
          href={buildWhatsAppSupportUrl(
            `Hello EMD PHARMA, I would like to connect our pharmacy (${pharmacyName || 'Medical Store'}) for wholesale distribution.`,
            whatsappNum
          )}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#1769AA] bg-[#EEF5FC] hover:bg-[#ddebfa] rounded-lg transition-colors"
        >
          <MessageSquare className="w-4 h-4" />
          WhatsApp ({whatsappNum})
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    </form>
  );
}
