import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowDown,
  ArrowUp,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  MessageSquare,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  analyzeInventoryBatches,
  buildAnalyticsData,
  buildWhatsAppSupportUrl,
  computeBusinessFinancials,
  computeLedgerSummary,
  DEFAULT_SECTION_ORDER,
  formatCurrencyINR,
  round2,
  sanitizeExternalUrl,
} from '../../lib/businessLogic';
import {
  adminCorrectLedgerEntry,
  adminCreateAnnouncement,
  adminCreateInvoice,
  adminCreateLedgerEntry,
  adminDeleteAnnouncement,
  adminUpdateCustomerStatus,
  adminUpdateInvoiceStatus,
  createCustomerNotification,
  resetSiteContentToDefault,
  saveSiteContent,
  uploadFileToStorage,
} from '../../lib/firestoreService';
import {
  downloadTextFile,
  exportCustomerLedgerPdf,
  exportGstInvoicePdf,
} from '../../lib/pdfExport';
import type {
  AdminLogEntry,
  AnnouncementItem,
  Complaint,
  ConnectEnquiry,
  ExpenseRecord,
  HomepageSectionId,
  InventoryBatch,
  InvoicePaymentStatus,
  InvoiceRecord,
  LedgerEntry,
  LedgerEntryType,
  NotificationType,
  OrderEnquiry,
  PurchaseRecord,
  ReturnRequestRecord,
  SiteContent,
  UserProfile,
} from '../../types/emd';

export function AdminLedgerManager({
  adminEmail,
  customers,
  ledgerEntries,
  siteContent,
  onRefresh,
  onToast,
}: {
  adminEmail: string;
  customers: UserProfile[];
  ledgerEntries: LedgerEntry[];
  siteContent: SiteContent;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}) {
  const [selectedCustomerId, setSelectedCustomerId] = useState(customers[0]?.uid || '');
  const [entryDate, setEntryDate] = useState(new Date().toISOString().slice(0, 10));
  const [referenceNo, setReferenceNo] = useState('');
  const [description, setDescription] = useState('');
  const [entryType, setEntryType] = useState<LedgerEntryType>('DEBIT');
  const [amount, setAmount] = useState('');
  const [correctingId, setCorrectingId] = useState<string | null>(null);
  const [correctionNote, setCorrectionNote] = useState('');
  const [creditLimitInput, setCreditLimitInput] = useState('');

  const selectedCustomer = customers.find((c) => c.uid === selectedCustomerId);
  const customerEntries = useMemo(
    () => ledgerEntries.filter((e) => e.customerId === selectedCustomerId),
    [ledgerEntries, selectedCustomerId]
  );
  const summary = useMemo(() => computeLedgerSummary(customerEntries), [customerEntries]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomerId || !referenceNo.trim() || !description.trim()) return;
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount < 0) return;

    if (correctingId) {
      if (!correctionNote.trim()) {
        onToast('Provide an audit correction reason before modifying a ledger entry.');
        return;
      }
      await adminCorrectLedgerEntry(
        correctingId,
        {
          entryDate,
          referenceNo,
          description,
          entryType,
          amount: numericAmount,
          correctionNote,
        },
        adminEmail
      );
      setCorrectingId(null);
      setCorrectionNote('');
      onToast('Ledger entry corrected and logged to Admin Activity Logs.');
    } else {
      await adminCreateLedgerEntry(
        {
          customerId: selectedCustomerId,
          entryDate,
          referenceNo,
          description,
          entryType,
          amount: numericAmount,
        },
        adminEmail
      );
      onToast('Verified ledger entry recorded.');
    }

    setReferenceNo('');
    setDescription('');
    setAmount('');
    await onRefresh();
  };

  const reminderMessage = selectedCustomer
    ? (
        siteContent.whatsappTemplatePayment ||
        'EMD PHARMA Reminder: {{pharmacy}} current outstanding balance is {{amount}}.'
      )
        .replace(/\{\{pharmacy\}\}/g, selectedCustomer.pharmacyName || selectedCustomer.displayName)
        .replace(/\{\{amount\}\}/g, formatCurrencyINR(summary.outstandingBalance))
    : '';

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#0F1F2E]">
              Customer Account Ledger & Credit Limit Control
            </h2>
            <p className="text-xs text-slate-600">
              Record verified debits, credit notes, and received payments. Corrections require an audit reason.
            </p>
          </div>
          {selectedCustomer && (
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={buildWhatsAppSupportUrl(reminderMessage, selectedCustomer.phone || undefined)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#159447] bg-[#EAF7EE] rounded-lg"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                Payment Reminder
              </a>
              <button
                type="button"
                onClick={() => exportCustomerLedgerPdf(selectedCustomer, customerEntries, siteContent)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1769AA] rounded-lg"
              >
                <Download className="w-3.5 h-3.5" />
                Export Statement PDF
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedCustomerId}
            onChange={(e) => {
              const nextId = e.target.value;
              setSelectedCustomerId(nextId);
              const nextCust = customers.find((c) => c.uid === nextId);
              setCreditLimitInput(String(nextCust?.creditLimit ?? 0));
            }}
            className="w-full md:w-96 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
          >
            <option value="">Select Wholesale Customer</option>
            {customers.map((c) => (
              <option key={c.uid} value={c.uid}>
                {c.pharmacyName || c.displayName} ({c.email}) — {c.status}
              </option>
            ))}
          </select>

          {selectedCustomer && (
            <div className="flex items-center gap-2">
              <input
                type="number"
                min="0"
                step="100"
                value={creditLimitInput || String(selectedCustomer.creditLimit ?? 0)}
                onChange={(e) => setCreditLimitInput(e.target.value)}
                placeholder="Credit Limit ₹"
                className="w-36 px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
              />
              <button
                type="button"
                onClick={async () => {
                  const limitNum = Math.max(0, Number(creditLimitInput) || 0);
                  await adminUpdateCustomerStatus(
                    selectedCustomer.uid,
                    selectedCustomer.status,
                    selectedCustomer.adminNote,
                    adminEmail,
                    limitNum
                  );
                  await onRefresh();
                  onToast(`Updated credit limit to ${formatCurrencyINR(limitNum)}.`);
                }}
                className="px-3 py-2 text-xs font-semibold text-[#0F1F2E] bg-slate-100 hover:bg-slate-200 rounded-lg"
              >
                Save Credit Limit
              </button>
            </div>
          )}
        </div>

        {selectedCustomerId && (
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-2">
            <input
              type="date"
              value={entryDate}
              onChange={(e) => setEntryDate(e.target.value)}
              className="md:col-span-2 px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
            <input
              type="text"
              required
              value={referenceNo}
              onChange={(e) => setReferenceNo(e.target.value)}
              placeholder="Ref / Invoice No."
              className="md:col-span-2 px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
            />
            <input
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Transaction description"
              className="md:col-span-3 px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
            <select
              value={entryType}
              onChange={(e) => setEntryType(e.target.value as LedgerEntryType)}
              className="md:col-span-2 px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
            >
              <option value="DEBIT">Debit (Invoice)</option>
              <option value="PAYMENT">Payment Received</option>
              <option value="CREDIT">Credit Note</option>
              <option value="ADJUSTMENT">Adjustment</option>
            </select>
            <input
              type="number"
              step="0.01"
              min="0"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Amount (INR)"
              className="md:col-span-2 px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
            />
            <button
              type="submit"
              className="md:col-span-1 px-3 py-2 text-xs font-semibold text-white bg-[#159447] rounded-lg"
            >
              {correctingId ? 'Fix' : 'Add'}
            </button>
            {correctingId && (
              <input
                type="text"
                required
                value={correctionNote}
                onChange={(e) => setCorrectionNote(e.target.value)}
                placeholder="Mandatory audit reason for correcting this ledger entry..."
                className="md:col-span-12 px-3 py-2 text-xs border border-amber-400 bg-amber-50 rounded-lg"
              />
            )}
          </form>
        )}
      </div>

      {selectedCustomerId && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-slate-50">
              <p className="text-slate-500">Credit Limit</p>
              <p className="font-mono font-bold text-sm tabular-nums">
                {formatCurrencyINR(selectedCustomer?.creditLimit ?? 0)}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50">
              <p className="text-slate-500">Debits</p>
              <p className="font-mono font-bold text-sm tabular-nums">
                {formatCurrencyINR(summary.totalDebits)}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50">
              <p className="text-slate-500">Credits</p>
              <p className="font-mono font-bold text-sm tabular-nums text-[#159447]">
                {formatCurrencyINR(summary.totalCredits)}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50">
              <p className="text-slate-500">Payments</p>
              <p className="font-mono font-bold text-sm tabular-nums text-[#159447]">
                {formatCurrencyINR(summary.totalPayments)}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-[#EEF5FC]">
              <p className="text-slate-600">Outstanding</p>
              <p className="font-mono font-bold text-sm tabular-nums text-[#1769AA]">
                {formatCurrencyINR(summary.outstandingBalance)}
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 px-2">Ref</th>
                  <th className="py-2 px-2">Description</th>
                  <th className="py-2 px-2">Type</th>
                  <th className="py-2 px-2 text-right">Amount</th>
                  <th className="py-2 px-2 text-right">Balance</th>
                  <th className="py-2 pl-2 text-right">Audit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {summary.rowsWithBalance.map((row) => (
                  <tr key={row.id}>
                    <td className="py-2 pr-3 font-mono tabular-nums">{row.entryDate}</td>
                    <td className="py-2 px-2 font-mono">{row.referenceNo}</td>
                    <td className="py-2 px-2">{row.description}</td>
                    <td className="py-2 px-2 font-semibold">{row.entryType}</td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums">
                      {formatCurrencyINR(row.amount)}
                    </td>
                    <td className="py-2 px-2 text-right font-mono font-semibold tabular-nums">
                      {formatCurrencyINR(row.runningBalance)}
                    </td>
                    <td className="py-2 pl-2 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setCorrectingId(row.id);
                          setEntryDate(row.entryDate);
                          setReferenceNo(row.referenceNo);
                          setDescription(row.description);
                          setEntryType(row.entryType);
                          setAmount(String(row.amount));
                        }}
                        className="text-[#1769AA] font-semibold hover:underline"
                      >
                        Correct
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminInvoicesManager({
  adminEmail,
  customers,
  invoices,
  siteContent,
  onRefresh,
  onToast,
}: {
  adminEmail: string;
  customers: UserProfile[];
  invoices: InvoiceRecord[];
  siteContent: SiteContent;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}) {
  const [customerId, setCustomerId] = useState(customers[0]?.uid || '');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [invoiceDate, setInvoiceDate] = useState(new Date().toISOString().slice(0, 10));
  const [taxableAmount, setTaxableAmount] = useState('');
  const [gstRate, setGstRate] = useState('12');
  const [isInterState, setIsInterState] = useState(false);
  const [isCreditNote, setIsCreditNote] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState<InvoicePaymentStatus>('UNPAID');
  const [pdfUrl, setPdfUrl] = useState('');
  const [pdfFileName, setPdfFileName] = useState('');
  const [notes, setNotes] = useState('');
  const [uploading, setUploading] = useState(false);

  const gstCalc = useMemo(() => {
    const taxable = Math.max(0, Number(taxableAmount) || 0);
    const rate = Math.max(0, Number(gstRate) || 0);
    const totalTax = round2((taxable * rate) / 100);
    const cgst = isInterState ? 0 : round2(totalTax / 2);
    const sgst = isInterState ? 0 : round2(totalTax - cgst);
    const igst = isInterState ? totalTax : 0;
    return { taxable, cgst, sgst, igst, grandTotal: round2(taxable + totalTax) };
  }, [taxableAmount, gstRate, isInterState]);

  const gstr1Summary = useMemo(() => {
    let taxable = 0;
    let cgst = 0;
    let sgst = 0;
    let igst = 0;
    let creditNotes = 0;
    for (const inv of invoices) {
      if (inv.isCreditNote) {
        creditNotes += inv.totalAmount || 0;
        continue;
      }
      taxable += inv.taxableAmount ?? inv.totalAmount ?? 0;
      cgst += inv.cgstAmount ?? 0;
      sgst += inv.sgstAmount ?? 0;
      igst += inv.igstAmount ?? 0;
    }
    return {
      taxable: round2(taxable),
      cgst: round2(cgst),
      sgst: round2(sgst),
      igst: round2(igst),
      creditNotes: round2(creditNotes),
    };
  }, [invoices]);

  const handleUploadPdf = async (file: File | null) => {
    if (!file) return;
    setUploading(true);
    try {
      const res = await uploadFileToStorage('invoices', file);
      setPdfUrl(res.url);
      setPdfFileName(res.fileName);
      onToast('Invoice PDF uploaded.');
    } catch {
      setPdfFileName(file.name);
      onToast('Storage upload unavailable — you can still generate a GST PDF directly from this record.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* GSTR-1 Tax Summary */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[
          { label: 'GSTR-1 Taxable Value', val: gstr1Summary.taxable, tone: 'text-[#0F1F2E]' },
          { label: 'Total CGST', val: gstr1Summary.cgst, tone: 'text-[#1769AA]' },
          { label: 'Total SGST', val: gstr1Summary.sgst, tone: 'text-[#1769AA]' },
          { label: 'Total IGST', val: gstr1Summary.igst, tone: 'text-[#1769AA]' },
          { label: 'Credit Notes Issued', val: gstr1Summary.creditNotes, tone: 'text-amber-700' },
        ].map((card) => (
          <div key={card.label} className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-[11px] text-slate-500">{card.label}</p>
            <p className={`text-base font-mono font-bold tabular-nums mt-1 ${card.tone}`}>
              {formatCurrencyINR(card.val)}
            </p>
          </div>
        ))}
      </div>

      {/* Create GST Invoice / Credit Note */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-[#0F1F2E]">
            Issue Verified GST Tax Invoice / Credit Note
          </h2>
          <p className="text-xs text-slate-600">
            Supports automatic CGST + SGST (intra-state Rajasthan) or IGST (inter-state), downloadable PDF generation, or attached external PDF.
          </p>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!customerId || !invoiceNumber.trim()) return;
            await adminCreateInvoice(
              {
                customerId,
                invoiceNumber: invoiceNumber.trim(),
                invoiceDate,
                totalAmount: gstCalc.grandTotal,
                taxableAmount: gstCalc.taxable,
                cgstAmount: gstCalc.cgst,
                sgstAmount: gstCalc.sgst,
                igstAmount: gstCalc.igst,
                isInterState,
                isCreditNote,
                paymentStatus,
                pdfUrl,
                pdfFileName,
                notes,
              },
              adminEmail
            );
            setInvoiceNumber('');
            setTaxableAmount('');
            setPdfUrl('');
            setPdfFileName('');
            setNotes('');
            await onRefresh();
            onToast(`${isCreditNote ? 'Credit Note' : 'GST Tax Invoice'} saved and customer notified.`);
          }}
          className="grid grid-cols-1 md:grid-cols-12 gap-3"
        >
          <select
            required
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
            className="md:col-span-4 px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
          >
            <option value="">Select Customer</option>
            {customers.map((c) => (
              <option key={c.uid} value={c.uid}>
                {c.pharmacyName || c.displayName} ({c.email})
              </option>
            ))}
          </select>
          <input
            type="text"
            required
            value={invoiceNumber}
            onChange={(e) => setInvoiceNumber(e.target.value)}
            placeholder="Invoice / Credit Note No. *"
            className="md:col-span-3 px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
          />
          <input
            type="date"
            value={invoiceDate}
            onChange={(e) => setInvoiceDate(e.target.value)}
            className="md:col-span-2 px-3 py-2 text-xs border border-slate-300 rounded-lg"
          />
          <input
            type="number"
            step="0.01"
            min="0"
            required
            value={taxableAmount}
            onChange={(e) => setTaxableAmount(e.target.value)}
            placeholder="Taxable Value ₹"
            className="md:col-span-2 px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
          />
          <select
            value={gstRate}
            onChange={(e) => setGstRate(e.target.value)}
            className="md:col-span-1 px-2 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg"
          >
            <option value="0">0%</option>
            <option value="5">5%</option>
            <option value="12">12%</option>
            <option value="18">18%</option>
            <option value="28">28%</option>
          </select>

          <div className="md:col-span-4 flex flex-wrap items-center gap-4 text-xs">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={isInterState}
                onChange={(e) => setIsInterState(e.target.checked)}
              />
              Inter-State (IGST)
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={isCreditNote}
                onChange={(e) => setIsCreditNote(e.target.checked)}
              />
              Credit Note (Return)
            </label>
          </div>
          <select
            value={paymentStatus}
            onChange={(e) => setPaymentStatus(e.target.value as InvoicePaymentStatus)}
            className="md:col-span-2 px-2 py-2 text-xs bg-white border border-slate-300 rounded-lg"
          >
            <option value="UNPAID">UNPAID</option>
            <option value="PARTIAL">PARTIAL</option>
            <option value="PAID">PAID</option>
          </select>
          <input
            type="url"
            value={pdfUrl}
            onChange={(e) => setPdfUrl(e.target.value)}
            placeholder="Optional external PDF URL"
            className="md:col-span-4 px-3 py-2 text-xs border border-slate-300 rounded-lg"
          />
          <label className="md:col-span-2 flex items-center justify-center px-3 py-2 text-xs font-semibold text-[#1769AA] bg-[#EEF5FC] rounded-lg cursor-pointer">
            {uploading ? 'Uploading...' : 'Upload PDF'}
            <input
              type="file"
              accept=".pdf,application/pdf"
              className="sr-only"
              onChange={(e) => void handleUploadPdf(e.target.files?.[0] || null)}
            />
          </label>

          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Invoice notes (optional)"
            className="md:col-span-6 px-3 py-2 text-xs border border-slate-300 rounded-lg"
          />
          <div className="md:col-span-4 flex items-center text-xs font-mono font-bold text-[#159447]">
            Grand Total: {formatCurrencyINR(gstCalc.grandTotal)}
          </div>
          <button
            type="submit"
            className="md:col-span-2 px-4 py-2 text-xs font-semibold text-white bg-[#159447] rounded-lg"
          >
            Save Invoice
          </button>
        </form>
      </div>

      {/* All Invoices Table */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
        <h3 className="text-base font-bold text-[#0F1F2E]">All GST Invoices & Credit Notes ({invoices.length})</h3>
        {invoices.length === 0 ? (
          <p className="text-sm text-slate-500">No invoices issued yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3">Invoice No.</th>
                  <th className="py-2 px-2">Customer</th>
                  <th className="py-2 px-2">Date</th>
                  <th className="py-2 px-2 text-right">Taxable</th>
                  <th className="py-2 px-2 text-right">GST</th>
                  <th className="py-2 px-2 text-right">Total</th>
                  <th className="py-2 px-2">Status</th>
                  <th className="py-2 pl-2 text-right">PDF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoices.map((inv) => {
                  const cust = customers.find((c) => c.uid === inv.customerId);
                  const safeUrl = sanitizeExternalUrl(inv.pdfUrl);
                  const taxTotal = round2(
                    (inv.cgstAmount ?? 0) + (inv.sgstAmount ?? 0) + (inv.igstAmount ?? 0)
                  );
                  return (
                    <tr key={inv.id}>
                      <td className="py-2.5 pr-3 font-mono font-bold">
                        {inv.invoiceNumber}
                        {inv.isCreditNote && (
                          <span className="ml-1 text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                            CN
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-2">{cust?.pharmacyName || cust?.displayName || inv.customerId}</td>
                      <td className="py-2.5 px-2 font-mono">{inv.invoiceDate}</td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                        {formatCurrencyINR(inv.taxableAmount ?? inv.totalAmount)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-600">
                        {formatCurrencyINR(taxTotal)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono font-bold tabular-nums">
                        {formatCurrencyINR(inv.totalAmount)}
                      </td>
                      <td className="py-2.5 px-2">
                        <select
                          value={inv.paymentStatus}
                          onChange={async (e) => {
                            await adminUpdateInvoiceStatus(
                              inv.id,
                              inv.invoiceNumber,
                              e.target.value as InvoicePaymentStatus,
                              adminEmail
                            );
                            await onRefresh();
                            onToast(`Updated invoice ${inv.invoiceNumber} status.`);
                          }}
                          className="px-2 py-1 text-xs bg-white border border-slate-300 rounded"
                        >
                          <option value="UNPAID">UNPAID</option>
                          <option value="PARTIAL">PARTIAL</option>
                          <option value="PAID">PAID</option>
                        </select>
                      </td>
                      <td className="py-2.5 pl-2 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={() => void exportGstInvoicePdf(inv, cust || null, siteContent)}
                          className="inline-flex items-center gap-1 text-[#1769AA] font-semibold hover:underline"
                        >
                          <Download className="w-3 h-3" /> GST PDF
                        </button>
                        {safeUrl && (
                          <a
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[#159447] font-semibold hover:underline"
                          >
                            File <ExternalLink className="w-3 h-3" />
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
    </div>
  );
}

export function AdminNotificationsManager({
  adminEmail,
  customers,
  announcements,
  onRefresh,
  onToast,
}: {
  adminEmail: string;
  customers: UserProfile[];
  announcements: AnnouncementItem[];
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}) {
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [audience, setAudience] = useState<'PUBLIC' | 'CUSTOMERS'>('CUSTOMERS');

  const [targetUserId, setTargetUserId] = useState(customers[0]?.uid || '');
  const [ntfType, setNtfType] = useState<NotificationType>('BUSINESS_NOTICE');
  const [ntfTitle, setNtfTitle] = useState('');
  const [ntfMessage, setNtfMessage] = useState('');

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h2 className="text-base font-bold text-[#0F1F2E]">Publish Broadcast Announcement</h2>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!title.trim() || !message.trim()) return;
            await adminCreateAnnouncement({ title, message, audience }, adminEmail);
            setTitle('');
            setMessage('');
            await onRefresh();
            onToast('Broadcast announcement published.');
          }}
          className="space-y-3"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Announcement heading"
              className="md:col-span-2 px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <select
              value={audience}
              onChange={(e) => setAudience(e.target.value as 'PUBLIC' | 'CUSTOMERS')}
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
            >
              <option value="CUSTOMERS">Approved Customers Only</option>
              <option value="PUBLIC">Public Website Banner</option>
            </select>
          </div>
          <textarea
            rows={2}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Announcement message..."
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#159447] rounded-lg"
          >
            <Plus className="w-3.5 h-3.5" />
            Publish Notice
          </button>
        </form>

        {announcements.length > 0 && (
          <div className="divide-y divide-slate-100 pt-3 border-t border-slate-100">
            {announcements.map((a) => (
              <div key={a.id} className="py-2.5 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-[#0F1F2E]">
                    {a.title} <span className="text-xs text-[#1769AA]">({a.audience})</span>
                  </p>
                  <p className="text-xs text-slate-600">{a.message}</p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await adminDeleteAnnouncement(a.id, adminEmail);
                    await onRefresh();
                    onToast('Announcement removed.');
                  }}
                  aria-label={`Delete ${a.title}`}
                  className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h2 className="text-base font-bold text-[#0F1F2E]">Send Customer-Specific Notification</h2>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!targetUserId || !ntfTitle.trim() || !ntfMessage.trim()) return;
            await createCustomerNotification({
              targetUserId,
              type: ntfType,
              title: ntfTitle,
              message: ntfMessage,
            });
            setNtfTitle('');
            setNtfMessage('');
            onToast('Notification delivered to customer portal.');
          }}
          className="space-y-3"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <select
              required
              value={targetUserId}
              onChange={(e) => setTargetUserId(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
            >
              <option value="">Select Customer</option>
              {customers.map((c) => (
                <option key={c.uid} value={c.uid}>
                  {c.pharmacyName || c.displayName} ({c.email})
                </option>
              ))}
            </select>
            <select
              value={ntfType}
              onChange={(e) => setNtfType(e.target.value as NotificationType)}
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
            >
              <option value="BUSINESS_NOTICE">Important Business Notice</option>
              <option value="NEW_PRODUCT">New Product Announcement</option>
              <option value="ENQUIRY_UPDATE">Enquiry Update</option>
              <option value="COMPLAINT_UPDATE">Complaint Update</option>
              <option value="INVOICE_UPLOADED">Invoice Uploaded</option>
            </select>
          </div>
          <input
            type="text"
            required
            value={ntfTitle}
            onChange={(e) => setNtfTitle(e.target.value)}
            placeholder="Notification title"
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <textarea
            rows={2}
            required
            value={ntfMessage}
            onChange={(e) => setNtfMessage(e.target.value)}
            placeholder="Message body..."
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <button
            type="submit"
            className="px-4 py-2 text-xs font-semibold text-white bg-[#1769AA] rounded-lg"
          >
            Send Notification
          </button>
        </form>
      </div>
    </div>
  );
}

const SECTION_LABELS: Record<HomepageSectionId, string> = {
  hero: 'Hero Banner & Primary CTA',
  delivery: 'Bikaner & Nokha Delivery Availability Tracker',
  about: 'About EMD PHARMA Section',
  services: 'Wholesale Distribution Services',
  categories: 'Product Categories Grid',
  'why-choose': 'Why Choose EMD PHARMA',
  support: 'Customer Support & Contact Strip',
};

export function AdminCmsManager({
  adminEmail,
  siteContent,
  onSaved,
  onToast,
}: {
  adminEmail: string;
  siteContent: SiteContent;
  onSaved: () => Promise<void>;
  onToast: (msg: string) => void;
}) {
  const [form, setForm] = useState<SiteContent>(siteContent);
  const [citiesText, setCitiesText] = useState((siteContent.deliveryCities || ['Bikaner', 'Nokha']).join(', '));
  const [pincodesText, setPincodesText] = useState((siteContent.deliveryPincodes || []).join(', '));
  const [saving, setSaving] = useState(false);
  const [uploadingAsset, setUploadingAsset] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const sectionOrder: HomepageSectionId[] =
    form.sectionOrder && form.sectionOrder.length > 0 ? form.sectionOrder : [...DEFAULT_SECTION_ORDER];
  const hiddenSections: HomepageSectionId[] = form.hiddenSections || [];

  const moveSection = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= sectionOrder.length) return;
    const next = [...sectionOrder];
    [next[index], next[target]] = [next[target], next[index]];
    setForm({ ...form, sectionOrder: next });
  };

  const toggleSectionHidden = (id: HomepageSectionId) => {
    const next = hiddenSections.includes(id)
      ? hiddenSections.filter((s) => s !== id)
      : [...hiddenSections, id];
    setForm({ ...form, hiddenSections: next });
  };

  const handleUploadBrandAsset = async (
    field: 'logoUrl' | 'bannerImageUrl' | 'faviconUrl',
    file: File | null
  ) => {
    if (!file) return;
    setUploadingAsset(true);
    try {
      const uploaded = await uploadFileToStorage('branding', file);
      setForm((prev) => ({ ...prev, [field]: uploaded.url }));
      onToast('Brand image uploaded.');
    } catch {
      onToast('Storage upload unavailable — paste a verified HTTPS image URL instead.');
    } finally {
      setUploadingAsset(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const deliveryCities = citiesText
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean);
      const deliveryPincodes = pincodesText
        .split(',')
        .map((p) => p.replace(/[^0-9]/g, '').trim())
        .filter((p) => p.length === 6);

      await saveSiteContent(
        {
          ...form,
          deliveryCities: deliveryCities.length > 0 ? deliveryCities : ['Bikaner', 'Nokha'],
          deliveryPincodes,
        },
        adminEmail
      );
      await onSaved();
      onToast('Website Builder settings, branding, delivery zones, and policies published live.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#0F1F2E]">
              Website Builder, Branding & Business Settings (No-Code CMS)
            </h2>
            <p className="text-xs text-slate-600">
              Customize logo, theme colors, typography, banners, homepage section order, delivery PIN codes, GST/DL details, legal pages, SEO, and WhatsApp templates live.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                downloadTextFile(
                  `emd-pharma-cms-backup-${new Date().toISOString().slice(0, 10)}.json`,
                  JSON.stringify(form, null, 2),
                  'application/json'
                );
                onToast('Downloaded Website Builder configuration backup.');
              }}
              className="px-3 py-1.5 text-xs font-semibold text-[#1769AA] bg-[#EEF5FC] rounded-lg"
            >
              Backup CMS JSON
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 rounded-lg"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Default
            </button>
          </div>
        </div>

        {confirmReset && (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs font-semibold text-red-900">
              Reset all Website Builder copy, branding, and delivery zones to EMD PHARMA factory defaults?
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const defaults = await resetSiteContentToDefault(adminEmail);
                  setForm(defaults);
                  setCitiesText((defaults.deliveryCities || []).join(', '));
                  setPincodesText((defaults.deliveryPincodes || []).join(', '));
                  setConfirmReset(false);
                  await onSaved();
                  onToast('Reset website settings to factory defaults.');
                }}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-red-600 rounded-lg"
              >
                Confirm Reset
              </button>
            </div>
          </div>
        )}

        {/* Live Brand Preview Strip */}
        <div
          className="p-4 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3"
          style={{ borderLeftWidth: 6, borderLeftColor: form.primaryColor || '#159447' }}
        >
          <div className="flex items-center gap-3">
            <img
              src={form.logoUrl || siteContent.logoUrl}
              alt="Brand logo preview"
              className="h-10 w-24 object-contain bg-white rounded border border-slate-200 p-1"
            />
            <div>
              <p className="text-sm font-bold text-[#0F1F2E]">{form.companyName || 'EMD PHARMA'}</p>
              <p className="text-xs text-slate-500">{form.heroHeading}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span
              className="px-2.5 py-1 rounded text-white font-semibold"
              style={{ backgroundColor: form.primaryColor || '#159447' }}
            >
              Primary
            </span>
            <span
              className="px-2.5 py-1 rounded text-white font-semibold"
              style={{ backgroundColor: form.secondaryColor || '#1769AA' }}
            >
              Secondary
            </span>
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-6">
          {/* Branding & Theme */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Company Name</label>
              <input
                type="text"
                value={form.companyName || ''}
                onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Website Title</label>
              <input
                type="text"
                value={form.websiteTitle || ''}
                onChange={(e) => setForm({ ...form, websiteTitle: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Font Style</label>
              <select
                value={form.fontStyle || 'jakarta'}
                onChange={(e) =>
                  setForm({ ...form, fontStyle: e.target.value as SiteContent['fontStyle'] })
                }
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
              >
                <option value="jakarta">Plus Jakarta Sans (Corporate)</option>
                <option value="manrope">Manrope (Modern Pharma)</option>
                <option value="dm-sans">DM Sans (Clean Editorial)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Logo URL / Upload</label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={form.logoUrl || ''}
                  onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
                  className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <label className="px-2.5 py-2 text-xs font-semibold text-[#1769AA] bg-[#EEF5FC] rounded-lg cursor-pointer">
                  {uploadingAsset ? '...' : 'Upload'}
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => void handleUploadBrandAsset('logoUrl', e.target.files?.[0] || null)}
                  />
                </label>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Hero Banner URL / Upload</label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={form.bannerImageUrl || ''}
                  onChange={(e) => setForm({ ...form, bannerImageUrl: e.target.value })}
                  className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <label className="px-2.5 py-2 text-xs font-semibold text-[#1769AA] bg-[#EEF5FC] rounded-lg cursor-pointer">
                  Upload
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) =>
                      void handleUploadBrandAsset('bannerImageUrl', e.target.files?.[0] || null)
                    }
                  />
                </label>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Primary Color</label>
                <input
                  type="color"
                  value={form.primaryColor || '#159447'}
                  onChange={(e) => setForm({ ...form, primaryColor: e.target.value })}
                  className="w-full h-9 p-1 border border-slate-300 rounded-lg cursor-pointer"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Secondary Color</label>
                <input
                  type="color"
                  value={form.secondaryColor || '#1769AA'}
                  onChange={(e) => setForm({ ...form, secondaryColor: e.target.value })}
                  className="w-full h-9 p-1 border border-slate-300 rounded-lg cursor-pointer"
                />
              </div>
            </div>
          </div>

          {/* Hero & About Copy */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-slate-100">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Homepage Hero Heading</label>
              <input
                type="text"
                required
                value={form.heroHeading}
                onChange={(e) => setForm({ ...form, heroHeading: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Hero Subheading</label>
              <input
                type="text"
                value={form.heroSubheading || ''}
                onChange={(e) => setForm({ ...form, heroSubheading: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Hero Description</label>
              <textarea
                rows={2}
                required
                value={form.heroDescription}
                onChange={(e) => setForm({ ...form, heroDescription: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">About Us Heading</label>
              <input
                type="text"
                required
                value={form.aboutTitle}
                onChange={(e) => setForm({ ...form, aboutTitle: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Support Hours</label>
              <input
                type="text"
                value={form.supportHours}
                onChange={(e) => setForm({ ...form, supportHours: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">About Us Body</label>
              <textarea
                rows={3}
                required
                value={form.aboutBody}
                onChange={(e) => setForm({ ...form, aboutBody: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          {/* Contact, Licences & Delivery Zones */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-slate-100">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">WhatsApp Number</label>
              <input
                type="text"
                value={form.whatsappNumber || ''}
                onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Call Desk Number</label>
              <input
                type="text"
                value={form.callNumber || ''}
                onChange={(e) => setForm({ ...form, callNumber: e.target.value, contactPhone: e.target.value })}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Official Email</label>
              <input
                type="email"
                value={form.contactEmail}
                onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">EMD Drug Licence No.</label>
              <input
                type="text"
                value={form.businessDrugLicence || ''}
                onChange={(e) => setForm({ ...form, businessDrugLicence: e.target.value })}
                placeholder="Printed on GST Invoices"
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">EMD Business GSTIN</label>
              <input
                type="text"
                value={form.businessGstNumber || ''}
                onChange={(e) => setForm({ ...form, businessGstNumber: e.target.value })}
                placeholder="Printed on GST Invoices"
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Business Address</label>
              <input
                type="text"
                value={form.contactAddress}
                onChange={(e) => setForm({ ...form, contactAddress: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Active Delivery Cities (comma-separated)
              </label>
              <input
                type="text"
                value={citiesText}
                onChange={(e) => setCitiesText(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Active Delivery PIN Codes (comma-separated 6-digit PINs)
              </label>
              <input
                type="text"
                value={pincodesText}
                onChange={(e) => setPincodesText(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          {/* Business Rules & Thresholds */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-slate-100">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Max Product Discount (%)</label>
              <input
                type="number"
                min="0"
                max="100"
                value={form.maxDiscountPercent ?? 25}
                onChange={(e) =>
                  setForm({ ...form, maxDiscountPercent: Number(e.target.value) || 0 })
                }
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Low-Stock Alert Threshold</label>
              <input
                type="number"
                min="0"
                value={form.lowStockThreshold ?? 20}
                onChange={(e) =>
                  setForm({ ...form, lowStockThreshold: Number(e.target.value) || 0 })
                }
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Near-Expiry Alert (Days)</label>
              <input
                type="number"
                min="1"
                value={form.nearExpiryDays ?? 90}
                onChange={(e) =>
                  setForm({ ...form, nearExpiryDays: Number(e.target.value) || 90 })
                }
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          {/* Homepage Section Visibility & Order */}
          <div className="pt-4 border-t border-slate-100 space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Homepage Sections Order & Visibility
            </h3>
            <div className="space-y-1.5">
              {sectionOrder.map((secId, idx) => {
                const isHidden = hiddenSections.includes(secId);
                return (
                  <div
                    key={secId}
                    className={`flex items-center justify-between px-3 py-2 rounded-lg border text-xs ${
                      isHidden ? 'bg-slate-50 border-slate-200 text-slate-400' : 'bg-white border-slate-200'
                    }`}
                  >
                    <span className="font-semibold">
                      {idx + 1}. {SECTION_LABELS[secId] || secId}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => moveSection(idx, -1)}
                        disabled={idx === 0}
                        className="p-1 rounded hover:bg-slate-100 disabled:opacity-30"
                        aria-label="Move section up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveSection(idx, 1)}
                        disabled={idx === sectionOrder.length - 1}
                        className="p-1 rounded hover:bg-slate-100 disabled:opacity-30"
                        aria-label="Move section down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleSectionHidden(secId)}
                        className="p-1 rounded hover:bg-slate-100 text-[#1769AA]"
                        aria-label={isHidden ? 'Show section' : 'Hide section'}
                      >
                        {isHidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Policies, SEO & WhatsApp Templates */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-slate-100">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">SEO Meta Title</label>
              <input
                type="text"
                value={form.seoTitle || ''}
                onChange={(e) => setForm({ ...form, seoTitle: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">SEO Meta Description</label>
              <input
                type="text"
                value={form.seoDescription || ''}
                onChange={(e) => setForm({ ...form, seoDescription: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Terms & Conditions</label>
              <textarea
                rows={3}
                value={form.termsBody || ''}
                onChange={(e) => setForm({ ...form, termsBody: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Return & Credit Note Policy</label>
              <textarea
                rows={3}
                value={form.returnPolicyBody || ''}
                onChange={(e) => setForm({ ...form, returnPolicyBody: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Footer Compliance Notice</label>
              <textarea
                rows={2}
                value={form.footerNotice}
                onChange={(e) => setForm({ ...form, footerNotice: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 text-sm font-semibold text-white bg-[#159447] hover:bg-[#107638] rounded-lg"
          >
            {saving ? 'Publishing Website Settings...' : 'Save & Publish Live Website'}
          </button>
        </form>
      </div>
    </div>
  );
}

export function AdminAnalyticsView({
  customers,
  orderEnquiries,
  connectEnquiries,
  complaints,
  invoices,
  purchases,
  expenses,
  returns,
  batches,
  siteContent,
}: {
  customers: UserProfile[];
  orderEnquiries: OrderEnquiry[];
  connectEnquiries: ConnectEnquiry[];
  complaints: Complaint[];
  invoices: InvoiceRecord[];
  purchases: PurchaseRecord[];
  expenses: ExpenseRecord[];
  returns: ReturnRequestRecord[];
  batches: InventoryBatch[];
  siteContent: SiteContent;
}) {
  const [daysRange, setDaysRange] = useState<number | null>(null);

  const snapshot = useMemo(
    () =>
      buildAnalyticsData(
        { users: customers, orderEnquiries, connectEnquiries, complaints },
        daysRange
      ),
    [customers, orderEnquiries, connectEnquiries, complaints, daysRange]
  );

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

  const inventorySummary = useMemo(
    () =>
      analyzeInventoryBatches(
        batches,
        siteContent.lowStockThreshold ?? 20,
        siteContent.nearExpiryDays ?? 90
      ),
    [batches, siteContent.lowStockThreshold, siteContent.nearExpiryDays]
  );

  return (
    <div className="space-y-6">
      {/* Real Net Profit ERP Financial Panel */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-[#0F1F2E]">
            Real Business Financial Summary & Actual Net Profit
          </h2>
          <p className="text-xs text-slate-500">
            Net Profit = (Gross Sales − Returns/Credit Notes) − Purchase Cost/COGS − Operating Expenses. Zero simulated revenue figures.
          </p>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: "Today's Sales", val: financials.todaySales, tone: 'text-[#0F1F2E]' },
            { label: 'Monthly Sales', val: financials.monthlySales, tone: 'text-[#1769AA]' },
            { label: 'Gross Sales', val: financials.totalGrossSales, tone: 'text-[#0F1F2E]' },
            { label: 'Returns / Credit Notes', val: financials.totalReturnsAndCreditNotes, tone: 'text-amber-700' },
            { label: 'Purchase Cost / COGS', val: financials.estimatedCogs, tone: 'text-slate-700' },
            { label: 'Operating Expenses', val: financials.totalExpenses, tone: 'text-slate-700' },
            {
              label: 'Actual Net Profit',
              val: financials.actualNetProfit,
              tone: financials.actualNetProfit >= 0 ? 'text-[#159447]' : 'text-red-700',
            },
            { label: 'Live Stock Valuation', val: inventorySummary.totalStockValuation, tone: 'text-[#1769AA]' },
          ].map((kpi) => (
            <div key={kpi.label} className="p-4 rounded-xl bg-slate-50 border border-slate-200/80">
              <p className="text-[11px] text-slate-500">{kpi.label}</p>
              <p className={`text-lg font-mono font-bold tabular-nums mt-1 ${kpi.tone}`}>
                {formatCurrencyINR(kpi.val)}
              </p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          <div className="border border-slate-200 rounded-xl p-4 space-y-2">
            <h3 className="text-xs font-bold text-[#0F1F2E]">Sales by Customer</h3>
            {financials.salesByCustomer.length === 0 ? (
              <p className="text-xs text-slate-500">No invoiced customer sales yet.</p>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {financials.salesByCustomer.slice(0, 8).map((row) => {
                  const c = customers.find((u) => u.uid === row.customerId);
                  return (
                    <div key={row.customerId} className="py-1.5 flex justify-between">
                      <span className="truncate pr-2">
                        {c?.pharmacyName || c?.displayName || row.customerId} ({row.invoiceCount})
                      </span>
                      <span className="font-mono font-bold tabular-nums">
                        {formatCurrencyINR(row.totalSales)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          <div className="border border-slate-200 rounded-xl p-4 space-y-2">
            <h3 className="text-xs font-bold text-[#0F1F2E]">Sales by Brand / Manufacturer</h3>
            {financials.salesByBrand.length === 0 ? (
              <p className="text-xs text-slate-500">No brand-level order items recorded yet.</p>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {financials.salesByBrand.slice(0, 8).map((row) => (
                  <div key={row.brand} className="py-1.5 flex justify-between">
                    <span>
                      {row.brand} ({row.units} units)
                    </span>
                    <span className="font-mono font-bold tabular-nums">
                      {formatCurrencyINR(row.totalAmount)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Activity Charts */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#0F1F2E]">Operational Activity Analytics</h2>
          <p className="text-xs text-slate-500">
            Generated strictly from verified Firestore records.
          </p>
        </div>
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg text-xs font-semibold">
          {[
            { label: 'All Time', val: null },
            { label: 'Last 30 Days', val: 30 },
            { label: 'Last 90 Days', val: 90 },
          ].map((opt) => (
            <button
              key={opt.label}
              type="button"
              onClick={() => setDaysRange(opt.val)}
              className={`px-3 py-1.5 rounded-md ${
                daysRange === opt.val ? 'bg-white text-[#0F1F2E] shadow-xs' : 'text-slate-600'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <h3 className="text-sm font-bold text-[#0F1F2E]">
            Monthly Registrations, Approvals & Enquiries
          </h3>
          {snapshot.monthlyActivity.length === 0 ? (
            <p className="text-xs text-slate-500 py-12 text-center">
              No database activity recorded in the selected date window.
            </p>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={snapshot.monthlyActivity}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="registrations" name="Registrations" fill="#1769AA" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="approved" name="Approved" fill="#159447" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="enquiries" name="Enquiries" fill="#64748B" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <h3 className="text-sm font-bold text-[#0F1F2E]">Most Enquired Products</h3>
          {snapshot.topEnquiredProducts.length === 0 ? (
            <p className="text-xs text-slate-500 py-12 text-center">
              No product order enquiries recorded yet.
            </p>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={snapshot.topEnquiredProducts} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="totalQuantity" name="Requested Qty" fill="#159447" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function AdminLogsAndSettings({
  mode,
  adminEmail,
  logs,
  backupPayload,
  onToast,
}: {
  mode: 'logs' | 'settings';
  adminEmail: string;
  logs: AdminLogEntry[];
  backupPayload: Record<string, unknown>;
  onToast: (msg: string) => void;
}) {
  if (mode === 'logs') {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-[#0F1F2E]">Immutable Admin Activity Logs</h2>
          <p className="text-xs text-slate-500">
            Audit trail protected against updates and deletions by Firestore Security Rules.
          </p>
        </div>
        {logs.length === 0 ? (
          <p className="text-sm text-slate-500">No administrative actions recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3">Timestamp</th>
                  <th className="py-2 px-2">Action</th>
                  <th className="py-2 px-2">Collection</th>
                  <th className="py-2 px-2">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2 pr-3 font-mono tabular-nums whitespace-nowrap">
                      {log.createdAt ? new Date(log.createdAt).toLocaleString('en-IN') : ''}
                    </td>
                    <td className="py-2 px-2 font-semibold text-[#1769AA]">{log.action}</td>
                    <td className="py-2 px-2 font-mono">{log.targetCollection}</td>
                    <td className="py-2 px-2 text-slate-700">{log.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
      <div>
        <h2 className="text-base font-bold text-[#0F1F2E]">Admin Security & Full ERP Backup</h2>
        <p className="text-xs text-slate-600">
          Signed-in Operator: <span className="font-mono font-semibold">{adminEmail}</span>
        </p>
      </div>

      <div className="border-t border-slate-100 pt-4 space-y-2">
        <h3 className="text-sm font-bold text-[#0F1F2E]">Full Firestore Business Backup (JSON)</h3>
        <p className="text-xs text-slate-600">
          Export customers, categories, products, special pricing, price history, inventory batches, suppliers, purchases, expenses, orders, returns, support complaints, ledgers, GST invoices, announcements, and logs for offline archival.
        </p>
        <button
          type="button"
          onClick={() => {
            downloadTextFile(
              `emd-pharma-erp-backup-${new Date().toISOString().slice(0, 10)}.json`,
              JSON.stringify(backupPayload, null, 2),
              'application/json'
            );
            onToast('Downloaded full EMD PHARMA ERP JSON backup.');
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1769AA] rounded-lg"
        >
          <Download className="w-4 h-4" />
          Download Full Backup JSON
        </button>
      </div>
    </div>
  );
}
