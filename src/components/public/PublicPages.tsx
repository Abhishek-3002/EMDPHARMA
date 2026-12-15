import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  ExternalLink,
  FileCheck2,
  Mail,
  MapPin,
  MessageSquare,
  Paperclip,
  Phone,
  Search,
  ShieldCheck,
  Truck,
  X,
} from 'lucide-react';
import { ResilientImage } from '../BrandMark';
import { ConnectEmdForm } from './ConnectEmdForm';
import { DeliveryTrackerWidget } from './DeliveryTrackerWidget';
import {
  BRAND_IMAGES,
  buildWhatsAppSupportUrl,
  COMPLAINT_PRIORITIES,
  COMPLAINT_STATUS_FLOW,
  DEFAULT_SECTION_ORDER,
  EMD_CARE_CATEGORIES,
  formatCurrencyINR,
  SUPPORT_CALL,
  SUPPORT_EMAIL,
  SUPPORT_WHATSAPP,
  t,
  validateComplaintInput,
} from '../../lib/businessLogic';
import {
  submitComplaint,
  trackComplaintByTicketId,
  uploadFileToStorage,
} from '../../lib/firestoreService';
import type {
  AnnouncementItem,
  Category,
  ComplaintCategory,
  ComplaintPriority,
  ComplaintStatusMirror,
  HomepageSectionId,
  LanguageCode,
  Product,
  PublicPage,
  SiteContent,
  UserProfile,
} from '../../types/emd';

interface PublicPagesProps {
  activePage: PublicPage;
  siteContent: SiteContent;
  lang: LanguageCode;
  categories: Category[];
  products: Product[];
  announcements: AnnouncementItem[];
  loadingCatalogue: boolean;
  selectedCategoryId: string;
  onSelectCategoryId: (id: string) => void;
  selectedProduct: Product | null;
  onSelectProduct: (p: Product | null) => void;
  onNavigate: (page: PublicPage) => void;
  onAddProductToEnquiry: (product: Product) => void;
  isApprovedCustomer: boolean;
  currentUserId?: string;
  profile?: UserProfile | null;
}

const SERVICES = [
  {
    num: '01.',
    title: 'Bikaner & Nokha Wholesale Pharmaceutical Supply',
    body: 'Dedicated B2B pharmaceutical distribution strictly serving licensed retail pharmacies, medical stores, and hospitals across Bikaner and Nokha, Rajasthan.',
  },
  {
    num: '02.',
    title: 'Dynamic Wholesale Pricing & Batch-Verified Stock',
    body: 'Approved wholesale partners access real-time catalogue pricing, customer-specific rates, pack sizes, batch numbers, and expiry-tracked inventory.',
  },
  {
    num: '03.',
    title: 'GST Tax Invoicing, Credit Notes & Account Ledger',
    body: 'Authorized accounts receive organized date-wise debit, credit, and payment ledgers alongside downloadable verified GST Tax Invoices and Credit Notes.',
  },
  {
    num: '04.',
    title: 'EMD CARE — Dedicated Complaint & SLA Support',
    body: 'Structured complaint resolution across 9 support categories with unique Ticket IDs, SLA deadlines, WhatsApp (+91 7357204736), and Call (+91 8000540156) escalation.',
  },
];

export function PublicPages({
  activePage,
  siteContent,
  lang,
  categories,
  products,
  announcements,
  loadingCatalogue,
  selectedCategoryId,
  onSelectCategoryId,
  selectedProduct,
  onSelectProduct,
  onNavigate,
  onAddProductToEnquiry,
  isApprovedCustomer,
  currentUserId,
  profile,
}: PublicPagesProps) {
  const [productQuery, setProductQuery] = useState('');
  const [brandFilter, setBrandFilter] = useState('');

  // EMD CARE inline complaint & tracker state
  const [helpCategory, setHelpCategory] = useState<ComplaintCategory>(EMD_CARE_CATEGORIES[0]);
  const [helpPriority, setHelpPriority] = useState<ComplaintPriority>('MEDIUM');
  const [helpOrderCode, setHelpOrderCode] = useState('');
  const [helpBatchRef, setHelpBatchRef] = useState('');
  const [helpName, setHelpName] = useState(profile?.displayName || '');
  const [helpEmail, setHelpEmail] = useState(profile?.email || '');
  const [helpPhone, setHelpPhone] = useState(profile?.phone || '');
  const [helpSubject, setHelpSubject] = useState('');
  const [helpDescription, setHelpDescription] = useState('');
  const [helpFile, setHelpFile] = useState<File | null>(null);
  const [helpErrors, setHelpErrors] = useState<Record<string, string>>({});
  const [helpBusy, setHelpBusy] = useState(false);
  const [helpSubmitErr, setHelpSubmitErr] = useState<string | null>(null);
  const [helpResult, setHelpResult] = useState<{
    ticketId: string;
    emailSent: boolean;
    emailMessage: string;
    whatsappUrl: string;
  } | null>(null);
  const [trackInput, setTrackInput] = useState('');
  const [trackResult, setTrackResult] = useState<ComplaintStatusMirror | null>(null);
  const [trackMissing, setTrackMissing] = useState(false);

  const whatsappNum = siteContent.whatsappNumber || SUPPORT_WHATSAPP;
  const callNum = siteContent.callNumber || SUPPORT_CALL;

  const uniqueBrands = useMemo(
    () => Array.from(new Set(products.map((p) => p.brand).filter(Boolean))).sort(),
    [products]
  );

  const filteredProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedCategoryId && p.categoryId !== selectedCategoryId) return false;
      if (brandFilter && p.brand !== brandFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.manufacturer.toLowerCase().includes(q) ||
        p.composition.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.barcode || '').toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q)
      );
    });
  }, [products, productQuery, selectedCategoryId, brandFilter]);

  const handleInlineComplaintSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setHelpSubmitErr(null);
    const check = validateComplaintInput({
      customerName: helpName,
      email: helpEmail,
      phone: helpPhone,
      category: helpCategory,
      subject: helpSubject,
      description: helpDescription,
    });
    setHelpErrors(check.errors);
    if (!check.valid) return;
    setHelpBusy(true);
    try {
      let attachmentName = '';
      let attachmentUrl = '';
      if (helpFile) {
        attachmentName = helpFile.name;
        try {
          const uploaded = await uploadFileToStorage('complaints', helpFile);
          attachmentUrl = uploaded.url;
          attachmentName = uploaded.fileName;
        } catch {
          attachmentUrl = '';
        }
      }
      const res = await submitComplaint(
        {
          customerId: currentUserId || '',
          customerName: helpName.trim(),
          pharmacyName: profile?.pharmacyName || '',
          email: helpEmail.trim(),
          phone: helpPhone.trim(),
          category: helpCategory,
          priority: helpPriority,
          linkedOrderCode: helpOrderCode.trim(),
          batchOrInvoiceRef: helpBatchRef.trim(),
          subject: helpSubject.trim(),
          description: helpDescription.trim(),
          attachmentName,
          attachmentUrl,
        },
        siteContent
      );
      setHelpResult(res);
      setHelpSubject('');
      setHelpDescription('');
      setHelpOrderCode('');
      setHelpBatchRef('');
      setHelpFile(null);
    } catch (err) {
      setHelpSubmitErr(err instanceof Error ? err.message : 'Unable to register complaint right now.');
    } finally {
      setHelpBusy(false);
    }
  };

  const handleTrackTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    setTrackMissing(false);
    setTrackResult(null);
    if (!trackInput.trim()) return;
    const found = await trackComplaintByTicketId(trackInput);
    if (found) setTrackResult(found);
    else setTrackMissing(true);
  };

  // Product Detail Modal
  const productModal = selectedProduct ? (
    <div
      className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Product details for ${selectedProduct.name}`}
    >
      <div className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-xl">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs text-slate-500">
              {selectedProduct.categoryName} · SKU {selectedProduct.sku}
              {selectedProduct.hsnCode ? ` · HSN ${selectedProduct.hsnCode}` : ''}
            </p>
            <h3 className="text-lg font-bold text-[#0F1F2E] truncate">
              {selectedProduct.name}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => onSelectProduct(null)}
            aria-label="Close product detail"
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-6">
            <div className="sm:col-span-2 aspect-[4/3] rounded-lg overflow-hidden border border-slate-200 bg-slate-50">
              <ResilientImage
                src={selectedProduct.imageUrl || BRAND_IMAGES.products}
                alt={selectedProduct.name}
                fallbackTitle={selectedProduct.name}
              />
            </div>
            <div className="sm:col-span-3 space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-y-2.5 gap-x-4 border-b border-slate-100 pb-3">
                <div>
                  <p className="text-xs text-slate-500">Brand</p>
                  <p className="font-semibold text-slate-900">{selectedProduct.brand}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Manufacturer</p>
                  <p className="font-semibold text-slate-900">{selectedProduct.manufacturer}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Pack Size</p>
                  <p className="font-medium text-slate-900">{selectedProduct.packSize || 'Standard'}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Availability</p>
                  <p className="font-semibold text-[#159447]">
                    {selectedProduct.availabilityStatus.replace('_', ' ')}
                  </p>
                </div>
                {(selectedProduct.mrp ?? 0) > 0 && (
                  <div>
                    <p className="text-xs text-slate-500">MRP</p>
                    <p className="font-semibold text-slate-900 tabular-nums">
                      {formatCurrencyINR(selectedProduct.mrp || 0)}
                    </p>
                  </div>
                )}
                {(selectedProduct.minOrderQty ?? 0) > 1 && (
                  <div>
                    <p className="text-xs text-slate-500">Min. Order Qty</p>
                    <p className="font-semibold text-slate-900 tabular-nums">
                      {selectedProduct.minOrderQty} units
                    </p>
                  </div>
                )}
              </div>
              {selectedProduct.composition && (
                <div>
                  <p className="text-xs text-slate-500">Composition / Salt</p>
                  <p className="text-slate-800">{selectedProduct.composition}</p>
                </div>
              )}
              {selectedProduct.batchDetails && (
                <div>
                  <p className="text-xs text-slate-500">Batch Details</p>
                  <p className="text-slate-800">
                    {selectedProduct.batchDetails}
                    {selectedProduct.expiryDate ? ` · Exp: ${selectedProduct.expiryDate}` : ''}
                  </p>
                </div>
              )}
            </div>
          </div>

          {selectedProduct.description && (
            <div>
              <h4 className="text-xs font-semibold text-slate-500 mb-1">Product Description</h4>
              <p className="text-sm text-slate-700 leading-relaxed">{selectedProduct.description}</p>
            </div>
          )}

          <div className="p-4 rounded-lg bg-[#EEF5FC] text-xs text-slate-700 leading-relaxed">
            Wholesale supply strictly for licensed pharmacies in Bikaner & Nokha. Wholesale selling rates, special customer discounts, and GST invoicing unlock inside the Customer Portal once approved by EMD PHARMA Admin.
          </div>

          <div className="flex flex-wrap gap-3 pt-1">
            <button
              type="button"
              onClick={() => {
                onAddProductToEnquiry(selectedProduct);
                onSelectProduct(null);
              }}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#159447] hover:bg-[#107638] rounded-lg transition-colors"
            >
              {isApprovedCustomer ? 'Add to Wholesale Order' : 'Sign In for Wholesale Rate'}
            </button>
            <a
              href={buildWhatsAppSupportUrl(
                `Hello EMD PHARMA, I would like wholesale rate & availability for ${selectedProduct.name} (SKU: ${selectedProduct.sku}).`,
                whatsappNum
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#1769AA] bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors"
            >
              <MessageSquare className="w-4 h-4" />
              WhatsApp ({whatsappNum})
            </a>
          </div>
        </div>
      </div>
    </div>
  ) : null;

  if (activePage === 'home') {
    const order = (siteContent.sectionOrder && siteContent.sectionOrder.length > 0
      ? siteContent.sectionOrder
      : DEFAULT_SECTION_ORDER) as HomepageSectionId[];
    const hidden = new Set(siteContent.hiddenSections || []);

    const renderSection = (sectionId: HomepageSectionId) => {
      if (hidden.has(sectionId)) return null;

      if (sectionId === 'hero') {
        return (
          <section key="hero" className="bg-gradient-to-b from-white via-[#EAF7EE]/30 to-white border-b border-slate-200">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-18">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
                <div className="lg:col-span-6 flex flex-col justify-center space-y-5">
                  <p className="text-sm font-semibold text-[#159447]">
                    {siteContent.heroSubheading || 'Emerald Medical Distributors · Bikaner & Nokha, Rajasthan'}
                  </p>
                  <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#0F1F2E] leading-[1.12]">
                    {siteContent.heroHeading}
                  </h1>
                  <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                    {siteContent.heroDescription}
                  </p>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => onNavigate('products')}
                      className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#159447] hover:bg-[#107638] rounded-lg transition-colors whitespace-nowrap shadow-xs"
                    >
                      {t(lang, 'exploreProducts')}
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('connect')}
                      className="px-5 py-3 text-sm font-semibold text-[#1769AA] bg-[#EEF5FC] hover:bg-[#ddebfa] rounded-lg transition-colors whitespace-nowrap"
                    >
                      {t(lang, 'connectWithEmd')}
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('customer-login')}
                      className="px-5 py-3 text-sm font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
                    >
                      {t(lang, 'customerLogin')}
                    </button>
                  </div>

                  <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1.5 font-medium text-[#159447] whitespace-nowrap">
                      <Truck className="w-3.5 h-3.5" />
                      Bikaner & Nokha Delivery Only
                    </span>
                    <span className="whitespace-nowrap">Licensed B2B Wholesale</span>
                    <span className="whitespace-nowrap tabular-nums">WhatsApp: {whatsappNum}</span>
                    <span className="whitespace-nowrap tabular-nums">Call: {callNum}</span>
                  </div>
                </div>

                <div className="lg:col-span-6">
                  <div className="h-72 sm:h-96 lg:h-full min-h-[340px] rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 shadow-sm">
                    <ResilientImage
                      src={siteContent.bannerImageUrl || BRAND_IMAGES.hero}
                      alt="EMD PHARMA pharmaceutical wholesale distribution facility"
                      fallbackTitle="EMD PHARMA Distribution Facility"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              </div>
            </div>
          </section>
        );
      }

      if (sectionId === 'delivery') {
        return (
          <section key="delivery" className="py-10 bg-white border-b border-slate-200">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <DeliveryTrackerWidget siteContent={siteContent} lang={lang} />
            </div>
          </section>
        );
      }

      if (sectionId === 'about') {
        return (
          <section key="about" className="py-16 lg:py-20 bg-white">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
                <div className="lg:col-span-5">
                  <div className="aspect-[4/3] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                    <ResilientImage
                      src={BRAND_IMAGES.about}
                      alt="Organized clinical pharmaceutical storage aisle at EMD PHARMA"
                      fallbackTitle="Emerald Medical Distributors Storage"
                    />
                  </div>
                </div>
                <div className="lg:col-span-7 space-y-5">
                  <p className="text-sm font-semibold text-[#159447]">About EMD PHARMA</p>
                  <h2 className="text-3xl font-bold tracking-tight text-[#0F1F2E]">
                    {siteContent.aboutTitle}
                  </h2>
                  <p className="text-base text-slate-600 leading-relaxed">
                    {siteContent.aboutBody}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2">
                    <div className="border-t-2 border-[#159447]/30 pt-4">
                      <h3 className="text-sm font-bold text-[#0F1F2E]">
                        Verified Pharmacy Accounts
                      </h3>
                      <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                        Sign in immediately to explore your dashboard and upload your Drug Licence. Admin approval unlocks wholesale order checkout, custom rates, GST invoices, and ledger records.
                      </p>
                    </div>
                    <div className="border-t-2 border-[#1769AA]/30 pt-4">
                      <h3 className="text-sm font-bold text-[#0F1F2E]">
                        Bikaner & Nokha Direct Dispatch
                      </h3>
                      <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                        Focused regional route coverage ensures timely batch-verified dispatch to medical stores across Bikaner and Nokha with full GST documentation.
                      </p>
                    </div>
                  </div>
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => onNavigate('about')}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#159447] hover:text-[#107638]"
                    >
                      Read more about EMD PHARMA
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </section>
        );
      }

      if (sectionId === 'services') {
        return (
          <section key="services" className="py-16 lg:py-20 bg-[#EAF7EE]/55 border-y border-slate-200">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
              <div className="max-w-2xl space-y-2">
                <p className="text-sm font-semibold text-[#159447]">Our Services</p>
                <h2 className="text-3xl font-bold tracking-tight text-[#0F1F2E]">
                  Structured Wholesale Distribution & Pharmacy Support
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {SERVICES.map((svc) => (
                  <div
                    key={svc.num}
                    className="bg-white border border-slate-200 rounded-xl p-6 space-y-2.5 shadow-2xs"
                  >
                    <h3 className="text-base font-bold text-[#0F1F2E]">
                      <span className="text-[#159447] mr-2 font-mono">{svc.num}</span>
                      {svc.title}
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed">{svc.body}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        );
      }

      if (sectionId === 'categories') {
        return (
          <section key="categories" className="py-16 lg:py-20 bg-white">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="space-y-2">
                  <p className="text-sm font-semibold text-[#1769AA]">Product Categories</p>
                  <h2 className="text-3xl font-bold tracking-tight text-[#0F1F2E]">
                    Verified Pharmaceutical Catalogue
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('categories')}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1769AA] hover:underline whitespace-nowrap"
                >
                  View all categories
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              {loadingCatalogue ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {[1, 2, 3].map((n) => (
                    <div key={n} className="h-32 rounded-xl bg-slate-100 animate-pulse" />
                  ))}
                </div>
              ) : categories.length === 0 ? (
                <div className="border border-slate-200 rounded-xl p-8 bg-slate-50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
                  <div className="space-y-1.5 max-w-xl">
                    <h3 className="text-base font-bold text-[#0F1F2E]">
                      Catalogue Updating in Progress
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      EMD PHARMA publishes only verified product records directly through our administration console. Contact our Bikaner distribution desk for current wholesale stock availability.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('connect')}
                    className="px-4 py-2.5 text-sm font-semibold text-white bg-[#159447] hover:bg-[#107638] rounded-lg whitespace-nowrap shrink-0"
                  >
                    Connect with EMD
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {categories.slice(0, 6).map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        onSelectCategoryId(cat.id);
                        onNavigate('products');
                      }}
                      className="text-left bg-white border border-slate-200 hover:border-[#159447] rounded-xl p-6 space-y-2 transition-colors"
                    >
                      <h3 className="text-base font-bold text-[#0F1F2E]">{cat.name}</h3>
                      <p className="text-sm text-slate-600 line-clamp-2">
                        {cat.description || 'Verified pharmaceutical wholesale products in this category.'}
                      </p>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#159447] pt-1">
                        Browse category <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </section>
        );
      }

      if (sectionId === 'why-choose') {
        return (
          <section key="why-choose" className="py-16 lg:py-20 bg-[#EEF5FC]/60 border-y border-slate-200">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
              <div className="max-w-2xl space-y-2">
                <p className="text-sm font-semibold text-[#1769AA]">Why Choose EMD</p>
                <h2 className="text-3xl font-bold tracking-tight text-[#0F1F2E]">
                  Built for Licensed Pharmacies in Bikaner & Nokha
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                  <ShieldCheck className="w-6 h-6 text-[#159447]" />
                  <h3 className="text-base font-bold text-[#0F1F2E]">
                    Verified Wholesale Access
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Admin-verified partner accounts safeguard trade rates, customer-specific discounts, credit limits, and ledger statements.
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                  <FileCheck2 className="w-6 h-6 text-[#1769AA]" />
                  <h3 className="text-base font-bold text-[#0F1F2E]">
                    Batch Accuracy & GST Billing
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Every GST invoice, batch expiry record, payment entry, and EMD CARE ticket maintains a permanent audit trail with zero fabricated figures.
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                  <Building2 className="w-6 h-6 text-[#159447]" />
                  <h3 className="text-base font-bold text-[#0F1F2E]">
                    Dedicated Bikaner & Nokha Route
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Focused service strictly in Bikaner and Nokha lets Emerald Medical Distributors prioritize dependable local pharmacy fulfillment.
                  </p>
                </div>
              </div>
            </div>
          </section>
        );
      }

      if (sectionId === 'support') {
        return (
          <section key="support" className="py-16 lg:py-20 bg-white">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                <div className="lg:col-span-6 space-y-6">
                  <div className="space-y-2">
                    <p className="text-sm font-semibold text-[#159447]">EMD CARE · Customer Support & Contact</p>
                    <h2 className="text-3xl font-bold tracking-tight text-[#0F1F2E]">
                      Connect Directly with Emerald Medical Distributors
                    </h2>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      Reach our wholesale distribution desk for onboarding, availability enquiries, GST billing, or EMD CARE complaint support.
                    </p>
                  </div>

                  <div className="space-y-3 text-sm text-slate-700">
                    <div className="flex items-start gap-3">
                      <MapPin className="w-5 h-5 text-[#159447] shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold text-[#0F1F2E]">Location & Delivery Zone</p>
                        <p>{siteContent.contactAddress}</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <MessageSquare className="w-5 h-5 text-[#159447] shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold text-[#0F1F2E]">WhatsApp Support</p>
                        <p className="tabular-nums font-medium">{whatsappNum}</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <Phone className="w-5 h-5 text-[#1769AA] shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold text-[#0F1F2E]">Call Support Desk</p>
                        <p className="tabular-nums font-medium">{callNum}</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <Mail className="w-5 h-5 text-[#159447] shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold text-[#0F1F2E]">Official Email</p>
                        <p>{siteContent.contactEmail}</p>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => onNavigate('help')}
                      className="px-5 py-2.5 text-sm font-semibold text-white bg-[#159447] hover:bg-[#107638] rounded-lg transition-colors"
                    >
                      Open EMD CARE Desk
                    </button>
                    <a
                      href={buildWhatsAppSupportUrl('Hello EMD PHARMA, I have a wholesale distribution enquiry.', whatsappNum)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#1769AA] bg-[#EEF5FC] hover:bg-[#ddebfa] rounded-lg transition-colors"
                    >
                      <MessageSquare className="w-4 h-4" />
                      WhatsApp ({whatsappNum})
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>

                <div className="lg:col-span-6">
                  <div className="aspect-[4/3] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                    <ResilientImage
                      src={BRAND_IMAGES.support}
                      alt="EMD PHARMA B2B pharmacy support and distribution consultation desk"
                      fallbackTitle="EMD PHARMA Customer Support"
                    />
                  </div>
                </div>
              </div>
            </div>
          </section>
        );
      }

      return null;
    };

    return (
      <main>
        {productModal}

        {/* Public Announcements Bar */}
        {announcements.length > 0 && (
          <div className="bg-[#EAF7EE] border-b border-[#159447]/20">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-[#0F1F2E]">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-[#159447]">Notice:</span>
                <span>
                  {announcements[0].title} — {announcements[0].message}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('connect')}
                className="text-xs font-semibold text-[#1769AA] hover:underline whitespace-nowrap"
              >
                Connect EMD
              </button>
            </div>
          </div>
        )}

        {order.map((sec) => renderSection(sec))}
      </main>
    );
  }

  if (activePage === 'about') {
    return (
      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-12">
        <div className="space-y-4">
          <p className="text-sm font-semibold text-[#159447]">About EMD PHARMA</p>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#0F1F2E]">
            {siteContent.aboutTitle}
          </h1>
          <p className="text-base text-slate-600 leading-relaxed max-w-3xl">
            {siteContent.aboutBody}
          </p>
        </div>

        <div className="aspect-[16/9] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
          <ResilientImage
            src={BRAND_IMAGES.about}
            alt="EMD PHARMA pharmaceutical distribution warehouse in Bikaner"
            fallbackTitle="EMD PHARMA Bikaner Operations"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 border-t border-slate-200 pt-10">
          <div className="space-y-3">
            <h2 className="text-xl font-bold text-[#0F1F2E]">Our Distribution Standards</h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              EMD PHARMA operates strictly as a B2B pharmaceutical wholesale distributor serving Bikaner and Nokha, Rajasthan. We supply only verified retail pharmacies, hospital pharmacies, clinics, and authorized sub-distributors holding valid Drug Licences.
            </p>
            <p className="text-sm text-slate-600 leading-relaxed">
              Our platform combines verified wholesale product discovery, dynamic pricing, GST invoicing, batch-wise stock management, and EMD CARE complaint tracking.
            </p>
          </div>
          <div className="space-y-3">
            <h2 className="text-xl font-bold text-[#0F1F2E]">Business Identity</h2>
            <dl className="space-y-2.5 text-sm">
              <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Trade Name</dt>
                <dd className="font-semibold text-slate-900">{siteContent.companyName || 'EMD PHARMA'}</dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Full Name</dt>
                <dd className="font-semibold text-slate-900">Emerald Medical Distributors</dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Delivery Coverage</dt>
                <dd className="font-semibold text-[#159447]">Bikaner & Nokha Only</dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                <dt className="text-slate-500">WhatsApp Support</dt>
                <dd className="font-semibold text-slate-900 tabular-nums">{whatsappNum}</dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Call Support</dt>
                <dd className="font-semibold text-slate-900 tabular-nums">{callNum}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Official Email</dt>
                <dd className="font-semibold text-slate-900">{siteContent.contactEmail}</dd>
              </div>
            </dl>
          </div>
        </div>
      </main>
    );
  }

  if (activePage === 'products') {
    return (
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        {productModal}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-6">
          <div className="space-y-1.5">
            <p className="text-sm font-semibold text-[#159447]">Wholesale Catalogue</p>
            <h1 className="text-3xl font-bold tracking-tight text-[#0F1F2E]">
              Pharmaceutical Products
            </h1>
            <p className="text-sm text-slate-600 max-w-2xl">
              Browse verified product listings published by EMD PHARMA. Wholesale supply and delivery are exclusively available to authorized pharmacies in Bikaner & Nokha.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('categories')}
            className="text-sm font-semibold text-[#1769AA] hover:underline whitespace-nowrap"
          >
            View Category Directory
          </button>
        </div>

        <DeliveryTrackerWidget siteContent={siteContent} lang={lang} compact />

        {/* Search & Filter Controls */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-6 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={productQuery}
              onChange={(e) => setProductQuery(e.target.value)}
              placeholder="Search by product name, salt/composition, brand, SKU, or barcode..."
              aria-label="Search products"
              className="w-full pl-10 pr-4 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#159447]"
            />
          </div>
          <div className="md:col-span-3">
            <select
              value={selectedCategoryId}
              onChange={(e) => onSelectCategoryId(e.target.value)}
              aria-label="Filter by category"
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#159447]"
            >
              <option value="">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-3">
            <select
              value={brandFilter}
              onChange={(e) => setBrandFilter(e.target.value)}
              aria-label="Filter by brand"
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#159447]"
            >
              <option value="">All Brands</option>
              {uniqueBrands.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loadingCatalogue ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-64 rounded-xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="border border-slate-200 rounded-xl p-10 text-center space-y-3 bg-slate-50">
            <h2 className="text-lg font-bold text-[#0F1F2E]">
              {products.length === 0
                ? 'No Verified Products Published Yet'
                : 'No Products Match Your Filter'}
            </h2>
            <p className="text-sm text-slate-600 max-w-lg mx-auto">
              {products.length === 0
                ? 'EMD PHARMA never displays fabricated inventory or unverified product prices. Once our admin team publishes verified catalogue items, they appear here automatically.'
                : 'Try clearing your search or category filter, or submit a direct product availability request to our Bikaner desk.'}
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              {(productQuery || selectedCategoryId || brandFilter) && (
                <button
                  type="button"
                  onClick={() => {
                    setProductQuery('');
                    onSelectCategoryId('');
                    setBrandFilter('');
                  }}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
                >
                  Reset Filters
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigate('connect')}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#159447] hover:bg-[#107638] rounded-lg"
              >
                Request Product Availability
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredProducts.map((p) => (
              <article
                key={p.id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="aspect-[4/3] bg-slate-50 border-b border-slate-200 overflow-hidden">
                    <ResilientImage
                      src={p.imageUrl || BRAND_IMAGES.products}
                      alt={p.name}
                      fallbackTitle={p.name}
                    />
                  </div>
                  <div className="p-5 space-y-2">
                    <p className="text-xs text-slate-500">
                      {p.categoryName} · {p.brand} · <span className="font-mono">{p.sku}</span>
                    </p>
                    <h2 className="text-base font-bold text-[#0F1F2E]">{p.name}</h2>
                    {p.composition && (
                      <p className="text-xs text-slate-600 line-clamp-2">{p.composition}</p>
                    )}
                    <div className="flex items-center justify-between text-xs pt-1 text-slate-600">
                      <span>Pack: {p.packSize || 'Standard'}</span>
                      <span className="font-semibold text-[#159447]">
                        {p.availabilityStatus.replace('_', ' ')}
                      </span>
                    </div>
                    {(p.mrp ?? 0) > 0 && (
                      <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-100">
                        <span className="text-slate-500">MRP: {formatCurrencyINR(p.mrp || 0)}</span>
                        <span className="font-semibold text-[#1769AA]">
                          {isApprovedCustomer && (p.wholesalePrice ?? 0) > 0
                            ? `Wholesale: ${formatCurrencyINR(p.wholesalePrice || 0)}`
                            : 'Login for Wholesale Rate'}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
                <div className="px-5 py-3.5 border-t border-slate-100 flex items-center justify-between gap-2 bg-slate-50/50">
                  <button
                    type="button"
                    onClick={() => onSelectProduct(p)}
                    className="text-xs font-semibold text-[#1769AA] hover:underline"
                  >
                    View Details
                  </button>
                  <button
                    type="button"
                    onClick={() => onAddProductToEnquiry(p)}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-[#159447] hover:bg-[#107638] rounded-lg transition-colors"
                  >
                    {isApprovedCustomer ? 'Add to Order' : 'Sign In'}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
    );
  }

  if (activePage === 'categories') {
    return (
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        <div className="space-y-2 border-b border-slate-200 pb-6">
          <p className="text-sm font-semibold text-[#1769AA]">Directory</p>
          <h1 className="text-3xl font-bold tracking-tight text-[#0F1F2E]">
            Product Categories
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            Explore organized pharmaceutical wholesale categories managed by EMD PHARMA.
          </p>
        </div>

        {categories.length === 0 ? (
          <div className="border border-slate-200 rounded-xl p-10 text-center space-y-3 bg-slate-50">
            <h2 className="text-lg font-bold text-[#0F1F2E]">No Categories Published Yet</h2>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              Categories added in the EMD PHARMA Admin Panel will display here automatically.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('connect')}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#159447] rounded-lg"
            >
              Connect with EMD PHARMA
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {categories.map((cat) => {
              const count = products.filter((p) => p.categoryId === cat.id).length;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    onSelectCategoryId(cat.id);
                    onNavigate('products');
                  }}
                  className="text-left bg-white border border-slate-200 hover:border-[#159447] rounded-xl p-6 space-y-3 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-lg font-bold text-[#0F1F2E]">{cat.name}</h2>
                    <span className="text-xs font-mono text-slate-500 tabular-nums">
                      {count} {count === 1 ? 'item' : 'items'}
                    </span>
                  </div>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {cat.description || 'Verified pharmaceutical formulations supplied exclusively to authorized pharmacies.'}
                  </p>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#159447]">
                    Explore category <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </main>
    );
  }

  if (activePage === 'connect') {
    return (
      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        <div className="space-y-2">
          <p className="text-sm font-semibold text-[#159447]">Wholesale Onboarding</p>
          <h1 className="text-3xl font-bold tracking-tight text-[#0F1F2E]">
            Connect with EMD PHARMA
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl leading-relaxed">
            Pharmacies, medical stores, and healthcare institutions in Bikaner & Nokha can submit their Drug Licence and business details below to establish a wholesale distribution partnership with Emerald Medical Distributors.
          </p>
        </div>

        <DeliveryTrackerWidget siteContent={siteContent} lang={lang} compact />

        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <ConnectEmdForm currentUserId={currentUserId} profile={profile} siteContent={siteContent} />
        </div>
      </main>
    );
  }

  if (activePage === 'help') {
    const trackedStepIndex = trackResult
      ? COMPLAINT_STATUS_FLOW.indexOf(trackResult.status === 'OPEN' ? 'NEW' : trackResult.status)
      : -1;

    return (
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
        <div className="space-y-2 border-b border-slate-200 pb-6">
          <p className="text-sm font-semibold text-[#159447]">EMD CARE · Help & Support Management System</p>
          <h1 className="text-3xl font-bold tracking-tight text-[#0F1F2E]">
            Customer Support & Complaint Resolution Desk
          </h1>
          <p className="text-sm text-slate-600 max-w-3xl">
            Raise an Order, Payment, Wrong/Damaged Product, Batch/Expiry, Delivery, GST Invoice, or Account Support ticket with proof attachment, track your Ticket ID live, or reach us on WhatsApp ({whatsappNum}) / Call ({callNum}).
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <h2 className="text-lg font-bold text-[#0F1F2E]">Raise an EMD CARE Complaint</h2>
            {helpResult ? (
              <div className="p-5 rounded-xl bg-[#EAF7EE] border border-[#159447]/30 space-y-3">
                <div className="flex items-center gap-2 text-[#159447] font-bold text-sm">
                  <CheckCircle2 className="w-5 h-5" />
                  EMD CARE Ticket Registered: <span className="font-mono">{helpResult.ticketId}</span>
                </div>
                <p className="text-xs text-slate-700">{helpResult.emailMessage}</p>
                <div className="flex flex-wrap gap-2">
                  <a
                    href={helpResult.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#159447] rounded-lg"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    Escalate on WhatsApp ({whatsappNum})
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setTrackInput(helpResult.ticketId);
                      setHelpResult(null);
                    }}
                    className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg"
                  >
                    Submit Another
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleInlineComplaintSubmit} className="space-y-4" noValidate>
                {helpSubmitErr && (
                  <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                    {helpSubmitErr}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="page-help-cat" className="block text-xs font-medium text-slate-700 mb-1">
                      Complaint Category *
                    </label>
                    <select
                      id="page-help-cat"
                      value={helpCategory}
                      onChange={(e) => setHelpCategory(e.target.value as ComplaintCategory)}
                      className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#159447]"
                    >
                      {EMD_CARE_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="page-help-priority" className="block text-xs font-medium text-slate-700 mb-1">
                      Priority Level
                    </label>
                    <select
                      id="page-help-priority"
                      value={helpPriority}
                      onChange={(e) => setHelpPriority(e.target.value as ComplaintPriority)}
                      className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#159447]"
                    >
                      {COMPLAINT_PRIORITIES.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="page-help-name" className="block text-xs font-medium text-slate-700 mb-1">
                      Customer Name *
                    </label>
                    <input
                      id="page-help-name"
                      type="text"
                      value={helpName}
                      onChange={(e) => setHelpName(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      placeholder="Full name"
                    />
                    {helpErrors.customerName && <p className="text-xs text-red-600 mt-1">{helpErrors.customerName}</p>}
                  </div>
                  <div>
                    <label htmlFor="page-help-email" className="block text-xs font-medium text-slate-700 mb-1">
                      Email *
                    </label>
                    <input
                      id="page-help-email"
                      type="email"
                      value={helpEmail}
                      onChange={(e) => setHelpEmail(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      placeholder="pharmacy@example.com"
                    />
                    {helpErrors.email && <p className="text-xs text-red-600 mt-1">{helpErrors.email}</p>}
                  </div>
                  <div>
                    <label htmlFor="page-help-phone" className="block text-xs font-medium text-slate-700 mb-1">
                      Phone *
                    </label>
                    <input
                      id="page-help-phone"
                      type="tel"
                      value={helpPhone}
                      onChange={(e) => setHelpPhone(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      placeholder="10-digit mobile"
                    />
                    {helpErrors.phone && <p className="text-xs text-red-600 mt-1">{helpErrors.phone}</p>}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="page-help-order" className="block text-xs font-medium text-slate-700 mb-1">
                      Linked Order ID (Optional)
                    </label>
                    <input
                      id="page-help-order"
                      type="text"
                      value={helpOrderCode}
                      onChange={(e) => setHelpOrderCode(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                      placeholder="e.g. EMD-ORD-261215-XXXX"
                    />
                  </div>
                  <div>
                    <label htmlFor="page-help-batch" className="block text-xs font-medium text-slate-700 mb-1">
                      Batch / GST Invoice Ref (Optional)
                    </label>
                    <input
                      id="page-help-batch"
                      type="text"
                      value={helpBatchRef}
                      onChange={(e) => setHelpBatchRef(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                      placeholder="Batch No. or Invoice No."
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="page-help-subj" className="block text-xs font-medium text-slate-700 mb-1">
                    Subject *
                  </label>
                  <input
                    id="page-help-subj"
                    type="text"
                    value={helpSubject}
                    onChange={(e) => setHelpSubject(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                    placeholder="Concise summary of your issue"
                  />
                  {helpErrors.subject && <p className="text-xs text-red-600 mt-1">{helpErrors.subject}</p>}
                </div>

                <div>
                  <label htmlFor="page-help-desc" className="block text-xs font-medium text-slate-700 mb-1">
                    Detailed Description *
                  </label>
                  <textarea
                    id="page-help-desc"
                    rows={4}
                    value={helpDescription}
                    onChange={(e) => setHelpDescription(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                    placeholder="Explain the issue, product/batch details, quantity affected, or invoice reference..."
                  />
                  {helpErrors.description && <p className="text-xs text-red-600 mt-1">{helpErrors.description}</p>}
                </div>

                <div>
                  <label htmlFor="page-help-file" className="block text-xs font-medium text-slate-700 mb-1">
                    Upload Image / PDF / Invoice Proof (Optional)
                  </label>
                  <label
                    htmlFor="page-help-file"
                    className="flex items-center gap-2 px-3 py-2 text-xs text-slate-600 border border-dashed border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                  >
                    <Paperclip className="w-4 h-4 text-slate-400 shrink-0" />
                    <span className="truncate">
                      {helpFile ? helpFile.name : 'Choose photo, invoice PDF, or batch proof'}
                    </span>
                  </label>
                  <input
                    id="page-help-file"
                    type="file"
                    accept=".pdf,image/*"
                    onChange={(e) => setHelpFile(e.target.files?.[0] || null)}
                    className="sr-only"
                  />
                </div>

                <button
                  type="submit"
                  disabled={helpBusy}
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-[#159447] hover:bg-[#107638] disabled:opacity-60 rounded-lg"
                >
                  {helpBusy ? 'Registering Ticket...' : 'Submit EMD CARE Complaint'}
                </button>
              </form>
            )}
          </div>

          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h2 className="text-lg font-bold text-[#0F1F2E]">Track Complaint Status</h2>
              <p className="text-xs text-slate-600">
                Enter your EMD CARE Ticket ID (e.g. <span className="font-mono">EMD-CARE-...</span>) to view live progress. Signed-in customers can also reply, reopen resolved tickets, and rate resolution inside their portal.
              </p>
              <form onSubmit={handleTrackTicket} className="flex gap-2">
                <input
                  type="text"
                  value={trackInput}
                  onChange={(e) => setTrackInput(e.target.value)}
                  placeholder="EMD-CARE-YYMMDD-XXXX"
                  aria-label="Track Ticket ID"
                  className="flex-1 px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#1769AA] hover:bg-[#12548A] rounded-lg"
                >
                  Track
                </button>
              </form>
              {trackResult && (
                <div className="p-4 rounded-xl bg-[#EEF5FC] border border-[#1769AA]/20 space-y-3 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-mono font-bold text-[#0F1F2E]">{trackResult.ticketId}</p>
                    {trackResult.priority && (
                      <span className="px-2 py-0.5 text-[11px] font-bold rounded bg-white text-[#1769AA] border border-[#1769AA]/20">
                        {trackResult.priority}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-700">
                    {trackResult.category} · Current Status:{' '}
                    <strong className={trackResult.status === 'REJECTED' ? 'text-red-700' : 'text-[#159447]'}>
                      {trackResult.status.replace(/_/g, ' ')}
                    </strong>
                  </p>
                  {trackResult.status !== 'REJECTED' && (
                    <div className="grid grid-cols-3 gap-1.5 pt-1">
                      {COMPLAINT_STATUS_FLOW.map((step, idx) => {
                        const done = trackedStepIndex >= idx;
                        return (
                          <div
                            key={step}
                            className={`px-2 py-1 rounded text-[10px] font-semibold text-center ${
                              done
                                ? 'bg-[#159447] text-white'
                                : 'bg-white text-slate-500 border border-slate-200'
                            }`}
                          >
                            {step.replace(/_/g, ' ')}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
              {trackMissing && (
                <p className="text-xs text-slate-600">
                  No ticket found with that ID. Verify the spelling or contact EMD CARE on WhatsApp ({whatsappNum}).
                </p>
              )}
            </div>

            <div className="bg-[#EAF7EE]/65 border border-[#159447]/25 rounded-xl p-6 space-y-3">
              <h3 className="text-base font-bold text-[#0F1F2E]">Direct EMD CARE Channels</h3>
              <p className="text-sm text-slate-700">
                WhatsApp Support: <strong className="tabular-nums">{whatsappNum}</strong>
              </p>
              <p className="text-sm text-slate-700">
                Call Support: <strong className="tabular-nums">{callNum}</strong>
              </p>
              <p className="text-sm text-slate-700">
                Email: <strong>{siteContent.contactEmail || SUPPORT_EMAIL}</strong>
              </p>
              <p className="text-xs text-slate-600">{siteContent.supportHours}</p>
              <div className="flex flex-wrap gap-2 pt-1">
                <a
                  href={buildWhatsAppSupportUrl('Hello EMD CARE Support Desk, I need help.', whatsappNum)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#159447] hover:bg-[#107638] rounded-lg"
                >
                  <MessageSquare className="w-4 h-4" />
                  Chat on WhatsApp
                </a>
                <button
                  type="button"
                  onClick={() => onNavigate('customer-login')}
                  className="px-4 py-2 text-xs font-semibold text-[#1769AA] bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
                >
                  Open Customer Portal
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>
    );
  }

  if (activePage === 'contact') {
    return (
      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-10">
        <div className="space-y-2">
          <p className="text-sm font-semibold text-[#159447]">Contact Us</p>
          <h1 className="text-3xl font-bold tracking-tight text-[#0F1F2E]">
            Emerald Medical Distributors — Bikaner & Nokha
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            Reach out for wholesale pharmaceutical distribution enquiries, pharmacy account verification, GST billing, or EMD CARE support.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
            <MapPin className="w-5 h-5 text-[#159447]" />
            <h2 className="text-base font-bold text-[#0F1F2E]">Headquarters & Coverage</h2>
            <p className="text-sm text-slate-600">{siteContent.contactAddress}</p>
            <p className="text-xs font-semibold text-[#159447]">Active Delivery: Bikaner & Nokha Only</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
            <Phone className="w-5 h-5 text-[#1769AA]" />
            <h2 className="text-base font-bold text-[#0F1F2E]">WhatsApp & Call Desk</h2>
            <p className="text-sm text-slate-700 tabular-nums">
              WhatsApp: <strong>{whatsappNum}</strong>
            </p>
            <p className="text-sm text-slate-700 tabular-nums">
              Call: <strong>{callNum}</strong>
            </p>
            <a
              href={buildWhatsAppSupportUrl('Hello EMD PHARMA, contacting from website.', whatsappNum)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block text-xs font-semibold text-[#159447] hover:underline pt-1"
            >
              Open WhatsApp Chat
            </a>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
            <Mail className="w-5 h-5 text-[#159447]" />
            <h2 className="text-base font-bold text-[#0F1F2E]">Official Email</h2>
            <p className="text-sm text-slate-600 break-all">{siteContent.contactEmail}</p>
            <p className="text-xs text-slate-500">{siteContent.supportHours}</p>
          </div>
        </div>

        <DeliveryTrackerWidget siteContent={siteContent} lang={lang} compact />
      </main>
    );
  }

  if (activePage === 'returns') {
    return (
      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-6">
        <p className="text-sm font-semibold text-[#159447]">Wholesale Returns & Credit Notes</p>
        <h1 className="text-3xl font-bold tracking-tight text-[#0F1F2E]">Return & Credit Note Policy</h1>
        <div className="space-y-4 text-sm text-slate-700 leading-relaxed bg-white border border-slate-200 rounded-xl p-6">
          <p>{siteContent.returnPolicyBody}</p>
          <p className="text-xs text-slate-500">
            For damaged, wrong-product, or near-expiry batch complaints, submit a request through your Customer Portal or EMD CARE Help Desk ({whatsappNum} / {siteContent.contactEmail}).
          </p>
        </div>
      </main>
    );
  }

  if (activePage === 'privacy') {
    return (
      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-6">
        <p className="text-sm font-semibold text-[#1769AA]">Legal & Data Governance</p>
        <h1 className="text-3xl font-bold tracking-tight text-[#0F1F2E]">Privacy Policy</h1>
        <div className="space-y-4 text-sm text-slate-700 leading-relaxed">
          <p>{siteContent.privacyBody}</p>
          <h2 className="text-base font-bold text-[#0F1F2E] pt-2">1. Information Collected</h2>
          <p>
            When you sign in via Google Authentication or submit a Connect EMD / EMD CARE form, we collect your name, email address, phone number, pharmacy name, address, Drug Licence Number, and optional GSTIN strictly for B2B verification, GST invoicing, and support resolution.
          </p>
          <h2 className="text-base font-bold text-[#0F1F2E] pt-2">2. Access Isolation & Security</h2>
          <p>
            Customer records, wholesale orders, financial ledger entries, uploaded tax invoices, and EMD CARE support threads are protected by Firebase Authentication and Firestore Security Rules. Each customer can view only their own records; private staff internal notes are never exposed to customers.
          </p>
          <h2 className="text-base font-bold text-[#0F1F2E] pt-2">3. Account Deletion & Corrections</h2>
          <p>
            Registered customers may update permitted business profile details or submit an account deletion request from Account Settings, or contact {siteContent.contactEmail} / {whatsappNum}.
          </p>
        </div>
      </main>
    );
  }

  // Terms & Conditions
  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-6">
      <p className="text-sm font-semibold text-[#1769AA]">Regulatory & Wholesale Terms</p>
      <h1 className="text-3xl font-bold tracking-tight text-[#0F1F2E]">Terms & Conditions</h1>
      <div className="space-y-4 text-sm text-slate-700 leading-relaxed">
        <p>{siteContent.termsBody}</p>
        <h2 className="text-base font-bold text-[#0F1F2E] pt-2">1. Licensed B2B Distribution Only</h2>
        <p>
          EMD PHARMA (Emerald Medical Distributors) supplies strictly to legally authorized wholesale buyers in Bikaner and Nokha holding valid Drug Licences. Newly signed-in customers can inspect their dashboard and upload KYC documents immediately, while wholesale ordering, special rates, ledger, and GST invoices activate upon Admin approval.
        </p>
        <h2 className="text-base font-bold text-[#0F1F2E] pt-2">2. Price Locking & Historical Invoices</h2>
        <p>
          Dynamic catalogue price updates apply only to new wholesale orders. Confirmed orders and issued GST invoices retain their original agreed unit prices and tax calculations permanently.
        </p>
        <h2 className="text-base font-bold text-[#0F1F2E] pt-2">3. Invoices, Credit Notes & Support</h2>
        <p>
          Only verified GST invoices and Credit Notes issued by authorized EMD PHARMA personnel are binding. Report any discrepancy via EMD CARE ({whatsappNum} / {callNum} / {siteContent.contactEmail}).
        </p>
      </div>
    </main>
  );
}
