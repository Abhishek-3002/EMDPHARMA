import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  BookOpen,
  Boxes,
  Building2,
  ClipboardList,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  FolderTree,
  Globe,
  LayoutDashboard,
  Link2,
  LogOut,
  Menu,
  MessageSquare,
  Package,
  Receipt,
  RefreshCw,
  RotateCcw,
  Settings,
  Shield,
  ShieldCheck,
  Tag,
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
  canStaffAccessModule,
  computeBusinessFinancials,
  computeLedgerSummary,
  formatCurrencyINR,
  sanitizeExternalUrl,
} from '../../lib/businessLogic';
import {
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

const ADMIN_NAV: Array<{
  id: AdminModule;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Dashboard Overview', icon: LayoutDashboard },
  { id: 'customers', label: 'Customers & KYC', icon: Users },
  { id: 'approvals', label: 'Approval Queue', icon: UserCheck },
  { id: 'products', label: 'Products & Pricing', icon: Package },
  { id: 'pricing', label: 'Special Rates & History', icon: Tag },
  { id: 'categories', label: 'Product Categories', icon: FolderTree },
  { id: 'import-export', label: 'CSV Import / Export', icon: FileSpreadsheet },
  { id: 'inventory', label: 'Batch Inventory', icon: Boxes },
  { id: 'suppliers', label: 'Suppliers & Purchases', icon: Building2 },
  { id: 'expenses', label: 'Operating Expenses', icon: Receipt },
  { id: 'connect-enquiries', label: 'Connect EMD Leads', icon: Link2 },
  { id: 'order-enquiries', label: 'Wholesale Orders', icon: ClipboardList },
  { id: 'returns', label: 'Return Requests', icon: RotateCcw },
  { id: 'complaints', label: 'Support Desk', icon: MessageSquare },
  { id: 'ledger', label: 'Customer Ledger', icon: BookOpen },
  { id: 'invoices', label: 'GST Tax Invoices', icon: FileText },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'cms', label: 'Website Builder', icon: Globe },
  { id: 'analytics', label: 'Net Profit & Analytics', icon: BarChart3 },
  { id: 'staff', label: 'Staff & Roles (RBAC)', icon: Shield },
  { id: 'logs', label: 'Admin Activity Logs', icon: Activity },
  { id: 'settings', label: 'Settings & Backup', icon: Settings },
];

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
  const [toast, setToast] = useState<string | null>(null);

  const [customerSearch, setCustomerSearch] = useState('');
  const [customerStatusFilter, setCustomerStatusFilter] = useState<string>('');
  const [noteByUid, setNoteByUid] = useState<Record<string, string>>({});
  const [creditLimitByUid, setCreditLimitByUid] = useState<Record<string, string>>({});
  const [specialDiscountByUid, setSpecialDiscountByUid] = useState<
    Record<string, { enabled: boolean; percent: number }>
  >({});
  const [selectedCustomer, setSelectedCustomer] = useState<UserProfile | null>(null);
  const [busyUid, setBusyUid] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 4500);
  }, []);

  const loadAllAdminData = useCallback(async () => {
    setLoading(true);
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
        fetchAllCustomers().catch(() => [] as UserProfile[]),
        fetchCategories(true).catch(() => [] as Category[]),
        fetchProducts(true).catch(() => [] as Product[]),
        fetchCustomerSpecialPrices().catch(() => [] as CustomerSpecialPrice[]),
        fetchPriceHistory().catch(() => [] as PriceHistoryEntry[]),
        fetchInventoryBatches().catch(() => [] as InventoryBatch[]),
        fetchSuppliers().catch(() => [] as SupplierRecord[]),
        fetchPurchases().catch(() => [] as PurchaseRecord[]),
        fetchExpenses().catch(() => [] as ExpenseRecord[]),
        fetchReturnRequests().catch(() => [] as ReturnRequestRecord[]),
        fetchConnectEnquiries().catch(() => [] as ConnectEnquiry[]),
        fetchOrderEnquiries().catch(() => [] as OrderEnquiry[]),
        fetchComplaints(undefined, assignedStaffFilter).catch(() => [] as Complaint[]),
        fetchLedgerEntries().catch(() => [] as LedgerEntry[]),
        fetchInvoices().catch(() => [] as InvoiceRecord[]),
        fetchAnnouncements('admin').catch(() => [] as AnnouncementItem[]),
        isSuperAdmin ? fetchStaffAccounts().catch(() => [] as StaffAccount[]) : Promise.resolve([] as StaffAccount[]),
        fetchAdminLogs().catch(() => [] as AdminLogEntry[]),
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
      newOrders,
      pendingReturns,
      openComplaints: emdCareStats.openCount,
      overdueComplaints: emdCareStats.overdueCount,
      totalInvoices: invoices.length,
    };
  }, [customers, products, orderEnquiries, returns, emdCareStats, invoices]);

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
        c.email.toLowerCase().includes(q) ||
        c.pharmacyName.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q) ||
        c.drugLicenceNumber.toLowerCase().includes(q)
      );
    });
  }, [customers, customerSearch, customerStatusFilter]);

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
      showToast(
        `Updated ${customer.pharmacyName || customer.displayName} to ${nextStatus}.`
      );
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

  const renderNavButtons = (closeDrawer?: () => void) => (
    <div className="space-y-0.5">
      {visibleNav.map((item) => {
        const Icon = item.icon;
        const active = activeModule === item.id;
        const badge =
          item.id === 'approvals' && stats.pendingCustomers > 0
            ? stats.pendingCustomers
            : item.id === 'complaints' && stats.openComplaints > 0
            ? stats.openComplaints
            : item.id === 'order-enquiries' && stats.newOrders > 0
            ? stats.newOrders
            : item.id === 'returns' && stats.pendingReturns > 0
            ? stats.pendingReturns
            : 0;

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
                ? 'bg-[#EAF7EE] text-[#159447] font-semibold'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <span className="flex items-center gap-2.5 truncate">
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </span>
            {badge > 0 && (
              <span className="text-[11px] font-mono font-bold text-[#1769AA] tabular-nums">
                {badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );

  const activeLabel =
    visibleNav.find((n) => n.id === activeModule)?.label || 'EMD DESK Admin ERP';

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 bg-white border-r border-slate-200 shrink-0">
        <div className="h-16 px-4 border-b border-slate-200 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBackToWebsite}
            className="inline-flex items-center gap-2 text-sm font-bold text-[#0F1F2E] whitespace-nowrap"
          >
            <EmdLogoMark logoUrl={siteContent.logoUrl} className="h-8 w-20 shrink-0" />
            <span>DESK</span>
          </button>
          <span className="text-[10px] font-semibold text-[#1769AA] inline-flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5" />
            {isSuperAdmin ? 'Owner' : staffAccount?.role || 'Staff'}
          </span>
        </div>

        <div className="p-3 flex-1 overflow-y-auto">{renderNavButtons()}</div>

        <div className="p-3 border-t border-slate-200 space-y-2">
          <div className="px-2 text-[11px] text-slate-500 truncate font-mono">
            {adminEmail}
          </div>
          <button
            type="button"
            onClick={onBackToWebsite}
            className="w-full px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
          >
            View Public Website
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
                View Public Website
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
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open admin menu"
              className="lg:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-base sm:text-lg font-bold text-[#0F1F2E] truncate">
              {activeLabel}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void loadAllAdminData()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </header>

        {toast && (
          <div className="mx-4 sm:mx-6 mt-4 p-3 rounded-lg bg-[#EAF7EE] border border-[#159447]/30 text-xs font-medium text-[#0F1F2E]">
            {toast}
          </div>
        )}

        <main className="p-4 sm:p-6 max-w-7xl w-full mx-auto space-y-6">
          {/* 1. OVERVIEW */}
          {activeModule === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                {[
                  {
                    label: 'Actual Net Profit',
                    value: formatCurrencyINR(financials.actualNetProfit),
                    tone: financials.actualNetProfit >= 0 ? 'text-[#159447]' : 'text-red-700',
                  },
                  {
                    label: 'Monthly Sales',
                    value: formatCurrencyINR(financials.monthlySales),
                    tone: 'text-[#1769AA]',
                  },
                  {
                    label: 'Stock Valuation',
                    value: formatCurrencyINR(inventoryAlerts.totalStockValuation),
                    tone: 'text-[#0F1F2E]',
                  },
                  {
                    label: 'Pending Approvals',
                    value: stats.pendingCustomers,
                    tone: 'text-amber-700',
                  },
                  {
                    label: 'Approved Pharmacies',
                    value: stats.approvedCustomers,
                    tone: 'text-[#159447]',
                  },
                  {
                    label: 'Catalogue Products',
                    value: stats.totalProducts,
                    tone: 'text-[#1769AA]',
                  },
                  {
                    label: 'New Orders',
                    value: stats.newOrders,
                    tone: 'text-[#1769AA]',
                  },
                  {
                    label: 'Low-Stock / Expiry Alerts',
                    value:
                      inventoryAlerts.lowStockBatches.length +
                      inventoryAlerts.nearExpiryBatches.length +
                      inventoryAlerts.expiredBatches.length,
                    tone: 'text-orange-700',
                  },
                  {
                    label: 'Support Open / Overdue',
                    value: `${stats.openComplaints} / ${stats.overdueComplaints}`,
                    tone: stats.overdueComplaints > 0 ? 'text-red-700' : 'text-amber-700',
                  },
                  {
                    label: 'GST Invoices Issued',
                    value: stats.totalInvoices,
                    tone: 'text-[#0F1F2E]',
                  },
                ].map((metric) => (
                  <div
                    key={metric.label}
                    className="bg-white border border-slate-200 rounded-xl p-4 space-y-1"
                  >
                    <p className="text-[11px] text-slate-500">{metric.label}</p>
                    <p className={`text-lg font-bold font-mono tabular-nums ${metric.tone}`}>
                      {metric.value}
                    </p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold text-[#0F1F2E]">
                      Pending Customer Approvals ({pendingQueue.length})
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveModule('approvals')}
                      className="text-xs font-semibold text-[#1769AA] hover:underline"
                    >
                      Open Approval Queue
                    </button>
                  </div>
                  {pendingQueue.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No pending customer approvals right now.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {pendingQueue.slice(0, 5).map((c) => (
                        <div
                          key={c.uid}
                          className="py-2.5 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#0F1F2E] truncate">
                              {c.pharmacyName || c.displayName}
                            </p>
                            <p className="text-xs text-slate-500 truncate">{c.email}</p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              disabled={busyUid === c.uid}
                              onClick={() => void handleCustomerStatusChange(c, 'APPROVED')}
                              className="px-3 py-1.5 text-xs font-semibold text-white bg-[#159447] hover:bg-[#107638] rounded-lg"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              disabled={busyUid === c.uid}
                              onClick={() => void handleCustomerStatusChange(c, 'REJECTED')}
                              className="px-3 py-1.5 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 rounded-lg"
                            >
                              Reject
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold text-[#0F1F2E]">Recent Admin Activity</h2>
                    <button
                      type="button"
                      onClick={() => setActiveModule('logs')}
                      className="text-xs font-semibold text-[#1769AA] hover:underline"
                    >
                      View All Logs
                    </button>
                  </div>
                  {logs.length === 0 ? (
                    <p className="text-xs text-slate-500">No admin activity logged yet.</p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {logs.slice(0, 5).map((log) => (
                        <div key={log.id} className="py-2 text-xs">
                          <p className="font-semibold text-[#1769AA]">{log.action}</p>
                          <p className="text-slate-600 truncate">{log.details}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 2. CUSTOMER MANAGEMENT */}
          {activeModule === 'customers' && (
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 md:grid-cols-3 gap-3">
                <input
                  type="search"
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                  placeholder="Search pharmacy, owner, email, city, or Drug Licence..."
                  className="md:col-span-2 px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                <select
                  value={customerStatusFilter}
                  onChange={(e) => setCustomerStatusFilter(e.target.value)}
                  className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                >
                  <option value="">All Statuses</option>
                  <option value="PENDING">PENDING</option>
                  <option value="APPROVED">APPROVED</option>
                  <option value="REJECTED">REJECTED</option>
                  <option value="BLOCKED">BLOCKED</option>
                </select>
              </div>

              {filteredCustomers.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
                  No registered customers found.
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
                    return (
                      <div
                        key={c.uid}
                        className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            {c.photoURL ? (
                              <img
                                src={c.photoURL}
                                alt={c.displayName}
                                referrerPolicy="no-referrer"
                                className="w-10 h-10 rounded-full object-cover border border-slate-200 shrink-0"
                              />
                            ) : (
                              <div className="w-10 h-10 rounded-full bg-[#EAF7EE] text-[#159447] flex items-center justify-center font-bold text-sm shrink-0">
                                {(c.displayName || 'C').charAt(0).toUpperCase()}
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-[#0F1F2E] truncate">
                                {c.pharmacyName || c.displayName}{' '}
                                <span className="text-xs font-mono font-semibold text-[#1769AA] ml-1">
                                  [{c.status}]
                                </span>
                                {c.deletionRequested && (
                                  <span className="text-xs font-semibold text-red-700 ml-2">
                                    · Deletion Requested
                                  </span>
                                )}
                              </p>
                              <p className="text-xs text-slate-600 truncate">
                                {c.displayName} · {c.email}
                                {c.phone ? ` · ${c.phone}` : ''}
                                {c.city ? ` · ${c.city}` : ''}
                              </p>
                              <p className="text-xs font-mono text-slate-500 mt-0.5">
                                {c.drugLicenceNumber ? `DL: ${c.drugLicenceNumber}` : 'DL: Pending'}{' '}
                                {c.gstNumber ? `· GST: ${c.gstNumber}` : ''}{' '}
                                · Credit Limit: {formatCurrencyINR(c.creditLimit ?? 0)}
                                {c.specialDiscountEnabled && (c.specialDiscountPercent || 0) > 0
                                  ? ` · Special Discount: ${c.specialDiscountPercent}%`
                                  : ''}
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => setSelectedCustomer(c)}
                            className="px-3 py-1.5 text-xs font-semibold text-[#1769AA] bg-[#EEF5FC] hover:bg-[#ddebfa] rounded-lg"
                          >
                            View KYC & History
                          </button>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 pt-2 border-t border-slate-100">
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
                        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 bg-slate-50/70 -mx-5 -mb-3 px-5 py-2.5 rounded-b-xl text-xs">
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
                            Optional Special Customer Discount (Admin Only · Disabled by Default)
                          </label>
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] text-slate-500">Rate (0–15%, non-stacking):</span>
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
            </div>
          )}

          {/* 3. CUSTOMER APPROVAL QUEUE */}
          {activeModule === 'approvals' && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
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

          {/* 11-14. OPERATIONS & EMD CARE */}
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

      {/* Customer Detail & KYC Drawer */}
      {selectedCustomer && selectedCustomerDetails && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Customer Profile Details"
        >
          <div className="w-full max-w-xl bg-white h-full overflow-y-auto p-6 space-y-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <p className="text-xs font-mono text-[#1769AA] font-semibold">
                  Status: {selectedCustomer.status} · Credit Limit:{' '}
                  {formatCurrencyINR(selectedCustomer.creditLimit ?? 0)}
                </p>
                <h2 className="text-lg font-bold text-[#0F1F2E]">
                  {selectedCustomer.pharmacyName || selectedCustomer.displayName}
                </h2>
                <p className="text-xs text-slate-500">{selectedCustomer.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCustomer(null)}
                aria-label="Close customer details"
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <p className="text-slate-500">Owner / Contact</p>
                <p className="font-semibold text-slate-900">
                  {selectedCustomer.ownerName || selectedCustomer.displayName || '—'}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Phone</p>
                <p className="font-semibold text-slate-900 tabular-nums">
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
              <div className="col-span-2">
                <p className="text-slate-500">Address / City</p>
                <p className="font-medium text-slate-900">
                  {[selectedCustomer.address, selectedCustomer.city].filter(Boolean).join(', ') || '—'}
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
                      <span className="text-[#1769AA] font-semibold">{o.status}</span>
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
