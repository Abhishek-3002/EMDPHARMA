import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Bell,
  BookOpen,
  Boxes,
  Building2,
  ClipboardList,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  FolderPlus,
  FolderTree,
  Globe,
  LayoutDashboard,
  Link2,
  LogOut,
  MapPin,
  Menu,
  MessageSquare,
  Package,
  Pencil,
  Phone,
  Plus,
  Receipt,
  RefreshCw,
  RotateCcw,
  Settings,
  Shield,
  ShieldCheck,
  ShoppingBag,
  Tag,
  TrendingUp,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { EmdLogoMark } from '../BrandMark';
import {
  AdminCategoriesManager,
  AdminDynamicPricingManager,
  AdminImportExportManager,
  AdminProductsManager,
} from './AdminCatalogModules';
import {
  AdminExpensesReturnsManager,
  AdminInventoryManager,
  AdminStaffManager,
  AdminSuppliersPurchasesManager,
} from './AdminErpModules';
import { AdminEmdCareModule } from './AdminEmdCareModule';
import { AdminPolicyManager } from '../public/LegalPaymentCenter';
import {
  AdminConnectEnquiriesManager,
  AdminOrderEnquiriesManager,
} from './AdminOperationsModules';
import {
  AdminAnalyticsView,
  AdminCmsManager,
  AdminInvoicesManager,
  AdminLedgerManager,
  AdminLogsAndSettings,
  AdminNotificationsManager,
} from './AdminFinanceCmsModules';
import { useAuth } from '../../context/AuthContext';
import {
  analyzeInventoryBatches,
  buildEmdCareAnalytics,
  buildWhatsAppSupportUrl,
  BUSINESS_TYPES,
  canStaffAccessModule,
  computeBusinessFinancials,
  computeLedgerSummary,
  formatCurrencyINR,
  sanitizeExternalUrl,
  SUPPORT_WHATSAPP,
} from '../../lib/businessLogic';
import {
  adminUpdateCustomerDetails,
  adminUpdateCustomerStatus,
  fetchAdminLogs,
  fetchAllCustomers,
  fetchAnnouncements,
  fetchCategories,
  fetchComplaints,
  fetchConnectEnquiries,
  fetchCustomerSpecialPrices,
  fetchExpenses,
  fetchInventoryBatches,
  fetchInvoices,
  fetchLedgerEntries,
  fetchOrderEnquiries,
  fetchPriceHistory,
  fetchProducts,
  fetchPurchases,
  fetchReturnRequests,
  fetchStaffAccounts,
  fetchSuppliers,
} from '../../lib/firestoreService';
import type {
  AdminLogEntry,
  AdminModule,
  AnnouncementItem,
  Category,
  Complaint,
  ConnectEnquiry,
  CustomerSpecialPrice,
  CustomerStatus,
  ExpenseRecord,
  InventoryBatch,
  InvoiceRecord,
  LedgerEntry,
  OrderEnquiry,
  PriceHistoryEntry,
  Product,
  PurchaseRecord,
  ReturnRequestRecord,
  SiteContent,
  StaffAccount,
  SupplierRecord,
  UserProfile,
} from '../../types/emd';

interface AdminPanelProps {
  adminUid: string;
  adminEmail: string;
  isSuperAdmin: boolean;
  staffAccount: StaffAccount | null;
  siteContent: SiteContent;
  onReloadPublicData: () => Promise<void>;
  onBackToWebsite: () => void;
}

type NavGroupId = 'operations' | 'catalog' | 'finance' | 'system';

const NAV_GROUPS: Array<{ id: NavGroupId; title: string }> = [
  { id: 'operations', title: 'Daily Operations' },
  { id: 'catalog', title: 'Catalogue & Stock' },
  { id: 'finance', title: 'Billing & Finance' },
  { id: 'system', title: 'Website & System' },
];

const ADMIN_NAV: Array<{
  id: AdminModule;
  label: string;
  group: NavGroupId;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Dashboard Overview', group: 'operations', icon: LayoutDashboard },
  { id: 'customers', label: 'Customers & KYC', group: 'operations', icon: Users },
  { id: 'approvals', label: 'Approval Queue', group: 'operations', icon: UserCheck },
  { id: 'order-enquiries', label: 'Wholesale Orders', group: 'operations', icon: ClipboardList },
  { id: 'complaints', label: 'Support Desk', group: 'operations', icon: MessageSquare },
  { id: 'connect-enquiries', label: 'Connect EMD Leads', group: 'operations', icon: Link2 },

  { id: 'products', label: 'Products & Pricing', group: 'catalog', icon: Package },
  { id: 'categories', label: 'Product Categories', group: 'catalog', icon: FolderTree },
  { id: 'pricing', label: 'Special Rates & History', group: 'catalog', icon: Tag },
  { id: 'inventory', label: 'Batch Inventory', group: 'catalog', icon: Boxes },
  { id: 'import-export', label: 'CSV Import / Export', group: 'catalog', icon: FileSpreadsheet },

  { id: 'invoices', label: 'GST Tax Invoices', group: 'finance', icon: FileText },
  { id: 'ledger', label: 'Customer Ledger', group: 'finance', icon: BookOpen },
  { id: 'suppliers', label: 'Suppliers & Purchases', group: 'finance', icon: Building2 },
  { id: 'expenses', label: 'Operating Expenses', group: 'finance', icon: Receipt },
  { id: 'returns', label: 'Return Requests', group: 'finance', icon: RotateCcw },
  { id: 'analytics', label: 'Net Profit & Analytics', group: 'finance', icon: BarChart3 },

  { id: 'cms', label: 'Website Builder', group: 'system', icon: Globe },
  { id: 'policies', label: 'Legal & Policies', group: 'system', icon: ShieldCheck },
  { id: 'notifications', label: 'Notifications', group: 'system', icon: Bell },
  { id: 'staff', label: 'Staff & Roles (RBAC)', group: 'system', icon: Shield },
  { id: 'logs', label: 'Admin Activity Logs', group: 'system', icon: Activity },
  { id: 'settings', label: 'Settings & Backup', group: 'system', icon: Settings },
];

interface StoreBuyerRecord {
  key: string;
  customerName: string;
  pharmacyName: string;
  phone: string;
  email: string;
  city: string;
  pincode: string;
  address: string;
  drugLicenceNumber: string;
  orderCount: number;
  totalSpent: number;
  latestOrderCode: string;
  latestOrderDate: string;
  isGuest: boolean;
}

export function AdminPanel({
  adminUid,
  adminEmail,
  isSuperAdmin,
  staffAccount,
  siteContent,
  onReloadPublicData,
  onBackToWebsite,
}: AdminPanelProps) {
  const { logout } = useAuth();
  const visibleNav = useMemo(
    () => ADMIN_NAV.filter((item) => canStaffAccessModule(staffAccount, isSuperAdmin, item.id)),
    [staffAccount, isSuperAdmin]
  );

  const [activeModule, setActiveModule] = useState<AdminModule>(visibleNav[0]?.id || 'overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [customers, setCustomers] = useState<UserProfile[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [specialPrices, setSpecialPrices] = useState<CustomerSpecialPrice[]>([]);
  const [priceHistory, setPriceHistory] = useState<PriceHistoryEntry[]>([]);
  const [batches, setBatches] = useState<InventoryBatch[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierRecord[]>([]);
  const [purchases, setPurchases] = useState<PurchaseRecord[]>([]);
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [returns, setReturns] = useState<ReturnRequestRecord[]>([]);
  const [connectEnquiries, setConnectEnquiries] = useState<ConnectEnquiry[]>([]);
  const [orderEnquiries, setOrderEnquiries] = useState<OrderEnquiry[]>([]);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [ledgerEntries, setLedgerEntries] = useState<LedgerEntry[]>([]);
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [staffAccounts, setStaffAccounts] = useState<StaffAccount[]>([]);
  const [logs, setLogs] = useState<AdminLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadErrors, setLoadErrors] = useState<string[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const [customerSubTab, setCustomerSubTab] = useState<'accounts' | 'store-buyers' | 'leads'>('accounts');
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerStatusFilter, setCustomerStatusFilter] = useState<string>('');
  const [noteByUid, setNoteByUid] = useState<Record<string, string>>({});
  const [creditLimitByUid, setCreditLimitByUid] = useState<Record<string, string>>({});
  const [specialDiscountByUid, setSpecialDiscountByUid] = useState<
    Record<string, { enabled: boolean; percent: number }>
  >({});
  const [selectedCustomer, setSelectedCustomer] = useState<UserProfile | null>(null);
  const [editingCustomerDetails, setEditingCustomerDetails] = useState(false);
  const [customerEditForm, setCustomerEditForm] = useState({
    displayName: '',
    pharmacyName: '',
    ownerName: '',
    phone: '',
    city: '',
    address: '',
    drugLicenceNumber: '',
    gstNumber: '',
    businessType: BUSINESS_TYPES[0],
  });
  const [savingCustomerEdit, setSavingCustomerEdit] = useState(false);
  const [busyUid, setBusyUid] = useState<string | null>(null);

  const whatsappFallback = siteContent.whatsappNumber || SUPPORT_WHATSAPP;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 5000);
  }, []);

  const loadAllAdminData = useCallback(async () => {
    setLoading(true);
    const errorsFound: string[] = [];
    const safeLoad = async <T,>(label: string, fn: () => Promise<T>, fallback: T): Promise<T> => {
      try {
        return await fn();
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Access error';
        errorsFound.push(`${label}: ${msg}`);
        return fallback;
      }
    };

    try {
      const assignedStaffFilter =
        !isSuperAdmin && staffAccount?.role === 'SUPPORT_STAFF' ? adminEmail : undefined;

      const [
        custs,
        cats,
        prods,
        spPrices,
        pHist,
        invBatches,
        sups,
        purs,
        exps,
        rets,
        conns,
        ords,
        comps,
        ledg,
        invs,
        anns,
        staffs,
        adminLogs,
      ] = await Promise.all([
        safeLoad('Customers', () => fetchAllCustomers(), [] as UserProfile[]),
        safeLoad('Categories', () => fetchCategories(true), [] as Category[]),
        safeLoad('Products', () => fetchProducts(true), [] as Product[]),
        safeLoad('Special Prices', () => fetchCustomerSpecialPrices(), [] as CustomerSpecialPrice[]),
        safeLoad('Price History', () => fetchPriceHistory(), [] as PriceHistoryEntry[]),
        safeLoad('Inventory', () => fetchInventoryBatches(), [] as InventoryBatch[]),
        safeLoad('Suppliers', () => fetchSuppliers(), [] as SupplierRecord[]),
        safeLoad('Purchases', () => fetchPurchases(), [] as PurchaseRecord[]),
        safeLoad('Expenses', () => fetchExpenses(), [] as ExpenseRecord[]),
        safeLoad('Returns', () => fetchReturnRequests(), [] as ReturnRequestRecord[]),
        safeLoad('Connect Leads', () => fetchConnectEnquiries(), [] as ConnectEnquiry[]),
        safeLoad('Orders', () => fetchOrderEnquiries(), [] as OrderEnquiry[]),
        safeLoad('Support Desk', () => fetchComplaints(undefined, assignedStaffFilter), [] as Complaint[]),
        safeLoad('Ledger', () => fetchLedgerEntries(), [] as LedgerEntry[]),
        safeLoad('Invoices', () => fetchInvoices(), [] as InvoiceRecord[]),
        safeLoad('Announcements', () => fetchAnnouncements('admin'), [] as AnnouncementItem[]),
        isSuperAdmin
          ? safeLoad('Staff Accounts', () => fetchStaffAccounts(), [] as StaffAccount[])
          : Promise.resolve([] as StaffAccount[]),
        safeLoad('Activity Logs', () => fetchAdminLogs(), [] as AdminLogEntry[]),
      ]);

      setCustomers(custs);
      setCategories(cats);
      setProducts(prods);
      setSpecialPrices(spPrices);
      setPriceHistory(pHist);
      setBatches(invBatches);
      setSuppliers(sups);
      setPurchases(purs);
      setExpenses(exps);
      setReturns(rets);
      setConnectEnquiries(conns);
      setOrderEnquiries(ords);
      setComplaints(comps);
      setLedgerEntries(ledg);
      setInvoices(invs);
      setAnnouncements(anns);
      setStaffAccounts(staffs);
      setLogs(adminLogs);
      setLoadErrors(errorsFound);
    } finally {
      setLoading(false);
    }
  }, [isSuperAdmin, staffAccount?.role, adminEmail]);

  useEffect(() => {
    void loadAllAdminData();
  }, [loadAllAdminData]);

  const handleCatalogRefresh = useCallback(async () => {
    await Promise.all([loadAllAdminData(), onReloadPublicData()]);
  }, [loadAllAdminData, onReloadPublicData]);

  const financials = useMemo(
    () =>
      computeBusinessFinancials({
        invoices,
        orders: orderEnquiries,
        purchases,
        expenses,
        returns,
      }),
    [invoices, orderEnquiries, purchases, expenses, returns]
  );

  const inventoryAlerts = useMemo(
    () =>
      analyzeInventoryBatches(
        batches,
        siteContent.lowStockThreshold ?? 20,
        siteContent.nearExpiryDays ?? 90
      ),
    [batches, siteContent.lowStockThreshold, siteContent.nearExpiryDays]
  );

  const emdCareStats = useMemo(() => buildEmdCareAnalytics(complaints), [complaints]);

  const stats = useMemo(() => {
    const pendingCustomers = customers.filter((c) => c.status === 'PENDING').length;
    const approvedCustomers = customers.filter((c) => c.status === 'APPROVED').length;
    const newOrders = orderEnquiries.filter((o) => o.status === 'NEW').length;
    const pendingReturns = returns.filter((r) => r.status === 'PENDING').length;

    return {
      totalCustomers: customers.length,
      pendingCustomers,
      approvedCustomers,
      totalProducts: products.length,
      totalCategories: categories.length,
      newOrders,
      totalOrders: orderEnquiries.length,
      pendingReturns,
      openComplaints: emdCareStats.openCount,
      overdueComplaints: emdCareStats.overdueCount,
      totalInvoices: invoices.length,
    };
  }, [customers, products, categories, orderEnquiries, returns, emdCareStats, invoices]);

  // Unique EMD STORE & Order Buyers (includes guest buyers who ordered directly from EMD STORE)
  const storeBuyers = useMemo<StoreBuyerRecord[]>(() => {
    const map = new Map<string, StoreBuyerRecord>();
    for (const ord of orderEnquiries) {
      const phoneKey = (ord.customerPhone || '').replace(/[^0-9]/g, '');
      const emailKey = (ord.customerEmail || '').trim().toLowerCase();
      const key = phoneKey || emailKey || `${ord.pharmacyName || ord.customerName}_${ord.id}`;
      const existing = map.get(key);
      if (existing) {
        existing.orderCount += 1;
        existing.totalSpent += Number(ord.totalAmount) || 0;
        if (!existing.pharmacyName && ord.pharmacyName) existing.pharmacyName = ord.pharmacyName;
        if (!existing.address && ord.deliveryAddress) existing.address = ord.deliveryAddress;
        if (!existing.drugLicenceNumber && ord.drugLicenceNumber) {
          existing.drugLicenceNumber = ord.drugLicenceNumber;
        }
        if (!existing.email && ord.customerEmail) existing.email = ord.customerEmail;
      } else {
        map.set(key, {
          key,
          customerName: ord.customerName || 'Wholesale Buyer',
          pharmacyName: ord.pharmacyName || '',
          phone: ord.customerPhone || '',
          email: ord.customerEmail || '',
          city: ord.deliveryCity || '',
          pincode: ord.deliveryPincode || '',
          address: ord.deliveryAddress || '',
          drugLicenceNumber: ord.drugLicenceNumber || '',
          orderCount: 1,
          totalSpent: Number(ord.totalAmount) || 0,
          latestOrderCode: ord.enquiryCode,
          latestOrderDate: ord.createdAt || '',
          isGuest: ord.customerId === 'EMD_STORE_GUEST',
        });
      }
    }
    return Array.from(map.values()).sort((a, b) =>
      (b.latestOrderDate || '').localeCompare(a.latestOrderDate || '')
    );
  }, [orderEnquiries]);

  const orderCountByCustomerId = useMemo(() => {
    const map = new Map<string, number>();
    for (const o of orderEnquiries) {
      if (o.customerId && o.customerId !== 'EMD_STORE_GUEST') {
        map.set(o.customerId, (map.get(o.customerId) || 0) + 1);
      }
    }
    return map;
  }, [orderEnquiries]);

  const pendingQueue = useMemo(
    () => customers.filter((c) => c.status === 'PENDING'),
    [customers]
  );

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    return customers.filter((c) => {
      if (customerStatusFilter && c.status !== customerStatusFilter) return false;
      if (!q) return true;
      return (
        c.displayName.toLowerCase().includes(q) ||
        c.ownerName.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.pharmacyName.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q) ||
        c.address.toLowerCase().includes(q) ||
        c.drugLicenceNumber.toLowerCase().includes(q) ||
        c.gstNumber.toLowerCase().includes(q)
      );
    });
  }, [customers, customerSearch, customerStatusFilter]);

  const filteredStoreBuyers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return storeBuyers;
    return storeBuyers.filter(
      (b) =>
        b.customerName.toLowerCase().includes(q) ||
        b.pharmacyName.toLowerCase().includes(q) ||
        b.phone.toLowerCase().includes(q) ||
        b.email.toLowerCase().includes(q) ||
        b.city.toLowerCase().includes(q) ||
        b.drugLicenceNumber.toLowerCase().includes(q)
    );
  }, [storeBuyers, customerSearch]);

  const filteredConnectLeads = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return connectEnquiries;
    return connectEnquiries.filter(
      (e) =>
        e.pharmacyName.toLowerCase().includes(q) ||
        e.ownerName.toLowerCase().includes(q) ||
        e.mobile.toLowerCase().includes(q) ||
        e.email.toLowerCase().includes(q) ||
        e.city.toLowerCase().includes(q) ||
        e.drugLicenceNumber.toLowerCase().includes(q)
    );
  }, [connectEnquiries, customerSearch]);

  const openCustomerDrawer = (c: UserProfile, startInEditMode = false) => {
    setSelectedCustomer(c);
    setEditingCustomerDetails(startInEditMode);
    setCustomerEditForm({
      displayName: c.displayName || '',
      pharmacyName: c.pharmacyName || '',
      ownerName: c.ownerName || '',
      phone: c.phone || '',
      city: c.city || '',
      address: c.address || '',
      drugLicenceNumber: c.drugLicenceNumber || '',
      gstNumber: c.gstNumber || '',
      businessType: c.businessType || BUSINESS_TYPES[0],
    });
  };

  const handleSaveCustomerEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer) return;
    setSavingCustomerEdit(true);
    try {
      await adminUpdateCustomerDetails(selectedCustomer.uid, customerEditForm, adminEmail);
      await loadAllAdminData();
      setSelectedCustomer({
        ...selectedCustomer,
        ...customerEditForm,
      });
      setEditingCustomerDetails(false);
      showToast(`Saved updated customer details for ${customerEditForm.pharmacyName || customerEditForm.displayName}.`);
    } catch (err) {
      showToast(`Error saving customer details: ${err instanceof Error ? err.message : 'Please try again.'}`);
    } finally {
      setSavingCustomerEdit(false);
    }
  };

  const handleCustomerStatusChange = async (
    customer: UserProfile,
    nextStatus: CustomerStatus
  ) => {
    setBusyUid(customer.uid);
    try {
      const note = noteByUid[customer.uid] ?? customer.adminNote ?? '';
      const rawCredit = creditLimitByUid[customer.uid];
      const creditNum =
        rawCredit !== undefined && rawCredit !== ''
          ? Math.max(0, Number(rawCredit) || 0)
          : undefined;
      const specDisc = specialDiscountByUid[customer.uid];
      await adminUpdateCustomerStatus(
        customer.uid,
        nextStatus,
        note,
        adminEmail,
        creditNum,
        specDisc
      );
      await loadAllAdminData();
      if (selectedCustomer?.uid === customer.uid) {
        setSelectedCustomer({
          ...customer,
          status: nextStatus,
          adminNote: note,
          ...(specDisc !== undefined
            ? {
                specialDiscountEnabled: specDisc.enabled && specDisc.percent > 0,
                specialDiscountPercent: specDisc.enabled ? specDisc.percent : 0,
              }
            : {}),
          creditLimit: creditNum !== undefined ? creditNum : customer.creditLimit,
        });
      }
      showToast(`Updated ${customer.pharmacyName || customer.displayName} to ${nextStatus}.`);
    } catch (err) {
      showToast(`Error updating customer: ${err instanceof Error ? err.message : 'Please try again.'}`);
    } finally {
      setBusyUid(null);
    }
  };

  const selectedCustomerDetails = useMemo(() => {
    if (!selectedCustomer) return null;
    const custOrders = orderEnquiries.filter((o) => o.customerId === selectedCustomer.uid);
    const custComplaints = complaints.filter((c) => c.customerId === selectedCustomer.uid);
    const custInvoices = invoices.filter((i) => i.customerId === selectedCustomer.uid);
    const custLedger = ledgerEntries.filter((l) => l.customerId === selectedCustomer.uid);
    const ledgerSummary = computeLedgerSummary(custLedger);
    return {
      orders: custOrders,
      complaints: custComplaints,
      invoices: custInvoices,
      ledgerSummary,
    };
  }, [selectedCustomer, orderEnquiries, complaints, invoices, ledgerEntries]);

  const backupPayload = useMemo(
    () => ({
      exportedAt: new Date().toISOString(),
      business: `${siteContent.companyName || 'EMD PHARMA'} — Emerald Medical Distributors`,
      siteContent,
      customers,
      categories,
      products,
      specialPrices,
      priceHistory,
      batches,
      suppliers,
      purchases,
      expenses,
      returns,
      connectEnquiries,
      orderEnquiries,
      complaints,
      ledgerEntries,
      invoices,
      announcements,
      staffAccounts,
      logs,
    }),
    [
      siteContent,
      customers,
      categories,
      products,
      specialPrices,
      priceHistory,
      batches,
      suppliers,
      purchases,
      expenses,
      returns,
      connectEnquiries,
      orderEnquiries,
      complaints,
      ledgerEntries,
      invoices,
      announcements,
      staffAccounts,
      logs,
    ]
  );

  const getBadgeForModule = (id: AdminModule): number => {
    if (id === 'approvals') return stats.pendingCustomers;
    if (id === 'complaints') return stats.openComplaints;
    if (id === 'order-enquiries') return stats.newOrders;
    if (id === 'returns') return stats.pendingReturns;
    if (id === 'customers') return stats.totalCustomers + storeBuyers.length;
    return 0;
  };

  const renderNavButtons = (closeDrawer?: () => void) => (
    <div className="space-y-5">
      {NAV_GROUPS.map((group) => {
        const items = visibleNav.filter((item) => item.group === group.id);
        if (items.length === 0) return null;
        return (
          <div key={group.id} className="space-y-1">
            <p className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              {group.title}
            </p>
            {items.map((item) => {
              const Icon = item.icon;
              const active = activeModule === item.id;
              const badge = getBadgeForModule(item.id);
              const isAlertBadge =
                (item.id === 'approvals' || item.id === 'order-enquiries' || item.id === 'complaints') &&
                badge > 0;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveModule(item.id);
                    closeDrawer?.();
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                    active
                      ? 'bg-[#159447] text-white font-semibold shadow-xs'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {badge > 0 && (
                    <span
                      className={`text-[11px] font-mono font-bold tabular-nums ${
                        active
                          ? 'text-white/95'
                          : isAlertBadge
                          ? 'text-[#159447]'
                          : 'text-slate-400'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        );
      })}
    </div>
  );

  const activeLabel =
    visibleNav.find((n) => n.id === activeModule)?.label || 'EMD DESK Admin ERP';

  const isErrorToast = toast ? toast.toLowerCase().startsWith('error') : false;

  return (
    <div className="min-h-screen bg-[#F5F7FA] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 bg-white border-r border-slate-200/90 shrink-0">
        <div className="h-16 px-4 border-b border-slate-200 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBackToWebsite}
            className="inline-flex items-center gap-2 text-sm font-bold text-[#0F1F2E] whitespace-nowrap"
          >
            <EmdLogoMark logoUrl={siteContent.logoUrl} className="h-8 w-20 shrink-0" />
            <span>DESK</span>
          </button>
          <span className="text-[11px] font-semibold text-[#159447] inline-flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5" />
            {isSuperAdmin ? 'Owner' : staffAccount?.role || 'Staff'}
          </span>
        </div>

        <div className="p-3 flex-1 overflow-y-auto">{renderNavButtons()}</div>

        <div className="p-3 border-t border-slate-200 space-y-2 bg-slate-50/70">
          <div className="px-2 text-[11px] text-slate-500 truncate font-mono">
            {adminEmail}
          </div>
          <button
            type="button"
            onClick={onBackToWebsite}
            className="w-full px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors"
          >
            View Live Website
          </button>
          <button
            type="button"
            onClick={async () => {
              await logout();
              onBackToWebsite();
            }}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 rounded-lg transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            Logout Admin
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-white h-full flex flex-col shadow-xl">
            <div className="h-16 px-4 border-b border-slate-200 flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-sm font-bold text-[#0F1F2E]">
                <EmdLogoMark logoUrl={siteContent.logoUrl} className="h-8 w-20" />
                <span>EMD DESK</span>
              </span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close admin menu"
                className="p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-3 flex-1 overflow-y-auto">
              {renderNavButtons(() => setMobileNavOpen(false))}
            </div>
            <div className="p-3 border-t border-slate-200 space-y-2">
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  onBackToWebsite();
                }}
                className="w-full px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
              >
                View Live Website
              </button>
              <button
                type="button"
                onClick={async () => {
                  await logout();
                  onBackToWebsite();
                }}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 rounded-lg"
              >
                <LogOut className="w-3.5 h-3.5" />
                Logout Admin
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open admin menu"
              className="lg:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold text-[#0F1F2E] truncate">
                {activeLabel}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {canStaffAccessModule(staffAccount, isSuperAdmin, 'products') && (
              <button
                type="button"
                onClick={() => setActiveModule('products')}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#159447] hover:bg-[#107638] rounded-lg transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Product
              </button>
            )}
            <button
              type="button"
              onClick={() => void loadAllAdminData()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Sync
            </button>
          </div>
        </header>

        {toast && (
          <div
            className={`mx-4 sm:mx-6 mt-4 px-4 py-3 rounded-xl border text-xs font-medium flex items-center justify-between gap-3 ${
              isErrorToast
                ? 'bg-red-50 border-red-200 text-red-800'
                : 'bg-[#EAF7EE] border-[#159447]/30 text-[#0F1F2E]'
            }`}
          >
            <span>{toast}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Dismiss notification"
              className="p-0.5 text-slate-500 hover:text-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {loadErrors.length > 0 && (
          <div className="mx-4 sm:mx-6 mt-4 p-4 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-900 space-y-1.5">
            <div className="flex items-center justify-between gap-3">
              <p className="font-bold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                Some Firestore data could not be loaded ({loadErrors.length})
              </p>
              <button
                type="button"
                onClick={() => void loadAllAdminData()}
                className="px-3 py-1 text-xs font-semibold text-amber-950 bg-amber-200/80 hover:bg-amber-200 rounded-md"
              >
                Retry Sync
              </button>
            </div>
            <ul className="list-disc pl-5 space-y-0.5 text-[11px] text-amber-800">
              {loadErrors.slice(0, 4).map((e, i) => (
                <li key={i}>{e}</li>
              ))}
            </ul>
          </div>
        )}

        <main className="p-4 sm:p-6 max-w-7xl w-full mx-auto space-y-6">
          {/* 1. MODERNIZED OVERVIEW DASHBOARD */}
          {activeModule === 'overview' && (
            <div className="space-y-6">
              {/* Quick Actions Bar */}
              <div className="bg-white border border-slate-200/90 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-[#159447] uppercase tracking-wider">
                    EMD PHARMA Control Center · Bikaner & Nokha
                  </p>
                  <h2 className="text-xl font-bold text-[#0F1F2E] mt-0.5">
                    Wholesale Business Overview
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Manage customers, categories, products, EMD STORE orders, and GST invoices in one click.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveModule('products')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#159447] hover:bg-[#107638] rounded-lg transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Product
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveModule('categories')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F1F2E] bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                  >
                    <FolderPlus className="w-3.5 h-3.5 text-[#1769AA]" />
                    Categories ({stats.totalCategories})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveModule('customers')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F1F2E] bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                  >
                    <Users className="w-3.5 h-3.5 text-[#159447]" />
                    Customers ({stats.totalCustomers})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveModule('order-enquiries')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#1769AA] bg-[#EEF5FC] hover:bg-[#ddebfa] rounded-lg transition-colors"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    Orders ({stats.totalOrders})
                  </button>
                </div>
              </div>

              {/* Top 4 Primary KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200/90 rounded-2xl p-5 flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-slate-500">Actual Net Profit</p>
                    <p
                      className={`text-2xl font-bold font-mono tabular-nums mt-1 ${
                        financials.actualNetProfit >= 0 ? 'text-[#159447]' : 'text-red-700'
                      }`}
                    >
                      {formatCurrencyINR(financials.actualNetProfit)}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Monthly Sales: {formatCurrencyINR(financials.monthlySales)}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#EAF7EE] text-[#159447]">
                    <TrendingUp className="w-5 h-5" />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveModule('customers')}
                  className="bg-white border border-slate-200/90 hover:border-[#159447]/40 rounded-2xl p-5 flex items-start justify-between gap-3 text-left transition-colors"
                >
                  <div>
                    <p className="text-xs font-medium text-slate-500">Customers & Store Buyers</p>
                    <p className="text-2xl font-bold font-mono tabular-nums text-[#0F1F2E] mt-1">
                      {stats.totalCustomers + storeBuyers.length}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-1">
                      {stats.approvedCustomers} Approved · {stats.pendingCustomers} Pending · {storeBuyers.length} Store Buyers
                    </p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#EEF5FC] text-[#1769AA]">
                    <Users className="w-5 h-5" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveModule('order-enquiries')}
                  className="bg-white border border-slate-200/90 hover:border-[#159447]/40 rounded-2xl p-5 flex items-start justify-between gap-3 text-left transition-colors"
                >
                  <div>
                    <p className="text-xs font-medium text-slate-500">Wholesale Orders</p>
                    <p className="text-2xl font-bold font-mono tabular-nums text-[#1769AA] mt-1">
                      {stats.totalOrders}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-1">
                      {stats.newOrders} New · {stats.totalInvoices} GST Invoices Issued
                    </p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#EAF7EE] text-[#159447]">
                    <ClipboardList className="w-5 h-5" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveModule('complaints')}
                  className="bg-white border border-slate-200/90 hover:border-[#159447]/40 rounded-2xl p-5 flex items-start justify-between gap-3 text-left transition-colors"
                >
                  <div>
                    <p className="text-xs font-medium text-slate-500">Support Desk</p>
                    <p
                      className={`text-2xl font-bold font-mono tabular-nums mt-1 ${
                        stats.overdueComplaints > 0 ? 'text-red-700' : 'text-[#0F1F2E]'
                      }`}
                    >
                      {stats.openComplaints} Open
                    </p>
                    <p className="text-[11px] text-slate-500 mt-1">
                      {stats.overdueComplaints} Overdue · {connectEnquiries.length} Connect Leads
                    </p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-amber-50 text-amber-700">
                    <MessageSquare className="w-5 h-5" />
                  </div>
                </button>
              </div>

              {/* Compact Secondary Operational Strip */}
              <div className="bg-white border border-slate-200/90 rounded-2xl px-5 py-3.5 grid grid-cols-2 sm:grid-cols-4 gap-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-100">
                <div className="pt-1 sm:pt-0">
                  <p className="text-[11px] text-slate-500">Catalogue Products</p>
                  <p className="text-sm font-bold font-mono tabular-nums text-[#0F1F2E]">
                    {stats.totalProducts} products · {stats.totalCategories} categories
                  </p>
                </div>
                <div className="pt-2 sm:pt-0 sm:pl-4">
                  <p className="text-[11px] text-slate-500">Stock Valuation</p>
                  <p className="text-sm font-bold font-mono tabular-nums text-[#0F1F2E]">
                    {formatCurrencyINR(inventoryAlerts.totalStockValuation)}
                  </p>
                </div>
                <div className="pt-2 sm:pt-0 sm:pl-4">
                  <p className="text-[11px] text-slate-500">Low-Stock / Expiry Alerts</p>
                  <p className="text-sm font-bold font-mono tabular-nums text-orange-700">
                    {inventoryAlerts.lowStockBatches.length +
                      inventoryAlerts.nearExpiryBatches.length +
                      inventoryAlerts.expiredBatches.length}{' '}
                    batches
                  </p>
                </div>
                <div className="pt-2 sm:pt-0 sm:pl-4">
                  <p className="text-[11px] text-slate-500">Outstanding Receivables</p>
                  <p className="text-sm font-bold font-mono tabular-nums text-[#1769AA]">
                    {formatCurrencyINR(financials.outstandingReceivables)}
                  </p>
                </div>
              </div>

              {/* Actionable 2-Column Workspace */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Pending Approvals */}
                <div className="bg-white border border-slate-200/90 rounded-2xl p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-bold text-[#0F1F2E]">
                      Pending Customer Approvals ({pendingQueue.length})
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveModule('approvals')}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#1769AA] hover:underline"
                    >
                      Approval Queue <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {pendingQueue.length === 0 ? (
                    <p className="text-xs text-slate-500 py-4">
                      No pending customer approvals right now.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {pendingQueue.slice(0, 5).map((c) => (
                        <div
                          key={c.uid}
                          className="py-3 flex flex-wrap items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#0F1F2E] truncate">
                              {c.pharmacyName || c.displayName}
                            </p>
                            <p className="text-xs text-slate-500 truncate">
                              {c.email}
                              {c.phone ? ` · ${c.phone}` : ''}
                              {c.city ? ` · ${c.city}` : ''}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => openCustomerDrawer(c)}
                              className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                            >
                              Details
                            </button>
                            <button
                              type="button"
                              disabled={busyUid === c.uid}
                              onClick={() => void handleCustomerStatusChange(c, 'APPROVED')}
                              className="px-3 py-1.5 text-xs font-semibold text-white bg-[#159447] hover:bg-[#107638] rounded-lg"
                            >
                              Approve
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Latest Wholesale Orders */}
                <div className="bg-white border border-slate-200/90 rounded-2xl p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-bold text-[#0F1F2E]">
                      Latest Wholesale Orders ({orderEnquiries.length})
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveModule('order-enquiries')}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#1769AA] hover:underline"
                    >
                      Manage Orders <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {orderEnquiries.length === 0 ? (
                    <p className="text-xs text-slate-500 py-4">
                      No wholesale orders placed yet. Orders from EMD STORE and Customer Portal appear here immediately.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {orderEnquiries.slice(0, 5).map((ord) => (
                        <div
                          key={ord.id}
                          className="py-3 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-[#0F1F2E] truncate">
                              {ord.pharmacyName || ord.customerName}{' '}
                              <span className="font-mono text-slate-500 font-normal">
                                · {ord.enquiryCode}
                              </span>
                            </p>
                            <p className="text-slate-500 truncate mt-0.5">
                              {ord.customerPhone || 'No phone'}
                              {ord.deliveryCity ? ` · ${ord.deliveryCity}` : ''}
                              {' · '}
                              {ord.items.length} items
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="font-mono font-bold tabular-nums text-[#0F1F2E]">
                              {formatCurrencyINR(ord.totalAmount || 0)}
                            </p>
                            <p className="text-[11px] font-semibold text-[#159447]">
                              {ord.status.replace(/_/g, ' ')}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 2. UNIFIED CUSTOMERS & KYC DIRECTORY */}
          {activeModule === 'customers' && (
            <div className="space-y-4">
              {/* Sub-tabs: Registered Accounts | EMD STORE Buyers | Connect EMD Leads */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="inline-flex flex-wrap bg-slate-100 p-1 rounded-xl gap-1" role="tablist">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={customerSubTab === 'accounts'}
                      onClick={() => setCustomerSubTab('accounts')}
                      className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                        customerSubTab === 'accounts'
                          ? 'bg-white text-[#0F1F2E] shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Registered Accounts ({customers.length})
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={customerSubTab === 'store-buyers'}
                      onClick={() => setCustomerSubTab('store-buyers')}
                      className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                        customerSubTab === 'store-buyers'
                          ? 'bg-white text-[#0F1F2E] shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      EMD STORE Buyers ({storeBuyers.length})
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={customerSubTab === 'leads'}
                      onClick={() => setCustomerSubTab('leads')}
                      className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                        customerSubTab === 'leads'
                          ? 'bg-white text-[#0F1F2E] shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Connect EMD Leads ({connectEnquiries.length})
                    </button>
                  </div>
                  <p className="text-xs text-slate-500">
                    All customer profiles, EMD STORE checkout details, and onboarding leads in one view.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <input
                    type="search"
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    placeholder="Search pharmacy, owner, mobile, email, city, DL, or GST..."
                    className="md:col-span-2 px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  {customerSubTab === 'accounts' && (
                    <select
                      value={customerStatusFilter}
                      onChange={(e) => setCustomerStatusFilter(e.target.value)}
                      className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                    >
                      <option value="">All Account Statuses</option>
                      <option value="PENDING">PENDING</option>
                      <option value="APPROVED">APPROVED</option>
                      <option value="REJECTED">REJECTED</option>
                      <option value="BLOCKED">BLOCKED</option>
                    </select>
                  )}
                </div>
              </div>

              {/* SUB-TAB A: Registered Customer Accounts */}
              {customerSubTab === 'accounts' && (
                <>
                  {filteredCustomers.length === 0 ? (
                    <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-2">
                      <p className="text-sm font-semibold text-[#0F1F2E]">
                        No registered customer accounts match this filter.
                      </p>
                      <p className="text-xs text-slate-500">
                        Customers appear here automatically as soon as they sign in with Google/Email or save their profile.
                        {storeBuyers.length > 0 && (
                          <>
                            {' '}
                            You also have{' '}
                            <button
                              type="button"
                              onClick={() => setCustomerSubTab('store-buyers')}
                              className="text-[#159447] font-semibold underline"
                            >
                              {storeBuyers.length} EMD STORE buyers
                            </button>{' '}
                            available in the next tab.
                          </>
                        )}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {filteredCustomers.map((c) => {
                        const noteVal = noteByUid[c.uid] ?? c.adminNote;
                        const creditVal = creditLimitByUid[c.uid] ?? String(c.creditLimit ?? 0);
                        const specialDiscVal = specialDiscountByUid[c.uid] ?? {
                          enabled: Boolean(c.specialDiscountEnabled),
                          percent: Number(c.specialDiscountPercent ?? 15) || 15,
                        };
                        const custOrdersCount = orderCountByCustomerId.get(c.uid) || 0;
                        return (
                          <div
                            key={c.uid}
                            className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div className="flex items-start gap-3 min-w-0">
                                {c.photoURL ? (
                                  <img
                                    src={c.photoURL}
                                    alt={c.displayName}
                                    referrerPolicy="no-referrer"
                                    className="w-11 h-11 rounded-full object-cover border border-slate-200 shrink-0"
                                  />
                                ) : (
                                  <div className="w-11 h-11 rounded-full bg-[#EAF7EE] text-[#159447] flex items-center justify-center font-bold text-sm shrink-0">
                                    {(c.pharmacyName || c.displayName || 'C').charAt(0).toUpperCase()}
                                  </div>
                                )}
                                <div className="min-w-0 space-y-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <p className="text-base font-bold text-[#0F1F2E]">
                                      {c.pharmacyName || c.displayName || 'Unnamed Customer'}
                                    </p>
                                    <span
                                      className={`text-[11px] font-mono font-bold ${
                                        c.status === 'APPROVED'
                                          ? 'text-[#159447]'
                                          : c.status === 'PENDING'
                                          ? 'text-amber-700'
                                          : 'text-red-700'
                                      }`}
                                    >
                                      · {c.status}
                                    </span>
                                    {c.deletionRequested && (
                                      <span className="text-xs font-semibold text-red-700">
                                        · Deletion Requested
                                      </span>
                                    )}
                                  </div>

                                  {/* Explicit Visible Customer Details Grid */}
                                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-5 gap-y-1 text-xs text-slate-600 pt-1">
                                    <div>
                                      <span className="text-slate-400">Owner:</span>{' '}
                                      <span className="font-medium text-slate-800">
                                        {c.ownerName || c.displayName || 'Not entered'}
                                      </span>
                                    </div>
                                    <div>
                                      <span className="text-slate-400">Mobile:</span>{' '}
                                      <span className="font-mono font-medium text-slate-800">
                                        {c.phone || 'Not entered'}
                                      </span>
                                    </div>
                                    <div className="truncate">
                                      <span className="text-slate-400">Email:</span>{' '}
                                      <span className="font-medium text-slate-800">{c.email || '—'}</span>
                                    </div>
                                    <div>
                                      <span className="text-slate-400">City:</span>{' '}
                                      <span className="font-medium text-slate-800">
                                        {c.city || 'Not entered'}
                                      </span>
                                    </div>
                                    <div>
                                      <span className="text-slate-400">Drug Licence:</span>{' '}
                                      <span className="font-mono font-medium text-slate-800">
                                        {c.drugLicenceNumber || 'Pending'}
                                      </span>
                                    </div>
                                    <div>
                                      <span className="text-slate-400">GST No:</span>{' '}
                                      <span className="font-mono font-medium text-slate-800">
                                        {c.gstNumber || '—'}
                                      </span>
                                    </div>
                                    <div className="sm:col-span-2 truncate">
                                      <span className="text-slate-400">Address:</span>{' '}
                                      <span className="text-slate-700">
                                        {c.address || 'Address not entered yet'}
                                      </span>
                                    </div>
                                  </div>

                                  <p className="text-[11px] font-mono text-slate-500 pt-0.5">
                                    Orders: {custOrdersCount} · Credit Limit:{' '}
                                    {formatCurrencyINR(c.creditLimit ?? 0)}
                                    {c.specialDiscountEnabled && (c.specialDiscountPercent || 0) > 0
                                      ? ` · Special Discount: ${c.specialDiscountPercent}%`
                                      : ''}
                                    {c.createdAt
                                      ? ` · Joined: ${new Date(c.createdAt).toLocaleDateString('en-IN')}`
                                      : ''}
                                  </p>
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-2 shrink-0">
                                {c.phone && (
                                  <>
                                    <a
                                      href={`tel:${c.phone}`}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                                    >
                                      <Phone className="w-3.5 h-3.5" />
                                      Call
                                    </a>
                                    <a
                                      href={buildWhatsAppSupportUrl(
                                        `Namaste ${c.ownerName || c.displayName}, contacting you from EMD PHARMA regarding your wholesale account (${c.pharmacyName || c.email}).`,
                                        c.phone
                                      )}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#159447] bg-[#EAF7EE] hover:bg-[#d8f1e0] rounded-lg"
                                    >
                                      <MessageSquare className="w-3.5 h-3.5" />
                                      WhatsApp
                                    </a>
                                  </>
                                )}
                                <button
                                  type="button"
                                  onClick={() => openCustomerDrawer(c, true)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openCustomerDrawer(c, false)}
                                  className="px-3 py-1.5 text-xs font-semibold text-[#1769AA] bg-[#EEF5FC] hover:bg-[#ddebfa] rounded-lg"
                                >
                                  View KYC & History
                                </button>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 pt-3 border-t border-slate-100">
                              <input
                                type="text"
                                value={noteVal}
                                onChange={(e) =>
                                  setNoteByUid({ ...noteByUid, [c.uid]: e.target.value })
                                }
                                placeholder="Admin verification note..."
                                className="md:col-span-5 px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                              />
                              <input
                                type="number"
                                min="0"
                                step="500"
                                value={creditVal}
                                onChange={(e) =>
                                  setCreditLimitByUid({ ...creditLimitByUid, [c.uid]: e.target.value })
                                }
                                placeholder="Credit Limit ₹"
                                aria-label="Credit Limit in INR"
                                className="md:col-span-2 px-3 py-1.5 text-xs font-mono border border-slate-300 rounded-lg"
                              />
                              <div className="md:col-span-5 flex flex-wrap gap-2 justify-end">
                                {c.status !== 'APPROVED' && (
                                  <button
                                    type="button"
                                    disabled={busyUid === c.uid}
                                    onClick={() => void handleCustomerStatusChange(c, 'APPROVED')}
                                    className="px-3 py-1.5 text-xs font-semibold text-white bg-[#159447] hover:bg-[#107638] rounded-lg"
                                  >
                                    {c.status === 'BLOCKED' ? 'Unblock & Approve' : 'Approve'}
                                  </button>
                                )}
                                {c.status === 'APPROVED' && (
                                  <button
                                    type="button"
                                    disabled={busyUid === c.uid}
                                    onClick={() => void handleCustomerStatusChange(c, 'APPROVED')}
                                    className="px-3 py-1.5 text-xs font-semibold text-[#1769AA] bg-[#EEF5FC] rounded-lg"
                                  >
                                    Save Limit & Discount
                                  </button>
                                )}
                                {c.status !== 'REJECTED' && (
                                  <button
                                    type="button"
                                    disabled={busyUid === c.uid}
                                    onClick={() => void handleCustomerStatusChange(c, 'REJECTED')}
                                    className="px-3 py-1.5 text-xs font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 rounded-lg"
                                  >
                                    Reject
                                  </button>
                                )}
                                {c.status !== 'BLOCKED' && (
                                  <button
                                    type="button"
                                    disabled={busyUid === c.uid}
                                    onClick={() => void handleCustomerStatusChange(c, 'BLOCKED')}
                                    className="px-3 py-1.5 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 rounded-lg"
                                  >
                                    Block
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* Optional Admin-Controlled Special Customer Discount (Max 15%, Non-Stacking) */}
                            <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-slate-100 bg-slate-50/70 -mx-5 -mb-5 px-5 py-2.5 rounded-b-2xl text-xs">
                              <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={specialDiscVal.enabled}
                                  onChange={(e) =>
                                    setSpecialDiscountByUid({
                                      ...specialDiscountByUid,
                                      [c.uid]: {
                                        enabled: e.target.checked,
                                        percent: specialDiscVal.percent || 15,
                                      },
                                    })
                                  }
                                />
                                Optional Special Customer Discount (Admin Only)
                              </label>
                              <div className="flex items-center gap-2">
                                <span className="text-[11px] text-slate-500">Rate (0–15%):</span>
                                <input
                                  type="number"
                                  min={0}
                                  max={15}
                                  step={1}
                                  disabled={!specialDiscVal.enabled}
                                  value={specialDiscVal.enabled ? specialDiscVal.percent : 0}
                                  onChange={(e) =>
                                    setSpecialDiscountByUid({
                                      ...specialDiscountByUid,
                                      [c.uid]: {
                                        enabled: true,
                                        percent: Math.max(0, Math.min(15, Number(e.target.value) || 0)),
                                      },
                                    })
                                  }
                                  className="w-16 px-2 py-1 text-xs font-mono border border-slate-300 bg-white disabled:bg-slate-100 rounded-md"
                                />
                                <span className="text-xs font-semibold text-slate-600">%</span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              )}

              {/* SUB-TAB B: EMD STORE Buyers (from Wholesale Orders) */}
              {customerSubTab === 'store-buyers' && (
                <>
                  {filteredStoreBuyers.length === 0 ? (
                    <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
                      No EMD STORE buyers found yet. Every wholesale order placed on EMD STORE automatically records the buyer&rsquo;s details here.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {filteredStoreBuyers.map((b) => (
                        <div
                          key={b.key}
                          className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-[#0F1F2E] truncate">
                                {b.pharmacyName || b.customerName}
                              </p>
                              <p className="text-xs text-slate-600">
                                Contact: {b.customerName} · {b.isGuest ? 'EMD STORE Guest Checkout' : 'Registered Account'}
                              </p>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="text-sm font-mono font-bold tabular-nums text-[#159447]">
                                {formatCurrencyINR(b.totalSpent)}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                {b.orderCount} {b.orderCount === 1 ? 'order' : 'orders'}
                              </p>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 bg-slate-50 rounded-xl p-3">
                            <div>
                              <span className="text-slate-400 block text-[11px]">Mobile</span>
                              <span className="font-mono font-semibold text-slate-900">
                                {b.phone || '—'}
                              </span>
                            </div>
                            <div>
                              <span className="text-slate-400 block text-[11px]">City & PIN</span>
                              <span className="font-medium text-slate-900">
                                {b.city || '—'} {b.pincode ? `(${b.pincode})` : ''}
                              </span>
                            </div>
                            <div>
                              <span className="text-slate-400 block text-[11px]">Email</span>
                              <span className="truncate block text-slate-800">{b.email || '—'}</span>
                            </div>
                            <div>
                              <span className="text-slate-400 block text-[11px]">Drug Licence</span>
                              <span className="font-mono text-slate-800">
                                {b.drugLicenceNumber || '—'}
                              </span>
                            </div>
                            {b.address && (
                              <div className="col-span-2">
                                <span className="text-slate-400 block text-[11px]">Delivery Address</span>
                                <span className="text-slate-800 flex items-start gap-1">
                                  <MapPin className="w-3.5 h-3.5 text-[#159447] shrink-0 mt-0.5" />
                                  {b.address}
                                </span>
                              </div>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            <span className="text-[11px] font-mono text-slate-500">
                              Latest: {b.latestOrderCode}
                            </span>
                            <div className="flex items-center gap-2">
                              {b.phone && (
                                <>
                                  <a
                                    href={`tel:${b.phone}`}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                                  >
                                    <Phone className="w-3.5 h-3.5" />
                                    Call
                                  </a>
                                  <a
                                    href={buildWhatsAppSupportUrl(
                                      `Namaste ${b.customerName} (${b.pharmacyName || 'Medical Store'}), contacting you from EMD PHARMA regarding your order ${b.latestOrderCode}.`,
                                      b.phone || whatsappFallback
                                    )}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#159447] bg-[#EAF7EE] hover:bg-[#d8f1e0] rounded-lg"
                                  >
                                    <MessageSquare className="w-3.5 h-3.5" />
                                    WhatsApp
                                  </a>
                                </>
                              )}
                              <button
                                type="button"
                                onClick={() => setActiveModule('order-enquiries')}
                                className="px-2.5 py-1.5 text-xs font-semibold text-[#1769AA] bg-[#EEF5FC] rounded-lg"
                              >
                                View Orders
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}

              {/* SUB-TAB C: Connect EMD Onboarding Leads */}
              {customerSubTab === 'leads' && (
                <>
                  {filteredConnectLeads.length === 0 ? (
                    <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
                      No Connect EMD pharmacy leads found.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {filteredConnectLeads.map((enq) => (
                        <div
                          key={enq.id}
                          className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-sm font-bold text-[#0F1F2E]">{enq.pharmacyName}</p>
                              <p className="text-xs text-slate-600">
                                Owner: {enq.ownerName} · {enq.businessType} · {enq.city}
                              </p>
                            </div>
                            <span className="text-[11px] font-mono font-bold text-[#1769AA]">
                              {enq.status}
                            </span>
                          </div>
                          <div className="text-xs text-slate-600 bg-slate-50 rounded-xl p-3 space-y-1">
                            <p className="font-mono">
                              Mobile: <strong>{enq.mobile}</strong> · Email: {enq.email}
                            </p>
                            <p className="font-mono">
                              DL: <strong>{enq.drugLicenceNumber}</strong>
                              {enq.gstNumber ? ` · GST: ${enq.gstNumber}` : ''}
                            </p>
                            <p>{enq.fullAddress}</p>
                          </div>
                          <div className="flex items-center justify-end gap-2">
                            <a
                              href={`tel:${enq.mobile}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg"
                            >
                              <Phone className="w-3.5 h-3.5" />
                              Call
                            </a>
                            <a
                              href={buildWhatsAppSupportUrl(
                                `Namaste ${enq.ownerName} (${enq.pharmacyName}), contacting you from EMD PHARMA regarding your onboarding request.`,
                                enq.mobile
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#159447] bg-[#EAF7EE] rounded-lg"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                              WhatsApp
                            </a>
                            <button
                              type="button"
                              onClick={() => setActiveModule('connect-enquiries')}
                              className="px-2.5 py-1.5 text-xs font-semibold text-[#1769AA] bg-[#EEF5FC] rounded-lg"
                            >
                              Manage Lead
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* 3. CUSTOMER APPROVAL QUEUE */}
          {activeModule === 'approvals' && (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
              <div>
                <h2 className="text-base font-bold text-[#0F1F2E]">
                  Pending Wholesale Customer Approvals ({pendingQueue.length})
                </h2>
                <p className="text-xs text-slate-600">
                  Pending customers can open their dashboard immediately to upload Drug Licence/GST KYC and use Support, while wholesale ordering, special pricing, ledger, and GST invoices unlock automatically once approved here.
                </p>
              </div>
              {pendingQueue.length === 0 ? (
                <p className="text-sm text-slate-500 py-6">
                  All customer registrations have been reviewed.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {pendingQueue.map((c) => {
                    const noteVal = noteByUid[c.uid] ?? c.adminNote;
                    return (
                      <div key={c.uid} className="py-4 space-y-3">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="text-sm font-bold text-[#0F1F2E]">
                              {c.pharmacyName || c.displayName}
                            </p>
                            <p className="text-xs text-slate-600">
                              {c.email} {c.phone ? `· ${c.phone}` : ''} {c.city ? `· ${c.city}` : ''}
                            </p>
                            <p className="text-xs text-slate-500 mt-0.5">
                              Registered:{' '}
                              {c.createdAt ? new Date(c.createdAt).toLocaleString('en-IN') : 'Recently'}
                              {c.drugLicenceNumber ? ` · DL: ${c.drugLicenceNumber}` : ''}
                              {c.gstNumber ? ` · GST: ${c.gstNumber}` : ''}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openCustomerDrawer(c)}
                              className="px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                            >
                              View Details
                            </button>
                            <button
                              type="button"
                              disabled={busyUid === c.uid}
                              onClick={() => void handleCustomerStatusChange(c, 'APPROVED')}
                              className="px-4 py-2 text-xs font-semibold text-white bg-[#159447] hover:bg-[#107638] rounded-lg"
                            >
                              Approve Account
                            </button>
                            <button
                              type="button"
                              disabled={busyUid === c.uid}
                              onClick={() => void handleCustomerStatusChange(c, 'REJECTED')}
                              className="px-4 py-2 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 rounded-lg"
                            >
                              Reject
                            </button>
                          </div>
                        </div>
                        <input
                          type="text"
                          value={noteVal}
                          onChange={(e) =>
                            setNoteByUid({ ...noteByUid, [c.uid]: e.target.value })
                          }
                          placeholder="Optional verification note sent with status update..."
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                        />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 4-7. CATALOGUE & DYNAMIC PRICING MODULES */}
          {activeModule === 'products' && (
            <AdminProductsManager
              adminEmail={adminEmail}
              categories={categories}
              products={products}
              siteContent={siteContent}
              onRefresh={handleCatalogRefresh}
              onToast={showToast}
            />
          )}
          {activeModule === 'pricing' && (
            <AdminDynamicPricingManager
              adminEmail={adminEmail}
              customers={customers}
              products={products}
              specialPrices={specialPrices}
              priceHistory={priceHistory}
              onRefresh={loadAllAdminData}
              onToast={showToast}
            />
          )}
          {activeModule === 'categories' && (
            <AdminCategoriesManager
              adminEmail={adminEmail}
              categories={categories}
              onRefresh={handleCatalogRefresh}
              onToast={showToast}
            />
          )}
          {activeModule === 'import-export' && (
            <AdminImportExportManager
              adminEmail={adminEmail}
              categories={categories}
              products={products}
              onRefresh={handleCatalogRefresh}
              onToast={showToast}
            />
          )}

          {/* 8-10. ERP INVENTORY, SUPPLIERS, EXPENSES */}
          {activeModule === 'inventory' && (
            <AdminInventoryManager
              adminEmail={adminEmail}
              products={products}
              batches={batches}
              siteContent={siteContent}
              onRefresh={loadAllAdminData}
              onToast={showToast}
            />
          )}
          {activeModule === 'suppliers' && (
            <AdminSuppliersPurchasesManager
              adminEmail={adminEmail}
              suppliers={suppliers}
              purchases={purchases}
              products={products}
              onRefresh={loadAllAdminData}
              onToast={showToast}
            />
          )}
          {activeModule === 'expenses' && (
            <AdminExpensesReturnsManager
              mode="expenses"
              adminEmail={adminEmail}
              expenses={expenses}
              returns={returns}
              onRefresh={loadAllAdminData}
              onToast={showToast}
            />
          )}

          {/* 11-14. OPERATIONS & SUPPORT DESK */}
          {activeModule === 'connect-enquiries' && (
            <AdminConnectEnquiriesManager
              adminEmail={adminEmail}
              enquiries={connectEnquiries}
              siteContent={siteContent}
              onRefresh={loadAllAdminData}
              onToast={showToast}
            />
          )}
          {activeModule === 'order-enquiries' && (
            <AdminOrderEnquiriesManager
              adminEmail={adminEmail}
              orders={orderEnquiries}
              staffAccounts={staffAccounts}
              siteContent={siteContent}
              onRefresh={loadAllAdminData}
              onToast={showToast}
            />
          )}
          {activeModule === 'returns' && (
            <AdminExpensesReturnsManager
              mode="returns"
              adminEmail={adminEmail}
              expenses={expenses}
              returns={returns}
              onRefresh={loadAllAdminData}
              onToast={showToast}
            />
          )}
          {activeModule === 'complaints' && (
            <AdminEmdCareModule
              adminUid={adminUid}
              adminEmail={adminEmail}
              isSuperAdmin={isSuperAdmin}
              complaints={complaints}
              staffAccounts={staffAccounts}
              siteContent={siteContent}
              onRefresh={loadAllAdminData}
              onSavedSiteContent={handleCatalogRefresh}
              onToast={showToast}
            />
          )}

          {/* 15-22. FINANCE, CMS, ANALYTICS, STAFF, LOGS, SETTINGS */}
          {activeModule === 'ledger' && (
            <AdminLedgerManager
              adminEmail={adminEmail}
              customers={customers}
              ledgerEntries={ledgerEntries}
              siteContent={siteContent}
              onRefresh={loadAllAdminData}
              onToast={showToast}
            />
          )}
          {activeModule === 'invoices' && (
            <AdminInvoicesManager
              adminEmail={adminEmail}
              customers={customers}
              invoices={invoices}
              siteContent={siteContent}
              onRefresh={loadAllAdminData}
              onToast={showToast}
            />
          )}
          {activeModule === 'notifications' && (
            <AdminNotificationsManager
              adminEmail={adminEmail}
              customers={customers}
              announcements={announcements}
              onRefresh={handleCatalogRefresh}
              onToast={showToast}
            />
          )}
          {activeModule === 'cms' && (
            <AdminCmsManager
              adminEmail={adminEmail}
              siteContent={siteContent}
              onSaved={handleCatalogRefresh}
              onToast={showToast}
            />
          )}
          {activeModule === 'policies' && (
            <AdminPolicyManager adminEmail={adminEmail} onToast={showToast} />
          )}
          {activeModule === 'analytics' && (
            <AdminAnalyticsView
              customers={customers}
              orderEnquiries={orderEnquiries}
              connectEnquiries={connectEnquiries}
              complaints={complaints}
              invoices={invoices}
              purchases={purchases}
              expenses={expenses}
              returns={returns}
              batches={batches}
              siteContent={siteContent}
            />
          )}
          {activeModule === 'staff' && isSuperAdmin && (
            <AdminStaffManager
              superAdminEmail={adminEmail}
              staffAccounts={staffAccounts}
              onRefresh={loadAllAdminData}
              onToast={showToast}
            />
          )}
          {activeModule === 'logs' && (
            <AdminLogsAndSettings
              mode="logs"
              adminEmail={adminEmail}
              logs={logs}
              backupPayload={backupPayload}
              onToast={showToast}
            />
          )}
          {activeModule === 'settings' && (
            <AdminLogsAndSettings
              mode="settings"
              adminEmail={adminEmail}
              logs={logs}
              backupPayload={backupPayload}
              onToast={showToast}
            />
          )}
        </main>
      </div>

      {/* Customer Detail, Edit & KYC Drawer */}
      {selectedCustomer && selectedCustomerDetails && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Customer Profile Details"
        >
          <div className="w-full max-w-xl bg-white h-full overflow-y-auto p-6 space-y-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div className="min-w-0">
                <p className="text-xs font-mono text-[#1769AA] font-semibold">
                  Status: {selectedCustomer.status} · Credit Limit:{' '}
                  {formatCurrencyINR(selectedCustomer.creditLimit ?? 0)}
                </p>
                <h2 className="text-lg font-bold text-[#0F1F2E] truncate">
                  {selectedCustomer.pharmacyName || selectedCustomer.displayName}
                </h2>
                <p className="text-xs text-slate-500">{selectedCustomer.email}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setEditingCustomerDetails((v) => !v)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#1769AA] bg-[#EEF5FC] hover:bg-[#ddebfa] rounded-lg"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  {editingCustomerDetails ? 'Cancel Edit' : 'Edit Details'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCustomer(null);
                    setEditingCustomerDetails(false);
                  }}
                  aria-label="Close customer details"
                  className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {editingCustomerDetails ? (
              <form onSubmit={handleSaveCustomerEdit} className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                <p className="text-xs font-bold text-[#0F1F2E]">
                  Edit Customer Pharmacy & KYC Information
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block text-slate-600 mb-1">Pharmacy / Store Name</label>
                    <input
                      type="text"
                      value={customerEditForm.pharmacyName}
                      onChange={(e) =>
                        setCustomerEditForm({ ...customerEditForm, pharmacyName: e.target.value })
                      }
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1">Owner / Contact Name</label>
                    <input
                      type="text"
                      value={customerEditForm.ownerName}
                      onChange={(e) =>
                        setCustomerEditForm({ ...customerEditForm, ownerName: e.target.value })
                      }
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1">Mobile Number</label>
                    <input
                      type="tel"
                      value={customerEditForm.phone}
                      onChange={(e) =>
                        setCustomerEditForm({ ...customerEditForm, phone: e.target.value })
                      }
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1">City</label>
                    <input
                      type="text"
                      value={customerEditForm.city}
                      onChange={(e) =>
                        setCustomerEditForm({ ...customerEditForm, city: e.target.value })
                      }
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1">Drug Licence Number</label>
                    <input
                      type="text"
                      value={customerEditForm.drugLicenceNumber}
                      onChange={(e) =>
                        setCustomerEditForm({
                          ...customerEditForm,
                          drugLicenceNumber: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1">GST Number</label>
                    <input
                      type="text"
                      value={customerEditForm.gstNumber}
                      onChange={(e) =>
                        setCustomerEditForm({ ...customerEditForm, gstNumber: e.target.value })
                      }
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-slate-600 mb-1">Business Type</label>
                    <select
                      value={customerEditForm.businessType}
                      onChange={(e) =>
                        setCustomerEditForm({ ...customerEditForm, businessType: e.target.value })
                      }
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg"
                    >
                      {BUSINESS_TYPES.map((bt) => (
                        <option key={bt} value={bt}>
                          {bt}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-slate-600 mb-1">Full Address</label>
                    <textarea
                      rows={2}
                      value={customerEditForm.address}
                      onChange={(e) =>
                        setCustomerEditForm({ ...customerEditForm, address: e.target.value })
                      }
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setEditingCustomerDetails(false)}
                    className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:underline"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingCustomerEdit}
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#159447] hover:bg-[#107638] disabled:opacity-60 rounded-lg"
                  >
                    {savingCustomerEdit ? 'Saving...' : 'Save Customer Details'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <p className="text-slate-500">Owner / Contact</p>
                  <p className="font-semibold text-slate-900">
                    {selectedCustomer.ownerName || selectedCustomer.displayName || '—'}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Phone</p>
                  <p className="font-semibold text-slate-900 tabular-nums font-mono">
                    {selectedCustomer.phone || '—'}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Drug Licence No.</p>
                  <p className="font-mono font-semibold text-slate-900">
                    {selectedCustomer.drugLicenceNumber || '—'}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">GST Number</p>
                  <p className="font-mono font-semibold text-slate-900">
                    {selectedCustomer.gstNumber || '—'}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Business Type</p>
                  <p className="font-medium text-slate-900">
                    {selectedCustomer.businessType || '—'}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">City</p>
                  <p className="font-medium text-slate-900">
                    {selectedCustomer.city || '—'}
                  </p>
                </div>
                <div className="col-span-2">
                  <p className="text-slate-500">Full Address</p>
                  <p className="font-medium text-slate-900">
                    {selectedCustomer.address || '—'}
                  </p>
                </div>
                {(selectedCustomer.drugLicenceDocUrl || selectedCustomer.gstCertificateUrl) && (
                  <div className="col-span-2 flex flex-wrap gap-3 pt-1">
                    {selectedCustomer.drugLicenceDocUrl &&
                      sanitizeExternalUrl(selectedCustomer.drugLicenceDocUrl) && (
                        <a
                          href={sanitizeExternalUrl(selectedCustomer.drugLicenceDocUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#159447] hover:underline"
                        >
                          View Drug Licence Doc <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    {selectedCustomer.gstCertificateUrl &&
                      sanitizeExternalUrl(selectedCustomer.gstCertificateUrl) && (
                        <a
                          href={sanitizeExternalUrl(selectedCustomer.gstCertificateUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#1769AA] hover:underline"
                        >
                          View GST Certificate <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs border-y border-slate-200 py-4">
              <div>
                <p className="text-slate-500">Orders</p>
                <p className="font-mono font-bold text-base tabular-nums">
                  {selectedCustomerDetails.orders.length}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Support</p>
                <p className="font-mono font-bold text-base tabular-nums">
                  {selectedCustomerDetails.complaints.length}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Invoices</p>
                <p className="font-mono font-bold text-base tabular-nums">
                  {selectedCustomerDetails.invoices.length}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Ledger Balance</p>
                <p className="font-mono font-bold text-sm tabular-nums text-[#1769AA]">
                  {formatCurrencyINR(selectedCustomerDetails.ledgerSummary.outstandingBalance)}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-bold text-slate-700">Recent Wholesale Orders</h3>
              {selectedCustomerDetails.orders.length === 0 ? (
                <p className="text-xs text-slate-500">No wholesale orders submitted.</p>
              ) : (
                <div className="space-y-1.5">
                  {selectedCustomerDetails.orders.slice(0, 5).map((o) => (
                    <div key={o.id} className="p-2.5 rounded-lg bg-slate-50 flex justify-between text-xs">
                      <span className="font-mono font-semibold">{o.enquiryCode}</span>
                      <span className="text-[#1769AA] font-semibold">
                        {formatCurrencyINR(o.totalAmount || 0)} · {o.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-bold text-slate-700">Recent GST Invoices</h3>
              {selectedCustomerDetails.invoices.length === 0 ? (
                <p className="text-xs text-slate-500">No invoices issued for this account.</p>
              ) : (
                <div className="space-y-1.5">
                  {selectedCustomerDetails.invoices.slice(0, 5).map((inv) => (
                    <div key={inv.id} className="p-2.5 rounded-lg bg-slate-50 flex justify-between text-xs">
                      <span className="font-mono font-semibold">
                        {inv.invoiceNumber} ({inv.invoiceDate})
                      </span>
                      <span className="font-mono tabular-nums font-semibold">
                        {formatCurrencyINR(inv.totalAmount)} · {inv.paymentStatus}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
