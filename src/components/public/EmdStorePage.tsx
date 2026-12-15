import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BadgePercent,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  MapPin,
  Minus,
  Package,
  PackagePlus,
  Plus,
  Search,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  SlidersHorizontal,
  Sparkles,
  Tag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { ResilientImage } from '../BrandMark';
import {
  OrderConfirmationOverlay,
  type SubmittedOrderSummary,
} from '../shared/OrderConfirmationOverlay';
import {
  BRAND_IMAGES,
  checkDeliveryAvailability,
  formatCurrencyINR,
  ORDER_STATUS_PIPELINE,
  resolveEffectiveProductPrice,
  round2,
} from '../../lib/businessLogic';
import {
  fetchCustomerSpecialPrices,
  submitOrderEnquiry,
  trackOrderByCode,
} from '../../lib/firestoreService';
import type {
  Category,
  CustomerSpecialPrice,
  LanguageCode,
  OrderEnquiryItem,
  OrderEnquiryStatus,
  Product,
  PublicPage,
  SiteContent,
  UserProfile,
} from '../../types/emd';

interface EmdStorePageProps {
  siteContent: SiteContent;
  lang: LanguageCode;
  categories: Category[];
  products: Product[];
  loadingCatalogue: boolean;
  storeCart: OrderEnquiryItem[];
  onUpdateStoreCart: React.Dispatch<React.SetStateAction<OrderEnquiryItem[]>>;
  onNavigate: (page: PublicPage) => void;
  currentUserId?: string;
  profile?: UserProfile | null;
}

type StoreTab = 'all' | 'offers' | 'brands' | 'new' | 'recent';
type SortOption = 'name' | 'price-asc' | 'price-desc' | 'newest';

const RECENTLY_VIEWED_KEY = 'emd_store_recently_viewed_v1';

const PAYMENT_MODES = [
  'UPI',
  'Bank Transfer (NEFT/RTGS)',
  'Cash on Delivery',
  'Credit (Approved Accounts)',
];

function loadRecentlyViewedIds(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENTLY_VIEWED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === 'string').slice(0, 12)
      : [];
  } catch {
    return [];
  }
}

export function EmdStorePage({
  siteContent,
  lang,
  categories,
  products,
  loadingCatalogue,
  storeCart,
  onUpdateStoreCart,
  onNavigate,
  currentUserId,
  profile,
}: EmdStorePageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<StoreTab>('all');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedBrand, setSelectedBrand] = useState('');
  const [selectedAvailability, setSelectedAvailability] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('name');
  const [detailProduct, setDetailProduct] = useState<Product | null>(null);
  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>(loadRecentlyViewedIds);
  const [specialPrices, setSpecialPrices] = useState<CustomerSpecialPrice[]>([]);
  const [storeToast, setStoreToast] = useState<string | null>(null);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);

  // Track Order state
  const [trackOpen, setTrackOpen] = useState(false);
  const [trackCodeInput, setTrackCodeInput] = useState('');
  const [trackBusy, setTrackBusy] = useState(false);
  const [trackResult, setTrackResult] = useState<{
    enquiryCode: string;
    status: OrderEnquiryStatus;
    deliveryCity: string;
    updatedAt: string | null;
  } | null>(null);
  const [trackError, setTrackError] = useState('');

  // Custom wholesale medicine quick-add state
  const [customOpen, setCustomOpen] = useState(false);
  const [customMedName, setCustomMedName] = useState('');
  const [customBrand, setCustomBrand] = useState('');
  const [customPackSize, setCustomPackSize] = useState('10x10 Strip / Box');
  const [customQty, setCustomQty] = useState('10');
  const [customError, setCustomError] = useState('');

  // Checkout customer form state (pre-filled if signed in)
  const [buyerName, setBuyerName] = useState(profile?.ownerName || profile?.displayName || '');
  const [pharmacyName, setPharmacyName] = useState(profile?.pharmacyName || '');
  const [buyerPhone, setBuyerPhone] = useState(profile?.phone || '');
  const [buyerEmail, setBuyerEmail] = useState(profile?.email || '');
  const [deliveryCity, setDeliveryCity] = useState(profile?.city || 'Bikaner');
  const [deliveryPincode, setDeliveryPincode] = useState('334001');
  const [deliveryAddress, setDeliveryAddress] = useState(profile?.address || '');
  const [drugLicenceNumber, setDrugLicenceNumber] = useState(profile?.drugLicenceNumber || '');
  const [paymentMode, setPaymentMode] = useState(PAYMENT_MODES[0]);
  const [orderNotes, setOrderNotes] = useState('');
  const [checkoutErrors, setCheckoutErrors] = useState<Record<string, string>>({});
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [submitError, setSubmitError] = useState('');

  // Full-Page Green Confirmation Popup state
  const [submittedOrder, setSubmittedOrder] = useState<SubmittedOrderSummary | null>(null);

  const showToast = (msg: string) => {
    setStoreToast(msg);
    window.setTimeout(() => setStoreToast(null), 3500);
  };

  useEffect(() => {
    if (!profile) return;
    setBuyerName((prev) => prev || profile.ownerName || profile.displayName || '');
    setPharmacyName((prev) => prev || profile.pharmacyName || '');
    setBuyerPhone((prev) => prev || profile.phone || '');
    setBuyerEmail((prev) => prev || profile.email || '');
    setDeliveryCity((prev) => prev || profile.city || 'Bikaner');
    setDeliveryAddress((prev) => prev || profile.address || '');
    setDrugLicenceNumber((prev) => prev || profile.drugLicenceNumber || '');
  }, [profile]);

  useEffect(() => {
    if (!currentUserId || profile?.status !== 'APPROVED') {
      setSpecialPrices([]);
      return;
    }
    let active = true;
    fetchCustomerSpecialPrices(currentUserId)
      .then((list) => {
        if (active) setSpecialPrices(list);
      })
      .catch(() => {
        if (active) setSpecialPrices([]);
      });
    return () => {
      active = false;
    };
  }, [currentUserId, profile?.status]);

  const specialPriceMap = useMemo(() => {
    const map = new Map<string, CustomerSpecialPrice>();
    for (const sp of specialPrices) {
      map.set(sp.productId, sp);
    }
    return map;
  }, [specialPrices]);

  const customerSpecialDiscountPercent =
    profile?.status === 'APPROVED' && profile.specialDiscountEnabled
      ? Math.max(0, Math.min(15, Number(profile.specialDiscountPercent) || 0))
      : 0;

  const maxDiscount = siteContent.maxDiscountPercent ?? 25;

  const pricingForProduct = (p: Product) =>
    resolveEffectiveProductPrice(
      p,
      specialPriceMap.get(p.id) || null,
      maxDiscount,
      customerSpecialDiscountPercent
    );

  const recordRecentlyViewed = (productId: string) => {
    setRecentlyViewedIds((prev) => {
      const next = [productId, ...prev.filter((id) => id !== productId)].slice(0, 12);
      try {
        window.localStorage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  };

  const uniqueBrands = useMemo(
    () => Array.from(new Set(products.map((p) => p.brand).filter(Boolean))).sort(),
    [products]
  );

  const productCountByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of products) {
      map.set(p.categoryId, (map.get(p.categoryId) || 0) + 1);
    }
    return map;
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = products.filter((p) => {
      if (selectedCategory && p.categoryId !== selectedCategory) return false;
      if (selectedBrand && p.brand !== selectedBrand) return false;
      if (selectedAvailability && p.availabilityStatus !== selectedAvailability) return false;

      if (activeTab === 'offers') {
        const eff = resolveEffectiveProductPrice(
          p,
          specialPriceMap.get(p.id) || null,
          maxDiscount,
          customerSpecialDiscountPercent
        );
        if (eff.appliedDiscountPercent <= 0 && !eff.isSpecialCustomerRate) return false;
      } else if (activeTab === 'recent') {
        if (!recentlyViewedIds.includes(p.id)) return false;
      }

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

    if (activeTab === 'recent') {
      list = [...list].sort(
        (a, b) => recentlyViewedIds.indexOf(a.id) - recentlyViewedIds.indexOf(b.id)
      );
    } else if (activeTab === 'new' || sortBy === 'newest') {
      list = [...list].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    } else if (sortBy === 'price-asc') {
      list = [...list].sort(
        (a, b) =>
          (a.wholesalePrice || a.mrp || 0) - (b.wholesalePrice || b.mrp || 0)
      );
    } else if (sortBy === 'price-desc') {
      list = [...list].sort(
        (a, b) =>
          (b.wholesalePrice || b.mrp || 0) - (a.wholesalePrice || a.mrp || 0)
      );
    } else {
      list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    }

    return list;
  }, [
    products,
    searchQuery,
    selectedCategory,
    selectedBrand,
    selectedAvailability,
    activeTab,
    sortBy,
    recentlyViewedIds,
    specialPriceMap,
    maxDiscount,
    customerSpecialDiscountPercent,
  ]);

  const handleAddProductToCart = (p: Product) => {
    const resolved = pricingForProduct(p);
    const minQty = Math.max(1, p.minOrderQty || 1);
    recordRecentlyViewed(p.id);

    onUpdateStoreCart((prev) => {
      const existing = prev.find((i) => i.productId === p.id);
      if (existing) {
        return prev.map((i) =>
          i.productId === p.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [
        ...prev,
        {
          productId: p.id,
          productName: p.name,
          brand: p.brand || p.manufacturer || 'EMD PHARMA',
          sku: p.sku || 'SKU',
          packSize: p.packSize || 'Standard',
          quantity: minQty,
          hsnCode: p.hsnCode || '3004',
          batchNumber: p.batchDetails || '',
          expiryDate: p.expiryDate || '',
          mrp: p.mrp || 0,
          agreedUnitPrice: resolved.effectiveUnitPrice,
          purchaseCost: p.purchasePrice || 0,
          discountPercent: resolved.appliedDiscountPercent,
          gstPercent: p.gstPercent ?? 12,
        },
      ];
    });
    showToast(`Added "${p.name}" to your wholesale cart.`);
  };

  const handleUpdateQty = (productId: string, delta: number) => {
    onUpdateStoreCart((prev) =>
      prev
        .map((item) =>
          item.productId === productId
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleSetQty = (productId: string, qty: number) => {
    const safe = Math.max(1, Math.min(99999, Math.floor(qty) || 1));
    onUpdateStoreCart((prev) =>
      prev.map((item) =>
        item.productId === productId ? { ...item, quantity: safe } : item
      )
    );
  };

  const handleRemoveCartItem = (productId: string) => {
    onUpdateStoreCart((prev) => prev.filter((item) => item.productId !== productId));
  };

  const handleAddCustomMedicine = (e: React.FormEvent) => {
    e.preventDefault();
    setCustomError('');
    const name = customMedName.trim();
    const qty = Math.max(1, Math.floor(Number(customQty) || 0));
    if (name.length < 2) {
      setCustomError('Enter medicine name or salt composition (minimum 2 characters).');
      return;
    }
    const id = `custom_${Date.now().toString(36)}`;
    onUpdateStoreCart((prev) => [
      ...prev,
      {
        productId: id,
        productName: name,
        brand: customBrand.trim() || 'Wholesale Request',
        sku: 'CUSTOM-REQ',
        packSize: customPackSize.trim() || 'Standard Pack',
        quantity: qty,
        hsnCode: '3004',
        mrp: 0,
        agreedUnitPrice: 0,
        purchaseCost: 0,
        discountPercent: 0,
        gstPercent: 12,
      },
    ]);
    setCustomMedName('');
    setCustomBrand('');
    setCustomQty('10');
    setCustomOpen(false);
    showToast(`Added "${name}" (Qty ${qty}) to your wholesale cart.`);
  };

  const cartTotals = useMemo(() => {
    let subtotal = 0;
    let tax = 0;
    let totalUnits = 0;
    for (const item of storeCart) {
      const qty = Math.max(1, Number(item.quantity) || 1);
      const unit = Math.max(0, Number(item.agreedUnitPrice) || 0);
      const gst = Math.max(0, Number(item.gstPercent) || 0);
      const lineSub = round2(qty * unit);
      const lineTax = round2((lineSub * gst) / 100);
      subtotal += lineSub;
      tax += lineTax;
      totalUnits += qty;
    }
    return {
      subtotal: round2(subtotal),
      tax: round2(tax),
      total: round2(subtotal + tax),
      totalUnits,
    };
  }, [storeCart]);

  const deliveryCheck = useMemo(() => {
    const queryStr = deliveryPincode.trim() || deliveryCity.trim();
    return checkDeliveryAvailability(
      queryStr,
      siteContent.deliveryCities,
      siteContent.deliveryPincodes
    );
  }, [deliveryPincode, deliveryCity, siteContent.deliveryCities, siteContent.deliveryPincodes]);

  const handleTrackOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setTrackError('');
    setTrackResult(null);
    const code = trackCodeInput.trim().toUpperCase();
    if (code.length < 6) {
      setTrackError('Enter a valid Order ID (for example: EMD-STR-261215-ABCD).');
      return;
    }
    setTrackBusy(true);
    try {
      const result = await trackOrderByCode(code);
      if (!result) {
        setTrackError(`No order found with ID "${code}". Please check your Order ID and try again.`);
      } else {
        setTrackResult(result);
      }
    } finally {
      setTrackBusy(false);
    }
  };

  const handleSubmitStoreOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    const errs: Record<string, string> = {};

    if (storeCart.length === 0) {
      errs.cart = 'Add at least one medicine or product to your cart before submitting.';
    }
    if (buyerName.trim().length < 2) {
      errs.buyerName = 'Enter your full name (minimum 2 characters).';
    }
    if (pharmacyName.trim().length < 2) {
      errs.pharmacyName = 'Enter your Medical Store / Pharmacy name.';
    }
    const phoneDigits = buyerPhone.replace(/[^0-9]/g, '');
    if (phoneDigits.length < 10) {
      errs.buyerPhone = 'Enter a valid 10-digit mobile number.';
    }
    if (buyerEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(buyerEmail.trim())) {
      errs.buyerEmail = 'Enter a valid email address or leave blank.';
    }
    if (deliveryAddress.trim().length < 5) {
      errs.deliveryAddress = 'Enter complete pharmacy delivery address (minimum 5 characters).';
    }
    if (!deliveryCheck.available) {
      errs.deliveryZone =
        'Delivery is available exclusively in Bikaner & Nokha (valid PIN e.g. 334001 or 334803).';
    }

    setCheckoutErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSubmittingOrder(true);
    try {
      const itemsSnapshot = [...storeCart];
      const itemsSummary =
        itemsSnapshot
          .slice(0, 5)
          .map((it) => `${it.productName} × ${it.quantity}`)
          .join(', ') +
        (itemsSnapshot.length > 5 ? ` +${itemsSnapshot.length - 5} more` : '');

      const saved = await submitOrderEnquiry({
        customerId: currentUserId || 'EMD_STORE_GUEST',
        customerName: buyerName.trim(),
        pharmacyName: pharmacyName.trim(),
        customerEmail: buyerEmail.trim(),
        customerPhone: buyerPhone.trim(),
        deliveryAddress: deliveryAddress.trim(),
        drugLicenceNumber: drugLicenceNumber.trim(),
        paymentMode,
        orderSource: 'EMD_STORE',
        items: itemsSnapshot,
        notes: orderNotes.trim(),
        deliveryCity: deliveryCheck.zone || deliveryCity,
        deliveryPincode: deliveryPincode.trim(),
        subtotalAmount: cartTotals.subtotal,
        taxAmount: cartTotals.tax,
        totalAmount: cartTotals.total,
      });

      onUpdateStoreCart([]);
      setOrderNotes('');
      setCartDrawerOpen(false);
      setSubmittedOrder({
        orderCode: saved.enquiryCode,
        orderDateIso: saved.createdAtIso,
        customerName: buyerName.trim(),
        pharmacyName: pharmacyName.trim(),
        phone: buyerPhone.trim(),
        deliveryCity: deliveryCheck.zone || deliveryCity,
        deliveryPincode: deliveryPincode.trim(),
        totalAmount: cartTotals.total,
        itemCount: itemsSnapshot.length,
        itemsSummary,
        status: 'NEW',
      });
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Unable to submit order to EMD PHARMA backend. Please check your connection and retry.'
      );
    } finally {
      setSubmittingOrder(false);
    }
  };

  return (
    <main className="bg-[#F6F8FB] min-h-screen pb-28">
      {/* Modern Storefront Header + Integrated Search */}
      <section className="bg-[#0B1F2E] text-white border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-9 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#6EE7A8]">
                <ShoppingBag className="w-4 h-4" />
                <span>EMD STORE · Direct B2B Pharmacy Supply</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                {lang === 'hi'
                  ? 'EMD STORE — आधुनिक होलसेल फार्मेसी स्टोर'
                  : 'Modern Wholesale Medicine Storefront'}
              </h1>
              <p className="text-sm text-slate-300 max-w-2xl">
                {lang === 'hi'
                  ? 'बीकानेर और नोखा के मेडिकल स्टोर के लिए लाइव होलसेल रेट, बैच-वेरिफाइड स्टॉक और GST बिलिंग।'
                  : 'Live B2B rates, batch-verified stock, and GST-compliant billing exclusively for pharmacies in Bikaner & Nokha.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setTrackOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/15 text-white border border-white/15 transition-colors"
              >
                <Truck className="w-4 h-4 text-[#6EE7A8]" />
                Track Order
              </button>
              <button
                type="button"
                onClick={() => setCustomOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/15 text-white border border-white/15 transition-colors"
              >
                <PackagePlus className="w-4 h-4 text-[#6EE7A8]" />
                Custom Medicine
              </button>
              <button
                type="button"
                onClick={() => setCartDrawerOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-[#159447] hover:bg-[#107638] text-white shadow-sm transition-colors"
              >
                <ShoppingCart className="w-4 h-4" />
                <span>Cart ({storeCart.length})</span>
                {cartTotals.total > 0 && (
                  <span className="font-mono tabular-nums text-emerald-100 border-l border-white/25 pl-2">
                    {formatCurrencyINR(cartTotals.total)}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Wide Store Search Bar */}
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search medicines by name, brand, salt, or SKU"
                placeholder={
                  lang === 'hi'
                    ? 'दवाई का नाम, सॉल्ट, ब्रांड या SKU खोजें (जैसे Paracetamol, Cipla)...'
                    : 'Search medicines by name, salt composition, brand, or SKU...'
                }
                className="w-full pl-12 pr-10 py-3.5 rounded-xl bg-white text-slate-900 placeholder:text-slate-400 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-[#159447]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear medicine search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <div className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-white/8 border border-white/15 text-xs text-slate-200 whitespace-nowrap">
              <MapPin className="w-4 h-4 text-[#6EE7A8] shrink-0" />
              <span>Delivery: Bikaner & Nokha Only</span>
            </div>
          </div>
        </div>
      </section>

      {/* Sticky Category Strip */}
      <div className="bg-white border-b border-slate-200/90 sticky top-16 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center gap-2 overflow-x-auto">
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('');
              setActiveTab('all');
            }}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              !selectedCategory && activeTab === 'all'
                ? 'bg-[#0F1F2E] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            All Medicines ({products.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                setSelectedCategory(selectedCategory === cat.id ? '' : cat.id);
                setActiveTab('all');
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                selectedCategory === cat.id
                  ? 'bg-[#159447] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {cat.name}{' '}
              <span className="font-mono opacity-75">
                ({productCountByCategory.get(cat.id) || 0})
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Store Toast */}
      {storeToast && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4">
          <div className="px-4 py-3 rounded-xl bg-[#EAF7EE] border border-[#159447]/30 text-xs font-semibold text-[#0F1F2E] flex items-center justify-between gap-3">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#159447] shrink-0" />
              {storeToast}
            </span>
            <button
              type="button"
              onClick={() => setCartDrawerOpen(true)}
              className="text-[#159447] font-bold hover:underline whitespace-nowrap"
            >
              Open Cart & Checkout →
            </button>
          </div>
        </div>
      )}

      {/* Expandable Order Tracker Panel */}
      {trackOpen && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#0F1F2E] flex items-center gap-2">
                <Truck className="w-4 h-4 text-[#159447]" />
                Track Your EMD STORE Wholesale Order
              </h2>
              <button
                type="button"
                onClick={() => setTrackOpen(false)}
                aria-label="Close order tracker"
                className="p-1 text-slate-500 hover:bg-slate-100 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleTrackOrder} className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={trackCodeInput}
                onChange={(e) => setTrackCodeInput(e.target.value)}
                placeholder="Enter Order ID (e.g. EMD-STR-261215-ABCD)"
                className="flex-1 px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-xl uppercase"
              />
              <button
                type="submit"
                disabled={trackBusy}
                className="px-5 py-2.5 text-xs font-bold text-white bg-[#1769AA] hover:bg-[#12548A] disabled:opacity-60 rounded-xl"
              >
                {trackBusy ? 'Checking...' : 'Track Status'}
              </button>
            </form>
            {trackError && (
              <p className="text-xs text-red-600 flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                {trackError}
              </p>
            )}
            {trackResult && (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs text-slate-500">Order Reference</p>
                    <p className="text-sm font-mono font-bold text-[#0F1F2E]">
                      {trackResult.enquiryCode}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-500">Current Stage</p>
                    <p className="text-sm font-bold text-[#159447]">
                      {trackResult.status.replace(/_/g, ' ')}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-9 gap-1.5">
                  {ORDER_STATUS_PIPELINE.map((st, idx) => {
                    const currentIdx = ORDER_STATUS_PIPELINE.indexOf(
                      trackResult.status as (typeof ORDER_STATUS_PIPELINE)[number]
                    );
                    const done = currentIdx >= idx;
                    return (
                      <div
                        key={st}
                        className={`text-center px-1.5 py-1.5 rounded text-[10px] font-semibold ${
                          done
                            ? 'bg-[#159447] text-white'
                            : 'bg-white border border-slate-200 text-slate-400'
                        }`}
                      >
                        {st.replace(/_/g, ' ')}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Expandable Custom Medicine Quick-Add Panel */}
      {customOpen && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5">
          <div className="bg-white border border-[#159447]/35 rounded-2xl p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-[#0F1F2E] flex items-center gap-2">
                  <PackagePlus className="w-4 h-4 text-[#159447]" />
                  Add Any Medicine to Cart by Name
                </h2>
                <p className="text-xs text-slate-500">
                  Need a specific molecule or brand not yet listed? Add it straight to your order and EMD PHARMA will confirm wholesale rate & batch.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCustomOpen(false)}
                aria-label="Close custom medicine form"
                className="p-1 text-slate-500 hover:bg-slate-100 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={handleAddCustomMedicine}
              className="grid grid-cols-1 sm:grid-cols-12 gap-3"
            >
              <input
                type="text"
                value={customMedName}
                onChange={(e) => setCustomMedName(e.target.value)}
                placeholder="Medicine Name / Salt (e.g. Paracetamol 650mg Tab) *"
                className="sm:col-span-4 px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl"
              />
              <input
                type="text"
                value={customBrand}
                onChange={(e) => setCustomBrand(e.target.value)}
                placeholder="Company / Brand (optional)"
                className="sm:col-span-3 px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl"
              />
              <input
                type="text"
                value={customPackSize}
                onChange={(e) => setCustomPackSize(e.target.value)}
                placeholder="Pack Size (e.g. 10x10)"
                className="sm:col-span-2 px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl"
              />
              <input
                type="number"
                min={1}
                value={customQty}
                onChange={(e) => setCustomQty(e.target.value)}
                placeholder="Qty"
                aria-label="Custom medicine quantity"
                className="sm:col-span-1 px-3 py-2.5 text-sm font-mono border border-slate-300 rounded-xl"
              />
              <button
                type="submit"
                className="sm:col-span-2 px-4 py-2.5 text-xs font-bold text-white bg-[#159447] hover:bg-[#107638] rounded-xl"
              >
                + Add to Cart
              </button>
            </form>
            {customError && <p className="text-xs text-red-600">{customError}</p>}
          </div>
        </section>
      )}

      {/* Main Full-Width Modern Storefront Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        {/* Collection Filter & Sort Toolbar */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: 'All Products', icon: Package },
                  { id: 'offers', label: 'Special Offers', icon: BadgePercent },
                  { id: 'brands', label: 'Popular Brands', icon: Tag },
                  { id: 'new', label: 'New Arrivals', icon: Sparkles },
                  { id: 'recent', label: `Recently Viewed (${recentlyViewedIds.length})`, icon: Clock },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-[#EAF7EE] text-[#159447]'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>{filteredProducts.length} items</span>
              </div>
              <select
                value={selectedBrand}
                onChange={(e) => setSelectedBrand(e.target.value)}
                aria-label="Filter by brand"
                className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg"
              >
                <option value="">All Brands</option>
                {uniqueBrands.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
              <select
                value={selectedAvailability}
                onChange={(e) => setSelectedAvailability(e.target.value)}
                aria-label="Filter by availability"
                className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg"
              >
                <option value="">All Stock</option>
                <option value="AVAILABLE">In Stock</option>
                <option value="LIMITED">Limited Stock</option>
                <option value="ON_REQUEST">On Request</option>
              </select>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label="Sort products"
                className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg"
              >
                <option value="name">Sort: Name (A–Z)</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="newest">Newest Arrivals</option>
              </select>
            </div>
          </div>

          {activeTab === 'brands' && uniqueBrands.length > 0 && (
            <div className="pt-3 border-t border-slate-100 flex flex-wrap gap-2">
              {uniqueBrands.map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setSelectedBrand(selectedBrand === b ? '' : b)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                    selectedBrand === b
                      ? 'bg-[#EAF7EE] border-[#159447] text-[#159447]'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {b}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Modern 3-Column Product Grid */}
        {loadingCatalogue ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="bg-white border border-slate-200 rounded-2xl p-5 h-72 animate-pulse"
              />
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-[#EAF7EE] text-[#159447] flex items-center justify-center mx-auto">
              <Package className="w-7 h-7" />
            </div>
            <div className="space-y-1.5 max-w-lg mx-auto">
              <h2 className="text-lg font-bold text-[#0F1F2E]">
                {products.length === 0
                  ? 'Wholesale Catalogue Updating — Direct Quick Order Open'
                  : 'No medicines match your current filter'}
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                {products.length === 0
                  ? 'Products published by EMD PHARMA Admin appear here live. Meanwhile, licensed pharmacies in Bikaner & Nokha can add any medicine by name right now and place an instant wholesale order.'
                  : 'Reset your filters or add an unlisted medicine directly to your wholesale order cart.'}
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setCustomOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold text-white bg-[#159447] hover:bg-[#107638] rounded-xl"
              >
                <PackagePlus className="w-4 h-4" />
                Add Medicine by Name
              </button>
              {storeCart.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCartDrawerOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold text-[#1769AA] bg-[#EEF5FC] hover:bg-[#ddebfa] rounded-xl"
                >
                  <ShoppingCart className="w-4 h-4" />
                  Checkout Cart ({storeCart.length})
                </button>
              )}
              {(searchQuery ||
                selectedCategory ||
                selectedBrand ||
                selectedAvailability ||
                activeTab !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedCategory('');
                    setSelectedBrand('');
                    setSelectedAvailability('');
                    setActiveTab('all');
                  }}
                  className="px-4 py-2.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl"
                >
                  Reset Filters
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredProducts.map((p) => {
              const resolved = pricingForProduct(p);
              const inCart = storeCart.find((item) => item.productId === p.id);
              const savings =
                p.mrp && resolved.effectiveUnitPrice > 0 && p.mrp > resolved.effectiveUnitPrice
                  ? round2(p.mrp - resolved.effectiveUnitPrice)
                  : 0;

              return (
                <article
                  key={p.id}
                  className="bg-white border border-slate-200/90 hover:border-[#159447]/50 hover:shadow-md rounded-2xl overflow-hidden flex flex-col justify-between transition-all"
                >
                  <div>
                    <div className="relative aspect-[16/10] bg-slate-50 border-b border-slate-100 overflow-hidden">
                      <ResilientImage
                        src={p.imageUrl || BRAND_IMAGES.products}
                        alt={p.name}
                        fallbackTitle={p.name}
                      />
                      {resolved.appliedDiscountPercent > 0 && (
                        <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-[#159447] text-white text-[11px] font-bold shadow-xs">
                          {resolved.appliedDiscountPercent}% OFF
                        </span>
                      )}
                    </div>

                    <div className="p-4 space-y-2">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="text-slate-500 truncate">
                          {p.brand || p.manufacturer} · {p.categoryName || 'Pharma'}
                        </span>
                        <span
                          className={`font-semibold shrink-0 ${
                            p.availabilityStatus === 'AVAILABLE'
                              ? 'text-[#159447]'
                              : p.availabilityStatus === 'LIMITED'
                              ? 'text-amber-700'
                              : 'text-slate-500'
                          }`}
                        >
                          {p.availabilityStatus === 'AVAILABLE'
                            ? 'In Stock'
                            : p.availabilityStatus.replace(/_/g, ' ')}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          recordRecentlyViewed(p.id);
                          setDetailProduct(p);
                        }}
                        className="text-left text-base font-bold text-[#0F1F2E] hover:text-[#159447] line-clamp-2 leading-snug"
                      >
                        {p.name}
                      </button>

                      {p.composition && (
                        <p className="text-xs text-slate-600 line-clamp-2">{p.composition}</p>
                      )}

                      <p className="text-[11px] text-slate-500 font-mono">
                        Pack: {p.packSize || 'Standard'} · MOQ {Math.max(1, p.minOrderQty || 1)} · GST{' '}
                        {p.gstPercent ?? 12}%
                      </p>
                    </div>
                  </div>

                  <div className="px-4 py-3.5 border-t border-slate-100 bg-slate-50/60 space-y-3">
                    <div className="flex items-baseline justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-lg font-extrabold font-mono tabular-nums text-[#0F1F2E]">
                            {resolved.effectiveUnitPrice > 0
                              ? formatCurrencyINR(resolved.effectiveUnitPrice)
                              : 'Wholesale Quote'}
                          </span>
                          {(p.mrp ?? 0) > 0 && (
                            <span className="text-xs text-slate-400 line-through font-mono tabular-nums">
                              {formatCurrencyINR(p.mrp ?? 0)}
                            </span>
                          )}
                        </div>
                        {savings > 0 && (
                          <p className="text-[11px] font-semibold text-[#159447] font-mono tabular-nums">
                            Save {formatCurrencyINR(savings)} / unit
                            {resolved.isSpecialCustomerRate ? ' · Special Rate' : ''}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          recordRecentlyViewed(p.id);
                          setDetailProduct(p);
                        }}
                        className="text-xs font-semibold text-[#1769AA] hover:underline shrink-0"
                      >
                        Details
                      </button>
                    </div>

                    {inCart ? (
                      <div className="flex items-center justify-between gap-2">
                        <div className="inline-flex items-center border border-[#159447] rounded-xl bg-white overflow-hidden">
                          <button
                            type="button"
                            onClick={() => handleUpdateQty(p.id, -1)}
                            aria-label={`Decrease quantity for ${p.name}`}
                            className="px-3 py-2 text-[#159447] hover:bg-[#EAF7EE] transition-colors"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="px-3 py-1.5 text-xs font-mono font-bold tabular-nums text-[#0F1F2E] min-w-[2.5rem] text-center">
                            {inCart.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleUpdateQty(p.id, 1)}
                            aria-label={`Increase quantity for ${p.name}`}
                            className="px-3 py-2 text-[#159447] hover:bg-[#EAF7EE] transition-colors"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => setCartDrawerOpen(true)}
                          className="flex-1 py-2 px-3 rounded-xl text-xs font-bold text-white bg-[#159447] hover:bg-[#107638] transition-colors"
                        >
                          View Cart
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleAddProductToCart(p)}
                        className="w-full py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-[#159447] hover:bg-[#107638] transition-colors inline-flex items-center justify-center gap-1.5"
                      >
                        <ShoppingCart className="w-3.5 h-3.5" />
                        Add to Wholesale Cart
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Clean 3-Step Ordering Guide */}
        <section className="bg-white border border-slate-200/90 rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#0F1F2E]">
                How Wholesale Ordering Works on EMD STORE
              </h2>
              <p className="text-xs text-slate-500">
                Dedicated B2B pharmaceutical supply exclusively for Bikaner & Nokha medical stores.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('help')}
              className="text-xs font-semibold text-[#1769AA] hover:underline"
            >
              Need wholesale assistance? Contact Support →
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
              <p className="font-bold text-[#159447]">1. Build Your Wholesale Cart</p>
              <p className="text-slate-600 leading-relaxed">
                Select verified medicines with live wholesale rates or add any unlisted molecule via Custom Medicine.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
              <p className="font-bold text-[#159447]">2. Enter Pharmacy & Delivery Details</p>
              <p className="text-slate-600 leading-relaxed">
                Open the Checkout Drawer, verify your Bikaner or Nokha PIN code, and enter your store & Drug Licence info.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
              <p className="font-bold text-[#159447]">3. Instant Confirmation & GST Billing</p>
              <p className="text-slate-600 leading-relaxed">
                Receive your instant full-screen green Order Confirmation with Order ID, live tracking, and WhatsApp dispatch updates.
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* Floating Sticky Checkout Bar whenever Cart has items */}
      {storeCart.length > 0 && !cartDrawerOpen && (
        <div className="fixed bottom-20 lg:bottom-5 inset-x-3 sm:inset-x-4 z-30 flex justify-center pointer-events-none">
          <div className="pointer-events-auto w-full max-w-xl bg-[#0F1F2E] text-white rounded-2xl shadow-2xl border border-slate-700/80 px-4 sm:px-5 py-3 sm:py-3.5 flex items-center justify-between gap-3 sm:gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#159447] text-white flex items-center justify-center shrink-0">
                <ShoppingCart className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-white truncate">
                  {storeCart.length} {storeCart.length === 1 ? 'Medicine' : 'Medicines'} ·{' '}
                  {cartTotals.totalUnits} units
                </p>
                <p className="text-xs font-mono tabular-nums text-[#6EE7A8]">
                  {cartTotals.total > 0
                    ? `Est. Total (incl. GST): ${formatCurrencyINR(cartTotals.total)}`
                    : 'Wholesale rate confirmed on checkout'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setCartDrawerOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-[#159447] hover:bg-[#107638] text-white shrink-0 transition-colors"
            >
              Checkout Order
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Modern Slide-Over Cart & B2B Checkout Drawer */}
      {cartDrawerOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="EMD STORE Cart and Checkout"
        >
          <div className="w-full max-w-xl bg-white h-full flex flex-col shadow-2xl">
            <div className="px-5 py-4 border-b border-slate-200 bg-[#0F1F2E] text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-[#159447] text-white">
                  <ShoppingCart className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold">
                    EMD STORE Cart & Wholesale Checkout ({storeCart.length})
                  </h2>
                  <p className="text-[11px] text-slate-300">
                    {cartTotals.totalUnits} total units · Bikaner & Nokha B2B Delivery
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCartDrawerOpen(false)}
                aria-label="Close cart drawer"
                className="p-2 rounded-lg text-slate-300 hover:bg-white/10 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-6">
              {/* Cart Items List */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Selected Medicines
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      setCartDrawerOpen(false);
                      setCustomOpen(true);
                    }}
                    className="text-xs font-semibold text-[#159447] hover:underline"
                  >
                    + Add Custom Medicine
                  </button>
                </div>

                {storeCart.length === 0 ? (
                  <div className="p-6 rounded-xl bg-slate-50 border border-slate-200 text-center space-y-2">
                    <p className="text-sm font-semibold text-[#0F1F2E]">Your cart is empty</p>
                    <p className="text-xs text-slate-500">
                      Add medicines from the store grid or add a custom wholesale medicine by name.
                    </p>
                    {checkoutErrors.cart && (
                      <p className="text-xs text-red-600 font-medium">{checkoutErrors.cart}</p>
                    )}
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                    {storeCart.map((item) => {
                      const lineTotal = round2(
                        item.quantity * (item.agreedUnitPrice || 0) * (1 + (item.gstPercent || 0) / 100)
                      );
                      return (
                        <div key={item.productId} className="p-3.5 bg-white space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[#0F1F2E] truncate">
                                {item.productName}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                {item.brand} · {item.packSize}
                                {item.agreedUnitPrice
                                  ? ` · ₹${item.agreedUnitPrice} + ${item.gstPercent || 0}% GST`
                                  : ' · Rate on Confirmation'}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRemoveCartItem(item.productId)}
                              aria-label={`Remove ${item.productName}`}
                              className="p-1 text-slate-400 hover:text-red-600 rounded"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="flex items-center justify-between gap-2">
                            <div className="inline-flex items-center border border-slate-300 rounded-lg bg-slate-50">
                              <button
                                type="button"
                                onClick={() => handleUpdateQty(item.productId, -1)}
                                aria-label={`Decrease quantity for ${item.productName}`}
                                className="p-1.5 text-slate-700 hover:bg-slate-200 rounded-l-lg"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <input
                                type="number"
                                min={1}
                                value={item.quantity}
                                onChange={(e) =>
                                  handleSetQty(item.productId, Number(e.target.value))
                                }
                                aria-label={`Quantity for ${item.productName}`}
                                className="w-12 text-center text-xs font-mono font-bold bg-transparent focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => handleUpdateQty(item.productId, 1)}
                                aria-label={`Increase quantity for ${item.productName}`}
                                className="p-1.5 text-slate-700 hover:bg-slate-200 rounded-r-lg"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                            <span className="text-xs font-mono font-bold tabular-nums text-[#0F1F2E]">
                              {lineTotal > 0 ? formatCurrencyINR(lineTotal) : 'Quote'}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {storeCart.length > 0 && (
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1 text-xs">
                    <div className="flex justify-between text-slate-600">
                      <span>Taxable Subtotal</span>
                      <span className="font-mono tabular-nums">
                        {formatCurrencyINR(cartTotals.subtotal)}
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>Estimated GST</span>
                      <span className="font-mono tabular-nums">
                        {formatCurrencyINR(cartTotals.tax)}
                      </span>
                    </div>
                    <div className="flex justify-between font-extrabold text-sm text-[#0F1F2E] pt-1.5 border-t border-slate-200">
                      <span>Grand Total</span>
                      <span className="font-mono tabular-nums text-[#159447]">
                        {cartTotals.total > 0
                          ? formatCurrencyINR(cartTotals.total)
                          : 'Quote on Confirmation'}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Wholesale Buyer & Delivery Checkout Form */}
              <form
                id="emd-store-checkout-form"
                onSubmit={handleSubmitStoreOrder}
                className="space-y-3.5 pt-2 border-t border-slate-200"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Pharmacy & Delivery Details
                  </h3>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#159447]">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    B2B Verified Checkout
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Your Full Name *
                    </label>
                    <input
                      type="text"
                      value={buyerName}
                      onChange={(e) => setBuyerName(e.target.value)}
                      placeholder="e.g. Rajesh Sharma"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                    {checkoutErrors.buyerName && (
                      <p className="text-[11px] text-red-600 mt-0.5">{checkoutErrors.buyerName}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Medical Store / Pharmacy Name *
                    </label>
                    <input
                      type="text"
                      value={pharmacyName}
                      onChange={(e) => setPharmacyName(e.target.value)}
                      placeholder="e.g. Shree Ram Medical Store"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                    {checkoutErrors.pharmacyName && (
                      <p className="text-[11px] text-red-600 mt-0.5">
                        {checkoutErrors.pharmacyName}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Mobile / WhatsApp Number *
                    </label>
                    <input
                      type="tel"
                      value={buyerPhone}
                      onChange={(e) => setBuyerPhone(e.target.value)}
                      placeholder="10-digit mobile number"
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                    />
                    {checkoutErrors.buyerPhone && (
                      <p className="text-[11px] text-red-600 mt-0.5">{checkoutErrors.buyerPhone}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Email (optional)
                    </label>
                    <input
                      type="email"
                      value={buyerEmail}
                      onChange={(e) => setBuyerEmail(e.target.value)}
                      placeholder="pharmacy@email.com"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                    {checkoutErrors.buyerEmail && (
                      <p className="text-[11px] text-red-600 mt-0.5">{checkoutErrors.buyerEmail}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Delivery City *
                    </label>
                    <select
                      value={deliveryCity}
                      onChange={(e) => {
                        setDeliveryCity(e.target.value);
                        if (e.target.value === 'Nokha') setDeliveryPincode('334803');
                        if (e.target.value === 'Bikaner') setDeliveryPincode('334001');
                      }}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                    >
                      <option value="Bikaner">Bikaner</option>
                      <option value="Nokha">Nokha</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      PIN Code (Bikaner / Nokha) *
                    </label>
                    <input
                      type="text"
                      value={deliveryPincode}
                      onChange={(e) => setDeliveryPincode(e.target.value)}
                      placeholder="334001 or 334803"
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>

                {/* Live Delivery Zone Check Feedback */}
                <div
                  className={`p-2.5 rounded-lg text-xs flex items-start gap-2 ${
                    deliveryCheck.available
                      ? 'bg-[#EAF7EE] text-[#0F5A2B]'
                      : 'bg-amber-50 text-amber-900'
                  }`}
                >
                  <MapPin className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{lang === 'hi' ? deliveryCheck.messageHi : deliveryCheck.messageEn}</span>
                </div>
                {checkoutErrors.deliveryZone && (
                  <p className="text-[11px] text-red-600">{checkoutErrors.deliveryZone}</p>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Complete Pharmacy Delivery Address *
                  </label>
                  <textarea
                    rows={2}
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="Shop No., Market / Road, Landmark, Bikaner or Nokha"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  {checkoutErrors.deliveryAddress && (
                    <p className="text-[11px] text-red-600 mt-0.5">
                      {checkoutErrors.deliveryAddress}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Drug Licence No. (Recommended)
                    </label>
                    <input
                      type="text"
                      value={drugLicenceNumber}
                      onChange={(e) => setDrugLicenceNumber(e.target.value)}
                      placeholder="e.g. RJ-BKN-20B-12345"
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Preferred Payment Mode
                    </label>
                    <select
                      value={paymentMode}
                      onChange={(e) => setPaymentMode(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                    >
                      {PAYMENT_MODES.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Order Notes / Batch Preference (optional)
                  </label>
                  <input
                    type="text"
                    value={orderNotes}
                    onChange={(e) => setOrderNotes(e.target.value)}
                    placeholder="Urgent dispatch timing or specific batch note..."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>

                {submitError && (
                  <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
                    {submitError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submittingOrder}
                  className="w-full py-3.5 px-5 rounded-xl text-sm font-bold text-white bg-[#159447] hover:bg-[#107638] disabled:opacity-60 shadow-sm transition-colors inline-flex items-center justify-center gap-2"
                >
                  <ClipboardCheck className="w-4 h-4" />
                  {submittingOrder
                    ? 'Confirming Wholesale Order...'
                    : 'Confirm Wholesale Order'}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Product Detail Modal */}
      {detailProduct && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={detailProduct.name}
        >
          <div className="bg-white rounded-2xl max-w-xl w-full overflow-hidden shadow-2xl border border-slate-200">
            <div className="relative aspect-[16/9] bg-slate-50 border-b border-slate-100">
              <ResilientImage
                src={detailProduct.imageUrl || BRAND_IMAGES.products}
                alt={detailProduct.name}
                fallbackTitle={detailProduct.name}
              />
              <button
                type="button"
                onClick={() => setDetailProduct(null)}
                aria-label="Close product details"
                className="absolute top-3 right-3 p-2 rounded-full bg-white/95 text-slate-700 hover:bg-white shadow-sm"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <p className="text-xs text-slate-500">
                  {detailProduct.brand} · {detailProduct.manufacturer} · SKU {detailProduct.sku}
                </p>
                <h2 className="text-lg font-bold text-[#0F1F2E] mt-0.5">{detailProduct.name}</h2>
                {detailProduct.composition && (
                  <p className="text-xs text-slate-600 mt-1">{detailProduct.composition}</p>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-slate-50 text-xs">
                <div>
                  <span className="text-slate-400 block">MRP</span>
                  <span className="font-mono font-bold text-slate-800">
                    {detailProduct.mrp ? formatCurrencyINR(detailProduct.mrp) : '—'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Wholesale Rate</span>
                  <span className="font-mono font-bold text-[#159447]">
                    {pricingForProduct(detailProduct).effectiveUnitPrice > 0
                      ? formatCurrencyINR(pricingForProduct(detailProduct).effectiveUnitPrice)
                      : 'Quote'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">GST / HSN</span>
                  <span className="font-mono font-semibold text-slate-800">
                    {detailProduct.gstPercent ?? 12}% · {detailProduct.hsnCode || '3004'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Pack Size</span>
                  <span className="font-medium text-slate-800">
                    {detailProduct.packSize || 'Standard'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Min Order Qty</span>
                  <span className="font-mono font-semibold text-slate-800">
                    {Math.max(1, detailProduct.minOrderQty || 1)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Batch / Expiry</span>
                  <span className="font-mono text-slate-800">
                    {detailProduct.batchDetails || 'Verified'}
                    {detailProduct.expiryDate ? ` · ${detailProduct.expiryDate}` : ''}
                  </span>
                </div>
              </div>

              {detailProduct.description && (
                <p className="text-xs text-slate-600 leading-relaxed">{detailProduct.description}</p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDetailProduct(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleAddProductToCart(detailProduct);
                    setDetailProduct(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-bold text-white bg-[#159447] hover:bg-[#107638] rounded-xl"
                >
                  <ShoppingCart className="w-4 h-4" />
                  Add to Wholesale Cart
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Full-Page Emerald Green Confirmation Popup (Strictly after backend Firestore confirmation) */}
      {submittedOrder && (
        <OrderConfirmationOverlay
          order={submittedOrder}
          siteContent={siteContent}
          onClose={() => setSubmittedOrder(null)}
        />
      )}
    </main>
  );
}
