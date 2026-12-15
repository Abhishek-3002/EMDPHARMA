import React, { useMemo, useState } from 'react';
import { Download, ExternalLink, FileText, RotateCcw } from 'lucide-react';
import {
  computeLedgerSummary,
  formatCurrencyINR,
  sanitizeExternalUrl,
} from '../../lib/businessLogic';
import { exportCustomerLedgerPdf, exportGstInvoicePdf } from '../../lib/pdfExport';
import {
  markNotificationRead,
  submitReturnRequest,
  updateCustomerProfile,
} from '../../lib/firestoreService';
import type {
  AnnouncementItem,
  InvoiceRecord,
  LedgerEntry,
  NotificationItem,
  OrderEnquiry,
  ReturnRequestRecord,
  SiteContent,
  UserProfile,
} from '../../types/emd';

export function CustomerLedgerView({
  profile,
  ledger,
}: {
  profile: UserProfile;
  ledger: LedgerEntry[];
}) {
  const ledgerSummary = useMemo(() => computeLedgerSummary(ledger), [ledger]);
  const creditLimit = profile.creditLimit || 0;
  const availableCredit = Math.max(0, creditLimit - ledgerSummary.outstandingBalance);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Total Debits</p>
          <p className="text-lg font-bold font-mono tabular-nums text-[#0F1F2E] mt-1">
            {formatCurrencyINR(ledgerSummary.totalDebits)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Total Credits</p>
          <p className="text-lg font-bold font-mono tabular-nums text-[#159447] mt-1">
            {formatCurrencyINR(ledgerSummary.totalCredits)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Payments Received</p>
          <p className="text-lg font-bold font-mono tabular-nums text-[#159447] mt-1">
            {formatCurrencyINR(ledgerSummary.totalPayments)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Outstanding Balance</p>
          <p className="text-lg font-bold font-mono tabular-nums text-[#1769AA] mt-1">
            {formatCurrencyINR(ledgerSummary.outstandingBalance)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Approved Credit Limit</p>
          <p className="text-lg font-bold font-mono tabular-nums text-[#0F1F2E] mt-1">
            {creditLimit > 0 ? formatCurrencyINR(creditLimit) : 'Not Set'}
          </p>
          {creditLimit > 0 && (
            <p className="text-[11px] text-[#159447] mt-0.5 tabular-nums">
              Available: {formatCurrencyINR(availableCredit)}
            </p>
          )}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#0F1F2E]">
              Verified Date-Wise Account Statement
            </h2>
            <p className="text-xs text-slate-500">
              Calculated strictly from verified financial records entered by EMD PHARMA administration.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void exportCustomerLedgerPdf(profile, ledger)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1769AA] hover:bg-[#12548A] rounded-lg"
          >
            <Download className="w-3.5 h-3.5" />
            Export PDF Statement
          </button>
        </div>

        {ledgerSummary.rowsWithBalance.length === 0 ? (
          <p className="text-sm text-slate-500 py-6 text-center">
            No verified ledger transactions recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-2.5 pr-4">Date</th>
                  <th className="py-2.5 px-3">Reference</th>
                  <th className="py-2.5 px-3">Description</th>
                  <th className="py-2.5 px-3">Type</th>
                  <th className="py-2.5 px-3 text-right">Amount</th>
                  <th className="py-2.5 pl-3 text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ledgerSummary.rowsWithBalance.map((row) => (
                  <tr key={row.id}>
                    <td className="py-2.5 pr-4 font-mono text-xs tabular-nums">{row.entryDate}</td>
                    <td className="py-2.5 px-3 font-mono text-xs">{row.referenceNo}</td>
                    <td className="py-2.5 px-3 text-xs text-slate-800">
                      {row.description}
                      {row.correctionNote && (
                        <span className="block text-[11px] text-slate-500">
                          Correction: {row.correctionNote}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-xs font-semibold">{row.entryType}</td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums">
                      {formatCurrencyINR(row.amount)}
                    </td>
                    <td className="py-2.5 pl-3 text-right font-mono text-xs font-semibold tabular-nums">
                      {formatCurrencyINR(row.runningBalance)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export function CustomerInvoicesView({
  profile,
  invoices,
  siteContent,
}: {
  profile: UserProfile;
  invoices: InvoiceRecord[];
  siteContent: SiteContent;
}) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
      <div>
        <h2 className="text-base font-bold text-[#0F1F2E]">GST Tax Invoices & Credit Notes</h2>
        <p className="text-xs text-slate-500">
          Verified GST invoices and credit notes issued by EMD PHARMA administration. Confirmed invoices retain their locked prices permanently.
        </p>
      </div>
      {invoices.length === 0 ? (
        <p className="text-sm text-slate-500 py-6 text-center">
          No GST invoices have been issued to your account yet.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500">
                <th className="py-2.5 pr-4">Invoice No.</th>
                <th className="py-2.5 px-3">Date</th>
                <th className="py-2.5 px-3 text-right">Taxable</th>
                <th className="py-2.5 px-3 text-right">GST</th>
                <th className="py-2.5 px-3 text-right">Total</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 pl-3 text-right">GST PDF</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invoices.map((inv) => {
                const safePdf = sanitizeExternalUrl(inv.pdfUrl);
                const gstTotal =
                  (inv.cgstAmount || 0) + (inv.sgstAmount || 0) + (inv.igstAmount || 0);
                return (
                  <tr key={inv.id}>
                    <td className="py-3 pr-4 font-mono font-semibold text-slate-900">
                      {inv.invoiceNumber}
                      {inv.isCreditNote && (
                        <span className="ml-1.5 text-[10px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded">
                          CREDIT NOTE
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 font-mono text-xs tabular-nums">{inv.invoiceDate}</td>
                    <td className="py-3 px-3 text-right font-mono text-xs tabular-nums">
                      {formatCurrencyINR(inv.taxableAmount || inv.totalAmount)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs tabular-nums">
                      {formatCurrencyINR(gstTotal)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold">
                      {formatCurrencyINR(inv.totalAmount)}
                    </td>
                    <td className="py-3 px-3 text-xs font-semibold text-[#1769AA]">
                      {inv.paymentStatus}
                    </td>
                    <td className="py-3 pl-3 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => void exportGstInvoicePdf(inv, profile, siteContent)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#159447] hover:underline"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        GST PDF
                      </button>
                      {safePdf && (
                        <a
                          href={safePdf}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#1769AA] hover:underline"
                        >
                          Attachment
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function CustomerReturnsView({
  profile,
  orders,
  returns,
  onSubmitted,
}: {
  profile: UserProfile;
  orders: OrderEnquiry[];
  returns: ReturnRequestRecord[];
  onSubmitted: () => Promise<void>;
}) {
  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [itemsSummary, setItemsSummary] = useState('');
  const [reason, setReason] = useState('');
  const [refundAmount, setRefundAmount] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrderId || !itemsSummary.trim() || !reason.trim()) return;
    const ord = orders.find((o) => o.id === selectedOrderId);
    if (!ord) return;
    setBusy(true);
    try {
      await submitReturnRequest({
        orderId: ord.id,
        enquiryCode: ord.enquiryCode,
        customerId: profile.uid,
        customerName: profile.pharmacyName || profile.displayName,
        reason: reason.trim(),
        itemsSummary: itemsSummary.trim(),
        refundAmount: Math.max(0, Number(refundAmount) || 0),
      });
      setSelectedOrderId('');
      setItemsSummary('');
      setReason('');
      setRefundAmount('');
      await onSubmitted();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <RotateCcw className="w-5 h-5 text-[#159447]" />
          <h2 className="text-base font-bold text-[#0F1F2E]">Submit Wholesale Return Request</h2>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Select Order *</label>
              <select
                required
                value={selectedOrderId}
                onChange={(e) => setSelectedOrderId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
              >
                <option value="">Choose order reference</option>
                {orders.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.enquiryCode} ({o.status})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Estimated Claim Amount (₹)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={refundAmount}
                onChange={(e) => setRefundAmount(e.target.value)}
                placeholder="0.00"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Items, Batch Number & Quantities *
            </label>
            <input
              type="text"
              required
              value={itemsSummary}
              onChange={(e) => setItemsSummary(e.target.value)}
              placeholder="e.g. Paracetamol 500mg — 5 strips, Batch B2025, Exp 08/2026"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Reason for Return *
            </label>
            <textarea
              rows={2}
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Damaged strips / wrong product / near expiry..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <button
            type="submit"
            disabled={busy || orders.length === 0}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-[#159447] hover:bg-[#107638] disabled:opacity-60 rounded-lg"
          >
            {busy ? 'Submitting...' : 'Submit Return Request'}
          </button>
        </form>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h3 className="text-base font-bold text-[#0F1F2E]">Return History ({returns.length})</h3>
        {returns.length === 0 ? (
          <p className="text-sm text-slate-500">No return requests submitted yet.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {returns.map((r) => (
              <div key={r.id} className="py-3 space-y-1 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-bold text-[#0F1F2E]">{r.enquiryCode}</span>
                  <span className="font-bold text-[#1769AA]">{r.status}</span>
                </div>
                <p className="text-slate-700">{r.itemsSummary}</p>
                <p className="text-slate-500">
                  Reason: {r.reason} · Claim: {formatCurrencyINR(r.refundAmount)}
                </p>
                {r.adminNote && (
                  <p className="text-[#159447] font-medium">Admin Note: {r.adminNote}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function CustomerNotificationsView({
  notifications,
  announcements,
  onMarkedRead,
}: {
  notifications: NotificationItem[];
  announcements: AnnouncementItem[];
  onMarkedRead: (id: string) => void;
}) {
  return (
    <div className="space-y-6">
      {announcements.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <h2 className="text-base font-bold text-[#0F1F2E]">
            EMD PHARMA Business Notices & Broadcasts
          </h2>
          <div className="divide-y divide-slate-100">
            {announcements.map((ann) => (
              <div key={ann.id} className="py-3 space-y-1">
                <p className="text-sm font-bold text-[#159447]">{ann.title}</p>
                <p className="text-sm text-slate-700">{ann.message}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
        <h2 className="text-base font-bold text-[#0F1F2E]">Account Notifications</h2>
        {notifications.length === 0 ? (
          <p className="text-sm text-slate-500">No personal notifications yet.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {notifications.map((ntf) => (
              <div
                key={ntf.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-[#0F1F2E]">
                    {ntf.title}{' '}
                    {!ntf.isRead && (
                      <span className="text-xs font-semibold text-[#1769AA] ml-1">(Unread)</span>
                    )}
                  </p>
                  <p className="text-xs text-slate-600">{ntf.message}</p>
                  <p className="text-[11px] text-slate-400">
                    {ntf.type.replace('_', ' ')} ·{' '}
                    {ntf.createdAt ? new Date(ntf.createdAt).toLocaleString('en-IN') : ''}
                  </p>
                </div>
                {!ntf.isRead && (
                  <button
                    type="button"
                    onClick={async () => {
                      await markNotificationRead(ntf.id);
                      onMarkedRead(ntf.id);
                    }}
                    className="text-xs font-semibold text-[#159447] hover:underline whitespace-nowrap"
                  >
                    Mark read
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function CustomerSettingsView({
  profile,
  onRequestPasswordReset,
}: {
  profile: UserProfile;
  onRequestPasswordReset: (email: string) => Promise<{ ok: boolean; message: string }>;
}) {
  const [settingsMsg, setSettingsMsg] = useState<string | null>(null);

  const handleRequestDeletion = async () => {
    await updateCustomerProfile(profile.uid, { deletionRequested: true });
    setSettingsMsg(
      'Your account deletion request has been logged. EMD PHARMA administration will review it against statutory invoice and ledger retention rules.'
    );
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
      <div className="space-y-1">
        <h2 className="text-base font-bold text-[#0F1F2E]">Account Security & Settings</h2>
        <p className="text-xs text-slate-600">
          Manage password recovery or request account closure.
        </p>
      </div>

      {settingsMsg && (
        <div className="p-3.5 rounded-lg bg-[#EAF7EE] text-xs text-[#0F1F2E]">{settingsMsg}</div>
      )}

      <div className="border-t border-slate-100 pt-4 space-y-2">
        <h3 className="text-sm font-bold text-[#0F1F2E]">Password Reset</h3>
        <p className="text-xs text-slate-600">
          Send a secure Firebase password reset link to <strong>{profile.email}</strong>.
        </p>
        <button
          type="button"
          onClick={async () => {
            const res = await onRequestPasswordReset(profile.email);
            setSettingsMsg(res.message);
          }}
          className="px-4 py-2 text-xs font-semibold text-[#1769AA] bg-[#EEF5FC] rounded-lg"
        >
          Send Password Reset Email
        </button>
      </div>

      <div className="border-t border-slate-100 pt-4 space-y-2">
        <h3 className="text-sm font-bold text-red-700">Account Deletion Request</h3>
        <p className="text-xs text-slate-600">
          Submit a formal request to close your wholesale portal account.
        </p>
        {profile.deletionRequested ? (
          <p className="text-xs font-semibold text-amber-700">
            Account deletion request is currently pending administrative review.
          </p>
        ) : (
          <button
            type="button"
            onClick={() => void handleRequestDeletion()}
            className="px-4 py-2 text-xs font-semibold text-red-700 border border-red-200 hover:bg-red-50 rounded-lg"
          >
            Request Account Deletion
          </button>
        )}
      </div>
    </div>
  );
}
