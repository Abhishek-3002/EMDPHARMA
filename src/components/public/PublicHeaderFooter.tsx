import React, { useEffect, useState } from 'react';
import { Globe, MapPin, Menu, MessageSquare, Phone, Search, X } from 'lucide-react';
import { EmdLogoMark } from '../BrandMark';
import {
  buildWhatsAppSupportUrl,
  SUPPORT_CALL,
  SUPPORT_WHATSAPP,
  t,
} from '../../lib/businessLogic';
import type { LanguageCode, Product, PublicPage, SiteContent } from '../../types/emd';

interface PublicHeaderProps {
  activePage: PublicPage;
  onNavigate: (page: PublicPage) => void;
  primaryCtaLabel: string;
  onPrimaryCta: () => void;
  siteContent: SiteContent;
  lang: LanguageCode;
  onChangeLang: (lang: LanguageCode) => void;
  storeCartCount?: number;
}

export function PublicHeader({
  activePage,
  onNavigate,
  primaryCtaLabel,
  onPrimaryCta,
  siteContent,
  lang,
  onChangeLang,
  storeCartCount = 0,
}: PublicHeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: Array<{ id: PublicPage; label: string }> = [
    { id: 'home', label: t(lang, 'navHome') },
    { id: 'store', label: t(lang, 'navStore') },
    { id: 'products', label: t(lang, 'navProducts') },
    { id: 'about', label: t(lang, 'navAbout') },
    { id: 'connect', label: t(lang, 'navConnect') },
    { id: 'help', label: t(lang, 'navHelp') },
  ];

  const brandName = siteContent.companyName || 'EMD PHARMA';
  const whatsappNum = siteContent.whatsappNumber || SUPPORT_WHATSAPP;
  const callNum = siteContent.callNumber || SUPPORT_CALL;

  return (
    <div className="sticky top-0 z-30">
      {/* Compact Service & Language Strip */}
      <div className="bg-[#0F1F2E] text-slate-200 text-xs border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-1.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0 truncate">
            <span className="inline-flex items-center gap-1.5 font-medium text-[#7ee3a2] truncate">
              <MapPin className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{t(lang, 'onlyBikanerNokhaNote')}</span>
            </span>
            <span className="hidden md:inline text-slate-500">|</span>
            <a
              href={buildWhatsAppSupportUrl('Hello EMD PHARMA, I have a wholesale enquiry.', whatsappNum)}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden md:inline-flex items-center gap-1 hover:text-white tabular-nums shrink-0"
            >
              <MessageSquare className="w-3 h-3 text-[#7ee3a2]" />
              WhatsApp: {whatsappNum}
            </a>
            <span className="hidden lg:inline text-slate-500">|</span>
            <a
              href={`tel:${callNum.replace(/[^0-9+]/g, '')}`}
              className="hidden lg:inline-flex items-center gap-1 hover:text-white tabular-nums shrink-0"
            >
              <Phone className="w-3 h-3 text-sky-300" />
              Call: {callNum}
            </a>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('admin-login')}
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white font-semibold whitespace-nowrap shrink-0 transition-colors"
            >
              <span>{t(lang, 'adminLogin')}</span>
            </button>
            <button
              type="button"
              data-testid="language-toggle-btn"
              onClick={() => onChangeLang(lang === 'en' ? 'hi' : 'en')}
              className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-white font-semibold whitespace-nowrap shrink-0 transition-colors"
              aria-label="Switch language between English and Hindi"
            >
              <Globe className="w-3 h-3 text-[#7ee3a2]" />
              <span>{lang === 'en' ? 'EN / हिंदी' : 'हिंदी / EN'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main 3-Zone Header */}
      <header className="bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
          {/* Zone 1: Brand Logo & Wordmark */}
          <button
            type="button"
            onClick={() => {
              onNavigate('home');
              setMobileMenuOpen(false);
            }}
            className="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight text-[#0F1F2E] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#159447]"
          >
            <EmdLogoMark
              logoUrl={siteContent.logoUrl}
              alt={`${brandName} Logo`}
              className="h-9 w-24 shrink-0"
            />
            <span className="sr-only sm:not-sr-only text-base font-extrabold tracking-tight text-[#0F1F2E]">
              {brandName}
            </span>
          </button>

          {/* Zone 2: Clean single-line navigation links */}
          <nav
            aria-label="Main navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            {navItems.map((item) => {
              const isActive =
                activePage === item.id ||
                (item.id === 'products' && activePage === 'categories');
              const isStore = item.id === 'store';
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 inline-flex items-center gap-1.5 ${
                    isActive
                      ? 'text-[#159447] border-[#159447] font-semibold'
                      : isStore
                      ? 'text-[#159447] border-transparent hover:border-[#159447] font-semibold'
                      : 'border-transparent hover:text-[#0F1F2E] hover:border-slate-300'
                  }`}
                >
                  <span>{item.label}</span>
                  {isStore && storeCartCount > 0 && (
                    <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-[#159447] text-white leading-none">
                      {storeCartCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action + Mobile Menu Trigger */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onPrimaryCta}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#159447] hover:bg-[#107638] rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#159447]"
            >
              {primaryCtaLabel}
            </button>
            <button
              type="button"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onNavigate(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
                  activePage === item.id
                    ? 'bg-[#EAF7EE] text-[#159447]'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                onNavigate('categories');
                setMobileMenuOpen(false);
              }}
              className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Product Categories
            </button>
            <button
              type="button"
              onClick={() => {
                onNavigate('contact');
                setMobileMenuOpen(false);
              }}
              className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Contact Us
            </button>
            <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-2 text-xs">
              <a
                href={buildWhatsAppSupportUrl('Hello EMD PHARMA, contacting from mobile site.', whatsappNum)}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-lg bg-[#EAF7EE] text-[#159447] font-semibold"
              >
                WhatsApp: {whatsappNum}
              </a>
              <a
                href={`tel:${callNum.replace(/[^0-9+]/g, '')}`}
                className="px-3 py-1.5 rounded-lg bg-[#EEF5FC] text-[#1769AA] font-semibold"
              >
                Call: {callNum}
              </a>
            </div>
          </div>
        )}
      </header>
    </div>
  );
}

interface PublicFooterProps {
  siteContent: SiteContent;
  lang: LanguageCode;
  onChangeLang: (lang: LanguageCode) => void;
  onNavigate: (page: PublicPage) => void;
  onOpenGlobalSearch: () => void;
}

export function PublicFooter({
  siteContent,
  lang,
  onChangeLang,
  onNavigate,
  onOpenGlobalSearch,
}: PublicFooterProps) {
  const brandName = siteContent.companyName || 'EMD PHARMA';
  const whatsappNum = siteContent.whatsappNumber || SUPPORT_WHATSAPP;
  const callNum = siteContent.callNumber || SUPPORT_CALL;

  return (
    <footer className="bg-[#0F1F2E] text-slate-300 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-5 space-y-4">
            <div className="flex items-center gap-3">
              <EmdLogoMark
                logoUrl={siteContent.logoUrl}
                onDark
                className="h-9 w-24 shrink-0"
              />
              <span className="text-base font-bold text-white tracking-tight">
                {brandName} | Emerald Medical Distributors
              </span>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed max-w-md">
              {siteContent.footerNotice}
            </p>
            <div className="text-sm text-slate-300 space-y-1.5 pt-1">
              <p>{siteContent.contactAddress}</p>
              <p>
                Email:{' '}
                <a
                  href={`mailto:${siteContent.contactEmail}`}
                  className="text-white hover:underline"
                >
                  {siteContent.contactEmail}
                </a>
              </p>
              <p>
                WhatsApp Support:{' '}
                <a
                  href={buildWhatsAppSupportUrl('Hello EMD PHARMA, I have a wholesale query.', whatsappNum)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#7ee3a2] hover:underline tabular-nums font-medium"
                >
                  {whatsappNum}
                </a>
              </p>
              <p>
                Call Desk:{' '}
                <a
                  href={`tel:${callNum.replace(/[^0-9+]/g, '')}`}
                  className="text-white hover:underline tabular-nums"
                >
                  {callNum}
                </a>
              </p>
              {siteContent.businessDrugLicence && (
                <p className="text-xs text-slate-400">DL No: {siteContent.businessDrugLicence}</p>
              )}
              {siteContent.businessGstNumber && (
                <p className="text-xs text-slate-400">GSTIN: {siteContent.businessGstNumber}</p>
              )}
            </div>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h3 className="text-sm font-semibold text-white">Company & Catalogue</h3>
            <ul className="space-y-2 text-sm">
              <li>
                <button type="button" onClick={() => onNavigate('home')} className="hover:text-white transition-colors">
                  {t(lang, 'navHome')}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('about')} className="hover:text-white transition-colors">
                  About EMD PHARMA
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('products')} className="hover:text-white transition-colors">
                  Products
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('categories')} className="hover:text-white transition-colors">
                  Product Categories
                </button>
              </li>
              <li>
                <button type="button" onClick={onOpenGlobalSearch} className="hover:text-white transition-colors inline-flex items-center gap-1.5">
                  <Search className="w-3.5 h-3.5" />
                  Search Website
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4 space-y-3">
            <h3 className="text-sm font-semibold text-white">EMD STORE & Support</h3>
            <ul className="space-y-2 text-sm">
              <li>
                <button type="button" onClick={() => onNavigate('store')} className="hover:text-white transition-colors font-medium text-[#7ee3a2]">
                  EMD STORE — Wholesale Ordering
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('connect')} className="hover:text-white transition-colors">
                  Connect EMD (Wholesale Onboarding)
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('help')} className="hover:text-white transition-colors">
                  Support — Help & Complaint Center
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('contact')} className="hover:text-white transition-colors">
                  Contact Us
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('returns')} className="hover:text-white transition-colors">
                  Return & Credit Note Policy
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('privacy')} className="hover:text-white transition-colors">
                  Privacy Policy
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('terms')} className="hover:text-white transition-colors">
                  Terms & Conditions
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('policies')} className="hover:text-white transition-colors font-semibold text-[#7ee3a2]">
                  Legal & Policies Center
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('payments')} className="hover:text-white transition-colors">
                  Digital Payment Center
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-6 pb-8 sm:pb-4 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <p>
            © {new Date().getFullYear()} {brandName} — Emerald Medical Distributors, Bikaner & Nokha, Rajasthan, India.
          </p>
          <div className="flex items-center gap-5 sm:pr-28">
            <button
              type="button"
              onClick={() => onChangeLang(lang === 'en' ? 'hi' : 'en')}
              className="text-xs text-slate-300 hover:text-white transition-colors"
            >
              {lang === 'en' ? 'हिंदी में देखें' : 'View in English'}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('admin-login')}
              className="text-xs font-semibold text-slate-300 hover:text-[#7ee3a2] transition-colors"
            >
              Admin Login
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}

interface GlobalSearchModalProps {
  open: boolean;
  onClose: () => void;
  products: Product[];
  onSelectPage: (page: PublicPage) => void;
  onSelectProduct: (product: Product) => void;
}

const STATIC_PAGES: Array<{ page: PublicPage; title: string; subtitle: string }> = [
  { page: 'store', title: 'EMD STORE', subtitle: 'B2B wholesale shopping cart, live rates & quick order submission' },
  { page: 'about', title: 'About EMD PHARMA', subtitle: 'Emerald Medical Distributors — Bikaner & Nokha, Rajasthan' },
  { page: 'products', title: 'Product Catalogue', subtitle: 'Search verified wholesale pharmaceuticals & pricing' },
  { page: 'categories', title: 'Product Categories', subtitle: 'Browse therapeutic and dosage groups' },
  { page: 'connect', title: 'Connect EMD', subtitle: 'Register your pharmacy or medical store' },
  { page: 'help', title: 'Support & Help Center', subtitle: 'Raise a complaint or track Ticket ID' },
  { page: 'contact', title: 'Contact Us', subtitle: 'WhatsApp +91 7357204736 · Call +91 8000540156' },
  { page: 'returns', title: 'Return Policy', subtitle: 'Wholesale return & GST credit note rules' },
  { page: 'privacy', title: 'Privacy Policy', subtitle: 'Data handling and licence verification privacy' },
  { page: 'terms', title: 'Terms & Conditions', subtitle: 'Authorized wholesale distribution terms' },
];

export function GlobalSearchModal({
  open,
  onClose,
  products,
  onSelectPage,
  onSelectProduct,
}: GlobalSearchModalProps) {
  const [term, setTerm] = useState('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (open) onClose();
      } else if (e.key === 'Escape' && open) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const q = term.trim().toLowerCase();
  const matchedPages = q
    ? STATIC_PAGES.filter(
        (p) =>
          p.title.toLowerCase().includes(q) || p.subtitle.toLowerCase().includes(q)
      )
    : STATIC_PAGES.slice(0, 5);

  const matchedProducts = q
    ? products
        .filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.brand.toLowerCase().includes(q) ||
            p.composition.toLowerCase().includes(q) ||
            p.sku.toLowerCase().includes(q) ||
            (p.barcode || '').toLowerCase().includes(q) ||
            p.categoryName.toLowerCase().includes(q)
        )
        .slice(0, 8)
    : products.slice(0, 4);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-start justify-center p-4 pt-20"
      role="dialog"
      aria-modal="true"
      aria-label="Global website search"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl overflow-hidden shadow-xl">
        <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-200">
          <Search className="w-5 h-5 text-slate-400 shrink-0" />
          <input
            type="search"
            autoFocus
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Search products, salt/composition, SKU, barcode, or pages..."
            className="w-full text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[65vh] overflow-y-auto p-4 space-y-5">
          <div>
            <p className="text-xs font-semibold text-slate-500 mb-2">Pages</p>
            {matchedPages.length === 0 ? (
              <p className="text-sm text-slate-500">No matching pages.</p>
            ) : (
              <div className="space-y-1">
                {matchedPages.map((item) => (
                  <button
                    key={item.page}
                    type="button"
                    onClick={() => {
                      onSelectPage(item.page);
                      onClose();
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-[#EAF7EE] transition-colors flex items-center justify-between gap-4"
                  >
                    <span className="text-sm font-medium text-slate-900">{item.title}</span>
                    <span className="text-xs text-slate-500 truncate">{item.subtitle}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <p className="text-xs font-semibold text-slate-500 mb-2">Catalogue Products</p>
            {matchedProducts.length === 0 ? (
              <p className="text-sm text-slate-500">
                {products.length === 0
                  ? 'No verified products have been published to the catalogue yet.'
                  : 'No products matched your search term.'}
              </p>
            ) : (
              <div className="space-y-1">
                {matchedProducts.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      onSelectProduct(p);
                      onClose();
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-[#EEF5FC] transition-colors flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{p.name}</p>
                      <p className="text-xs text-slate-500 truncate">
                        {p.brand} · {p.categoryName} · {p.sku}
                      </p>
                    </div>
                    <span className="text-xs font-medium text-[#1769AA] shrink-0">
                      {p.availabilityStatus.replace('_', ' ')}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
