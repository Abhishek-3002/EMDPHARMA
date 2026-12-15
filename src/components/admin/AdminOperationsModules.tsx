import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  FileText,
  MapPin,
  MessageSquare,
  Printer,
  Truck,
} from 'lucide-react';
import {
  buildWhatsAppSupportUrl,
  checkDeliveryAvailability,
  formatCurrencyINR,
  ORDER_STATUS_PIPELINE,
  SUPPORT_WHATSAPP,
} from '../../lib/businessLogic';
import {
  adminUpdateConnectEnquiry,
  adminUpdateOrderEnquiry,
  generateGstInvoiceFromOrder,
} from '../../lib/firestoreService';
import type {
  ConnectEnquiry,
  ConnectEnquiryStatus,
  OrderEnquiry,
  OrderEnquiryStatus,
  SiteContent,
  StaffAccount,
} from '../../types/emd';

const ALL_ORDER_STATUSES: OrderEnquiryStatus[] = [
  ...ORDER_STATUS_PIPELINE,
  'CONFIRMED',
  'COMPLETED',
  'RETURN_REQUESTED',
  'CANCELLED',
];

export function AdminConnectEnquiriesManager({
  adminEmail,
  enquiries,
  siteContent,
  onRefresh,
  onToast,
}: {
  adminEmail: string;
  enquiries: ConnectEnquiry[];
  siteContent: SiteContent;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [notesMap, setNotesMap] = useState<Record<string, string>>({});

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enquiries.filter((e) => {
      if (statusFilter && e.status !== statusFilter) return false;
      if (dateFilter && !(e.createdAt || '').startsWith(dateFilter)) return false;
      if (!q) return true;
      return (
        e.pharmacyName.toLowerCase().includes(q) ||
        e.ownerName.toLowerCase().includes(q) ||
        e.city.toLowerCase().includes(q) ||
        e.drugLicenceNumber.toLowerCase().includes(q) ||
        e.mobile.includes(q)
      );
    });
  }, [enquiries, search, statusFilter, dateFilter]);

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 md:grid-cols-3 gap-3">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search pharmacy, owner, city, or Drug Licence..."
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
        >
          <option value="">All Statuses</option>
          {(['NEW', 'CONTACTED', 'IN_PROGRESS', 'COMPLETED', 'REJECTED'] as ConnectEnquiryStatus[]).map(
            (st) => (
              <option key={st} value={st}>
                {st}
              </option>
            )
          )}
        </select>
        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          aria-label="Filter enquiries by date"
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
          No Connect EMD enquiries match your criteria.
        </div>
      ) : (
        filtered.map((enq) => {
          const currentNote = notesMap[enq.id] ?? enq.internalNotes;
          const zoneCheck = checkDeliveryAvailability(
            enq.city,
            siteContent.deliveryCities,
            siteContent.deliveryPincodes
          );
          return (
            <div key={enq.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold text-[#0F1F2E]">{enq.pharmacyName}</h3>
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                        zoneCheck.available
                          ? 'bg-[#EAF7EE] text-[#159447]'
                          : 'bg-amber-50 text-amber-800'
                      }`}
                    >
                      {zoneCheck.available ? `Delivery Zone: ${zoneCheck.zone}` : `Outside Bikaner/Nokha (${enq.city})`}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Owner: {enq.ownerName} · {enq.businessType} · {enq.city}
                  </p>
                  <p className="text-xs font-mono text-slate-600 mt-0.5">
                    DL: {enq.drugLicenceNumber} {enq.gstNumber ? `· GST: ${enq.gstNumber}` : ''}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {enq.mobile} · {enq.email} · {enq.fullAddress}
                  </p>
                </div>
                <a
                  href={buildWhatsAppSupportUrl(
                    `Hello ${enq.ownerName} (${enq.pharmacyName}), contacting you from EMD PHARMA regarding your wholesale onboarding enquiry.`,
                    enq.mobile || siteContent.whatsappNumber || SUPPORT_WHATSAPP
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#159447] bg-[#EAF7EE] rounded-lg"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  WhatsApp
                </a>
              </div>

              {enq.message && <p className="text-xs text-slate-700 bg-slate-50 p-3 rounded-lg">{enq.message}</p>}

              <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 pt-2 border-t border-slate-100">
                <input
                  type="text"
                  value={currentNote}
                  onChange={(e) => setNotesMap({ ...notesMap, [enq.id]: e.target.value })}
                  placeholder="Internal verification notes..."
                  className="md:col-span-7 px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <select
                  defaultValue={enq.status}
                  onChange={async (e) => {
                    const nextStatus = e.target.value as ConnectEnquiryStatus;
                    try {
                      await adminUpdateConnectEnquiry(enq.id, nextStatus, currentNote, adminEmail);
                      await onRefresh();
                      onToast(`Updated enquiry for ${enq.pharmacyName} to ${nextStatus}.`);
                    } catch (err) {
                      onToast(`Error updating enquiry: ${err instanceof Error ? err.message : 'Try again.'}`);
                    }
                  }}
                  className="md:col-span-3 px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                >
                  {(['NEW', 'CONTACTED', 'IN_PROGRESS', 'COMPLETED', 'REJECTED'] as ConnectEnquiryStatus[]).map(
                    (st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    )
                  )}
                </select>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await adminUpdateConnectEnquiry(enq.id, enq.status, currentNote, adminEmail);
                      await onRefresh();
                      onToast('Internal note saved.');
                    } catch (err) {
                      onToast(`Error saving note: ${err instanceof Error ? err.message : 'Try again.'}`);
                    }
                  }}
                  className="md:col-span-2 px-3 py-2 text-xs font-semibold text-white bg-[#1769AA] rounded-lg"
                >
                  Save Note
                </button>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}

export function AdminOrderEnquiriesManager({
  adminEmail,
  orders,
  staffAccounts,
  siteContent,
  onRefresh,
  onToast,
}: {
  adminEmail: string;
  orders: OrderEnquiry[];
  staffAccounts: StaffAccount[];
  siteContent: SiteContent;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}) {
  const [quoteMap, setQuoteMap] = useState<Record<string, string>>({});
  const [statusMap, setStatusMap] = useState<Record<string, OrderEnquiryStatus>>({});
  const [deliveryStaffMap, setDeliveryStaffMap] = useState<Record<string, string>>({});
  const [interStateMap, setInterStateMap] = useState<Record<string, boolean>>({});
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState('');

  const filteredOrders = useMemo(
    () => (statusFilter ? orders.filter((o) => o.status === statusFilter) : orders),
    [orders, statusFilter]
  );

  const deliveryStaffOptions = useMemo(
    () => staffAccounts.filter((s) => s.isActive),
    [staffAccounts]
  );

  const buildOrderWhatsappMsg = (ord: OrderEnquiry, st: OrderEnquiryStatus) => {
    const tpl =
      st === 'DISPATCHED' || st === 'OUT_FOR_DELIVERY'
        ? siteContent.whatsappTemplateDispatch ||
          'EMD PHARMA Dispatch: Order {{code}} is now {{status}} ({{zone}}).'
        : siteContent.whatsappTemplateOrder ||
          'EMD PHARMA Update: Order {{code}} status is now {{status}}. Total: {{amount}}.';
    return tpl
      .replace(/\{\{code\}\}/g, ord.enquiryCode)
      .replace(/\{\{status\}\}/g, st.replace(/_/g, ' '))
      .replace(/\{\{amount\}\}/g, formatCurrencyINR(ord.totalAmount || 0))
      .replace(/\{\{zone\}\}/g, ord.deliveryCity || 'Bikaner/Nokha');
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#0F1F2E]">
            Wholesale Orders, Dispatch & ERP GST Billing ({filteredOrders.length})
          </h2>
          <p className="text-xs text-slate-600">
            Confirmed orders keep their locked agreed prices. One-click GST Invoice generation posts directly to Customer Ledger with duplicate-billing protection.
          </p>
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
        >
          <option value="">All Pipeline Statuses</option>
          {ALL_ORDER_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st.replace(/_/g, ' ')}
            </option>
          ))}
        </select>
      </div>

      {filteredOrders.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
          No wholesale orders match the selected filter.
        </div>
      ) : (
        filteredOrders.map((ord) => {
          const quote = quoteMap[ord.id] ?? ord.quotationInfo;
          const status = statusMap[ord.id] ?? ord.status;
          const deliveryStaff = deliveryStaffMap[ord.id] ?? ord.assignedDeliveryStaff ?? '';
          const isInterState = interStateMap[ord.id] ?? false;

          return (
            <div key={ord.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3.5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-mono font-bold text-[#0F1F2E]">{ord.enquiryCode}</p>
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                        ord.orderSource === 'EMD_STORE'
                          ? 'bg-[#EAF7EE] text-[#159447]'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {ord.orderSource === 'EMD_STORE' ? 'EMD STORE' : 'Customer Portal'}
                    </span>
                    <span className="text-xs font-bold px-2 py-0.5 rounded bg-[#EEF5FC] text-[#1769AA]">
                      {ord.status.replace(/_/g, ' ')}
                    </span>
                    {ord.invoiceGenerated && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded bg-[#EAF7EE] text-[#159447]">
                        <CheckCircle2 className="w-3 h-3" /> GST Billed & Synced
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-700 mt-1">
                    <strong>{ord.pharmacyName || ord.customerName}</strong>
                    {ord.pharmacyName && ord.customerName ? ` (${ord.customerName})` : ''}
                    {ord.customerPhone ? ` · Ph: ${ord.customerPhone}` : ''}
                    {ord.customerEmail ? ` · ${ord.customerEmail}` : ''}
                  </p>
                  {(ord.deliveryCity || ord.deliveryPincode || ord.deliveryAddress) && (
                    <p className="text-xs text-slate-500 flex flex-wrap items-center gap-1 mt-0.5">
                      <MapPin className="w-3.5 h-3.5 text-[#159447] shrink-0" />
                      <span>
                        {ord.deliveryCity || '—'}
                        {ord.deliveryPincode ? ` (${ord.deliveryPincode})` : ''}
                        {ord.deliveryAddress ? ` — ${ord.deliveryAddress}` : ''}
                      </span>
                    </p>
                  )}
                  {(ord.drugLicenceNumber || ord.paymentMode) && (
                    <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                      {ord.drugLicenceNumber ? `DL: ${ord.drugLicenceNumber}` : ''}
                      {ord.drugLicenceNumber && ord.paymentMode ? ' · ' : ''}
                      {ord.paymentMode ? `Payment: ${ord.paymentMode}` : ''}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {(ord.totalAmount || 0) > 0 && (
                    <span className="text-sm font-mono font-bold text-[#0F1F2E] tabular-nums">
                      {formatCurrencyINR(ord.totalAmount || 0)}
                    </span>
                  )}
                  <a
                    href={buildWhatsAppSupportUrl(
                      buildOrderWhatsappMsg(ord, status),
                      ord.customerPhone || siteContent.whatsappNumber || SUPPORT_WHATSAPP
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
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Print
                  </button>
                </div>
              </div>

              <div className="space-y-1 text-xs text-slate-700 bg-slate-50 p-3 rounded-lg">
                {ord.items.map((it, idx) => (
                  <div key={`${it.productId}-${idx}`} className="flex flex-wrap justify-between gap-2">
                    <span>
                      <strong>{it.productName}</strong> ({it.brand} · {it.sku})
                      {it.agreedUnitPrice ? ` @ ₹${it.agreedUnitPrice}` : ''}
                      {it.gstPercent ? ` + ${it.gstPercent}% GST` : ''}
                    </span>
                    <span className="font-mono font-bold tabular-nums">Qty: {it.quantity}</span>
                  </div>
                ))}
                {ord.notes && <p className="pt-2 text-slate-500">Customer Note: {ord.notes}</p>}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
                <input
                  type="text"
                  value={quote}
                  onChange={(e) => setQuoteMap({ ...quoteMap, [ord.id]: e.target.value })}
                  placeholder="Quotation, batch confirmation, or dispatch notes..."
                  className="md:col-span-4 px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <div className="md:col-span-3 flex items-center gap-1.5">
                  <Truck className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <input
                    type="text"
                    list={`delivery-staff-${ord.id}`}
                    value={deliveryStaff}
                    onChange={(e) =>
                      setDeliveryStaffMap({ ...deliveryStaffMap, [ord.id]: e.target.value })
                    }
                    placeholder="Assign Delivery Staff"
                    className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                  <datalist id={`delivery-staff-${ord.id}`}>
                    {deliveryStaffOptions.map((s) => (
                      <option key={s.id} value={s.displayName} />
                    ))}
                  </datalist>
                </div>
                <select
                  value={status}
                  onChange={(e) =>
                    setStatusMap({ ...statusMap, [ord.id]: e.target.value as OrderEnquiryStatus })
                  }
                  className="md:col-span-3 px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                >
                  {ALL_ORDER_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st.replace(/_/g, ' ')}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={busyOrderId === ord.id}
                  onClick={async () => {
                    setBusyOrderId(ord.id);
                    try {
                      await adminUpdateOrderEnquiry(ord, status, quote, adminEmail, {
                        assignedDeliveryStaff: deliveryStaff,
                      });
                      await onRefresh();
                      onToast(`Updated order ${ord.enquiryCode} to ${status.replace(/_/g, ' ')}.`);
                    } catch (err) {
                      onToast(`Error updating order: ${err instanceof Error ? err.message : 'Try again.'}`);
                    } finally {
                      setBusyOrderId(null);
                    }
                  }}
                  className="md:col-span-2 px-3 py-2 text-xs font-semibold text-white bg-[#159447] rounded-lg"
                >
                  Save & Notify
                </button>
              </div>

              {/* One-Click ERP GST Invoice Generation */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isInterState}
                    onChange={(e) =>
                      setInterStateMap({ ...interStateMap, [ord.id]: e.target.checked })
                    }
                  />
                  Inter-State Supply (IGST instead of CGST + SGST)
                </label>
                <button
                  type="button"
                  disabled={ord.invoiceGenerated || busyOrderId === ord.id}
                  onClick={async () => {
                    setBusyOrderId(ord.id);
                    try {
                      const res = await generateGstInvoiceFromOrder(ord, isInterState, adminEmail);
                      await onRefresh();
                      onToast(
                        `Generated GST Tax Invoice ${res.invoiceNumber} (${formatCurrencyINR(res.totalAmount)}) and posted Debit to customer ledger.`
                      );
                    } catch (err) {
                      onToast(err instanceof Error ? err.message : 'Unable to generate invoice.');
                    } finally {
                      setBusyOrderId(null);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#1769AA] hover:bg-[#12548A] disabled:opacity-50 rounded-lg"
                >
                  <FileText className="w-3.5 h-3.5" />
                  {ord.invoiceGenerated
                    ? 'GST Invoice Already Generated'
                    : 'Generate GST Invoice & Sync ERP'}
                </button>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
