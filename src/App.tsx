import React, { useCallback, useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import {
  GlobalSearchModal,
  PublicFooter,
  PublicHeader,
} from './components/public/PublicHeaderFooter';
import { PublicPages } from './components/public/PublicPages';
import { EmdStorePage } from './components/public/EmdStorePage';
import { FloatingHelpDrawer } from './components/public/FloatingHelpDrawer';
import {
  AuthScreen,
  CustomerApprovalWaitingScreen,
  EmailVerificationGate,
} from './components/auth/AuthScreens';
import { CustomerPortal } from './components/customer/CustomerPortal';
import { AdminPanel } from './components/admin/AdminPanel';
import { PaymentCenter, PolicyCenter } from './components/public/LegalPaymentCenter';
import { DEFAULT_SITE_CONTENT, t } from './lib/businessLogic';
import {
  fetchAnnouncements,
  fetchCategories,
  fetchProducts,
  fetchSiteContent,
} from './lib/firestoreService';
import type {
  AnnouncementItem,
  Category,
  LanguageCode,
  OrderEnquiryItem,
  Product,
  PublicPage,
  SiteContent,
  UserProfile,
} from './types/emd';

type PortalView = 'public' | 'customer' | 'admin';

const VALID_PUBLIC_PAGES: PublicPage[] = [
  'home',
  'store',
  'about',
  'products',
  'categories',
  'connect',
  'help',
  'contact',
  'privacy',
  'terms',
  'returns',
  'policies',
  'payments',
  'customer-login',
  'admin-login',
];

const STORE_CART_STORAGE_KEY = 'emd_store_cart_v1';

function getInitialStoreCart(): OrderEnquiryItem[] {
  try {
    const raw = window.localStorage.getItem(STORE_CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as OrderEnquiryItem[]) : [];
  } catch {
    return [];
  }
}

function getInitialPageFromUrl(): PublicPage {
  try {
    const path = window.location.pathname.toLowerCase();
    if (path === '/admin' || path === '/admin/') return 'admin-login';
    if (path === '/store' || path === '/emd-store') return 'store';
    const params = new URLSearchParams(window.location.search);
    const p = params.get('page') as PublicPage | null;
    if (p && VALID_PUBLIC_PAGES.includes(p)) return p;
  } catch {
    // Ignore URL parse issues
  }
  return 'home';
}

function getInitialLanguage(): LanguageCode {
  try {
    const saved = window.localStorage.getItem('emd_lang');
    if (saved === 'hi' || saved === 'en') return saved;
  } catch {
    // Ignore storage issues
  }
  return 'en';
}

function EmdPharmaShell() {
  const {
    user,
    resolvedEmail,
    resolvedEmailVerified,
    profile,
    staffAccount,
    authReady,
    profileLoading,
    isSuperAdmin,
    isAdmin,
    isApprovedCustomer,
  } = useAuth();

  const [portalView, setPortalView] = useState<PortalView>('public');
  const [activePage, setActivePage] = useState<PublicPage>(getInitialPageFromUrl);
  const [lang, setLang] = useState<LanguageCode>(getInitialLanguage);
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false);

  // Strict 3-second maximum cap on the "Verifying your EMD PHARMA wholesale account..." screen
  const [verificationTimedOut, setVerificationTimedOut] = useState(false);

  const [siteContent, setSiteContent] = useState<SiteContent>(DEFAULT_SITE_CONTENT);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [loadingCatalogue, setLoadingCatalogue] = useState(true);
  const [enquiryCart, setEnquiryCart] = useState<OrderEnquiryItem[]>([]);
  const [storeCart, setStoreCart] = useState<OrderEnquiryItem[]>(getInitialStoreCart);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORE_CART_STORAGE_KEY, JSON.stringify(storeCart));
    } catch {
      // Ignore storage quota issues
    }
  }, [storeCart]);

  const handleChangeLang = useCallback((next: LanguageCode) => {
    setLang(next);
    try {
      window.localStorage.setItem('emd_lang', next);
    } catch {
      // Ignore storage issues
    }
  }, []);

  const loadPublicData = useCallback(async () => {
    setLoadingCatalogue(true);
    try {
      const [content, cats, prods, anns] = await Promise.all([
        fetchSiteContent(),
        fetchCategories(false).catch(() => [] as Category[]),
        fetchProducts(false).catch(() => [] as Product[]),
        fetchAnnouncements('public').catch(() => [] as AnnouncementItem[]),
      ]);
      setSiteContent(content);
      setCategories(cats);
      setProducts(prods);
      setAnnouncements(anns);
    } finally {
      setLoadingCatalogue(false);
    }
  }, []);

  useEffect(() => {
    void loadPublicData();
  }, [loadPublicData]);

  // Sync live Website Builder branding (title, SEO, favicon, CSS variables)
  useEffect(() => {
    if (siteContent.seoTitle || siteContent.websiteTitle) {
      document.title = siteContent.seoTitle || siteContent.websiteTitle || 'EMD PHARMA';
    }
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc && siteContent.seoDescription) {
      metaDesc.setAttribute('content', siteContent.seoDescription);
    }
    if (siteContent.primaryColor) {
      document.documentElement.style.setProperty('--emd-primary', siteContent.primaryColor);
    }
    if (siteContent.secondaryColor) {
      document.documentElement.style.setProperty('--emd-secondary', siteContent.secondaryColor);
    }
    if (siteContent.faviconUrl) {
      let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.head.appendChild(link);
      }
      link.href = siteContent.faviconUrl;
    }
  }, [siteContent]);

  // Cap customer verification overlay to at most 3 seconds
  useEffect(() => {
    if (portalView !== 'customer' || !user || isAdmin) {
      setVerificationTimedOut(false);
      return;
    }
    if (!profileLoading && profile) {
      setVerificationTimedOut(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setVerificationTimedOut(true);
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [portalView, user, isAdmin, profileLoading, profile]);

  // Automatically route after login on auth pages
  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      if (portalView !== 'public') {
        setPortalView('public');
      }
      return;
    }

    if (activePage === 'admin-login' && isAdmin) {
      setPortalView('admin');
      setActivePage('home');
      return;
    }

    if (activePage === 'customer-login') {
      if (isAdmin) {
        setPortalView('admin');
      } else {
        setPortalView('customer');
      }
      setActivePage('home');
    }
  }, [authReady, user, isAdmin, activePage, portalView]);

  const navigatePublic = useCallback(
    (page: PublicPage) => {
      if (page === 'admin-login' && isAdmin && user) {
        setPortalView('admin');
        setActivePage('home');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      setPortalView('public');
      setActivePage(page);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [isAdmin, user]
  );

  const handlePrimaryHeaderCta = () => {
    if (isAdmin) {
      setPortalView('admin');
      return;
    }
    if (user) {
      setPortalView('customer');
      return;
    }
    navigatePublic('customer-login');
  };

  const handleAddProductToEnquiry = (product: Product) => {
    if (!user) {
      navigatePublic('customer-login');
      return;
    }
    if (!isApprovedCustomer) {
      // Open Customer Portal immediately so customer sees their dashboard + approval prompt for ordering
      setPortalView('customer');
      return;
    }

    setEnquiryCart((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      if (existing) {
        return prev.map((i) =>
          i.productId === product.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          productName: product.name,
          brand: product.brand,
          sku: product.sku,
          packSize: product.packSize,
          quantity: Math.max(1, product.minOrderQty || 1),
          hsnCode: product.hsnCode || '3004',
          mrp: product.mrp,
          agreedUnitPrice: product.wholesalePrice || product.mrp || 0,
          purchaseCost: product.purchasePrice,
          discountPercent: product.discountPercent,
          gstPercent: product.gstPercent ?? 12,
        },
      ];
    });
    setPortalView('customer');
  };

  // 1. Render Admin Panel strictly when Super Admin or Active Staff is signed in
  if (portalView === 'admin' && isAdmin && user) {
    return (
      <AdminPanel
        adminUid={user.uid}
        adminEmail={resolvedEmail || user.email || 'EMDPHARMATEAM@GMAIL.COM'}
        isSuperAdmin={isSuperAdmin}
        staffAccount={staffAccount}
        siteContent={siteContent}
        onReloadPublicData={loadPublicData}
        onBackToWebsite={() => navigatePublic('home')}
      />
    );
  }

  // 2. Render Customer Portal (with max 3s verification & immediate open dashboard for PENDING + APPROVED)
  if (portalView === 'customer' && user && !isAdmin) {
    if (!resolvedEmailVerified) {
      return (
        <div className="min-h-screen flex flex-col bg-white">
          <PublicHeader
            activePage={activePage}
            onNavigate={navigatePublic}
            primaryCtaLabel="Customer Dashboard"
            onPrimaryCta={() => setPortalView('customer')}
            siteContent={siteContent}
            lang={lang}
            onChangeLang={handleChangeLang}
          />
          <EmailVerificationGate
            email={resolvedEmail || user.email || ''}
            onBackHome={() => navigatePublic('home')}
          />
          <FloatingHelpDrawer
            currentUserId={user.uid}
            userEmail={resolvedEmail || user.email}
            userName={user.displayName}
            siteContent={siteContent}
          />
        </div>
      );
    }

    if ((profileLoading || !profile) && !verificationTimedOut) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
          <div className="bg-white border border-slate-200 rounded-xl p-8 max-w-md w-full text-center space-y-3 shadow-xs">
            <div className="w-8 h-8 border-2 border-[#159447] border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-sm font-semibold text-[#0F1F2E]">
              Verifying your EMD PHARMA wholesale account...
            </p>
            <p className="text-xs text-slate-500">
              Opening your Customer Dashboard shortly...
            </p>
          </div>
        </div>
      );
    }

    const effectiveProfile: UserProfile = profile || {
      uid: user.uid,
      displayName:
        user.displayName ||
        (resolvedEmail || user.email || '').split('@')[0] ||
        'Wholesale Customer',
      email: resolvedEmail || user.email || '',
      photoURL: user.photoURL || '',
      role: 'customer',
      status: 'PENDING',
      pharmacyName: '',
      ownerName: user.displayName || '',
      phone: '',
      city: '',
      address: '',
      drugLicenceNumber: '',
      gstNumber: '',
      businessType: '',
      deletionRequested: false,
      adminNote: '',
    };

    // Only REJECTED or BLOCKED accounts are held at the status screen.
    // Both PENDING and APPROVED customers immediately open CustomerPortal;
    // sensitive wholesale actions inside CustomerPortal require Admin Approval.
    if (effectiveProfile.status === 'REJECTED' || effectiveProfile.status === 'BLOCKED') {
      return (
        <div className="min-h-screen flex flex-col bg-white">
          <PublicHeader
            activePage={activePage}
            onNavigate={navigatePublic}
            primaryCtaLabel="Account Status"
            onPrimaryCta={() => setPortalView('customer')}
            siteContent={siteContent}
            lang={lang}
            onChangeLang={handleChangeLang}
          />
          <CustomerApprovalWaitingScreen
            profile={effectiveProfile}
            siteContent={siteContent}
            onBackHome={() => navigatePublic('home')}
          />
          <PublicFooter
            siteContent={siteContent}
            lang={lang}
            onChangeLang={handleChangeLang}
            onNavigate={navigatePublic}
            onOpenGlobalSearch={() => setGlobalSearchOpen(true)}
          />
          <FloatingHelpDrawer
            currentUserId={user.uid}
            profile={effectiveProfile}
            userEmail={user.email}
            userName={user.displayName}
            siteContent={siteContent}
          />
        </div>
      );
    }

    return (
      <CustomerPortal
        profile={effectiveProfile}
        siteContent={siteContent}
        categories={categories}
        products={products}
        enquiryCart={enquiryCart}
        onUpdateCart={setEnquiryCart}
        onBackToWebsite={() => navigatePublic('home')}
      />
    );
  }

  const primaryCtaLabel = isAdmin
    ? 'EMD DESK Admin'
    : user
    ? 'Customer Dashboard'
    : t(lang, 'customerLogin');

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#0F1F2E]">
      <PublicHeader
        activePage={activePage}
        onNavigate={navigatePublic}
        primaryCtaLabel={primaryCtaLabel}
        onPrimaryCta={handlePrimaryHeaderCta}
        siteContent={siteContent}
        lang={lang}
        onChangeLang={handleChangeLang}
        storeCartCount={storeCart.length}
      />

      <div className="flex-1">
        {activePage === 'customer-login' ? (
          <AuthScreen
            key="customer-auth"
            mode="customer"
            siteContent={siteContent}
            onBackHome={() => navigatePublic('home')}
            onSwitchMode={(next) =>
              navigatePublic(next === 'admin' ? 'admin-login' : 'customer-login')
            }
            onAuthSuccess={(target) => {
              setPortalView(target);
              setActivePage('home');
            }}
          />
        ) : activePage === 'admin-login' ? (
          <AuthScreen
            key="admin-auth"
            mode="admin"
            siteContent={siteContent}
            onBackHome={() => navigatePublic('home')}
            onSwitchMode={(next) =>
              navigatePublic(next === 'admin' ? 'admin-login' : 'customer-login')
            }
            onAuthSuccess={(target) => {
              setPortalView(target);
              setActivePage('home');
            }}
          />
        ) : activePage === 'store' ? (
          <EmdStorePage
            siteContent={siteContent}
            lang={lang}
            categories={categories}
            products={products}
            loadingCatalogue={loadingCatalogue}
            storeCart={storeCart}
            onUpdateStoreCart={setStoreCart}
            onNavigate={navigatePublic}
            currentUserId={user?.uid}
            profile={profile}
          />
        ) : activePage === 'policies' ? (
          <PolicyCenter />
        ) : activePage === 'payments' ? (
          <PaymentCenter />
        ) : (
          <PublicPages
            activePage={activePage}
            siteContent={siteContent}
            lang={lang}
            categories={categories}
            products={products}
            announcements={announcements}
            loadingCatalogue={loadingCatalogue}
            selectedCategoryId={selectedCategoryId}
            onSelectCategoryId={setSelectedCategoryId}
            selectedProduct={selectedProduct}
            onSelectProduct={setSelectedProduct}
            onNavigate={navigatePublic}
            onAddProductToEnquiry={handleAddProductToEnquiry}
            isApprovedCustomer={isApprovedCustomer}
            currentUserId={user?.uid}
            profile={profile}
          />
        )}
      </div>

      <PublicFooter
        siteContent={siteContent}
        lang={lang}
        onChangeLang={handleChangeLang}
        onNavigate={navigatePublic}
        onOpenGlobalSearch={() => setGlobalSearchOpen(true)}
      />

      <GlobalSearchModal
        open={globalSearchOpen}
        onClose={() => setGlobalSearchOpen(false)}
        products={products}
        onSelectPage={navigatePublic}
        onSelectProduct={(p) => {
          setSelectedProduct(p);
          setActivePage('products');
        }}
      />

      <FloatingHelpDrawer
        currentUserId={user?.uid}
        profile={profile}
        userEmail={resolvedEmail || user?.email}
        userName={user?.displayName}
        siteContent={siteContent}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <EmdPharmaShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
