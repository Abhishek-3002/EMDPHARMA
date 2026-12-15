import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BookOpen,
  ClipboardList,
  Clock,
  FileText,
  HelpCircle,
  LayoutDashboard,
  Link2,
  Lock,
  LogOut,
  Menu,
  MessageSquare,
  Package,
  RefreshCw,
  Repeat,
  RotateCcw,
  Search,
  Settings,
  ShoppingBag,
  Trash2,
  Upload,
  User,
  X,
} from 'lucide-react';
import { EmdLogoMark, ResilientImage } from '../BrandMark';
import { ConnectEmdForm } from '../public/ConnectEmdForm';
import { CustomerEmdCareModule } from './CustomerEmdCareModule';
import {
  OrderConfirmationOverlay,
  type SubmittedOrderSummary,
} from '../shared/OrderConfirmationOverlay';
import {
  CustomerInvoicesView,
  CustomerLedgerView,
  CustomerNotificationsView,
  CustomerReturnsView,
  CustomerSettingsView,
} from './CustomerLedgerInvoices';
import { useAuth } from '../../context/AuthContext';
import {
  BRAND_IMAGES,
  buildWhatsAppSupportUrl,
  BUSINESS_TYPES,
  checkDeliveryAvailability,
  computeLedgerSummary,
  formatCurrencyINR,
  ORDER_STATUS_PIPELINE,
  resolveEffectiveProductPrice,
  round2,
  sanitizeExternalUrl,
  SUPPORT_WHATSAPP,
} from '../../lib/businessLogic';
import {
  cancelOrderEnquiry,
  fetchAnnouncements,
  fetchComplaints,
  fetchCustomerNotifications,
  fetchCustomerSpecialPrices,
  fetchInvoices,
  fetchLedgerEntries,
  fetchOrderEnquiries,
  fetchReturnRequests,
  submitOrderEnquiry,
  updateCustomerProfile,
  uploadFileToStorage,
} from '../../lib/firestoreService';
import type {
  AnnouncementItem,
  Category,
  Complaint,
  CustomerModule,
  CustomerSpecialPrice,
  InvoiceRecord,
  LedgerEntry,
  NotificationItem,
  OrderEnquiry,
  OrderEnquiryItem,
  Product,
  ReturnRequestRecord,
  SiteContent,
  UserProfile,
} from '../../types/emd';

interface CustomerPortalProps {
  profile: UserProfile;
  siteContent: SiteContent;
  categories: Category[];
  products: Product[];
  enquiryCart: OrderEnquiryItem[];
  onUpdateCart: React.Dispatch<React.SetStateAction<OrderEnquiryItem[]>>;
  onBackToWebsite: () => void;
}

const NAV_ITEMS: Array<{
  id: CustomerModule;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  requiresApproval?: boolean;
}> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'profile', label: 'My Profile & KYC', icon: User },
  { id: 'catalogue', label: 'Product Catalogue', icon: Package },
  { id: 'enquiry-cart', label: 'Wholesale Order Cart', icon: ShoppingBag, requiresApproval: true },
  { id: 'orders', label: 'My Orders & Tracking', icon: ClipboardList, requiresApproval: true },
  { id: 'returns', label: 'Return Requests', icon: RotateCcw, requiresApproval: true },
  { id: 'connect', label: 'Connect EMD', icon: Link2 },
  { id: 'complaints', label: 'Support Tickets', icon: MessageSquare },
  { id: 'help', label: 'Raise Complaint', icon: HelpCircle },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'ledger', label: 'Account Ledger', icon: BookOpen, requiresApproval: true },
  { id: 'invoices', label: 'GST Invoices', icon: FileText, requiresApproval: true },
  { id: 'settings', label: 'Account Settings', icon: Settings },
];

function AdminApprovalGateCard({
  featureName,
  profile,
  siteContent,
  onGoToProfile,
}: {
  featureName: string;
  profile: UserProfile;
  siteContent: SiteContent;
  onGoToProfile: () => void;
}) {
  const whatsappNum = siteContent.whatsappNumber || SUPPORT_WHATSAPP;
  return (
    <div className="bg-white border border-amber-300 rounded-xl p-6 sm:p-8 space-y-4">
      <div className="flex items-start gap-3.5">
        <div className="p-2.5 rounded-xl bg-amber-50 text-amber-700 shrink-0">
          <Lock className="w-5 h-5" />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-bold text-amber-800 uppercase tracking-wide">
            Admin Approval Required
          </p>
          <h2 className="text-lg font-bold text-[#0F1F2E]">
            {featureName} unlocks after EMD PHARMA Admin verifies your account
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Your dashboard is already open for browsing products, uploading Drug Licence / GST certificates, and contacting Support. For wholesale order checkout, custom trade pricing, GST tax invoices, returns, and account ledger access, our Admin team verifies your pharmacy licence first.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 pt-1">
        <button
          type="button"
          onClick={onGoToProfile}
          className="px-4 py-2 text-xs font-semibold text-white bg-[#159447] hover:bg-[#107638] rounded-lg"
        >
          Complete Pharmacy Profile & Upload Drug Licence
        </button>
        <a
          href={buildWhatsAppSupportUrl(
            `Hello EMD PHARMA Admin, I signed into my dashboard (${profile.email}) and would like approval for wholesale ordering & invoices.`,
            whatsappNum
          )}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#1769AA] bg-[#EEF5FC] hover:bg-[#ddebfa] rounded-lg"
        >
          <MessageSquare className="w-3.5 h-3.5" />
          Request Fast Approval on WhatsApp ({whatsappNum})
        </a>
      </div>
    </div>
  );
}

export function CustomerPortal({
  profile,
  siteContent,
  categories,
  products,
  enquiryCart,
  onUpdateCart,
  onBackToWebsite,
}: CustomerPortalProps) {
  const { logout, requestPasswordReset } = useAuth();
  const isApproved = profile.status === 'APPROVED';

  const [activeModule, setActiveModule] = useState<CustomerModule>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [orders, setOrders] = useState<OrderEnquiry[]>([]);
  const [returns, setReturns] = useState<ReturnRequestRecord[]>([]);
  const [specialPrices, setSpecialPrices] = useState<CustomerSpecialPrice[]>([]);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  const [catSearch, setCatSearch] = useState('');
  const [catCategory, setCatCategory] = useState('');
  const [catBrand, setCatBrand] = useState('');
  const [enquiryNotes, setEnquiryNotes] = useState('');
  const [deliveryZoneInput, setDeliveryZoneInput] = useState(profile.city || 'Bikaner');
  const [submittingEnquiry, setSubmittingEnquiry] = useState(false);
  const [submittedOrder, setSubmittedOrder] = useState<SubmittedOrderSummary | null>(null);
  const customerSpecialDiscountPercent =
    isApproved && profile.specialDiscountEnabled
      ? Math.max(0, Math.min(15, Number(profile.specialDiscountPercent) || 0))
      : 0;

  const [profileForm, setProfileForm] = useState({
    displayName: profile.displayName,
    pharmacyName: profile.pharmacyName,
    ownerName: profile.ownerName,
    phone: profile.phone,
    city: profile.city,
    address: profile.address,
    drugLicenceNumber: profile.drugLicenceNumber,
    gstNumber: profile.gstNumber,
    businessType: profile.businessType || BUSINESS_TYPES[0],
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingDoc, setUploadingDoc] = useState<'dl' | 'gst' | null>(null);

  const whatsappNum = siteContent.whatsappNumber || SUPPORT_WHATSAPP;

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4500);
  };

  const loadCustomerData = useCallback(async () => {
    setLoadingData(true);
    try {
      const [cmp, ntf, ann] = await Promise.all([
        fetchComplaints(profile.uid).catch(() => [] as Complaint[]),
        fetchCustomerNotifications(profile.uid).catch(() => [] as NotificationItem[]),
        fetchAnnouncements('customer').catch(() => [] as AnnouncementItem[]),
      ]);
      setComplaints(cmp);
      setNotifications(ntf);
      setAnnouncements(ann);

      if (isApproved) {
        const [ord, ret, sp, ldg, inv] = await Promise.all([
          fetchOrderEnquiries(profile.uid).catch(() => [] as OrderEnquiry[]),
          fetchReturnRequests(profile.uid).catch(() => [] as ReturnRequestRecord[]),
          fetchCustomerSpecialPrices(profile.uid).catch(() => [] as CustomerSpecialPrice[]),
          fetchLedgerEntries(profile.uid).catch(() => [] as LedgerEntry[]),
          fetchInvoices(profile.uid).catch(() => [] as InvoiceRecord[]),
        ]);
        setOrders(ord);
        setReturns(ret);
        setSpecialPrices(sp);
        setLedger(ldg);
        setInvoices(inv);
      } else {
        setOrders([]);
        setReturns([]);
        setSpecialPrices([]);
        setLedger([]);
        setInvoices([]);
      }
    } finally {
      setLoadingData(false);
    }
  }, [profile.uid, isApproved]);

  useEffect(() => {
    void loadCustomerData();
  }, [loadCustomerData]);

  useEffect(() => {
    setProfileForm({
      displayName: profile.displayName,
      pharmacyName: profile.pharmacyName,
      ownerName: profile.ownerName,
      phone: profile.phone,
      city: profile.city,
      address: profile.address,
      drugLicenceNumber: profile.drugLicenceNumber,
      gstNumber: profile.gstNumber,
      businessType: profile.businessType || BUSINESS_TYPES[0],
    });
    if (profile.city) setDeliveryZoneInput(profile.city);
  }, [profile]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );
  const openComplaintsCount = useMemo(
    () =>
      complaints.filter(
        (c) => c.status !== 'RESOLVED' && c.status !== 'CLOSED' && c.status !== 'REJECTED'
      ).length,
    [complaints]
  );
  const ledgerSummary = useMemo(() => computeLedgerSummary(ledger), [ledger]);
  const uniqueBrands = useMemo(
    () => Array.from(new Set(products.map((p) => p.brand).filter(Boolean))).sort(),
    [products]
  );
  const filteredProducts = useMemo(() => {
    const q = catSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (catCategory && p.categoryId !== catCategory) return false;
      if (catBrand && p.brand !== catBrand) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.barcode || '').toLowerCase().includes(q) ||
        p.composition.toLowerCase().includes(q)
      );
    });
  }, [products, catSearch, catCategory, catBrand]);

  const specialPriceMap = useMemo(() => {
    const map = new Map<string, CustomerSpecialPrice>();
    for (const sp of specialPrices) {
      map.set(sp.productId, sp);
    }
    return map;
  }, [specialPrices]);

  const addToCart = (p: Product) => {
    if (!isApproved) {
      showToast('Admin approval is required before placing wholesale orders. Upload your Drug Licence in My Profile.');
      setActiveModule('profile');
      return;
    }
    const resolved = resolveEffectiveProductPrice(
      p,
      specialPriceMap.get(p.id) || null,
      siteContent.maxDiscountPercent ?? 25,
      customerSpecialDiscountPercent
    );
    const minQty = Math.max(1, p.minOrderQty || 1);

    onUpdateCart((prev) => {
      const exists = prev.find((i) => i.productId === p.id);
      if (exists) {
        return prev.map((i) =>
          i.productId === p.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [
        ...prev,
        {
          productId: p.id,
          productName: p.name,
          brand: p.brand,
          sku: p.sku,
          packSize: p.packSize,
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
    showToast(`Added "${p.name}" to your Wholesale Order Cart.`);
  };

  const handleRepeatOrder = (ord: OrderEnquiry) => {
    if (!isApproved) return;
    const nextItems: OrderEnquiryItem[] = ord.items.map((item) => {
      const liveProd = products.find((p) => p.id === item.productId);
      if (!liveProd) return item;
      const resolved = resolveEffectiveProductPrice(
        liveProd,
        specialPriceMap.get(liveProd.id) || null,
        siteContent.maxDiscountPercent ?? 25,
        customerSpecialDiscountPercent
      );
      return {
        ...item,
        mrp: liveProd.mrp || item.mrp || 0,
        agreedUnitPrice: resolved.effectiveUnitPrice,
        purchaseCost: liveProd.purchasePrice || 0,
        discountPercent: resolved.appliedDiscountPercent,
        gstPercent: liveProd.gstPercent ?? 12,
      };
    });
    onUpdateCart(nextItems);
    setActiveModule('enquiry-cart');
    showToast(`Loaded ${nextItems.length} products from ${ord.enquiryCode} at latest wholesale rates.`);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updateCustomerProfile(profile.uid, profileForm, {
        email: profile.email,
        displayName: profile.displayName,
        photoURL: profile.photoURL,
      });
      showToast('Pharmacy profile details saved successfully and synced to EMD PHARMA Admin.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to save profile details. Please try again.';
      showToast(`Error saving profile: ${msg}`);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleUploadKycDoc = async (type: 'dl' | 'gst', file: File) => {
    setUploadingDoc(type);
    try {
      const uploaded = await uploadFileToStorage('documents', file);
      const identity = {
        email: profile.email,
        displayName: profile.displayName,
        photoURL: profile.photoURL,
      };
      if (type === 'dl') {
        await updateCustomerProfile(profile.uid, { drugLicenceDocUrl: uploaded.url }, identity);
        showToast('Drug Licence copy uploaded for Admin verification.');
      } else {
        await updateCustomerProfile(profile.uid, { gstCertificateUrl: uploaded.url }, identity);
        showToast('GST Certificate uploaded for Admin verification.');
      }
    } catch {
      showToast('File storage upload requires Firebase Storage activation in Firebase Console.');
    } finally {
      setUploadingDoc(null);
    }
  };

  const deliveryValidation = checkDeliveryAvailability(
    deliveryZoneInput || profile.city || '',
    siteContent.deliveryCities,
    siteContent.deliveryPincodes
  );

  const cartTotals = useMemo(() => {
    let subtotal = 0;
    let tax = 0;
    for (const item of enquiryCart) {
      const lineSub = round2((item.agreedUnitPrice || 0) * item.quantity);
      const lineTax = round2((lineSub * (item.gstPercent ?? 12)) / 100);
      subtotal = round2(subtotal + lineSub);
      tax = round2(tax + lineTax);
    }
    return { subtotal, tax, total: round2(subtotal + tax) };
  }, [enquiryCart]);

  const handleSubmitOrderEnquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isApproved || enquiryCart.length === 0) return;
    if (!deliveryValidation.available) {
      showToast('Wholesale delivery is strictly available only in Bikaner & Nokha. Please enter a Bikaner/Nokha PIN or city.');
      return;
    }
    setSubmittingEnquiry(true);
    try {
      const itemsSnapshot = [...enquiryCart];
      const itemsSummary =
        itemsSnapshot
          .slice(0, 5)
          .map((it) => `${it.productName} × ${it.quantity}`)
          .join(', ') + (itemsSnapshot.length > 5 ? ` +${itemsSnapshot.length - 5} more` : '');

      const res = await submitOrderEnquiry({
        customerId: profile.uid,
        customerName: profile.displayName,
        pharmacyName: profile.pharmacyName || profile.displayName,
        customerEmail: profile.email,
        customerPhone: profile.phone,
        deliveryAddress: profile.address,
        drugLicenceNumber: profile.drugLicenceNumber,
        orderSource: 'PORTAL',
        items: itemsSnapshot,
        notes: enquiryNotes,
        deliveryCity: deliveryValidation.zone || deliveryZoneInput,
        deliveryPincode: /^\d{6}$/.test(deliveryZoneInput.trim()) ? deliveryZoneInput.trim() : '',
        subtotalAmount: cartTotals.subtotal,
        taxAmount: cartTotals.tax,
        totalAmount: cartTotals.total,
      });
      onUpdateCart([]);
      setEnquiryNotes('');
      await loadCustomerData();
      setActiveModule('orders');
      setSubmittedOrder({
        orderCode: res.enquiryCode,
        orderDateIso: res.createdAtIso,
        customerName: profile.displayName,
        pharmacyName: profile.pharmacyName || profile.displayName,
        phone: profile.phone,
        deliveryCity: deliveryValidation.zone || deliveryZoneInput,
        deliveryPincode: /^\d{6}$/.test(deliveryZoneInput.trim()) ? deliveryZoneInput.trim() : '',
        totalAmount: cartTotals.total,
        itemCount: itemsSnapshot.length,
        itemsSummary,
        status: 'NEW',
      });
      showToast(`Wholesale Order ${res.enquiryCode} submitted (Prices locked at confirmation).`);
    } finally {
      setSubmittingEnquiry(false);
    }
  };

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBackToWebsite}
          className="inline-flex items-center gap-2 text-base font-bold text-[#0F1F2E] whitespace-nowrap"
        >
          <EmdLogoMark logoUrl={siteContent.logoUrl} className="h-8 w-20 shrink-0" />
          <span className="text-sm font-extrabold">{siteContent.companyName || 'EMD PHARMA'}</span>
        </button>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Close portal menu"
          className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className={`px-4 py-3 border-b border-slate-100 ${isApproved ? 'bg-[#EAF7EE]/55' : 'bg-amber-50/70'}`}>
        <div className="flex items-center gap-2.5">
          {profile.photoURL ? (
            <img
              src={profile.photoURL}
              alt={profile.displayName}
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
            />
          ) : (
            <div className="w-9 h-9 rounded-full bg-[#159447] text-white flex items-center justify-center font-bold text-xs shrink-0">
              {(profile.displayName || 'C').charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#0F1F2E] truncate">
              {profile.pharmacyName || profile.displayName}
            </p>
            <p className={`text-[11px] font-semibold ${isApproved ? 'text-[#159447]' : 'text-amber-700'}`}>
              {isApproved ? 'Approved Wholesale Partner' : 'Pending Admin Verification'}
            </p>
          </div>
        </div>
      </div>

      <nav aria-label="Customer dashboard modules" className="flex-1 overflow-y-auto p-3 space-y-0.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeModule === item.id;
          const locked = Boolean(item.requiresApproval && !isApproved);
          const count =
            item.id === 'enquiry-cart'
              ? enquiryCart.length
              : item.id === 'notifications'
              ? unreadCount
              : item.id === 'complaints'
              ? openComplaintsCount
              : 0;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveModule(item.id);
                setMobileNavOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                active ? 'bg-[#EAF7EE] text-[#159447]' : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {locked ? (
                <Lock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              ) : count > 0 ? (
                <span className="text-xs font-mono font-bold text-[#1769AA] tabular-nums">
                  {count}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-slate-200 space-y-1">
        <button
          type="button"
          onClick={onBackToWebsite}
          className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100"
        >
          Public Website
        </button>
        <button
          type="button"
          onClick={async () => {
            await logout();
            onBackToWebsite();
          }}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-red-700 hover:bg-red-50"
        >
          <LogOut className="w-4 h-4" />
          Logout
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <aside className="hidden lg:block w-64 bg-white border-r border-slate-200 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden bg-slate-950/50 flex">
          <div className="w-72 bg-white h-full shadow-xl">{sidebarContent}</div>
          <button
            type="button"
            aria-label="Close drawer backdrop"
            className="flex-1"
            onClick={() => setMobileNavOpen(false)}
          />
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open customer portal navigation"
              className="lg:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="text-xs text-slate-500 truncate">
                Customer Portal / {NAV_ITEMS.find((i) => i.id === activeModule)?.label}
              </p>
              <h1 className="text-base font-bold text-[#0F1F2E] truncate">
                {NAV_ITEMS.find((i) => i.id === activeModule)?.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void loadCustomerData()}
              aria-label="Refresh dashboard data"
              className="p-2 rounded-lg text-slate-600 hover:bg-slate-100"
            >
              <RefreshCw className={`w-4 h-4 ${loadingData ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => setActiveModule('enquiry-cart')}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-[#159447] hover:bg-[#107638] rounded-lg whitespace-nowrap"
            >
              Order Cart ({enquiryCart.length})
            </button>
          </div>
        </header>

        {/* Pending Approval Partial-Access Notice Banner */}
        {!isApproved && (
          <div className="mx-4 sm:mx-6 lg:mx-8 mt-4 p-4 rounded-xl bg-amber-50 border border-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-xs text-amber-950">
              <Clock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">
                  Dashboard Open — Wholesale Approval Pending (Drug Licence Verification)
                </p>
                <p className="mt-0.5 text-amber-900">
                  You can browse the catalogue, update your Pharmacy Profile & KYC documents, and use Support right now. Admin approval unlocks Order Checkout, Special Trade Rates, Account Ledger, GST Invoices, and Returns.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setActiveModule('profile')}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-[#159447] hover:bg-[#107638] rounded-lg whitespace-nowrap"
              >
                Upload Drug Licence
              </button>
              <a
                href={buildWhatsAppSupportUrl(
                  `Hello EMD PHARMA Admin, please approve my wholesale account (${profile.email}).`,
                  whatsappNum
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 text-xs font-semibold text-amber-900 bg-white border border-amber-300 rounded-lg whitespace-nowrap"
              >
                WhatsApp Admin
              </a>
            </div>
          </div>
        )}

        {toast && (
          <div className="mx-4 sm:mx-6 lg:mx-8 mt-4 p-3.5 rounded-lg bg-[#EAF7EE] border border-[#159447]/30 text-sm text-[#0F1F2E] flex items-center justify-between gap-3">
            <span>{toast}</span>
            <button type="button" onClick={() => setToast(null)} aria-label="Dismiss message">
              <X className="w-4 h-4 text-slate-500" />
            </button>
          </div>
        )}

        <main className="p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
          {activeModule === 'overview' && (
            <div className="space-y-6">
              <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className={`text-xs font-semibold ${isApproved ? 'text-[#159447]' : 'text-amber-700'}`}>
                    Account Status: {isApproved ? 'APPROVED WHOLESALE PARTNER' : 'PENDING ADMIN VERIFICATION'}
                  </p>
                  <h2 className="text-2xl font-bold text-[#0F1F2E]">
                    Welcome, {profile.pharmacyName || profile.displayName}
                  </h2>
                  <p className="text-sm text-slate-600">
                    Registered Email: {profile.email}
                    {profile.drugLicenceNumber ? ` · DL: ${profile.drugLicenceNumber}` : ''}
                    {profile.city ? ` · ${profile.city}` : ''}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveModule('catalogue')}
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#159447] hover:bg-[#107638] rounded-lg"
                  >
                    Browse Catalogue
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveModule('complaints')}
                    className="px-4 py-2 text-xs font-semibold text-[#1769AA] bg-[#EEF5FC] hover:bg-[#ddebfa] rounded-lg"
                  >
                    Support Desk
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
                  <p className="text-xs text-slate-500">Wholesale Orders</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-[#0F1F2E]">
                    {isApproved ? orders.length : 'Locked'}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
                  <p className="text-xs text-slate-500">Open Support Tickets</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-[#1769AA]">
                    {openComplaintsCount}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
                  <p className="text-xs text-slate-500">Unread Notifications</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-[#159447]">
                    {unreadCount}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
                  <p className="text-xs text-slate-500">Outstanding Balance</p>
                  <p className="text-xl font-bold font-mono tabular-nums text-[#0F1F2E]">
                    {isApproved ? formatCurrencyINR(ledgerSummary.outstandingBalance) : 'Locked'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-bold text-[#0F1F2E]">Recent Wholesale Orders</h3>
                    <button
                      type="button"
                      onClick={() => setActiveModule('orders')}
                      className="text-xs font-semibold text-[#1769AA] hover:underline"
                    >
                      View all
                    </button>
                  </div>
                  {!isApproved ? (
                    <p className="text-xs text-slate-500">
                      Orders unlock once EMD PHARMA Admin verifies your pharmacy licence.
                    </p>
                  ) : orders.length === 0 ? (
                    <p className="text-sm text-slate-500">No wholesale orders submitted yet.</p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {orders.slice(0, 4).map((ord) => (
                        <div key={ord.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                          <div>
                            <p className="font-mono font-semibold text-slate-900">{ord.enquiryCode}</p>
                            <p className="text-xs text-slate-500">
                              {ord.items.length} products
                              {(ord.totalAmount || 0) > 0 ? ` · ${formatCurrencyINR(ord.totalAmount || 0)}` : ''}
                            </p>
                          </div>
                          <span className="text-xs font-semibold text-[#1769AA]">{ord.status}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-bold text-[#0F1F2E]">Recent Notifications</h3>
                    <button
                      type="button"
                      onClick={() => setActiveModule('notifications')}
                      className="text-xs font-semibold text-[#1769AA] hover:underline"
                    >
                      View all
                    </button>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="text-sm text-slate-500">No recent notifications.</p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {notifications.slice(0, 4).map((ntf) => (
                        <div key={ntf.id} className="py-2.5 space-y-0.5">
                          <p className="text-sm font-semibold text-slate-900">{ntf.title}</p>
                          <p className="text-xs text-slate-600 line-clamp-2">{ntf.message}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeModule === 'profile' && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
              <div className="flex items-center gap-4 border-b border-slate-200 pb-5">
                {profile.photoURL ? (
                  <img
                    src={profile.photoURL}
                    alt={profile.displayName}
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 rounded-full object-cover border border-slate-200"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-full bg-[#EAF7EE] text-[#159447] flex items-center justify-center text-xl font-bold">
                    {(profile.displayName || 'C').charAt(0).toUpperCase()}
                  </div>
                )}
                <div>
                  <h2 className="text-lg font-bold text-[#0F1F2E]">{profile.displayName}</h2>
                  <p className="text-sm text-slate-600">{profile.email}</p>
                  <p className={`text-xs font-semibold mt-0.5 ${isApproved ? 'text-[#159447]' : 'text-amber-700'}`}>
                    Status: {profile.status}
                  </p>
                </div>
              </div>

              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Account Name</label>
                    <input
                      type="text"
                      value={profileForm.displayName}
                      onChange={(e) => setProfileForm({ ...profileForm, displayName: e.target.value })}
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Pharmacy / Store Name</label>
                    <input
                      type="text"
                      value={profileForm.pharmacyName}
                      onChange={(e) => setProfileForm({ ...profileForm, pharmacyName: e.target.value })}
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Owner Name</label>
                    <input
                      type="text"
                      value={profileForm.ownerName}
                      onChange={(e) => setProfileForm({ ...profileForm, ownerName: e.target.value })}
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Mobile Number</label>
                    <input
                      type="tel"
                      value={profileForm.phone}
                      onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">City (Bikaner / Nokha)</label>
                    <input
                      type="text"
                      value={profileForm.city}
                      onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })}
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Business Type</label>
                    <select
                      value={profileForm.businessType}
                      onChange={(e) => setProfileForm({ ...profileForm, businessType: e.target.value })}
                      className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                    >
                      {BUSINESS_TYPES.map((bt) => (
                        <option key={bt} value={bt}>
                          {bt}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Drug Licence Number</label>
                    <input
                      type="text"
                      value={profileForm.drugLicenceNumber}
                      onChange={(e) => setProfileForm({ ...profileForm, drugLicenceNumber: e.target.value })}
                      className="w-full px-3.5 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">GST Number</label>
                    <input
                      type="text"
                      value={profileForm.gstNumber}
                      onChange={(e) => setProfileForm({ ...profileForm, gstNumber: e.target.value })}
                      className="w-full px-3.5 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Full Address</label>
                  <input
                    type="text"
                    value={profileForm.address}
                    onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-[#159447] hover:bg-[#107638] disabled:opacity-60 rounded-lg"
                >
                  {savingProfile ? 'Saving Profile...' : 'Save Profile Details'}
                </button>
              </form>

              {/* KYC Document Uploads */}
              <div className="border-t border-slate-200 pt-5 space-y-3">
                <h3 className="text-sm font-bold text-[#0F1F2E]">
                  KYC Verification Documents (Drug Licence & GST Certificate)
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
                    <p className="text-xs font-semibold text-[#0F1F2E]">Drug Licence Copy (PDF / Image)</p>
                    {sanitizeExternalUrl(profile.drugLicenceDocUrl || '') && (
                      <a
                        href={sanitizeExternalUrl(profile.drugLicenceDocUrl || '')}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-semibold text-[#159447] hover:underline block"
                      >
                        View Uploaded Drug Licence
                      </a>
                    )}
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#1769AA] bg-white border border-slate-300 rounded-lg cursor-pointer hover:bg-slate-50">
                      <Upload className="w-3.5 h-3.5" />
                      {uploadingDoc === 'dl' ? 'Uploading...' : 'Upload Drug Licence'}
                      <input
                        type="file"
                        accept=".pdf,image/*"
                        className="sr-only"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void handleUploadKycDoc('dl', f);
                        }}
                      />
                    </label>
                  </div>

                  <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
                    <p className="text-xs font-semibold text-[#0F1F2E]">GST Certificate (Optional)</p>
                    {sanitizeExternalUrl(profile.gstCertificateUrl || '') && (
                      <a
                        href={sanitizeExternalUrl(profile.gstCertificateUrl || '')}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-semibold text-[#159447] hover:underline block"
                      >
                        View Uploaded GST Certificate
                      </a>
                    )}
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#1769AA] bg-white border border-slate-300 rounded-lg cursor-pointer hover:bg-slate-50">
                      <Upload className="w-3.5 h-3.5" />
                      {uploadingDoc === 'gst' ? 'Uploading...' : 'Upload GST Certificate'}
                      <input
                        type="file"
                        accept=".pdf,image/*"
                        className="sr-only"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void handleUploadKycDoc('gst', f);
                        }}
                      />
                    </label>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeModule === 'catalogue' && (
            <div className="space-y-5">
              <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 md:grid-cols-12 gap-3">
                <div className="md:col-span-6 relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={catSearch}
                    onChange={(e) => setCatSearch(e.target.value)}
                    placeholder="Search verified products by name, salt, brand, SKU, or barcode..."
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <select
                  value={catCategory}
                  onChange={(e) => setCatCategory(e.target.value)}
                  className="md:col-span-3 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                >
                  <option value="">All Categories</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <select
                  value={catBrand}
                  onChange={(e) => setCatBrand(e.target.value)}
                  className="md:col-span-3 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                >
                  <option value="">All Brands</option>
                  {uniqueBrands.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>

              {filteredProducts.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
                  No verified products match your filter.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {filteredProducts.map((p) => {
                    const resolved = resolveEffectiveProductPrice(
                      p,
                      specialPriceMap.get(p.id) || null,
                      siteContent.maxDiscountPercent ?? 25,
                      customerSpecialDiscountPercent
                    );
                    return (
                      <div
                        key={p.id}
                        className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between"
                      >
                        <div>
                          <div className="aspect-[4/3] bg-slate-50 border-b border-slate-100">
                            <ResilientImage
                              src={p.imageUrl || BRAND_IMAGES.products}
                              alt={p.name}
                              fallbackTitle={p.name}
                            />
                          </div>
                          <div className="p-4 space-y-1.5">
                            <p className="text-xs text-slate-500">
                              {p.brand} · {p.categoryName} · <span className="font-mono">{p.sku}</span>
                            </p>
                            <h3 className="text-sm font-bold text-[#0F1F2E]">{p.name}</h3>
                            {p.composition && (
                              <p className="text-xs text-slate-600 line-clamp-2">{p.composition}</p>
                            )}
                            <p className="text-xs text-slate-500">
                              Pack: {p.packSize || 'Standard'} ·{' '}
                              <strong className="text-[#159447]">
                                {p.availabilityStatus.replace('_', ' ')}
                              </strong>
                            </p>
                            {isApproved ? (
                              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                                <span className="text-slate-500">
                                  MRP: {formatCurrencyINR(p.mrp || 0)}
                                </span>
                                <span className="font-bold text-[#159447] font-mono tabular-nums">
                                  {resolved.effectiveUnitPrice > 0
                                    ? `${formatCurrencyINR(resolved.effectiveUnitPrice)}${
                                        resolved.isSpecialCustomerRate ? ' ★' : ''
                                      }`
                                    : 'Quote on Order'}
                                </span>
                              </div>
                            ) : (
                              <p className="pt-2 border-t border-slate-100 text-[11px] text-amber-700 font-medium">
                                Trade rates unlock after Admin approval
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-between gap-2">
                          <span className="text-[11px] text-slate-500 truncate">{p.manufacturer}</span>
                          <button
                            type="button"
                            onClick={() => addToCart(p)}
                            className={`px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap ${
                              isApproved
                                ? 'text-white bg-[#159447] hover:bg-[#107638]'
                                : 'text-amber-800 bg-amber-50 border border-amber-300'
                            }`}
                          >
                            {isApproved ? 'Add to Order' : 'Approval Required'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeModule === 'enquiry-cart' && (
            !isApproved ? (
              <AdminApprovalGateCard
                featureName="Wholesale Order Checkout"
                profile={profile}
                siteContent={siteContent}
                onGoToProfile={() => setActiveModule('profile')}
              />
            ) : (
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-4">
                  <div>
                    <h2 className="text-lg font-bold text-[#0F1F2E]">Wholesale Order Cart</h2>
                    <p className="text-xs text-slate-600">
                      Live approved wholesale rates & GST applied. Delivery fulfilled strictly in Bikaner & Nokha.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveModule('catalogue')}
                    className="text-xs font-semibold text-[#1769AA] hover:underline whitespace-nowrap"
                  >
                    + Add Products
                  </button>
                </div>

                {enquiryCart.length === 0 ? (
                  <div className="py-10 text-center space-y-3">
                    <p className="text-sm text-slate-600">Your wholesale order cart is empty.</p>
                    <button
                      type="button"
                      onClick={() => setActiveModule('catalogue')}
                      className="px-4 py-2 text-sm font-semibold text-white bg-[#159447] rounded-lg"
                    >
                      Browse Product Catalogue
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleSubmitOrderEnquiry} className="space-y-5">
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm text-left border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 text-xs text-slate-500">
                            <th className="py-2.5 pr-4">Product</th>
                            <th className="py-2.5 px-3 text-right">Unit Rate</th>
                            <th className="py-2.5 px-3 text-right">GST %</th>
                            <th className="py-2.5 px-3">Qty</th>
                            <th className="py-2.5 px-3 text-right">Line Total</th>
                            <th className="py-2.5 pl-3 text-right">Remove</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {enquiryCart.map((item) => {
                            const lineTotal = round2(
                              (item.agreedUnitPrice || 0) *
                                item.quantity *
                                (1 + (item.gstPercent ?? 12) / 100)
                            );
                            return (
                              <tr key={item.productId}>
                                <td className="py-3 pr-4">
                                  <p className="font-semibold text-slate-900">{item.productName}</p>
                                  <p className="text-xs text-slate-500">
                                    {item.brand} · {item.sku}
                                  </p>
                                </td>
                                <td className="py-3 px-3 text-right font-mono text-xs tabular-nums">
                                  {formatCurrencyINR(item.agreedUnitPrice || 0)}
                                </td>
                                <td className="py-3 px-3 text-right font-mono text-xs tabular-nums">
                                  {item.gstPercent ?? 12}%
                                </td>
                                <td className="py-3 px-3">
                                  <input
                                    type="number"
                                    min={1}
                                    max={100000}
                                    value={item.quantity}
                                    onChange={(e) => {
                                      const qty = Math.max(1, Number(e.target.value) || 1);
                                      onUpdateCart((prev) =>
                                        prev.map((x) =>
                                          x.productId === item.productId ? { ...x, quantity: qty } : x
                                        )
                                      );
                                    }}
                                    className="w-20 px-2 py-1 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                                  />
                                </td>
                                <td className="py-3 px-3 text-right font-mono text-xs font-semibold tabular-nums">
                                  {formatCurrencyINR(lineTotal)}
                                </td>
                                <td className="py-3 pl-3 text-right">
                                  <button
                                    type="button"
                                    aria-label={`Remove ${item.productName}`}
                                    onClick={() =>
                                      onUpdateCart((prev) =>
                                        prev.filter((x) => x.productId !== item.productId)
                                      )
                                    }
                                    className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* Bikaner & Nokha Delivery Zone Verification */}
                    <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                      <label className="block text-xs font-bold text-[#0F1F2E]">
                        Delivery City / PIN Code (Bikaner & Nokha Only) *
                      </label>
                      <input
                        type="text"
                        value={deliveryZoneInput}
                        onChange={(e) => setDeliveryZoneInput(e.target.value)}
                        placeholder="e.g. Bikaner, Nokha, 334001, 334803"
                        className="w-full sm:w-80 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                      />
                      <p
                        className={`text-xs font-medium ${
                          deliveryValidation.available ? 'text-[#159447]' : 'text-red-700'
                        }`}
                      >
                        {deliveryValidation.available
                          ? `Verified Delivery Zone: ${deliveryValidation.zone} (${deliveryValidation.dispatchWindow})`
                          : 'Delivery is currently available strictly in Bikaner & Nokha only.'}
                      </p>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-t border-slate-200 pt-4">
                      <textarea
                        rows={2}
                        value={enquiryNotes}
                        onChange={(e) => setEnquiryNotes(e.target.value)}
                        className="flex-1 px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                        placeholder="Dispatch instructions or batch notes..."
                      />
                      <div className="text-right space-y-1 text-xs min-w-[200px]">
                        <p className="text-slate-600">
                          Subtotal: <strong className="font-mono">{formatCurrencyINR(cartTotals.subtotal)}</strong>
                        </p>
                        <p className="text-slate-600">
                          Est. GST: <strong className="font-mono">{formatCurrencyINR(cartTotals.tax)}</strong>
                        </p>
                        <p className="text-base font-bold text-[#0F1F2E]">
                          Total: <span className="font-mono text-[#159447]">{formatCurrencyINR(cartTotals.total)}</span>
                        </p>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={submittingEnquiry || !deliveryValidation.available}
                      className="px-6 py-2.5 text-sm font-semibold text-white bg-[#159447] hover:bg-[#107638] disabled:opacity-60 rounded-lg"
                    >
                      {submittingEnquiry ? 'Submitting Order...' : 'Submit Wholesale Order'}
                    </button>
                  </form>
                )}
              </div>
            )
          )}

          {activeModule === 'orders' && (
            !isApproved ? (
              <AdminApprovalGateCard
                featureName="Wholesale Orders & Dispatch Tracking"
                profile={profile}
                siteContent={siteContent}
                onGoToProfile={() => setActiveModule('profile')}
              />
            ) : (
              <div className="space-y-4">
                {orders.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
                    No wholesale orders submitted yet.
                  </div>
                ) : (
                  orders.map((ord) => {
                    const stepIdx = ORDER_STATUS_PIPELINE.indexOf(
                      ord.status as (typeof ORDER_STATUS_PIPELINE)[number]
                    );
                    return (
                      <div key={ord.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                          <div>
                            <p className="text-sm font-mono font-bold text-[#0F1F2E]">{ord.enquiryCode}</p>
                            <p className="text-xs text-slate-500">
                              {ord.createdAt ? new Date(ord.createdAt).toLocaleString('en-IN') : ''}
                              {ord.deliveryCity ? ` · Zone: ${ord.deliveryCity}` : ''}
                              {ord.assignedDeliveryStaff ? ` · Staff: ${ord.assignedDeliveryStaff}` : ''}
                            </p>
                          </div>
                          <div className="flex items-center gap-3">
                            {(ord.totalAmount || 0) > 0 && (
                              <span className="text-sm font-mono font-bold text-[#159447]">
                                {formatCurrencyINR(ord.totalAmount || 0)}
                              </span>
                            )}
                            <span className="px-2.5 py-1 rounded bg-[#EEF5FC] text-xs font-bold text-[#1769AA]">
                              {ord.status.replace(/_/g, ' ')}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRepeatOrder(ord)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#159447] hover:underline"
                            >
                              <Repeat className="w-3.5 h-3.5" />
                              Repeat Order
                            </button>
                            {ord.status === 'NEW' && (
                              <button
                                type="button"
                                onClick={async () => {
                                  await cancelOrderEnquiry(ord.id);
                                  await loadCustomerData();
                                  showToast(`Cancelled order ${ord.enquiryCode}.`);
                                }}
                                className="text-xs font-medium text-red-700 hover:underline"
                              >
                                Cancel
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Visual Order Pipeline */}
                        {ord.status !== 'CANCELLED' && (
                          <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-1">
                            {ORDER_STATUS_PIPELINE.map((st, idx) => (
                              <div
                                key={st}
                                className={`text-center px-1.5 py-1 rounded text-[10px] font-semibold ${
                                  stepIdx >= idx
                                    ? 'bg-[#159447] text-white'
                                    : 'bg-slate-100 text-slate-500'
                                }`}
                              >
                                {st.replace(/_/g, ' ')}
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="space-y-1 text-xs text-slate-700">
                          {ord.items.map((item, idx) => (
                            <div key={`${item.productId}-${idx}`} className="flex justify-between gap-4">
                              <span>
                                {item.productName} ({item.sku})
                              </span>
                              <span className="font-mono font-semibold tabular-nums">
                                Qty: {item.quantity}
                                {(item.agreedUnitPrice || 0) > 0
                                  ? ` × ${formatCurrencyINR(item.agreedUnitPrice || 0)}`
                                  : ''}
                              </span>
                            </div>
                          ))}
                        </div>
                        {ord.quotationInfo && (
                          <div className="p-3.5 rounded-lg bg-[#EAF7EE] text-xs text-[#0F1F2E]">
                            <strong>EMD PHARMA Remarks:</strong> {ord.quotationInfo}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )
          )}

          {activeModule === 'returns' && (
            !isApproved ? (
              <AdminApprovalGateCard
                featureName="Wholesale Return Requests"
                profile={profile}
                siteContent={siteContent}
                onGoToProfile={() => setActiveModule('profile')}
              />
            ) : (
              <CustomerReturnsView
                profile={profile}
                orders={orders}
                returns={returns}
                onSubmitted={async () => {
                  await loadCustomerData();
                  showToast('Return request submitted for Admin review.');
                }}
              />
            )
          )}

          {activeModule === 'connect' && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h2 className="text-lg font-bold text-[#0F1F2E]">Connect EMD Wholesale Desk</h2>
              <ConnectEmdForm
                currentUserId={profile.uid}
                profile={profile}
                siteContent={siteContent}
              />
            </div>
          )}

          {(activeModule === 'complaints' || activeModule === 'help') && (
            <CustomerEmdCareModule
              key={activeModule}
              profile={profile}
              orders={orders}
              complaints={complaints}
              siteContent={siteContent}
              initialView={activeModule === 'help' ? 'raise' : 'tickets'}
              onRefresh={loadCustomerData}
              onToast={showToast}
            />
          )}

          {activeModule === 'notifications' && (
            <CustomerNotificationsView
              notifications={notifications}
              announcements={announcements}
              onMarkedRead={(id) =>
                setNotifications((prev) =>
                  prev.map((x) => (x.id === id ? { ...x, isRead: true } : x))
                )
              }
            />
          )}

          {activeModule === 'ledger' && (
            !isApproved ? (
              <AdminApprovalGateCard
                featureName="Customer Account Ledger & Credit Limit"
                profile={profile}
                siteContent={siteContent}
                onGoToProfile={() => setActiveModule('profile')}
              />
            ) : (
              <CustomerLedgerView profile={profile} ledger={ledger} />
            )
          )}

          {activeModule === 'invoices' && (
            !isApproved ? (
              <AdminApprovalGateCard
                featureName="GST Tax Invoices & Credit Notes"
                profile={profile}
                siteContent={siteContent}
                onGoToProfile={() => setActiveModule('profile')}
              />
            ) : (
              <CustomerInvoicesView
                profile={profile}
                invoices={invoices}
                siteContent={siteContent}
              />
            )
          )}

          {activeModule === 'settings' && (
            <CustomerSettingsView
              profile={profile}
              onRequestPasswordReset={requestPasswordReset}
            />
          )}
        </main>
      </div>

      <OrderConfirmationOverlay
        order={submittedOrder}
        siteContent={siteContent}
        onClose={() => setSubmittedOrder(null)}
      />
    </div>
  );
}
