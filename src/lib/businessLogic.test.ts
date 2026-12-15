import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeInventoryBatches,
  BRAND_IMAGES,
  buildAnalyticsData,
  buildEmdCareAnalytics,
  buildStoreOrderWhatsAppMessage,
  calculateGstInvoiceTotals,
  canAccessCustomerDashboard,
  canStaffAccessModule,
  checkDeliveryAvailability,
  computeBusinessFinancials,
  computeComplaintSlaDeadlines,
  computeLedgerSummary,
  evaluateComplaintSla,
  exportProductsToCsv,
  generateEnquiryCode,
  isAuthorizedAdminEmail,
  isGuestStoreOrder,
  parseProductsCsv,
  resolveEffectiveProductPrice,
  resolveFirebaseUserIdentity,
  sanitizeCategorySlug,
  sanitizeExternalUrl,
  STAFF_ROLE_PRESETS,
  t,
  validateComplaintInput,
  validateComplaintStatusChange,
  validateConnectEnquiryInput,
} from './businessLogic';
import type {
  Complaint,
  InventoryBatch,
  LedgerEntry,
  Product,
  StaffAccount,
} from '../types/emd';

test('strict admin RBAC allows only emdpharmateam@gmail.com case-insensitively', () => {
  assert.equal(isAuthorizedAdminEmail('EMDPHARMATEAM@GMAIL.COM'), true);
  assert.equal(isAuthorizedAdminEmail('emdpharmateam@gmail.com'), true);
  assert.equal(isAuthorizedAdminEmail('  EmdPharmaTeam@Gmail.com '), true);
  assert.equal(isAuthorizedAdminEmail('customer@gmail.com'), false);
  assert.equal(isAuthorizedAdminEmail('emdpharmateam@gmail.com.evil.com'), false);
  assert.equal(isAuthorizedAdminEmail(null), false);
});

test('customer dashboard access unlocks strictly for APPROVED accounts', () => {
  assert.equal(canAccessCustomerDashboard('APPROVED'), true);
  assert.equal(canAccessCustomerDashboard('PENDING'), false);
  assert.equal(canAccessCustomerDashboard('REJECTED'), false);
  assert.equal(canAccessCustomerDashboard('BLOCKED'), false);
  assert.equal(canAccessCustomerDashboard(null), false);
});

test('delivery availability tracker strictly allows Bikaner and Nokha only', () => {
  const bknPin = checkDeliveryAvailability('334001');
  assert.equal(bknPin.available, true);
  assert.match(bknPin.zone || '', /Bikaner/i);

  const nokhaPin = checkDeliveryAvailability('334803');
  assert.equal(nokhaPin.available, true);
  assert.match(nokhaPin.zone || '', /Nokha/i);

  const hindiBkn = checkDeliveryAvailability('बीकानेर');
  assert.equal(hindiBkn.available, true);

  const hindiNokha = checkDeliveryAvailability('नोखा');
  assert.equal(hindiNokha.available, true);

  const jaipurPin = checkDeliveryAvailability('302001');
  assert.equal(jaipurPin.available, false);

  const delhiCity = checkDeliveryAvailability('New Delhi');
  assert.equal(delhiCity.available, false);
});

test('dynamic pricing applies customer special rates and clamps discounts to admin cap', () => {
  const prod = {
    mrp: 100,
    purchasePrice: 65,
    wholesalePrice: 75,
    discountPercent: 10,
    gstPercent: 12,
  };

  const standard = resolveEffectiveProductPrice(prod, null, 25);
  assert.equal(standard.effectiveUnitPrice, 67.5);
  assert.equal(standard.taxPerUnit, 8.1);
  assert.equal(standard.finalUnitPrice, 75.6);
  assert.equal(standard.isSpecialCustomerRate, false);

  // Clamp discount exceeding admin limit (20% max)
  const capped = resolveEffectiveProductPrice({ ...prod, discountPercent: 40 }, null, 20);
  assert.equal(capped.appliedDiscountPercent, 20);
  assert.equal(capped.effectiveUnitPrice, 60);

  // Customer-specific special price overrides wholesale rate cleanly
  const special = resolveEffectiveProductPrice(prod, { specialPrice: 70 }, 25);
  assert.equal(special.isSpecialCustomerRate, true);
  assert.equal(special.effectiveUnitPrice, 70);
  assert.equal(special.taxPerUnit, 8.4);
  assert.equal(special.finalUnitPrice, 78.4);
});

test('GST invoice calculation splits CGST+SGST intra-state and IGST inter-state accurately', () => {
  const intra = calculateGstInvoiceTotals(
    [
      {
        productName: 'Paracetamol 500mg',
        hsnCode: '3004',
        batchNumber: 'B-101',
        expiryDate: '2028-05-01',
        quantity: 10,
        mrp: 100,
        unitRate: 80,
        discountPercent: 10,
        gstPercent: 12,
      },
    ],
    false
  );
  assert.equal(intra.taxableAmount, 720);
  assert.equal(intra.cgstAmount, 43.2);
  assert.equal(intra.sgstAmount, 43.2);
  assert.equal(intra.igstAmount, 0);
  assert.equal(intra.grandTotal, 806.4);

  const inter = calculateGstInvoiceTotals(
    [
      {
        productName: 'Paracetamol 500mg',
        hsnCode: '3004',
        batchNumber: 'B-101',
        expiryDate: '2028-05-01',
        quantity: 10,
        mrp: 100,
        unitRate: 80,
        discountPercent: 10,
        gstPercent: 12,
      },
    ],
    true
  );
  assert.equal(inter.cgstAmount, 0);
  assert.equal(inter.sgstAmount, 0);
  assert.equal(inter.igstAmount, 86.4);
  assert.equal(inter.grandTotal, 806.4);
});

test('batch inventory analysis detects low stock, near expiry, expired batches, and stock valuation', () => {
  const nowMs = new Date('2026-12-15T00:00:00Z').getTime();
  const batches: InventoryBatch[] = [
    {
      id: 'b1',
      productId: 'p1',
      productName: 'Drug A',
      sku: 'SKU-A',
      batchNumber: 'BATCH-1',
      expiryDate: '2026-11-01', // expired
      quantity: 10, // low stock
      damagedQty: 2,
      returnedQty: 1,
      purchaseRate: 50,
      mrp: 90,
      supplierName: 'Sup1',
      warehouseLocation: 'Rack A',
      notes: '',
    },
    {
      id: 'b2',
      productId: 'p1',
      productName: 'Drug A',
      sku: 'SKU-A',
      batchNumber: 'BATCH-2',
      expiryDate: '2027-02-01', // near expiry (< 90d)
      quantity: 100,
      damagedQty: 0,
      returnedQty: 0,
      purchaseRate: 55,
      mrp: 95,
      supplierName: 'Sup1',
      warehouseLocation: 'Rack A',
      notes: '',
    },
  ];
  const analysis = analyzeInventoryBatches(batches, 20, 90, nowMs);
  assert.equal(analysis.expiredBatches.length, 1);
  assert.equal(analysis.nearExpiryBatches.length, 1);
  assert.equal(analysis.lowStockBatches.length, 1);
  assert.equal(analysis.totalStockUnits, 110);
  assert.equal(analysis.totalStockValuation, 6000);
});

test('real net profit deducts returns, COGS, and expenses instead of showing revenue as profit', () => {
  const nowMs = new Date('2026-12-15T10:00:00Z').getTime();
  const fin = computeBusinessFinancials({
    invoices: [
      {
        id: 'i1',
        customerId: 'c1',
        invoiceNumber: 'INV-1',
        invoiceDate: '2026-12-15',
        totalAmount: 10000,
        paymentStatus: 'PAID',
        pdfUrl: '',
        pdfFileName: '',
        notes: '',
        uploadedBy: 'emdpharmateam@gmail.com',
      },
      {
        id: 'cn1',
        customerId: 'c1',
        invoiceNumber: 'CN-1',
        invoiceDate: '2026-12-15',
        totalAmount: 1000,
        isCreditNote: true,
        paymentStatus: 'PAID',
        pdfUrl: '',
        pdfFileName: '',
        notes: '',
        uploadedBy: 'emdpharmateam@gmail.com',
      },
    ],
    orders: [],
    purchases: [
      {
        id: 'pur1',
        supplierId: 's1',
        supplierName: 'Supplier X',
        billNumber: 'PB-1',
        billDate: '2026-12-10',
        productId: 'p1',
        productName: 'Prod',
        batchNumber: 'B1',
        expiryDate: '2028-01-01',
        quantity: 100,
        purchaseRate: 60,
        gstPercent: 12,
        totalAmount: 6000,
        paymentStatus: 'PAID',
        notes: '',
      },
    ],
    expenses: [
      {
        id: 'e1',
        expenseDate: '2026-12-12',
        category: 'Bikaner–Nokha Delivery & Fuel',
        description: 'Van fuel',
        amount: 1200,
        paymentMode: 'UPI',
        referenceNo: 'REF1',
        recordedBy: 'emdpharmateam@gmail.com',
      },
    ],
    returns: [],
    nowMs,
  });

  assert.equal(fin.totalGrossSales, 10000);
  assert.equal(fin.totalReturnsAndCreditNotes, 1000);
  assert.equal(fin.netSales, 9000);
  assert.equal(fin.estimatedCogs, 6000);
  assert.equal(fin.totalExpenses, 1200);
  assert.equal(fin.actualNetProfit, 1800);
});

test('EMD CARE SLA engine calculates deadlines, detects overdue/urgent tickets, enforces rejection reason, and builds analytics', () => {
  const createdMs = new Date('2026-12-10T10:00:00Z').getTime();
  const deadlines = computeComplaintSlaDeadlines(
    'URGENT',
    {
      responseHours: 4,
      resolutionHoursUrgent: 12,
      resolutionHoursHigh: 24,
      resolutionHoursMedium: 48,
      resolutionHoursLow: 72,
    },
    createdMs
  );
  assert.equal(deadlines.responseDueAt, '2026-12-10T14:00:00.000Z');
  assert.equal(deadlines.resolutionDueAt, '2026-12-10T22:00:00.000Z');

  // Check overdue after 15 hours
  const overdueEval = evaluateComplaintSla(
    {
      status: 'IN_PROGRESS',
      priority: 'URGENT',
      responseDueAt: deadlines.responseDueAt,
      resolutionDueAt: deadlines.resolutionDueAt,
      firstResponseAt: null,
    },
    createdMs + 15 * 3600 * 1000
  );
  assert.equal(overdueEval.isOverdue, true);
  assert.equal(overdueEval.isResponseOverdue, true);
  assert.equal(overdueEval.isUrgentOpen, true);

  // Rejecting without explanation must fail
  assert.equal(validateComplaintStatusChange('REJECTED', '').valid, false);
  assert.equal(validateComplaintStatusChange('REJECTED', 'Duplicate of ticket EMD-CARE-1').valid, true);

  const sampleComplaints: Complaint[] = [
    {
      id: 'c1',
      ticketId: 'EMD-CARE-261210-AAAA',
      customerId: 'u1',
      customerName: 'Asha Medicos',
      email: 'asha@example.com',
      phone: '9876543210',
      category: 'Damaged Product Complaint',
      priority: 'URGENT',
      subject: 'Broken syrup bottles',
      description: '2 bottles damaged in transit.',
      attachmentName: '',
      attachmentUrl: '',
      status: 'IN_PROGRESS',
      internalNotes: '',
      assignedStaffEmail: 'support@emd.com',
      assignedStaffName: 'Ravi',
      responseDueAt: deadlines.responseDueAt,
      resolutionDueAt: deadlines.resolutionDueAt,
      isEscalated: true,
    },
    {
      id: 'c2',
      ticketId: 'EMD-CARE-261210-BBBB',
      customerId: 'u2',
      customerName: 'Nokha Pharmacy',
      email: 'nokha@example.com',
      phone: '9876543211',
      category: 'Invoice and GST Complaint',
      priority: 'MEDIUM',
      subject: 'GSTIN update',
      description: 'Update GST number on bill.',
      attachmentName: '',
      attachmentUrl: '',
      status: 'RESOLVED',
      internalNotes: '',
      assignedStaffEmail: 'support@emd.com',
      assignedStaffName: 'Ravi',
      rating: 5,
      feedbackComment: 'Fast resolution',
    },
  ];

  const careStats = buildEmdCareAnalytics(sampleComplaints, createdMs + 15 * 3600 * 1000);
  assert.equal(careStats.totalComplaints, 2);
  assert.equal(careStats.openCount, 1);
  assert.equal(careStats.urgentOpenCount, 1);
  assert.equal(careStats.overdueCount, 1);
  assert.equal(careStats.resolvedCount, 1);
  assert.equal(careStats.averageRating, 5);
  assert.equal(careStats.staffPerformance[0].assigned, 2);
  assert.equal(careStats.staffPerformance[0].resolved, 1);
  assert.equal(careStats.staffPerformance[0].overdue, 1);
});

test('staff RBAC blocks staff management for non-super-admins and enforces module scoping', () => {
  const supportStaff: StaffAccount = {
    id: 'support_emd_com',
    email: 'support@emd.com',
    displayName: 'Support Agent',
    role: 'SUPPORT_STAFF',
    allowedModules: STAFF_ROLE_PRESETS.SUPPORT_STAFF,
    isActive: true,
    createdBy: 'emdpharmateam@gmail.com',
  };
  assert.equal(canStaffAccessModule(supportStaff, false, 'complaints'), true);
  assert.equal(canStaffAccessModule(supportStaff, false, 'pricing'), false);
  assert.equal(canStaffAccessModule(supportStaff, false, 'staff'), false);
  assert.equal(canStaffAccessModule(null, true, 'staff'), true);
});

test('ledger balance calculates exact debits, credits, payments, and running balance', () => {
  const entries: LedgerEntry[] = [
    {
      id: '1',
      customerId: 'u1',
      entryDate: '2026-10-01',
      referenceNo: 'INV-101',
      description: 'Wholesale Invoice #101',
      entryType: 'DEBIT',
      amount: 12500.5,
      correctionNote: '',
      createdBy: 'emdpharmateam@gmail.com',
      createdAt: '2026-10-01T10:00:00Z',
    },
    {
      id: '2',
      customerId: 'u1',
      entryDate: '2026-10-05',
      referenceNo: 'PAY-201',
      description: 'NEFT Payment Received',
      entryType: 'PAYMENT',
      amount: 8000,
      correctionNote: '',
      createdBy: 'emdpharmateam@gmail.com',
      createdAt: '2026-10-05T10:00:00Z',
    },
    {
      id: '3',
      customerId: 'u1',
      entryDate: '2026-10-08',
      referenceNo: 'CN-05',
      description: 'Expiry Return Credit Note',
      entryType: 'CREDIT',
      amount: 500.5,
      correctionNote: '',
      createdBy: 'emdpharmateam@gmail.com',
      createdAt: '2026-10-08T10:00:00Z',
    },
  ];

  const summary = computeLedgerSummary(entries);
  assert.equal(summary.totalDebits, 12500.5);
  assert.equal(summary.totalPayments, 8000);
  assert.equal(summary.totalCredits, 500.5);
  assert.equal(summary.outstandingBalance, 4000);
  assert.equal(summary.rowsWithBalance[0].runningBalance, 12500.5);
  assert.equal(summary.rowsWithBalance[1].runningBalance, 4500.5);
  assert.equal(summary.rowsWithBalance[2].runningBalance, 4000);
});

test('empty ledger never fabricates balances', () => {
  const summary = computeLedgerSummary([]);
  assert.equal(summary.totalDebits, 0);
  assert.equal(summary.totalCredits, 0);
  assert.equal(summary.totalPayments, 0);
  assert.equal(summary.outstandingBalance, 0);
  assert.equal(summary.rowsWithBalance.length, 0);
});

test('CSV import and export round-trip handles quoted commas and pricing fields safely', () => {
  const sample: Product[] = [
    {
      id: 'p1',
      sku: 'EMD-001',
      barcode: '8901234567890',
      hsnCode: '3004',
      name: 'Paracetamol 500mg, IP',
      brand: 'EMD Care',
      manufacturer: 'Verified Labs Ltd',
      composition: 'Paracetamol 500mg',
      categoryId: 'tablets',
      categoryName: 'Tablets & Capsules',
      packSize: '10x10 Strips',
      mrp: 100,
      purchasePrice: 65,
      wholesalePrice: 75,
      discountPercent: 10,
      gstPercent: 12,
      minOrderQty: 5,
      stockQty: 200,
      availabilityStatus: 'AVAILABLE',
      batchDetails: 'B-2026-01',
      expiryDate: '2028-10-01',
      description: 'Standard wholesale pack, moisture-sealed',
      imageUrl: '',
      isPublished: true,
    },
  ];

  const csv = exportProductsToCsv(sample);
  const parsed = parseProductsCsv(csv);
  assert.equal(parsed.errors.length, 0);
  assert.equal(parsed.rows.length, 1);
  assert.equal(parsed.rows[0].name, 'Paracetamol 500mg, IP');
  assert.equal(parsed.rows[0].sku, 'EMD-001');
  assert.equal(parsed.rows[0].wholesalePrice, 75);
  assert.equal(parsed.rows[0].mrp, 100);
  assert.equal(parsed.rows[0].availabilityStatus, 'AVAILABLE');
});

test('URL sanitizer blocks javascript and data schemes', () => {
  assert.equal(sanitizeExternalUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeExternalUrl('data:text/html,<script>alert(1)</script>'), '');
  assert.equal(sanitizeExternalUrl('https://example.com/invoice.pdf'), 'https://example.com/invoice.pdf');
  assert.equal(sanitizeExternalUrl('/src/assets/images/test.jpg'), '/src/assets/images/test.jpg');
});

test('Connect EMD and Complaint validators reject empty/invalid input', () => {
  const badConnect = validateConnectEnquiryInput({
    pharmacyName: '',
    ownerName: 'A',
    mobile: '123',
    email: 'invalid-email',
    city: '',
    fullAddress: 'abc',
    drugLicenceNumber: '',
    gstNumber: '',
    businessType: '',
    message: '',
  });
  assert.equal(badConnect.valid, false);
  assert.ok(badConnect.errors.pharmacyName);
  assert.ok(badConnect.errors.drugLicenceNumber);
  assert.ok(badConnect.errors.email);

  const badComplaint = validateComplaintInput({
    customerName: 'X',
    email: 'bad',
    phone: '11',
    category: 'Unknown',
    subject: 'Hi',
    description: 'No',
  });
  assert.equal(badComplaint.valid, false);
  assert.ok(badComplaint.errors.category);
  assert.ok(badComplaint.errors.description);
});

test('analytics builds real database-only aggregations without fake data', () => {
  const analytics = buildAnalyticsData(
    {
      users: [
        {
          uid: 'u1',
          displayName: 'Bikaner Medicos',
          email: 'shop@example.com',
          photoURL: '',
          role: 'customer',
          status: 'APPROVED',
          pharmacyName: 'Bikaner Medicos',
          ownerName: 'Ramesh',
          phone: '9876543210',
          city: 'Bikaner',
          address: 'Station Road',
          drugLicenceNumber: 'RJ-BKN-20B-1001',
          gstNumber: '',
          businessType: 'Retail Pharmacy',
          deletionRequested: false,
          adminNote: '',
          createdAt: '2026-11-10T10:00:00Z',
        },
      ],
      orderEnquiries: [
        {
          id: 'o1',
          enquiryCode: 'EMD-ORD-261110-ABCD',
          customerId: 'u1',
          customerName: 'Ramesh',
          pharmacyName: 'Bikaner Medicos',
          customerEmail: 'shop@example.com',
          items: [
            {
              productId: 'p1',
              productName: 'Amoxicillin 500mg',
              brand: 'BrandA',
              sku: 'SKU-1',
              packSize: '10x10',
              quantity: 25,
            },
          ],
          notes: '',
          quotationInfo: '',
          status: 'QUOTED',
          createdAt: '2026-11-12T10:00:00Z',
        },
      ],
      connectEnquiries: [],
      complaints: [],
    },
    null
  );

  assert.equal(analytics.monthlyActivity.length, 1);
  assert.equal(analytics.monthlyActivity[0].registrations, 1);
  assert.equal(analytics.monthlyActivity[0].approved, 1);
  assert.equal(analytics.monthlyActivity[0].enquiries, 1);
  assert.equal(analytics.topEnquiredProducts[0].sku, 'SKU-1');
  assert.equal(analytics.topEnquiredProducts[0].totalQuantity, 25);
});

test('optional 15% special customer discount never stacks with product discount and respects special price override', () => {
  const prod = {
    mrp: 200,
    purchasePrice: 90,
    wholesalePrice: 100,
    discountPercent: 10,
    gstPercent: 12,
  };

  // Non-stacking: product 10% + special customer 15% -> applies single highest 15% (NOT 25%)
  const withSpecialCust = resolveEffectiveProductPrice(prod, null, 25, 15);
  assert.equal(withSpecialCust.appliedDiscountPercent, 15);
  assert.equal(withSpecialCust.effectiveUnitPrice, 85);
  assert.equal(withSpecialCust.isSpecialCustomerRate, true);

  // Disabled by default (0%) keeps standard product discount 10%
  const defaultNoSpecial = resolveEffectiveProductPrice(prod, null, 25, 0);
  assert.equal(defaultNoSpecial.appliedDiscountPercent, 10);
  assert.equal(defaultNoSpecial.effectiveUnitPrice, 90);
  assert.equal(defaultNoSpecial.isSpecialCustomerRate, false);

  // Product-specific negotiated price always wins over percentage discounts
  const customPrice = resolveEffectiveProductPrice(prod, { specialPrice: 82 }, 25, 15);
  assert.equal(customPrice.effectiveUnitPrice, 82);
  assert.equal(customPrice.appliedDiscountPercent, 0);
  assert.equal(customPrice.isSpecialCustomerRate, true);
});

test('EMD STORE order code, WhatsApp summary, Support labels, and EMD PHARMA support image are properly configured', () => {
  const code = generateEnquiryCode(new Date('2026-12-15T10:00:00Z'), 'EMD-STR');
  assert.match(code, /^EMD-STR-261215-[A-Z0-9]{4}$/);

  const msg = buildStoreOrderWhatsAppMessage({
    orderCode: code,
    customerName: 'Ramesh Sharma',
    pharmacyName: 'Shree Ganesh Medical',
    phone: '9876543210',
    deliveryCity: 'Bikaner, Rajasthan',
    deliveryPincode: '334001',
    totalAmount: 1120,
    itemCount: 2,
    itemsSummary: 'Paracetamol 650 × 10',
  });
  assert.match(msg, /EMD STORE/);
  assert.match(msg, new RegExp(code));
  assert.match(msg, /Shree Ganesh Medical/);
  assert.match(msg, /1120\.00/);

  assert.equal(t('en', 'navHelp'), 'Support');
  assert.equal(t('en', 'navStore'), 'EMD STORE');
  assert.match(BRAND_IMAGES.support, /support_emd_pharma_desk/);
  assert.doesNotMatch(BRAND_IMAGES.support, /support_b2b_partnership/);
});

test('resolveFirebaseUserIdentity resolves Google email from providerData, token identities, or additional profile when top-level user.email is null', () => {
  // Case 1: Multiple-accounts-per-email mode where user.email is null & emailVerified is false, but Google providerData has email
  const fromProvider = resolveFirebaseUserIdentity({
    email: null,
    emailVerified: false,
    providerData: [{ providerId: 'google.com', email: 'EMDPHARMATEAM@GMAIL.COM' }],
  });
  assert.equal(fromProvider.email, 'EMDPHARMATEAM@GMAIL.COM');
  assert.equal(fromProvider.emailVerified, true);
  assert.equal(isAuthorizedAdminEmail(fromProvider.email), true);

  // Case 2: Email only present inside ID token firebase.identities.email
  const fromTokenIdentities = resolveFirebaseUserIdentity(
    { email: null, emailVerified: false, providerData: [] },
    {
      firebase: {
        sign_in_provider: 'google.com',
        identities: { email: ['emdpharmateam@gmail.com'] },
      },
    }
  );
  assert.equal(fromTokenIdentities.email, 'emdpharmateam@gmail.com');
  assert.equal(fromTokenIdentities.emailVerified, true);
  assert.equal(isAuthorizedAdminEmail(fromTokenIdentities.email), true);

  // Case 3: Unverified email/password user must remain emailVerified: false
  const unverifiedPasswordUser = resolveFirebaseUserIdentity(
    {
      email: 'customer@pharmacy.com',
      emailVerified: false,
      providerData: [{ providerId: 'password', email: 'customer@pharmacy.com' }],
    },
    { email: 'customer@pharmacy.com', email_verified: false, firebase: { sign_in_provider: 'password' } }
  );
  assert.equal(unverifiedPasswordUser.email, 'customer@pharmacy.com');
  assert.equal(unverifiedPasswordUser.emailVerified, false);
});

test('sanitizeCategorySlug always produces Firestore-valid ^[a-z0-9-]+$ slugs for English, Hindi, and symbol names', () => {
  const firestoreSlugRegex = /^[a-z0-9-]+$/;
  assert.equal(sanitizeCategorySlug('Tablets & Capsules'), 'tablets-capsules');
  assert.match(sanitizeCategorySlug('Tablets & Capsules'), firestoreSlugRegex);

  // Hindi/Devanagari category name must never contain underscores or empty string
  const hindiSlug = sanitizeCategorySlug('टेबलेट्स और कैप्सूल');
  assert.ok(hindiSlug.length >= 1);
  assert.match(hindiSlug, firestoreSlugRegex);
  assert.equal(hindiSlug.includes('_'), false);

  // Symbol-only name must produce valid fallback slug
  const symSlug = sanitizeCategorySlug('*** ###');
  assert.match(symSlug, firestoreSlugRegex);
});

test('isGuestStoreOrder identifies guest EMD STORE orders vs registered customer accounts', () => {
  assert.equal(isGuestStoreOrder('EMD_STORE_GUEST'), true);
  assert.equal(isGuestStoreOrder(''), true);
  assert.equal(isGuestStoreOrder(null), true);
  assert.equal(isGuestStoreOrder('uid_abc12345'), false);
});



