import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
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
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string').slice(0, 12) : [];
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
  const [customRate, setCustomRate] = useState('');
  const [customError, setCustomError] = useState('');

  // Checkout Form state
  const [buyerName, setBuyerName] = useState(profile?.ownerName || profile?.displayName || '');
  const [pharmacyName, setPharmacyName] = useState(profile?.pharmacyName || '');
  const [buyerPhone, setBuyerPhone] = useState(profile?.phone || '');
  const [buyerEmail, setBuyerEmail] = useState(profile?.email || '');
  const [deliveryCity, setDeliveryCity] = useState(
    profile?.city && /nokha/i.test(profile.city) ? 'Nokha' : 'Bikaner'
  );
  const [deliveryPincode, setDeliveryPincode] = useState('334001');
  const [deliveryAddress, setDeliveryAddress] = useState(profile?.address || '');
  const [drugLicenceNumber, setDrugLicenceNumber] = useState(profile?.drugLicenceNumber || '');
  const [paymentMode, setPaymentMode] = useState(PAYMENT_MODES[0]);
  const [orderNotes, setOrderNotes] = useState('');
  const [checkoutErrors, setCheckoutErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState('');
  const [submittingOrder, setSubmittingOrder] = useState(false);

  // Full-Page Green Confirmation Popup state
  const [submittedOrder, setSubmittedOrder] = useState<SubmittedOrderSummary | null>(null);

  const isApproved = profile?.status === 'APPROVED';
  const customerSpecialDiscountPercent =
    isApproved && profile?.specialDiscountEnabled
      ? Math.max(0, Math.min(15, Number(profile.specialDiscountPercent) || 0))
      : 0;

  useEffect(() => {
    if (profile) {
      setBuyerName((prev) => prev || profile.ownerName || profile.displayName || '');
      setPharmacyName((prev) => prev || profile.pharmacyName || '');
      setBuyerPhone((prev) => prev || profile.phone || '');
      setBuyerEmail((prev) => prev || profile.email || '');
      setDeliveryAddress((prev) => prev || profile.address || '');
      setDrugLicenceNumber((prev) => prev || profile.drugLicenceNumber || '');
      if (profile.city && /nokha/i.test(profile.city)) {
        setDeliveryCity('Nokha');
        setDeliveryPincode('334803');
      }
    }
  }, [profile]);

  useEffect(() => {
    let active = true;
    if (!currentUserId || !isApproved) {
      setSpecialPrices([]);
      return;
    }
    fetchCustomerSpecialPrices(currentUserId)
      .then((rows) => {
        if (active) setSpecialPrices(rows);
      })
      .catch(() => {
        if (active) setSpecialPrices([]);
      });
    return () => {
      active = false;
    };
  }, [currentUserId, isApproved]);

  const showToast = (msg: string) => {
    setStoreToast(msg);
    window.setTimeout(() => {
      setStoreToast((prev) => (prev === msg ? null : prev));
    }, 3800);
  };

  const recordRecentlyViewed = (productId: string) => {
    setRecentlyViewedIds((prev) => {
      const next = [productId, ...prev.filter((id) => id !== productId)].slice(0, 12);
      try {
        window.localStorage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage restrictions
      }
      return next;
    });
  };

  const specialPriceMap = useMemo(() => {
    const map = new Map<string, CustomerSpecialPrice>();
    for (const sp of specialPrices) {
      map.set(sp.productId, sp);
    }
    return map;
  }, [specialPrices]);

  const uniqueBrands = useMemo(
    () =>
      Array.from(
        new Set(products.map((p) => p.brand || p.manufacturer).filter(Boolean))
      ).sort((a, b) => a.localeCompare(b)),
    [products]
  );

  const pricingForProduct = (p: Product) =>
    resolveEffectiveProductPrice(
      p,
      specialPriceMap.get(p.id) || null,
      siteContent.maxDiscountPercent ?? 25,
      customerSpecialDiscountPercent
    );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = products.filter((p) => {
      if (selectedCategory && p.categoryId !== selectedCategory) return false;
      if (selectedBrand && p.brand !== selectedBrand && p.manufacturer !== selectedBrand) {
        return false;
      }
      if (selectedAvailability && p.availabilityStatus !== selectedAvailability) return false;

      if (activeTab === 'offers') {
        const eff = pricingForProduct(p);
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

    if (activeTab === 'new') {
      list = [...list].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    } else if (activeTab === 'recent') {
      list = [...list].sort(
        (a, b) => recentlyViewedIds.indexOf(a.id) - recentlyViewedIds.indexOf(b.id)
      );
    } else if (sortBy === 'price-asc') {
      list = [...list].sort(
        (a, b) => pricingForProduct(a).effectiveUnitPrice - pricingForProduct(b).effectiveUnitPrice
      );
    } else if (sortBy === 'price-desc') {
      list = [...list].sort(
        (a, b) => pricingForProduct(b).effectiveUnitPrice - pricingForProduct(a).effectiveUnitPrice
      );
    } else if (sortBy === 'newest') {
      list = [...list].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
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
    customerSpecialDiscountPercent,
    siteContent.maxDiscountPercent,
  ]);

  const handleAddProductToCart = (product: Product) => {
    recordRecentlyViewed(product.id);
    const resolved = pricingForProduct(product);
    const minQty = Math.max(1, product.minOrderQty || 1);

    onUpdateStoreCart((prev) => {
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
          brand: product.brand || product.manufacturer,
          sku: product.sku || 'SKU',
          packSize: product.packSize || 'Standard Pack',
          quantity: minQty,
          hsnCode: product.hsnCode || '3004',
          batchNumber: product.batchDetails || '',
          expiryDate: product.expiryDate || '',
          mrp: product.mrp || 0,
          agreedUnitPrice: resolved.effectiveUnitPrice,
          purchaseCost: product.purchasePrice || 0,
          discountPercent: resolved.appliedDiscountPercent,
          gstPercent: product.gstPercent ?? 12,
        },
      ];
    });
    showToast(`Added "${product.name}" to EMD STORE cart.`);
  };

  const handleAddCustomMedicine = (e: React.FormEvent) => {
    e.preventDefault();
    setCustomError('');
    const medName = customMedName.trim();
    const qty = Math.max(1, Math.floor(Number(customQty) || 0));
    const unitRate = Math.max(0, Number(customRate) || 0);

    if (medName.length < 2) {
      setCustomError('Enter the medicine or product name (at least 2 characters).');
      return;
    }
    if (qty < 1) {
      setCustomError('Enter a valid wholesale quantity (minimum 1).');
      return;
    }

    const customId = `custom_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    onUpdateStoreCart((prev) => [
      ...prev,
      {
        productId: customId,
        productName: medName,
        brand: customBrand.trim() || 'Wholesale Request',
        sku: 'CUSTOM-REQ',
        packSize: customPackSize.trim() || 'Standard Pack',
        quantity: qty,
        hsnCode: '3004',
        mrp: unitRate,
        agreedUnitPrice: unitRate,
        discountPercent: 0,
        gstPercent: unitRate > 0 ? 12 : 0,
      },
    ]);

    setCustomMedName('');
    setCustomBrand('');
    setCustomPackSize('10x10 Strip / Box');
    setCustomQty('10');
    setCustomRate('');
    setCustomOpen(false);
    showToast(`Added "${medName}" (Qty ${qty}) to EMD STORE cart.`);
  };

  const handleUpdateQty = (productId: string, nextQty: number) => {
    const safeQty = Math.max(1, Math.min(100000, Math.floor(nextQty) || 1));
    onUpdateStoreCart((prev) =>
      prev.map((item) => (item.productId === productId ? { ...item, quantity: safeQty } : item))
    );
  };

  const handleRemoveCartItem = (productId: string) => {
    onUpdateStoreCart((prev) => prev.filter((item) => item.productId !== productId));
  };

  const cartTotals = useMemo(() => {
    let subtotal = 0;
    let tax = 0;
    let totalUnits = 0;
    for (const item of storeCart) {
      const lineSub = round2((item.agreedUnitPrice || 0) * item.quantity);
      const lineTax = round2((lineSub * (item.gstPercent ?? 12)) / 100);
      subtotal = round2(subtotal + lineSub);
      tax = round2(tax + lineTax);
      totalUnits += item.quantity;
    }
    return {
      subtotal,
      tax,
      total: round2(subtotal + tax),
      totalUnits,
    };
  }, [storeCart]);

  const deliveryCheck = useMemo(() => {
    const queryInput = deliveryPincode.trim() || deliveryCity.trim();
    return checkDeliveryAvailability(
      queryInput,
      siteContent.deliveryCities,
      siteContent.deliveryPincodes
    );
  }, [deliveryCity, deliveryPincode, siteContent.deliveryCities, siteContent.deliveryPincodes]);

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
      const itemsSummary = itemsSnapshot
        .slice(0, 5)
        .map((it) => `${it.productName} × ${it.quantity}`)
        .join(', ') + (itemsSnapshot.length > 5 ? ` +${itemsSnapshot.length - 5} more` : '');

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

      // ONLY AFTER Firestore backend confirms order creation: clear cart and open Full-Page Green Confirmation Popup
      onUpdateStoreCart([]);
      setOrderNotes('');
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
    <main className="bg-slate-50 min-h-screen pb-24">
      {/* Top Storefront Hero & Live Search Bar */}
      <section className="bg-[#0F1F2E] text-white border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#7ee3a2]">
                <ShoppingBag className="w-4 h-4" />
                <span>EMD STORE · Official B2B Wholesale Ordering</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                {lang === 'hi'
                  ? 'EMD STORE — होलसेल दवाइयाँ ऑनलाइन ऑर्डर करें'
                  : 'Order Wholesale Medicines Directly from EMD PHARMA'}
              </h1>
              <p className="text-sm text-slate-300 max-w-2xl">
                {lang === 'hi'
                  ? 'बीकानेर और नोखा के लाइसेंस प्राप्त मेडिकल स्टोर व फार्मेसी के लिए लाइव रेट, GST बिलिंग और त्वरित होलसेल सप्लाई।'
                  : 'Live wholesale catalogue, GST-compliant invoicing, and dedicated B2B dispatch for licensed pharmacies in Bikaner & Nokha.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setTrackOpen((v) => !v)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-white/10 hover:bg-white/15 text-white border border-white/15 transition-colors"
              >
                <Truck className="w-4 h-4 text-[#7ee3a2]" />
                Track Order
              </button>
              <button
                type="button"
                onClick={() => setCustomOpen((v) => !v)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-white text-[#0F1F2E] hover:bg-emerald-50 transition-colors"
              >
                <PackagePlus className="w-4 h-4 text-[#159447]" />
                Add Custom Medicine
              </button>
              <a
                href="#emd-store-checkout"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold bg-[#159447] hover:bg-[#107638] text-white transition-colors"
              >
                <ShoppingCart className="w-4 h-4" />
                Order Cart ({storeCart.length})
              </a>
            </div>
          </div>

          {/* Main Medicine Search Bar */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-7 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                aria-label="Search medicines in EMD STORE"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search medicines by name, salt/composition, brand, manufacturer, SKU, or barcode..."
                className="w-full pl-10 pr-4 py-3 text-sm bg-white text-[#0F1F2E] rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#159447]"
              />
            </div>
            <div className="lg:col-span-3">
              <select
                aria-label="Filter by product category"
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="w-full px-3.5 py-3 text-sm bg-white text-[#0F1F2E] rounded-xl border border-slate-200"
              >
                <option value="">All Categories ({categories.length})</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="lg:col-span-2">
              <select
                aria-label="Sort products"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="w-full px-3.5 py-3 text-sm bg-white text-[#0F1F2E] rounded-xl border border-slate-200"
              >
                <option value="name">Sort: A – Z</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="newest">Newest Arrivals</option>
              </select>
            </div>
          </div>

          {/* Active Special Customer Discount Banner (Only if Admin enabled for verified customer) */}
          {customerSpecialDiscountPercent > 0 && (
            <div className="p-3.5 rounded-xl bg-[#159447]/20 border border-[#7ee3a2]/40 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-100">
              <span className="inline-flex items-center gap-2 font-semibold">
                <BadgePercent className="w-4 h-4 text-[#7ee3a2]" />
                Admin-Authorized Special Customer Discount Active: {customerSpecialDiscountPercent}% off eligible wholesale rates (non-stacking).
              </span>
              <span className="font-mono text-[11px] text-emerald-200">
                Account: {profile?.pharmacyName || profile?.email}
              </span>
            </div>
          )}
        </div>
      </section>

      {/* Expandable Track Order Lookup Bar */}
      {trackOpen && (
        <section className="bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-bold text-[#0F1F2E]">Track Your EMD STORE Order</h2>
                <p className="text-xs text-slate-500">
                  Enter your Order ID (e.g. EMD-STR-261215-XXXX) to view real-time wholesale dispatch status.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTrackOpen(false)}
                aria-label="Close track order panel"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleTrackOrder} className="flex flex-col sm:flex-row gap-2.5 max-w-xl">
              <input
                type="text"
                aria-label="Order ID to track"
                value={trackCodeInput}
                onChange={(e) => setTrackCodeInput(e.target.value)}
                placeholder="Enter Order ID (e.g. EMD-STR-...)"
                className="flex-1 px-3.5 py-2.5 text-sm font-mono uppercase border border-slate-300 rounded-lg"
              />
              <button
                type="submit"
                disabled={trackBusy}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1769AA] hover:bg-[#12548A] disabled:opacity-60 rounded-lg"
              >
                {trackBusy ? 'Tracking...' : 'Check Order Status'}
              </button>
            </form>

            {trackError && (
              <p className="text-xs font-medium text-red-700 flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {trackError}
              </p>
            )}

            {trackResult && (
              <div
                data-testid="track-order-result"
                className="p-4 rounded-xl bg-[#EAF7EE] border border-[#159447]/30 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs text-slate-600">Order Reference</p>
                    <p className="font-mono text-base font-extrabold text-[#0F1F2E]">
                      {trackResult.enquiryCode}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="px-2.5 py-1 rounded-md text-xs font-bold bg-[#159447] text-white">
                      {trackResult.status.replace(/_/g, ' ')}
                    </span>
                    {trackResult.deliveryCity && (
                      <p className="text-xs text-slate-600 mt-1">Zone: {trackResult.deliveryCity}</p>
                    )}
                  </div>
                </div>
                {trackResult.status !== 'CANCELLED' && (
                  <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-1">
                    {ORDER_STATUS_PIPELINE.map((st, idx) => {
                      const activeIdx = ORDER_STATUS_PIPELINE.indexOf(
                        trackResult.status as (typeof ORDER_STATUS_PIPELINE)[number]
                      );
                      return (
                        <div
                          key={st}
                          className={`text-center px-1.5 py-1 rounded text-[10px] font-semibold ${
                            activeIdx >= idx
                              ? 'bg-[#159447] text-white'
                              : 'bg-white text-slate-500 border border-slate-200'
                          }`}
                        >
                          {st.replace(/_/g, ' ')}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Expandable Custom Wholesale Medicine Quick-Add Bar */}
      {customOpen && (
        <section className="bg-[#EAF7EE] border-b border-[#159447]/25">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-bold text-[#0F1F2E]">
                  Add Medicine / Wholesale Item by Name
                </h2>
                <p className="text-xs text-slate-700">
                  Need a medicine or surgical item not yet listed in the online grid? Add it directly to your EMD STORE cart for wholesale billing.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCustomOpen(false)}
                aria-label="Close custom medicine form"
                className="p-1.5 rounded-lg text-slate-600 hover:bg-white/60"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleAddCustomMedicine}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end"
            >
              <div className="lg:col-span-4">
                <label htmlFor="custom-med-name" className="block text-xs font-semibold text-slate-700 mb-1">
                  Medicine / Product Name *
                </label>
                <input
                  id="custom-med-name"
                  type="text"
                  value={customMedName}
                  onChange={(e) => setCustomMedName(e.target.value)}
                  placeholder="e.g. Paracetamol 650mg Tablets"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                />
              </div>
              <div className="lg:col-span-2">
                <label htmlFor="custom-med-brand" className="block text-xs font-semibold text-slate-700 mb-1">
                  Brand / Company
                </label>
                <input
                  id="custom-med-brand"
                  type="text"
                  value={customBrand}
                  onChange={(e) => setCustomBrand(e.target.value)}
                  placeholder="e.g. Cipla / Sun"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                />
              </div>
              <div className="lg:col-span-2">
                <label htmlFor="custom-med-pack" className="block text-xs font-semibold text-slate-700 mb-1">
                  Pack Size
                </label>
                <input
                  id="custom-med-pack"
                  type="text"
                  value={customPackSize}
                  onChange={(e) => setCustomPackSize(e.target.value)}
                  placeholder="10x10 Strip / Box"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                />
              </div>
              <div className="lg:col-span-1">
                <label htmlFor="custom-med-qty" className="block text-xs font-semibold text-slate-700 mb-1">
                  Qty *
                </label>
                <input
                  id="custom-med-qty"
                  type="number"
                  min={1}
                  max={100000}
                  value={customQty}
                  onChange={(e) => setCustomQty(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg"
                />
              </div>
              <div className="lg:col-span-1">
                <label htmlFor="custom-med-rate" className="block text-xs font-semibold text-slate-700 mb-1">
                  Est. Rate ₹
                </label>
                <input
                  id="custom-med-rate"
                  type="number"
                  min={0}
                  step="0.01"
                  value={customRate}
                  onChange={(e) => setCustomRate(e.target.value)}
                  placeholder="Optional"
                  className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg"
                />
              </div>
              <div className="lg:col-span-2">
                <button
                  type="submit"
                  className="w-full py-2 px-4 text-sm font-semibold text-white bg-[#159447] hover:bg-[#107638] rounded-lg"
                >
                  + Add to Cart
                </button>
              </div>
            </form>
            {customError && <p className="text-xs font-medium text-red-700">{customError}</p>}
          </div>
        </section>
      )}

      {/* Toast Notification */}
      {storeToast && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4">
          <div className="p-3 rounded-xl bg-[#EAF7EE] border border-[#159447]/30 text-sm text-[#0F1F2E] flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 font-medium">
              <CheckCircle2 className="w-4 h-4 text-[#159447]" />
              {storeToast}
            </span>
            <button type="button" onClick={() => setStoreToast(null)} aria-label="Dismiss notice">
              <X className="w-4 h-4 text-slate-500" />
            </button>
          </div>
        </div>
      )}

      {/* Main Split Workspace: Storefront Catalogue (Left 7 cols) + Sticky Cart & Checkout (Right 5 cols) */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* LEFT COLUMN: Browse Catalogue, Tabs, Brands, Filters */}
        <div className="lg:col-span-7 space-y-6">
          {/* Showcase Tabs + Secondary Filters */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 pb-3">
              {(
                [
                  { id: 'all', label: 'All Products', icon: Package },
                  { id: 'offers', label: 'Special Offers', icon: Tag },
                  { id: 'brands', label: 'Popular Brands', icon: Sparkles },
                  { id: 'new', label: 'New Arrivals', icon: Clock },
                  { id: 'recent', label: `Recently Viewed (${recentlyViewedIds.length})`, icon: SlidersHorizontal },
                ] as Array<{
                  id: StoreTab;
                  label: string;
                  icon: React.ComponentType<{ className?: string }>;
                }>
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
                        ? 'bg-[#159447] text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select
                aria-label="Filter by brand or manufacturer"
                value={selectedBrand}
                onChange={(e) => setSelectedBrand(e.target.value)}
                className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700"
              >
                <option value="">All Brands & Manufacturers ({uniqueBrands.length})</option>
                {uniqueBrands.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by stock availability"
                value={selectedAvailability}
                onChange={(e) => setSelectedAvailability(e.target.value)}
                className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700"
              >
                <option value="">All Stock Statuses</option>
                <option value="AVAILABLE">In Stock (Available)</option>
                <option value="LIMITED">Limited Stock</option>
                <option value="ON_REQUEST">Available on Request</option>
              </select>
            </div>

            {/* Popular Brands quick selector when Popular Brands tab is active */}
            {activeTab === 'brands' && uniqueBrands.length > 0 && (
              <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-2">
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

          {/* Product Grid */}
          {loadingCatalogue ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="bg-white border border-slate-200 rounded-xl p-5 h-64 animate-pulse"
                />
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-4">
              <div className="w-12 h-12 rounded-xl bg-[#EAF7EE] text-[#159447] flex items-center justify-center mx-auto">
                <Package className="w-6 h-6" />
              </div>
              <div className="space-y-1.5 max-w-md mx-auto">
                <h2 className="text-base font-bold text-[#0F1F2E]">
                  {products.length === 0
                    ? 'Wholesale Catalogue Updating — Quick Order Available'
                    : 'No medicines match your current filter'}
                </h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {products.length === 0
                    ? 'Verified products published by EMD PHARMA Admin appear here automatically. You can place a wholesale order right now by adding medicine names directly to your EMD STORE cart.'
                    : 'Clear search filters or add any unlisted wholesale medicine directly to your order cart.'}
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setCustomOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#159447] hover:bg-[#107638] rounded-lg"
                >
                  <PackagePlus className="w-4 h-4" />
                  Add Medicine to Cart by Name
                </button>
                {(searchQuery || selectedCategory || selectedBrand || selectedAvailability || activeTab !== 'all') && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedCategory('');
                      setSelectedBrand('');
                      setSelectedAvailability('');
                      setActiveTab('all');
                    }}
                    className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                  >
                    Reset Filters
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {filteredProducts.map((p) => {
                const resolved = pricingForProduct(p);
                const inCart = storeCart.find((item) => item.productId === p.id);
                return (
                  <article
                    key={p.id}
                    className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between hover:border-[#159447]/50 transition-colors"
                  >
                    <div>
                      <div className="relative aspect-[16/10] bg-slate-50 border-b border-slate-100">
                        <ResilientImage
                          src={p.imageUrl || BRAND_IMAGES.products}
                          alt={p.name}
                          fallbackTitle={p.name}
                        />
                        {resolved.appliedDiscountPercent > 0 && (
                          <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-[#159447] text-white text-[11px] font-bold shadow-xs">
                            {resolved.appliedDiscountPercent}% OFF
                          </span>
                        )}
                        <span
                          className={`absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md text-[10px] font-bold ${
                            p.availabilityStatus === 'AVAILABLE'
                              ? 'bg-[#EAF7EE] text-[#159447]'
                              : p.availabilityStatus === 'LIMITED'
                              ? 'bg-amber-50 text-amber-800'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {p.availabilityStatus.replace(/_/g, ' ')}
                        </span>
                      </div>

                      <div className="p-4 space-y-2">
                        <p className="text-[11px] text-slate-500 truncate">
                          {p.brand || p.manufacturer} · {p.categoryName || 'Pharma'} ·{' '}
                          <span className="font-mono">{p.sku}</span>
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            recordRecentlyViewed(p.id);
                            setDetailProduct(p);
                          }}
                          className="text-left text-sm font-bold text-[#0F1F2E] hover:text-[#159447] line-clamp-2"
                        >
                          {p.name}
                        </button>
                        {p.composition && (
                          <p className="text-xs text-slate-600 line-clamp-2">{p.composition}</p>
                        )}
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                          <span>Pack: {p.packSize || 'Standard'}</span>
                          <span>MOQ: {Math.max(1, p.minOrderQty || 1)}</span>
                          <span>GST: {p.gstPercent ?? 12}%</span>
                        </div>
                      </div>
                    </div>

                    <div className="px-4 py-3.5 border-t border-slate-100 bg-slate-50/50 space-y-2.5">
                      <div className="flex items-baseline justify-between gap-2">
                        <div>
                          <p className="text-[11px] text-slate-500">
                            MRP:{' '}
                            <span className="line-through font-mono">
                              {p.mrp ? formatCurrencyINR(p.mrp) : '—'}
                            </span>
                          </p>
                          <p className="text-base font-extrabold font-mono tabular-nums text-[#159447]">
                            {resolved.effectiveUnitPrice > 0
                              ? formatCurrencyINR(resolved.effectiveUnitPrice)
                              : 'Wholesale Quote'}
                          </p>
                        </div>
                        {resolved.isSpecialCustomerRate && (
                          <span className="text-[10px] font-bold text-[#1769AA] bg-[#EEF5FC] px-2 py-0.5 rounded">
                            Special Rate
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleAddProductToCart(p)}
                          className="flex-1 py-2 px-3 rounded-lg text-xs font-bold text-white bg-[#159447] hover:bg-[#107638] transition-colors inline-flex items-center justify-center gap-1.5"
                        >
                          <ShoppingCart className="w-3.5 h-3.5" />
                          {inCart ? `Add More (In Cart: ${inCart.quantity})` : 'Add to Cart'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            recordRecentlyViewed(p.id);
                            setDetailProduct(p);
                          }}
                          className="py-2 px-3 rounded-lg text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100"
                        >
                          Details
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* How to Order on EMD STORE */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-bold text-[#0F1F2E]">
              How to Order on EMD STORE (Bikaner & Nokha)
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 space-y-1.5">
                <p className="font-bold text-[#159447]">1. Add Medicines</p>
                <p className="text-slate-600 leading-relaxed">
                  Add medicines from the live wholesale catalogue or use &ldquo;Add Custom Medicine&rdquo; for specific pharmacy requirements.
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 space-y-1.5">
                <p className="font-bold text-[#159447]">2. Enter Store Details</p>
                <p className="text-slate-600 leading-relaxed">
                  Fill your Customer Name, Medical Store Name, Mobile, Bikaner/Nokha PIN & Address, and Drug Licence Number.
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 space-y-1.5">
                <p className="font-bold text-[#159447]">3. Instant Confirmation</p>
                <p className="text-slate-600 leading-relaxed">
                  Your order saves to EMD PHARMA backend with a unique Order ID and opens WhatsApp confirmation after 5 seconds.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Sticky Shopping Cart & B2B Customer Checkout Form */}
        <aside id="emd-store-checkout" className="lg:col-span-5 lg:sticky lg:top-24 space-y-5">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
            <div className="bg-[#EAF7EE] border-b border-[#159447]/20 px-5 py-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-[#159447] text-white">
                  <ShoppingCart className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-extrabold text-[#0F1F2E]">
                    EMD STORE Order Cart ({storeCart.length})
                  </h2>
                  <p className="text-[11px] text-slate-600">
                    {cartTotals.totalUnits} total units · Live GST calculation
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCustomOpen(true)}
                className="text-xs font-bold text-[#159447] hover:underline whitespace-nowrap"
              >
                + Add Item
              </button>
            </div>

            <div className="p-5 space-y-5">
              {/* Cart Line Items */}
              {storeCart.length === 0 ? (
                <div className="py-6 text-center space-y-3 border border-dashed border-slate-300 rounded-xl bg-slate-50/70 px-4">
                  <p className="text-xs font-semibold text-slate-700">
                    Your EMD STORE cart is currently empty.
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Add medicines from the storefront or click below to enter a wholesale medicine line item.
                  </p>
                  <button
                    type="button"
                    onClick={() => setCustomOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#159447] hover:bg-[#107638] rounded-lg"
                  >
                    <PackagePlus className="w-3.5 h-3.5" />
                    Add Medicine to Order
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                  {storeCart.map((item) => {
                    const lineTotal = round2(
                      (item.agreedUnitPrice || 0) *
                        item.quantity *
                        (1 + (item.gstPercent ?? 12) / 100)
                    );
                    return (
                      <div
                        key={item.productId}
                        className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#0F1F2E] truncate">
                              {item.productName}
                            </p>
                            <p className="text-[11px] text-slate-500 truncate">
                              {item.brand} · {item.packSize}
                              {item.agreedUnitPrice ? ` · ₹${item.agreedUnitPrice}/unit` : ' · Quote'}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveCartItem(item.productId)}
                            aria-label={`Remove ${item.productName} from cart`}
                            className="p-1 text-red-600 hover:bg-red-50 rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <div className="inline-flex items-center border border-slate-300 bg-white rounded-lg overflow-hidden">
                            <button
                              type="button"
                              aria-label={`Decrease quantity of ${item.productName}`}
                              onClick={() => handleUpdateQty(item.productId, item.quantity - 1)}
                              className="px-2 py-1 text-slate-600 hover:bg-slate-100"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <input
                              type="number"
                              aria-label={`Quantity of ${item.productName}`}
                              min={1}
                              max={100000}
                              value={item.quantity}
                              onChange={(e) =>
                                handleUpdateQty(item.productId, Number(e.target.value))
                              }
                              className="w-14 text-center text-xs font-mono font-bold py-1 focus:outline-none"
                            />
                            <button
                              type="button"
                              aria-label={`Increase quantity of ${item.productName}`}
                              onClick={() => handleUpdateQty(item.productId, item.quantity + 1)}
                              className="px-2 py-1 text-slate-600 hover:bg-slate-100"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                          <span className="text-xs font-mono font-bold text-[#159447] tabular-nums">
                            {lineTotal > 0 ? formatCurrencyINR(lineTotal) : 'On Quote'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {checkoutErrors.cart && (
                <p className="text-xs font-medium text-red-700">{checkoutErrors.cart}</p>
              )}

              {/* Totals Summary */}
              {storeCart.length > 0 && (
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>Taxable Subtotal</span>
                    <span className="font-mono font-semibold tabular-nums">
                      {formatCurrencyINR(cartTotals.subtotal)}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Estimated GST</span>
                    <span className="font-mono font-semibold tabular-nums">
                      {formatCurrencyINR(cartTotals.tax)}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm font-extrabold text-[#0F1F2E] pt-1.5 border-t border-slate-200">
                    <span>Estimated Total</span>
                    <span className="font-mono text-[#159447] tabular-nums">
                      {formatCurrencyINR(cartTotals.total)}
                    </span>
                  </div>
                </div>
              )}

              {/* Customer Name & Wholesale Pharmacy Checkout Details Form */}
              <form onSubmit={handleSubmitStoreOrder} noValidate className="space-y-3.5 pt-2 border-t border-slate-200">
                <div className="flex items-center gap-2">
                  <ClipboardCheck className="w-4 h-4 text-[#159447]" />
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#0F1F2E]">
                    Customer & Pharmacy Details
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="store-buyer-name" className="block text-xs font-medium text-slate-700 mb-1">
                      Customer / Buyer Name *
                    </label>
                    <input
                      id="store-buyer-name"
                      type="text"
                      value={buyerName}
                      onChange={(e) => setBuyerName(e.target.value)}
                      placeholder="Your full name"
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#159447]/30 focus:border-[#159447]"
                    />
                    {checkoutErrors.buyerName && (
                      <p className="text-[11px] text-red-700 mt-0.5">{checkoutErrors.buyerName}</p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="store-pharmacy-name" className="block text-xs font-medium text-slate-700 mb-1">
                      Medical Store / Pharmacy *
                    </label>
                    <input
                      id="store-pharmacy-name"
                      type="text"
                      value={pharmacyName}
                      onChange={(e) => setPharmacyName(e.target.value)}
                      placeholder="e.g. Shree Medical Store"
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#159447]/30 focus:border-[#159447]"
                    />
                    {checkoutErrors.pharmacyName && (
                      <p className="text-[11px] text-red-700 mt-0.5">{checkoutErrors.pharmacyName}</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="store-buyer-phone" className="block text-xs font-medium text-slate-700 mb-1">
                      Mobile / WhatsApp Number *
                    </label>
                    <input
                      id="store-buyer-phone"
                      type="tel"
                      value={buyerPhone}
                      onChange={(e) => setBuyerPhone(e.target.value)}
                      placeholder="10-digit mobile number"
                      className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#159447]/30 focus:border-[#159447]"
                    />
                    {checkoutErrors.buyerPhone && (
                      <p className="text-[11px] text-red-700 mt-0.5">{checkoutErrors.buyerPhone}</p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="store-buyer-email" className="block text-xs font-medium text-slate-700 mb-1">
                      Email Address (Optional)
                    </label>
                    <input
                      id="store-buyer-email"
                      type="email"
                      value={buyerEmail}
                      onChange={(e) => setBuyerEmail(e.target.value)}
                      placeholder="pharmacy@example.com"
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#159447]/30 focus:border-[#159447]"
                    />
                    {checkoutErrors.buyerEmail && (
                      <p className="text-[11px] text-red-700 mt-0.5">{checkoutErrors.buyerEmail}</p>
                    )}
                  </div>
                </div>

                {/* Bikaner & Nokha Delivery Zone */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="store-city" className="block text-xs font-medium text-slate-700 mb-1">
                      Delivery City (Bikaner / Nokha) *
                    </label>
                    <select
                      id="store-city"
                      value={deliveryCity}
                      onChange={(e) => {
                        const nextCity = e.target.value;
                        setDeliveryCity(nextCity);
                        if (nextCity === 'Nokha' && !deliveryPincode.startsWith('3348')) {
                          setDeliveryPincode('334803');
                        } else if (nextCity === 'Bikaner' && deliveryPincode.startsWith('3348')) {
                          setDeliveryPincode('334001');
                        }
                      }}
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                    >
                      <option value="Bikaner">Bikaner, Rajasthan</option>
                      <option value="Nokha">Nokha, Bikaner District</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="store-pincode" className="block text-xs font-medium text-slate-700 mb-1">
                      PIN Code *
                    </label>
                    <input
                      id="store-pincode"
                      type="text"
                      value={deliveryPincode}
                      onChange={(e) => setDeliveryPincode(e.target.value)}
                      placeholder="e.g. 334001 or 334803"
                      className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>

                <p
                  className={`text-[11px] font-medium flex items-center gap-1.5 ${
                    deliveryCheck.available ? 'text-[#159447]' : 'text-red-700'
                  }`}
                >
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  {deliveryCheck.available
                    ? `Delivery Available: ${deliveryCheck.zone}`
                    : 'Delivery is currently available strictly in Bikaner & Nokha PIN codes only.'}
                </p>
                {checkoutErrors.deliveryZone && (
                  <p className="text-[11px] text-red-700">{checkoutErrors.deliveryZone}</p>
                )}

                <div>
                  <label htmlFor="store-address" className="block text-xs font-medium text-slate-700 mb-1">
                    Full Pharmacy Delivery Address *
                  </label>
                  <input
                    id="store-address"
                    type="text"
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="Shop No., Market / Road, Area, Bikaner / Nokha"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#159447]/30 focus:border-[#159447]"
                  />
                  {checkoutErrors.deliveryAddress && (
                    <p className="text-[11px] text-red-700 mt-0.5">{checkoutErrors.deliveryAddress}</p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="store-dl" className="block text-xs font-medium text-slate-700 mb-1">
                      Drug Licence No. (B2B)
                    </label>
                    <input
                      id="store-dl"
                      type="text"
                      value={drugLicenceNumber}
                      onChange={(e) => setDrugLicenceNumber(e.target.value)}
                      placeholder="Form 20 / 21 Licence No."
                      className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label htmlFor="store-payment-mode" className="block text-xs font-medium text-slate-700 mb-1">
                      Preferred Payment Mode
                    </label>
                    <select
                      id="store-payment-mode"
                      value={paymentMode}
                      onChange={(e) => setPaymentMode(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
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
                  <label htmlFor="store-notes" className="block text-xs font-medium text-slate-700 mb-1">
                    Order Notes / Urgent Delivery Instructions
                  </label>
                  <textarea
                    id="store-notes"
                    rows={2}
                    value={orderNotes}
                    onChange={(e) => setOrderNotes(e.target.value)}
                    placeholder="Batch preference, billing name, or delivery timing..."
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>

                {submitError && (
                  <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{submitError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  data-testid="emd-store-submit-order-btn"
                  disabled={submittingOrder || storeCart.length === 0}
                  className="w-full py-3 px-4 rounded-xl text-sm font-extrabold text-white bg-[#159447] hover:bg-[#107638] disabled:opacity-55 shadow-sm transition-colors flex items-center justify-center gap-2"
                >
                  <ShieldCheck className="w-4 h-4" />
                  {submittingOrder ? 'Submitting Order to EMD PHARMA...' : 'Confirm & Submit Wholesale Order'}
                </button>

                <p className="text-[11px] text-slate-500 text-center">
                  Need trade account credit & GST invoice history?{' '}
                  <button
                    type="button"
                    onClick={() => onNavigate('customer-login')}
                    className="font-semibold text-[#1769AA] hover:underline"
                  >
                    Sign in to Customer Portal
                  </button>
                </p>
              </form>
            </div>
          </div>
        </aside>
      </div>

      {/* Product Detail Modal */}
      {detailProduct && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/60 flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={detailProduct.name}
        >
          <div className="bg-white rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl my-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#159447]">
                  {detailProduct.brand} · {detailProduct.categoryName}
                </p>
                <h2 className="text-lg font-bold text-[#0F1F2E] truncate">{detailProduct.name}</h2>
              </div>
              <button
                type="button"
                onClick={() => setDetailProduct(null)}
                aria-label="Close product details"
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="aspect-square rounded-xl overflow-hidden bg-slate-50 border border-slate-200">
                <ResilientImage
                  src={detailProduct.imageUrl || BRAND_IMAGES.products}
                  alt={detailProduct.name}
                  fallbackTitle={detailProduct.name}
                />
              </div>
              <div className="space-y-3 text-xs">
                <div className="space-y-1">
                  <p className="text-slate-500">Manufacturer</p>
                  <p className="font-semibold text-[#0F1F2E]">{detailProduct.manufacturer}</p>
                </div>
                {detailProduct.composition && (
                  <div className="space-y-1">
                    <p className="text-slate-500">Composition / Salt</p>
                    <p className="font-medium text-slate-800">{detailProduct.composition}</p>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
                  <div>
                    <p className="text-slate-500">Pack Size</p>
                    <p className="font-semibold text-[#0F1F2E]">{detailProduct.packSize || 'Standard'}</p>
                  </div>
                  <div>
                    <p className="text-slate-500">SKU / HSN</p>
                    <p className="font-mono font-semibold text-[#0F1F2E]">
                      {detailProduct.sku} / {detailProduct.hsnCode || '3004'}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">MRP</p>
                    <p className="font-mono font-semibold text-slate-700">
                      {detailProduct.mrp ? formatCurrencyINR(detailProduct.mrp) : '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Wholesale Rate</p>
                    <p className="font-mono text-sm font-extrabold text-[#159447]">
                      {pricingForProduct(detailProduct).effectiveUnitPrice > 0
                        ? formatCurrencyINR(pricingForProduct(detailProduct).effectiveUnitPrice)
                        : 'On Quote'}
                    </p>
                  </div>
                </div>
                {detailProduct.description && (
                  <p className="text-slate-600 leading-relaxed pt-2 border-t border-slate-100">
                    {detailProduct.description}
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => {
                    handleAddProductToCart(detailProduct);
                    setDetailProduct(null);
                  }}
                  className="w-full py-2.5 px-4 rounded-xl text-sm font-bold text-white bg-[#159447] hover:bg-[#107638] transition-colors"
                >
                  Add to EMD STORE Cart
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Full-Page Green Order Confirmation Popup (5s countdown -> Continue on WhatsApp) */}
      <OrderConfirmationOverlay
        order={submittedOrder}
        siteContent={siteContent}
        onClose={() => setSubmittedOrder(null)}
      />
    </main>
  );
}
