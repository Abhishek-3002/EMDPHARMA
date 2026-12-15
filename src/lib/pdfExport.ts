import type {
  Complaint,
  InvoiceRecord,
  LedgerEntry,
  SiteContent,
  UserProfile,
} from '../types/emd';
import {
  computeLedgerSummary,
  DEFAULT_SITE_CONTENT,
  formatCurrencyINR,
} from './businessLogic';

export async function exportCustomerLedgerPdf(
  customer: Pick<
    UserProfile,
    'displayName' | 'pharmacyName' | 'email' | 'city' | 'drugLicenceNumber' | 'gstNumber'
  >,
  entries: LedgerEntry[],
  siteContent?: SiteContent
): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const summary = computeLedgerSummary(entries);
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const sc = siteContent || DEFAULT_SITE_CONTENT;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(21, 148, 71);
  doc.text(`${sc.companyName || 'EMD PHARMA'} — Emerald Medical Distributors`, 40, 48);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(sc.contactAddress || 'Bikaner, Rajasthan, India', 40, 64);
  doc.text(
    `WhatsApp: ${sc.whatsappNumber || '+91 7357204736'} | Call: ${sc.callNumber || '+91 8000540156'} | Email: ${sc.contactEmail}`,
    40,
    78
  );

  doc.setDrawColor(226, 232, 240);
  doc.line(40, 90, 555, 90);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(15, 31, 46);
  doc.text('Customer Account Ledger Statement', 40, 114);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`Account: ${customer.pharmacyName || customer.displayName}`, 40, 134);
  doc.text(`Email: ${customer.email}`, 40, 149);
  if (customer.drugLicenceNumber) {
    doc.text(`Drug Licence: ${customer.drugLicenceNumber}`, 40, 164);
  }
  doc.text(`Statement Generated: ${new Date().toLocaleDateString('en-IN')}`, 360, 134);

  let y = 192;
  doc.setFillColor(234, 247, 238);
  doc.rect(40, y - 14, 515, 24, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('Date', 46, y + 2);
  doc.text('Reference', 112, y + 2);
  doc.text('Description', 190, y + 2);
  doc.text('Type', 360, y + 2);
  doc.text('Amount (INR)', 422, y + 2);
  doc.text('Balance', 494, y + 2);

  y += 22;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);

  if (summary.rowsWithBalance.length === 0) {
    doc.text('No verified ledger entries recorded for this account.', 46, y);
    y += 20;
  } else {
    for (const row of summary.rowsWithBalance) {
      if (y > 760) {
        doc.addPage();
        y = 50;
      }
      doc.text(row.entryDate.slice(0, 10), 46, y);
      doc.text(row.referenceNo.slice(0, 14), 112, y);
      doc.text(row.description.slice(0, 32), 190, y);
      doc.text(row.entryType, 360, y);
      doc.text(formatCurrencyINR(row.amount), 422, y);
      doc.text(formatCurrencyINR(row.runningBalance), 494, y);
      y += 18;
    }
  }

  y += 14;
  doc.setDrawColor(203, 213, 225);
  doc.line(40, y, 555, y);
  y += 20;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(`Total Debits: ${formatCurrencyINR(summary.totalDebits)}`, 40, y);
  doc.text(`Total Credits: ${formatCurrencyINR(summary.totalCredits)}`, 210, y);
  doc.text(`Payments Received: ${formatCurrencyINR(summary.totalPayments)}`, 380, y);
  y += 20;
  doc.setTextColor(23, 105, 170);
  doc.text(`Outstanding Balance: ${formatCurrencyINR(summary.outstandingBalance)}`, 40, y);

  const safeName = (customer.pharmacyName || customer.displayName || 'customer')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');
  doc.save(`emd-pharma-ledger-${safeName}.pdf`);
}

export async function exportGstInvoicePdf(
  invoice: InvoiceRecord,
  customer?: Pick<
    UserProfile,
    'displayName' | 'pharmacyName' | 'email' | 'city' | 'address' | 'drugLicenceNumber' | 'gstNumber'
  > | null,
  siteContent?: SiteContent
): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const sc = siteContent || DEFAULT_SITE_CONTENT;

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(21, 148, 71);
  doc.text(`${sc.companyName || 'EMD PHARMA'}`, 40, 44);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 31, 46);
  doc.text(invoice.isCreditNote ? 'GST CREDIT NOTE' : 'GST TAX INVOICE', 430, 44);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text('Emerald Medical Distributors | Pharmaceutical Wholesale Distribution', 40, 60);
  doc.text(sc.contactAddress || 'Bikaner, Rajasthan, India', 40, 73);
  doc.text(
    `WhatsApp: ${sc.whatsappNumber || '+91 7357204736'} | Call: ${sc.callNumber || '+91 8000540156'} | Email: ${sc.contactEmail}`,
    40,
    86
  );
  if (sc.businessGstNumber || sc.businessDrugLicence) {
    doc.text(
      `GSTIN: ${sc.businessGstNumber || 'Configured in Admin'} | DL No: ${sc.businessDrugLicence || 'Configured in Admin'}`,
      40,
      99
    );
  }

  doc.setDrawColor(21, 148, 71);
  doc.setLineWidth(1.2);
  doc.line(40, 110, 555, 110);

  // Invoice & Customer Metadata
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 31, 46);
  doc.text('Billed To:', 40, 130);
  doc.text('Invoice Details:', 360, 130);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(customer?.pharmacyName || customer?.displayName || invoice.customerId, 40, 146);
  if (customer?.address || customer?.city) {
    doc.text(`${customer.address || ''} ${customer.city || ''}`.trim().slice(0, 55), 40, 160);
  }
  if (customer?.drugLicenceNumber) {
    doc.text(`DL No: ${customer.drugLicenceNumber}`, 40, 174);
  }
  if (customer?.gstNumber) {
    doc.text(`GSTIN: ${customer.gstNumber}`, 40, 188);
  }

  doc.text(`Invoice No: ${invoice.invoiceNumber}`, 360, 146);
  doc.text(`Invoice Date: ${invoice.invoiceDate}`, 360, 160);
  doc.text(`Payment Status: ${invoice.paymentStatus}`, 360, 174);
  doc.text(`Supply Type: ${invoice.isInterState ? 'Inter-State (IGST)' : 'Intra-State (CGST+SGST)'}`, 360, 188);

  // Line Items Table
  let y = 216;
  doc.setFillColor(234, 247, 238);
  doc.rect(40, y - 14, 515, 24, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(15, 31, 46);
  doc.text('Product', 45, y + 2);
  doc.text('HSN', 175, y + 2);
  doc.text('Batch/Exp', 218, y + 2);
  doc.text('Qty', 288, y + 2);
  doc.text('Rate', 318, y + 2);
  doc.text('Disc%', 366, y + 2);
  doc.text('Taxable', 402, y + 2);
  doc.text('GST%', 458, y + 2);
  doc.text('Total', 498, y + 2);

  y += 22;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);

  const lines = invoice.lineItems && invoice.lineItems.length > 0 ? invoice.lineItems : [];
  if (lines.length === 0) {
    doc.text(invoice.notes || `Wholesale Supply — Invoice ${invoice.invoiceNumber}`, 45, y);
    doc.text(formatCurrencyINR(invoice.totalAmount), 498, y);
    y += 18;
  } else {
    for (const item of lines) {
      if (y > 730) {
        doc.addPage();
        y = 50;
      }
      doc.text(item.productName.slice(0, 26), 45, y);
      doc.text((item.hsnCode || '3004').slice(0, 8), 175, y);
      doc.text(`${item.batchNumber || '-'}/${(item.expiryDate || '-').slice(0, 7)}`.slice(0, 14), 218, y);
      doc.text(String(item.quantity), 288, y);
      doc.text(item.unitRate.toFixed(2), 318, y);
      doc.text(`${item.discountPercent}%`, 366, y);
      doc.text(item.taxableValue.toFixed(2), 402, y);
      doc.text(`${item.gstPercent}%`, 458, y);
      doc.text(item.lineTotal.toFixed(2), 498, y);
      y += 17;
    }
  }

  // Totals
  y += 12;
  doc.setDrawColor(203, 213, 225);
  doc.line(40, y, 555, y);
  y += 18;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`Taxable Value: ${formatCurrencyINR(invoice.taxableAmount ?? invoice.totalAmount)}`, 340, y);
  y += 15;
  if (invoice.isInterState) {
    doc.text(`IGST: ${formatCurrencyINR(invoice.igstAmount ?? 0)}`, 340, y);
    y += 15;
  } else {
    doc.text(`CGST: ${formatCurrencyINR(invoice.cgstAmount ?? 0)}`, 340, y);
    y += 15;
    doc.text(`SGST: ${formatCurrencyINR(invoice.sgstAmount ?? 0)}`, 340, y);
    y += 15;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(21, 148, 71);
  doc.text(`Grand Total: ${formatCurrencyINR(invoice.totalAmount)}`, 340, y + 4);

  if (invoice.notes) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(`Notes: ${invoice.notes.slice(0, 100)}`, 40, y + 28);
  }

  const safeInv = invoice.invoiceNumber.replace(/[^a-zA-Z0-9_-]+/g, '-');
  doc.save(`emd-pharma-invoice-${safeInv}.pdf`);
}

export async function exportComplaintsReportPdf(
  complaints: Complaint[],
  siteContent?: SiteContent
): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const sc = siteContent || DEFAULT_SITE_CONTENT;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(21, 148, 71);
  doc.text(`${sc.companyName || 'EMD PHARMA'} — EMD CARE Support Report`, 40, 46);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Generated: ${new Date().toLocaleString('en-IN')} | Total Records: ${complaints.length}`,
    40,
    62
  );

  doc.setDrawColor(226, 232, 240);
  doc.line(40, 74, 555, 74);

  let y = 98;
  doc.setFillColor(234, 247, 238);
  doc.rect(40, y - 14, 515, 22, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(15, 31, 46);
  doc.text('Ticket ID', 44, y + 1);
  doc.text('Customer', 132, y + 1);
  doc.text('Category', 228, y + 1);
  doc.text('Priority', 350, y + 1);
  doc.text('Status', 402, y + 1);
  doc.text('Assigned / Rating', 466, y + 1);

  y += 20;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);

  if (complaints.length === 0) {
    doc.text('No complaints match the selected filter.', 44, y);
  } else {
    for (const c of complaints) {
      if (y > 760) {
        doc.addPage();
        y = 50;
      }
      doc.text(c.ticketId.slice(0, 18), 44, y);
      doc.text(c.customerName.slice(0, 18), 132, y);
      doc.text(c.category.slice(0, 24), 228, y);
      doc.text(c.priority || 'MEDIUM', 350, y);
      doc.text(c.status, 402, y);
      const staffOrRating = `${(c.assignedStaffName || c.assignedStaffEmail || 'Unassigned').slice(0, 12)}${c.rating ? ` (${c.rating}/5)` : ''}`;
      doc.text(staffOrRating, 466, y);
      y += 17;
    }
  }

  doc.save(`emd-care-complaints-report-${new Date().toISOString().slice(0, 10)}.pdf`);
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
