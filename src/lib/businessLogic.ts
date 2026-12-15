import type {
  AdminModule,
  AvailabilityStatus,
  Complaint,
  ComplaintCategory,
  ComplaintPriority,
  ComplaintStatus,
  ConnectEnquiry,
  CustomerSpecialPrice,
  CustomerStatus,
  ExpenseRecord,
  HomepageSectionId,
  InventoryBatch,
  InvoiceLineItem,
  InvoiceRecord,
  LanguageCode,
  LedgerEntry,
  OrderEnquiry,
  Product,
  PurchaseRecord,
  ReturnRequestRecord,
  SiteContent,
  StaffAccount,
  StaffRole,
  UserProfile,
} from '../types/emd';

export const AUTHORIZED_ADMIN_EMAIL = 'emdpharmateam@gmail.com';
export const SUPPORT_EMAIL = 'EMDPHARMATEAM@GMAIL.COM';
export const SUPPORT_PHONE = '8000540156';
export const SUPPORT_CALL = '+91 8000540156';
export const SUPPORT_WHATSAPP = '+91 7357204736';
export const SUPPORT_WHATSAPP_E164 = '917357204736';
export const DEFAULT_LOGO_URL =
  '/assets/aistudio/Black_and_White_Minimalist_Monogram_Personal_Logo_9f32dc78.png';

export const BRAND_IMAGES = {
  hero: '/src/assets/images/hero_pharma_distribution_1797325506969.jpg',
  about: '/src/assets/images/about_warehouse_logistics_1797325510636.jpg',
  products: '/src/assets/images/category_pharmaceuticals_1797325501459.jpg',
  support: '/src/assets/images/support_emd_pharma_desk_1797337601219.jpg',
} as const;

export const DEFAULT_DELIVERY_CITIES = ['Bikaner', 'Nokha'];
export const DEFAULT_DELIVERY_PINCODES = [
  '334001',
  '334002',
  '334003',
  '334004',
  '334005',
  '334006',
  '334022',
  '334023',
  '334201',
  '334202',
  '334401',
  '334403',
  '334801',
  '334802',
  '334803',
  '334804',
];

export const DEFAULT_SECTION_ORDER: HomepageSectionId[] = [
  'hero',
  'delivery',
  'about',
  'services',
  'categories',
  'why-choose',
  'support',
];

export const DEFAULT_SITE_CONTENT: SiteContent = {
  companyName: 'EMD PHARMA',
  websiteTitle: 'EMD PHARMA | Emerald Medical Distributors — Bikaner & Nokha',
  logoUrl: DEFAULT_LOGO_URL,
  faviconUrl: DEFAULT_LOGO_URL,
  primaryColor: '#159447',
  secondaryColor: '#1769AA',
  fontStyle: 'jakarta',
  bannerImageUrl: BRAND_IMAGES.hero,
  heroHeading: 'Your Trusted Pharmaceutical Distribution Partner',
  heroSubheading: 'Emerald Medical Distributors • Bikaner & Nokha B2B Supply',
  heroDescription:
    'Connecting licensed pharmacies in Bikaner and Nokha with dependable wholesale pharmaceutical distribution, transparent GST billing, and dedicated customer support.',
  aboutTitle: 'About Emerald Medical Distributors',
  aboutBody:
    'EMD PHARMA (Emerald Medical Distributors) operates from Bikaner, Rajasthan, India as a dedicated pharmaceutical wholesale distribution partner. We serve licensed retail pharmacies, hospital pharmacies, and authorized healthcare establishments across Bikaner and Nokha with structured wholesale ordering through EMD STORE, transparent GST invoicing, batch-verified stock management, and responsive customer support.',
  contactPhone: '8000540156',
  callNumber: '+91 8000540156',
  whatsappNumber: '+91 7357204736',
  contactEmail: 'EMDPHARMATEAM@GMAIL.COM',
  contactAddress: 'Bikaner, Rajasthan, India (Wholesale Delivery: Bikaner & Nokha)',
  supportHours: 'Monday to Saturday, 9:30 AM – 7:00 PM IST',
  footerNotice:
    'Wholesale distribution strictly for licensed pharmacies, medical stores, and authorized healthcare institutions in Bikaner & Nokha. Supply is subject to drug licence verification and applicable regulatory compliance.',
  socialInstagram: '',
  socialFacebook: '',
  sectionOrder: [...DEFAULT_SECTION_ORDER],
  hiddenSections: [],
  termsBody:
    'Wholesale trade accounts with EMD PHARMA require a valid Drug Licence (Form 20/21/20B/21B as applicable) and KYC verification. Confirmed order prices are locked at the time of invoice confirmation and are not retroactively modified by later catalogue updates. Delivery is currently fulfilled strictly within Bikaner and Nokha service zones.',
  privacyBody:
    'EMD PHARMA collects pharmacy registration data, drug licence details, GST numbers, order enquiries, and customer support records strictly for wholesale compliance, billing, and customer service. Customer account records and complaint threads are isolated per authenticated account.',
  returnPolicyBody:
    'Damaged, wrong-product, or near-expiry wholesale return requests must be submitted through the Customer Portal or Support Desk with batch details and invoice proof. Approved returns are settled strictly via verified GST Credit Notes in your customer ledger.',
  seoTitle: 'EMD PHARMA | EMD STORE — Pharmaceutical Wholesale Distribution in Bikaner & Nokha',
  seoDescription:
    'Emerald Medical Distributors (EMD PHARMA) & EMD STORE — B2B pharmaceutical wholesale distribution, online wholesale ordering, GST billing, and customer support in Bikaner and Nokha, Rajasthan.',
  maxDiscountPercent: 25,
  lowStockThreshold: 20,
  nearExpiryDays: 90,
  deliveryCities: [...DEFAULT_DELIVERY_CITIES],
  deliveryPincodes: [...DEFAULT_DELIVERY_PINCODES],
  businessDrugLicence: '',
  businessGstNumber: '',
  whatsappTemplateApproval:
    'Namaste {{name}}, aapka EMD PHARMA wholesale account ({{pharmacy}}) approve ho gaya hai. Ab aap B2B portal par login kar ke order aur GST invoices dekh sakte hain.',
  whatsappTemplateOrder:
    'EMD PHARMA Update: Aapka order {{code}} status ab {{status}} hai. Total: {{amount}}. Sahayata ke liye +91 7357204736 par sampark karein.',
  whatsappTemplateDispatch:
    'EMD PHARMA Dispatch: Aapka wholesale order {{code}} dispatch ho chuka hai ({{zone}}). Delivery updates ke liye portal check karein.',
  whatsappTemplatePayment:
    'EMD PHARMA Reminder: {{pharmacy}} ka current outstanding balance {{amount}} hai. Kripya invoice reference ke saath payment confirm karein.',
  slaResponseHours: 4,
  slaResolutionHoursUrgent: 12,
  slaResolutionHoursHigh: 24,
  slaResolutionHoursMedium: 48,
  slaResolutionHoursLow: 72,
};

export const EMD_CARE_CATEGORIES: ComplaintCategory[] = [
  'Order Related Complaint',
  'Payment Related Complaint',
  'Wrong Product Complaint',
  'Damaged Product Complaint',
  'Batch and Expiry Complaint',
  'Delivery Complaint',
  'Invoice and GST Complaint',
  'Login and Account Support',
  'General Enquiry',
];

export const ALL_ALLOWED_COMPLAINT_CATEGORIES: ComplaintCategory[] = [
  ...EMD_CARE_CATEGORIES,
  'Product Problem',
  'Website Problem',
  'Login Problem',
  'Order Enquiry Problem',
  'Other Support',
];

export const COMPLAINT_CATEGORIES: ComplaintCategory[] = EMD_CARE_CATEGORIES;

export const COMPLAINT_PRIORITIES: ComplaintPriority[] = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];

export const COMPLAINT_STATUS_FLOW: ComplaintStatus[] = [
  'NEW',
  'PENDING',
  'UNDER_REVIEW',
  'IN_PROGRESS',
  'RESOLVED',
  'CLOSED',
];

export const ALL_COMPLAINT_STATUSES: ComplaintStatus[] = [
  ...COMPLAINT_STATUS_FLOW,
  'REJECTED',
];

export const ORDER_STATUS_PIPELINE = [
  'NEW',
  'REVIEWING',
  'QUOTED',
  'APPROVED',
  'PROCESSING',
  'PACKED',
  'DISPATCHED',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
] as const;

export const BUSINESS_TYPES = [
  'Retail Pharmacy',
  'Hospital Pharmacy',
  'Medical Store',
  'Clinic / Nursing Home',
  'Sub-Distributor / Wholesaler',
];

export const EXPENSE_CATEGORIES = [
  'Warehouse Rent & Utilities',
  'Cold-Chain & Electricity',
  'Bikaner–Nokha Delivery & Fuel',
  'Staff Salaries',
  'Packaging & Dispatch Supplies',
  'Software & Compliance',
  'Other Operating Expense',
];

export const STAFF_ROLE_PRESETS: Record<StaffRole, AdminModule[]> = {
  SUPER_ADMIN: [
    'overview',
    'customers',
    'approvals',
    'products',
    'pricing',
    'categories',
    'import-export',
    'inventory',
    'suppliers',
    'expenses',
    'connect-enquiries',
    'order-enquiries',
    'returns',
    'complaints',
    'ledger',
    'invoices',
    'notifications',
    'cms',
    'policies',
    'analytics',
    'staff',
    'logs',
    'settings',
  ],
  OWNER: [
    'overview',
    'customers',
    'approvals',
    'products',
    'pricing',
    'categories',
    'import-export',
    'inventory',
    'suppliers',
    'expenses',
    'connect-enquiries',
    'order-enquiries',
    'returns',
    'complaints',
    'ledger',
    'invoices',
    'notifications',
    'cms',
    'analytics',
    'logs',
    'settings',
  ],
  MANAGER: [
    'overview',
    'customers',
    'approvals',
    'products',
    'pricing',
    'categories',
    'inventory',
    'suppliers',
    'connect-enquiries',
    'order-enquiries',
    'returns',
    'complaints',
    'ledger',
    'invoices',
    'notifications',
    'analytics',
  ],
  SALES_STAFF: [
    'overview',
    'customers',
    'products',
    'connect-enquiries',
    'order-enquiries',
    'returns',
  ],
  INVENTORY_MANAGER: ['overview', 'products', 'categories', 'import-export', 'inventory', 'suppliers'],
  BILLING_STAFF: ['overview', 'order-enquiries', 'ledger', 'invoices', 'expenses', 'returns'],
  DELIVERY_STAFF: ['overview', 'order-enquiries', 'complaints'],
  SUPPORT_STAFF: ['overview', 'complaints', 'connect-enquiries', 'notifications'],
};

// ---------------------------------------------------------------------------
// Bilingual Dictionary (English + Hindi)
// ---------------------------------------------------------------------------
const UI_DICTIONARY: Record<LanguageCode, Record<string, string>> = {
  en: {
    navHome: 'Home',
    navStore: 'EMD STORE',
    navAbout: 'About Us',
    navProducts: 'Products',
    navConnect: 'Connect EMD',
    navHelp: 'Support',
    exploreProducts: 'Explore Products',
    openStore: 'Open EMD STORE',
    connectWithEmd: 'Connect with EMD',
    customerLogin: 'Customer Login',
    adminLogin: 'Admin Login',
    deliveryBadge: 'Bikaner & Nokha Delivery Availability Tracker',
    deliveryTitle: 'Check Wholesale Delivery Availability',
    deliverySubtitle:
      'EMD PHARMA currently fulfills B2B wholesale medicine deliveries exclusively in Bikaner and Nokha, Rajasthan.',
    deliveryPlaceholder: 'Enter PIN code (e.g. 334001, 334803) or city (Bikaner / Nokha)',
    checkDeliveryBtn: 'Check Availability',
    whatsappLabel: 'WhatsApp Support',
    callLabel: 'Call Desk',
    onlyBikanerNokhaNote: 'Active Delivery Zones: Bikaner & Nokha Only',
  },
  hi: {
    navHome: 'होम',
    navStore: 'EMD स्टोर',
    navAbout: 'हमारे बारे में',
    navProducts: 'उत्पाद सूची',
    navConnect: 'पार्टनर बनें',
    navHelp: 'सहायता',
    exploreProducts: 'उत्पाद देखें',
    openStore: 'EMD स्टोर खोलें',
    connectWithEmd: 'EMD से जुड़ें',
    customerLogin: 'कस्टमर लॉगिन',
    adminLogin: 'एडमिन लॉगिन',
    deliveryBadge: 'बीकानेर एवं नोखा डिलीवरी उपलब्धता ट्रैकर',
    deliveryTitle: 'होलसेल डिलीवरी उपलब्धता जांचें',
    deliverySubtitle:
      'EMD PHARMA वर्तमान में केवल बीकानेर और नोखा (राजस्थान) में लाइसेंस प्राप्त मेडिकल स्टोर व फार्मेसी को होलसेल डिलीवरी प्रदान करता है।',
    deliveryPlaceholder: 'पिन कोड (जैसे 334001, 334803) या शहर (Bikaner / Nokha) दर्ज करें',
    checkDeliveryBtn: 'उपलब्धता जांचें',
    whatsappLabel: 'व्हाट्सएप सहायता',
    callLabel: 'कॉल हेल्पडेस्क',
    onlyBikanerNokhaNote: 'सक्रिय डिलीवरी क्षेत्र: केवल बीकानेर और नोखा',
  },
};

export function t(lang: LanguageCode, key: string): string {
  return UI_DICTIONARY[lang]?.[key] || UI_DICTIONARY.en[key] || key;
}

// ---------------------------------------------------------------------------
// Identity, Staff RBAC & URL Helpers
// ---------------------------------------------------------------------------
export function isAuthorizedAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === AUTHORIZED_ADMIN_EMAIL;
}

export interface FirebaseUserIdentityLike {
  email?: string | null;
  emailVerified?: boolean | null;
  providerData?: ReadonlyArray<{
    providerId?: string | null;
    email?: string | null;
  }> | null;
}

export interface TokenClaimsLike {
  email?: unknown;
  email_verified?: unknown;
  firebase?: {
    sign_in_provider?: unknown;
    identities?: {
      email?: unknown;
    };
  };
}

/**
 * Reliably resolves a signed-in Firebase user's email and email-verified status even
 * when Firebase Auth "multiple accounts per email" leaves top-level user.email null
 * and populates providerData / ID token firebase.identities.email instead.
 */
export function resolveFirebaseUserIdentity(
  user: FirebaseUserIdentityLike | null | undefined,
  tokenClaims?: TokenClaimsLike | null,
  additionalProfileEmail?: string | null
): { email: string; emailVerified: boolean } {
  if (!user) return { email: '', emailVerified: false };

  const claimEmail =
    typeof tokenClaims?.email === 'string' ? tokenClaims.email.trim() : '';

  const identityEmails = tokenClaims?.firebase?.identities?.email;
  const firstIdentityEmail =
    Array.isArray(identityEmails) && typeof identityEmails[0] === 'string'
      ? identityEmails[0].trim()
      : '';

  const googleProviderEntry = user.providerData?.find(
    (p) => p?.providerId === 'google.com' && typeof p.email === 'string' && p.email.trim().length > 0
  );
  const anyProviderEmail = user.providerData?.find(
    (p) => typeof p?.email === 'string' && p.email.trim().length > 0
  )?.email;

  const resolvedEmail = (
    (user.email || '').trim() ||
    claimEmail ||
    firstIdentityEmail ||
    (googleProviderEntry?.email || '').trim() ||
    (anyProviderEmail || '').trim() ||
    (additionalProfileEmail || '').trim()
  ).trim();

  const isGoogleSignIn =
    tokenClaims?.firebase?.sign_in_provider === 'google.com' ||
    Boolean(user.providerData?.some((p) => p?.providerId === 'google.com'));

  const isVerified = Boolean(
    user.emailVerified ||
      tokenClaims?.email_verified === true ||
      (isGoogleSignIn && resolvedEmail.length > 0)
  );

  return {
    email: resolvedEmail,
    emailVerified: isVerified,
  };
}

export function staffDocIdFromEmail(email: string): string {
  return email
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '_')
    .slice(0, 120);
}

export function canStaffAccessModule(
  staffAccount: StaffAccount | null,
  isSuperAdmin: boolean,
  module: AdminModule
): boolean {
  if (isSuperAdmin) return true;
  if (!staffAccount || !staffAccount.isActive) return false;
  if (module === 'staff') return false; // Strictly Super Admin only
  return staffAccount.allowedModules.includes(module);
}

export function canAccessCustomerDashboard(status?: CustomerStatus | null): boolean {
  return status === 'APPROVED';
}

export function sanitizeExternalUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function buildWhatsAppSupportUrl(
  message: string,
  customPhone?: string
): string {
  const digits = (customPhone || SUPPORT_WHATSAPP_E164).replace(/[^0-9]/g, '');
  const e164 = digits.length === 10 ? `91${digits}` : digits || SUPPORT_WHATSAPP_E164;
  return `https://wa.me/${e164}?text=${encodeURIComponent(message)}`;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
}

/**
 * Produces a Firestore-rule-compliant category slug strictly matching ^[a-z0-9-]+$
 * even for Hindi/Devanagari or symbol-only category names.
 */
export function sanitizeCategorySlug(input: string, fallbackSeed = ''): string {
  const base = slugify(input);
  if (base && /^[a-z0-9-]+$/.test(base)) {
    return base;
  }
  const seed = slugify(fallbackSeed);
  if (seed && /^[a-z0-9-]+$/.test(seed)) {
    return seed;
  }
  const rand = Math.random().toString(36).replace(/[^a-z0-9]/g, '').slice(0, 6) || '1';
  return `cat-${Date.now().toString(36)}-${rand}`.slice(0, 100);
}

export function isGuestStoreOrder(customerId?: string | null): boolean {
  const id = (customerId || '').trim();
  return !id || id === 'EMD_STORE_GUEST';
}

export function generateTicketId(date = new Date()): string {
  const y = date.getFullYear().toString().slice(-2);
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `EMD-CARE-${y}${m}${d}-${rand}`;
}

export function generateEnquiryCode(date = new Date(), prefix: 'EMD-ORD' | 'EMD-STR' = 'EMD-ORD'): string {
  const y = date.getFullYear().toString().slice(-2);
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${prefix}-${y}${m}${d}-${rand}`;
}

export function buildStoreOrderWhatsAppMessage(params: {
  orderCode: string;
  customerName: string;
  pharmacyName: string;
  phone?: string;
  deliveryCity?: string;
  deliveryPincode?: string;
  totalAmount: number;
  itemCount: number;
  itemsSummary: string;
}): string {
  return [
    `Hello EMD PHARMA (EMD STORE),`,
    `I have submitted a wholesale order request:`,
    `• Order ID: ${params.orderCode}`,
    `• Customer Name: ${params.customerName}`,
    params.pharmacyName ? `• Pharmacy / Store: ${params.pharmacyName}` : '',
    params.phone ? `• Mobile: ${params.phone}` : '',
    params.deliveryCity
      ? `• Delivery Zone: ${params.deliveryCity}${params.deliveryPincode ? ` (${params.deliveryPincode})` : ''}`
      : '',
    `• Items (${params.itemCount}): ${params.itemsSummary}`,
    `• Estimated Total: ₹${round2(params.totalAmount).toFixed(2)}`,
    `Please review and confirm my wholesale order.`,
  ]
    .filter(Boolean)
    .join('\n');
}

export function round2(val: number): number {
  return Math.round((Number.isFinite(val) ? val : 0) * 100) / 100;
}

// ---------------------------------------------------------------------------
// Delivery Availability Tracker (Strictly Bikaner & Nokha by Default)
// ---------------------------------------------------------------------------
export interface DeliveryCheckResult {
  available: boolean;
  zone: string | null;
  matchedBy: 'pincode' | 'city' | 'none';
  dispatchWindow: string;
  messageEn: string;
  messageHi: string;
}

export function checkDeliveryAvailability(
  rawInput: string,
  allowedCities?: string[],
  allowedPincodes?: string[]
): DeliveryCheckResult {
  const cleaned = rawInput.trim();
  if (!cleaned) {
    return {
      available: false,
      zone: null,
      matchedBy: 'none',
      dispatchWindow: '',
      messageEn: 'Enter a 6-digit PIN code or city name (Bikaner or Nokha) to verify delivery.',
      messageHi: 'डिलीवरी जांचने के लिए 6-अंकीय पिन कोड या शहर का नाम (बीकानेर या नोखा) दर्ज करें।',
    };
  }

  const cities = (allowedCities && allowedCities.length > 0 ? allowedCities : DEFAULT_DELIVERY_CITIES).map((c) =>
    c.trim().toLowerCase()
  );
  const pincodes = new Set(
    (allowedPincodes && allowedPincodes.length > 0 ? allowedPincodes : DEFAULT_DELIVERY_PINCODES).map((p) =>
      p.trim()
    )
  );

  const lower = cleaned.toLowerCase();
  const digits = cleaned.replace(/[^0-9]/g, '');

  // Check exact 6-digit PIN match
  if (digits.length === 6) {
    if (pincodes.has(digits)) {
      const isNokhaPin = digits.startsWith('3348');
      const zone = isNokhaPin ? 'Nokha, Bikaner District' : 'Bikaner, Rajasthan';
      return {
        available: true,
        zone,
        matchedBy: 'pincode',
        dispatchWindow: isNokhaPin
          ? 'Scheduled B2B Wholesale Dispatch (Same Day / Next Business Day)'
          : 'Same-Day B2B Wholesale Delivery (Bikaner City & Industrial Areas)',
        messageEn: `Delivery Available for PIN ${digits} (${zone}). Licensed pharmacies can place wholesale orders immediately.`,
        messageHi: `पिन कोड ${digits} (${isNokhaPin ? 'नोखा' : 'बीकानेर'}) में होलसेल डिलीवरी उपलब्ध है। लाइसेंस प्राप्त मेडिकल स्टोर तुरंत ऑर्डर कर सकते हैं।`,
      };
    }
    return {
      available: false,
      zone: null,
      matchedBy: 'none',
      dispatchWindow: '',
      messageEn: `Delivery is not available for PIN ${digits}. Wholesale delivery is currently available exclusively in Bikaner and Nokha, Rajasthan.`,
      messageHi: `पिन कोड ${digits} के लिए डिलीवरी उपलब्ध नहीं है। वर्तमान में होलसेल डिलीवरी केवल बीकानेर और नोखा में उपलब्ध है।`,
    };
  }

  // Hindi city aliases
  const isHindiBikaner = lower.includes('बीकानेर');
  const isHindiNokha = lower.includes('नोखा');
  const matchedCity = cities.find((c) => c.length >= 3 && (lower === c || lower.includes(c)));

  if (matchedCity || isHindiBikaner || isHindiNokha) {
    const isNokha = isHindiNokha || matchedCity === 'nokha';
    const label = isNokha
      ? 'Nokha, Bikaner District'
      : isHindiBikaner || matchedCity === 'bikaner'
      ? 'Bikaner, Rajasthan'
      : (matchedCity || '').replace(/\b\w/g, (m) => m.toUpperCase());

    return {
      available: true,
      zone: label,
      matchedBy: 'city',
      dispatchWindow: isNokha
        ? 'Scheduled B2B Wholesale Dispatch (Same Day / Next Business Day)'
        : 'Same-Day B2B Wholesale Delivery (Bikaner City & Industrial Areas)',
      messageEn: `Delivery Available in ${label}. Same-day / scheduled wholesale dispatch for verified pharmacies.`,
      messageHi: `${isNokha ? 'नोखा' : 'बीकानेर'} में होलसेल डिलीवरी उपलब्ध है। वेरिफाइड फार्मेसी के लिए नियमित सप्लाई चालू है।`,
    };
  }

  return {
    available: false,
    zone: null,
    matchedBy: 'none',
    dispatchWindow: '',
    messageEn: `Delivery is not currently available in "${cleaned}". EMD PHARMA delivers exclusively in Bikaner and Nokha, Rajasthan.`,
    messageHi: `"${cleaned}" में अभी डिलीवरी उपलब्ध नहीं है। EMD PHARMA वर्तमान में केवल बीकानेर और नोखा में ही होलसेल डिलीवरी करता है।`,
  };
}

// ---------------------------------------------------------------------------
// Dynamic Price Control Engine (Customer-Specific Rates + Discount Cap)
// ---------------------------------------------------------------------------
export interface EffectiveProductPricing {
  mrp: number;
  purchasePrice: number;
  wholesalePrice: number;
  specialPrice: number | null;
  baseRate: number;
  appliedDiscountPercent: number;
  effectiveUnitPrice: number;
  gstPercent: number;
  taxPerUnit: number;
  finalUnitPrice: number;
  isSpecialCustomerRate: boolean;
}

export function resolveEffectiveProductPrice(
  product: Pick<Product, 'mrp' | 'purchasePrice' | 'wholesalePrice' | 'discountPercent' | 'gstPercent'>,
  customerSpecialPrice?: Pick<CustomerSpecialPrice, 'specialPrice'> | null,
  maxDiscountPercent = 25,
  customerSpecialDiscountPercent = 0
): EffectiveProductPricing {
  const mrp = Math.max(0, Number(product.mrp) || 0);
  const purchasePrice = Math.max(0, Number(product.purchasePrice) || 0);
  const wholesalePrice = Math.max(0, Number(product.wholesalePrice) || 0);
  const gstPercent = Math.max(0, Math.min(28, Number(product.gstPercent) || 0));
  const cap = Math.max(0, Math.min(100, Number(maxDiscountPercent) || 25));

  const hasSpecial =
    customerSpecialPrice != null &&
    Number.isFinite(customerSpecialPrice.specialPrice) &&
    customerSpecialPrice.specialPrice > 0;

  if (hasSpecial) {
    const specialPrice = round2(customerSpecialPrice.specialPrice);
    const taxPerUnit = round2((specialPrice * gstPercent) / 100);
    return {
      mrp: round2(mrp),
      purchasePrice: round2(purchasePrice),
      wholesalePrice: round2(wholesalePrice),
      specialPrice,
      baseRate: specialPrice,
      appliedDiscountPercent: 0,
      effectiveUnitPrice: specialPrice,
      gstPercent,
      taxPerUnit,
      finalUnitPrice: round2(specialPrice + taxPerUnit),
      isSpecialCustomerRate: true,
    };
  }

  const productDiscount = Math.max(0, Number(product.discountPercent) || 0);
  const specialCustDiscount = Math.max(0, Number(customerSpecialDiscountPercent) || 0);
  // Prevent unauthorized discount stacking: use the single best admin-authorized discount, capped by maxDiscountPercent
  const appliedDiscountPercent = Math.min(Math.max(productDiscount, specialCustDiscount), cap);
  const baseRate = wholesalePrice > 0 ? wholesalePrice : mrp;
  const effectiveUnitPrice = round2(baseRate * (1 - appliedDiscountPercent / 100));
  const taxPerUnit = round2((effectiveUnitPrice * gstPercent) / 100);

  return {
    mrp: round2(mrp),
    purchasePrice: round2(purchasePrice),
    wholesalePrice: round2(wholesalePrice),
    specialPrice: null,
    baseRate: round2(baseRate),
    appliedDiscountPercent,
    effectiveUnitPrice,
    gstPercent,
    taxPerUnit,
    finalUnitPrice: round2(effectiveUnitPrice + taxPerUnit),
    isSpecialCustomerRate: specialCustDiscount > productDiscount && specialCustDiscount > 0,
  };
}

// ---------------------------------------------------------------------------
// GST Billing Calculation Engine (Intra-State CGST+SGST / Inter-State IGST)
// ---------------------------------------------------------------------------
export interface GstCalculationInput {
  productName: string;
  hsnCode: string;
  batchNumber: string;
  expiryDate: string;
  quantity: number;
  mrp: number;
  unitRate: number;
  discountPercent: number;
  gstPercent: number;
}

export interface GstInvoiceSummary {
  lineItems: InvoiceLineItem[];
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalTax: number;
  grandTotal: number;
}

export function calculateGstInvoiceTotals(
  items: GstCalculationInput[],
  isInterState = false
): GstInvoiceSummary {
  let taxableAmount = 0;
  let cgstAmount = 0;
  let sgstAmount = 0;
  let igstAmount = 0;

  const lineItems: InvoiceLineItem[] = items.map((item) => {
    const qty = Math.max(0, Number(item.quantity) || 0);
    const rate = Math.max(0, Number(item.unitRate) || 0);
    const disc = Math.max(0, Math.min(100, Number(item.discountPercent) || 0));
    const gst = Math.max(0, Math.min(28, Number(item.gstPercent) || 0));

    const taxableValue = round2(qty * rate * (1 - disc / 100));
    const totalLineTax = round2((taxableValue * gst) / 100);
    const cgst = isInterState ? 0 : round2(totalLineTax / 2);
    const sgst = isInterState ? 0 : round2(totalLineTax - cgst);
    const igst = isInterState ? totalLineTax : 0;
    const lineTotal = round2(taxableValue + cgst + sgst + igst);

    taxableAmount += taxableValue;
    cgstAmount += cgst;
    sgstAmount += sgst;
    igstAmount += igst;

    return {
      productName: item.productName,
      hsnCode: item.hsnCode || '3004',
      batchNumber: item.batchNumber || '-',
      expiryDate: item.expiryDate || '-',
      quantity: qty,
      mrp: round2(Number(item.mrp) || 0),
      unitRate: round2(rate),
      discountPercent: disc,
      gstPercent: gst,
      taxableValue,
      cgst,
      sgst,
      igst,
      lineTotal,
    };
  });

  const totalTax = round2(cgstAmount + sgstAmount + igstAmount);
  return {
    lineItems,
    taxableAmount: round2(taxableAmount),
    cgstAmount: round2(cgstAmount),
    sgstAmount: round2(sgstAmount),
    igstAmount: round2(igstAmount),
    totalTax,
    grandTotal: round2(taxableAmount + totalTax),
  };
}

// ---------------------------------------------------------------------------
// Batch-Wise Inventory Analysis (Never Merges Distinct Batches)
// ---------------------------------------------------------------------------
export interface InventoryAnalysis {
  lowStockBatches: InventoryBatch[];
  nearExpiryBatches: InventoryBatch[];
  expiredBatches: InventoryBatch[];
  totalStockUnits: number;
  totalDamagedUnits: number;
  totalReturnedUnits: number;
  totalStockValuation: number;
}

export function analyzeInventoryBatches(
  batches: InventoryBatch[],
  lowStockThreshold = 20,
  nearExpiryDays = 90,
  nowMs = Date.now()
): InventoryAnalysis {
  const lowStockBatches: InventoryBatch[] = [];
  const nearExpiryBatches: InventoryBatch[] = [];
  const expiredBatches: InventoryBatch[] = [];
  let totalStockUnits = 0;
  let totalDamagedUnits = 0;
  let totalReturnedUnits = 0;
  let totalStockValuation = 0;

  const nearCutoff = nowMs + nearExpiryDays * 24 * 60 * 60 * 1000;

  for (const b of batches) {
    const qty = Math.max(0, Number(b.quantity) || 0);
    const dmg = Math.max(0, Number(b.damagedQty) || 0);
    const ret = Math.max(0, Number(b.returnedQty) || 0);
    const rate = Math.max(0, Number(b.purchaseRate) || 0);

    totalStockUnits += qty;
    totalDamagedUnits += dmg;
    totalReturnedUnits += ret;
    totalStockValuation += qty * rate;

    if (qty <= lowStockThreshold) {
      lowStockBatches.push(b);
    }

    if (b.expiryDate) {
      const expTime = new Date(b.expiryDate).getTime();
      if (!Number.isNaN(expTime)) {
        if (expTime < nowMs) {
          expiredBatches.push(b);
        } else if (expTime <= nearCutoff) {
          nearExpiryBatches.push(b);
        }
      }
    }
  }

  return {
    lowStockBatches,
    nearExpiryBatches,
    expiredBatches,
    totalStockUnits,
    totalDamagedUnits,
    totalReturnedUnits,
    totalStockValuation: round2(totalStockValuation),
  };
}

// ---------------------------------------------------------------------------
// Real Net Profit Financial Engine (Never Treats Revenue as Profit)
// ---------------------------------------------------------------------------
export interface BusinessFinancialSummary {
  todaySales: number;
  monthlySales: number;
  totalGrossSales: number;
  totalReturnsAndCreditNotes: number;
  netSales: number;
  totalPurchases: number;
  estimatedCogs: number;
  totalExpenses: number;
  actualNetProfit: number;
  outstandingReceivables: number;
  salesByCustomer: Array<{ customerId: string; totalSales: number; invoiceCount: number }>;
  salesByBrand: Array<{ brand: string; totalAmount: number; units: number }>;
}

export function computeBusinessFinancials(params: {
  invoices: InvoiceRecord[];
  orders: OrderEnquiry[];
  purchases: PurchaseRecord[];
  expenses: ExpenseRecord[];
  returns: ReturnRequestRecord[];
  nowMs?: number;
}): BusinessFinancialSummary {
  const now = new Date(params.nowMs ?? Date.now());
  const todayStr = now.toISOString().slice(0, 10);
  const monthPrefix = todayStr.slice(0, 7);

  let todaySales = 0;
  let monthlySales = 0;
  let totalGrossSales = 0;
  let totalCreditNotes = 0;
  let outstandingReceivables = 0;

  const customerMap = new Map<string, { customerId: string; totalSales: number; invoiceCount: number }>();

  for (const inv of params.invoices) {
    const amt = Math.max(0, Number(inv.totalAmount) || 0);
    if (inv.isCreditNote) {
      totalCreditNotes += amt;
      continue;
    }
    totalGrossSales += amt;
    if ((inv.invoiceDate || '').startsWith(todayStr)) {
      todaySales += amt;
    }
    if ((inv.invoiceDate || '').startsWith(monthPrefix)) {
      monthlySales += amt;
    }
    if (inv.paymentStatus !== 'PAID') {
      outstandingReceivables += amt;
    }
    const cur = customerMap.get(inv.customerId) || {
      customerId: inv.customerId,
      totalSales: 0,
      invoiceCount: 0,
    };
    cur.totalSales = round2(cur.totalSales + amt);
    cur.invoiceCount += 1;
    customerMap.set(inv.customerId, cur);
  }

  let processedReturnRefunds = 0;
  for (const ret of params.returns) {
    if (ret.status === 'APPROVED' || ret.status === 'PROCESSED') {
      processedReturnRefunds += Math.max(0, Number(ret.refundAmount) || 0);
    }
  }
  const totalReturnsAndCreditNotes = round2(Math.max(totalCreditNotes, processedReturnRefunds));

  let totalPurchases = 0;
  for (const p of params.purchases) {
    totalPurchases += Math.max(0, Number(p.totalAmount) || 0);
  }

  // Compute COGS from confirmed/delivered order items where purchaseCost is recorded,
  // falling back cleanly to totalPurchases when item-level purchaseCost is absent.
  let orderItemCogs = 0;
  const brandMap = new Map<string, { brand: string; totalAmount: number; units: number }>();
  for (const ord of params.orders) {
    if (ord.status === 'CANCELLED') continue;
    for (const item of ord.items) {
      const qty = Math.max(0, Number(item.quantity) || 0);
      const cost = Math.max(0, Number(item.purchaseCost) || 0);
      const unitSell = Math.max(0, Number(item.agreedUnitPrice) || 0);
      orderItemCogs += qty * cost;

      const brandKey = item.brand || 'Unbranded';
      const bRec = brandMap.get(brandKey) || { brand: brandKey, totalAmount: 0, units: 0 };
      bRec.units += qty;
      bRec.totalAmount = round2(bRec.totalAmount + qty * unitSell);
      brandMap.set(brandKey, bRec);
    }
  }

  const estimatedCogs = round2(orderItemCogs > 0 ? orderItemCogs : totalPurchases);
  let totalExpenses = 0;
  for (const exp of params.expenses) {
    totalExpenses += Math.max(0, Number(exp.amount) || 0);
  }

  const netSales = round2(Math.max(0, totalGrossSales - totalReturnsAndCreditNotes));
  const actualNetProfit = round2(netSales - estimatedCogs - totalExpenses);

  return {
    todaySales: round2(todaySales),
    monthlySales: round2(monthlySales),
    totalGrossSales: round2(totalGrossSales),
    totalReturnsAndCreditNotes,
    netSales,
    totalPurchases: round2(totalPurchases),
    estimatedCogs,
    totalExpenses: round2(totalExpenses),
    actualNetProfit,
    outstandingReceivables: round2(outstandingReceivables),
    salesByCustomer: Array.from(customerMap.values()).sort((a, b) => b.totalSales - a.totalSales),
    salesByBrand: Array.from(brandMap.values()).sort((a, b) => b.totalAmount - a.totalAmount),
  };
}

// ---------------------------------------------------------------------------
// EMD CARE — SLA Deadlines, Overdue Alerts, Validation & Support Analytics
// ---------------------------------------------------------------------------
export interface SlaConfig {
  responseHours: number;
  resolutionHoursUrgent: number;
  resolutionHoursHigh: number;
  resolutionHoursMedium: number;
  resolutionHoursLow: number;
}

export function getSlaConfigFromSiteContent(siteContent?: Partial<SiteContent> | null): SlaConfig {
  return {
    responseHours: Math.max(1, Number(siteContent?.slaResponseHours) || 4),
    resolutionHoursUrgent: Math.max(1, Number(siteContent?.slaResolutionHoursUrgent) || 12),
    resolutionHoursHigh: Math.max(1, Number(siteContent?.slaResolutionHoursHigh) || 24),
    resolutionHoursMedium: Math.max(1, Number(siteContent?.slaResolutionHoursMedium) || 48),
    resolutionHoursLow: Math.max(1, Number(siteContent?.slaResolutionHoursLow) || 72),
  };
}

export function computeComplaintSlaDeadlines(
  priority: ComplaintPriority,
  sla: SlaConfig,
  createdAtMs = Date.now()
): { responseDueAt: string; resolutionDueAt: string } {
  const resHours =
    priority === 'URGENT'
      ? sla.resolutionHoursUrgent
      : priority === 'HIGH'
      ? sla.resolutionHoursHigh
      : priority === 'MEDIUM'
      ? sla.resolutionHoursMedium
      : sla.resolutionHoursLow;

  const responseDueAt = new Date(createdAtMs + sla.responseHours * 3600 * 1000).toISOString();
  const resolutionDueAt = new Date(createdAtMs + resHours * 3600 * 1000).toISOString();
  return { responseDueAt, resolutionDueAt };
}

export interface ComplaintSlaStatus {
  isOverdue: boolean;
  isResponseOverdue: boolean;
  isUrgentOpen: boolean;
  hoursRemaining: number | null;
}

export function evaluateComplaintSla(
  complaint: Pick<
    Complaint,
    'status' | 'priority' | 'responseDueAt' | 'resolutionDueAt' | 'firstResponseAt'
  >,
  nowMs = Date.now()
): ComplaintSlaStatus {
  const terminal =
    complaint.status === 'RESOLVED' ||
    complaint.status === 'CLOSED' ||
    complaint.status === 'REJECTED';

  if (terminal) {
    return {
      isOverdue: false,
      isResponseOverdue: false,
      isUrgentOpen: false,
      hoursRemaining: null,
    };
  }

  const resDueMs = complaint.resolutionDueAt ? new Date(complaint.resolutionDueAt).getTime() : NaN;
  const respDueMs = complaint.responseDueAt ? new Date(complaint.responseDueAt).getTime() : NaN;

  const isOverdue = !Number.isNaN(resDueMs) && nowMs > resDueMs;
  const isResponseOverdue = !complaint.firstResponseAt && !Number.isNaN(respDueMs) && nowMs > respDueMs;
  const hoursRemaining = !Number.isNaN(resDueMs) ? round2((resDueMs - nowMs) / 3600000) : null;
  const isUrgentOpen = complaint.priority === 'URGENT';

  return {
    isOverdue,
    isResponseOverdue,
    isUrgentOpen,
    hoursRemaining,
  };
}

export function validateComplaintStatusChange(
  newStatus: ComplaintStatus,
  rejectionReason: string
): { valid: boolean; error?: string } {
  if (newStatus === 'REJECTED' && rejectionReason.trim().length < 5) {
    return {
      valid: false,
      error: 'A clear explanation (at least 5 characters) is mandatory when rejecting a complaint.',
    };
  }
  return { valid: true };
}

export interface EmdCareAnalyticsSnapshot {
  totalComplaints: number;
  openCount: number;
  urgentOpenCount: number;
  overdueCount: number;
  escalatedCount: number;
  resolvedCount: number;
  averageRating: number;
  ratedCount: number;
  categoryBreakdown: Array<{ category: string; count: number; resolved: number }>;
  staffPerformance: Array<{
    staffEmail: string;
    staffName: string;
    assigned: number;
    resolved: number;
    overdue: number;
    avgRating: number;
  }>;
}

export function buildEmdCareAnalytics(
  complaints: Complaint[],
  nowMs = Date.now()
): EmdCareAnalyticsSnapshot {
  let openCount = 0;
  let urgentOpenCount = 0;
  let overdueCount = 0;
  let escalatedCount = 0;
  let resolvedCount = 0;
  let ratingSum = 0;
  let ratedCount = 0;

  const catMap = new Map<string, { category: string; count: number; resolved: number }>();
  const staffMap = new Map<
    string,
    {
      staffEmail: string;
      staffName: string;
      assigned: number;
      resolved: number;
      overdue: number;
      ratingSum: number;
      ratedCount: number;
    }
  >();

  for (const c of complaints) {
    const isResolved = c.status === 'RESOLVED' || c.status === 'CLOSED';
    const isTerminal = isResolved || c.status === 'REJECTED';
    if (!isTerminal) openCount += 1;
    if (isResolved) resolvedCount += 1;
    if (c.isEscalated && !isTerminal) escalatedCount += 1;

    const sla = evaluateComplaintSla(c, nowMs);
    if (sla.isUrgentOpen) urgentOpenCount += 1;
    if (sla.isOverdue) overdueCount += 1;

    if (typeof c.rating === 'number' && c.rating >= 1 && c.rating <= 5) {
      ratingSum += c.rating;
      ratedCount += 1;
    }

    const catKey = c.category || 'General Enquiry';
    const catRec = catMap.get(catKey) || { category: catKey, count: 0, resolved: 0 };
    catRec.count += 1;
    if (isResolved) catRec.resolved += 1;
    catMap.set(catKey, catRec);

    if (c.assignedStaffEmail) {
      const sKey = c.assignedStaffEmail.toLowerCase();
      const sRec = staffMap.get(sKey) || {
        staffEmail: sKey,
        staffName: c.assignedStaffName || sKey,
        assigned: 0,
        resolved: 0,
        overdue: 0,
        ratingSum: 0,
        ratedCount: 0,
      };
      sRec.assigned += 1;
      if (isResolved) sRec.resolved += 1;
      if (sla.isOverdue) sRec.overdue += 1;
      if (typeof c.rating === 'number' && c.rating >= 1 && c.rating <= 5) {
        sRec.ratingSum += c.rating;
        sRec.ratedCount += 1;
      }
      staffMap.set(sKey, sRec);
    }
  }

  return {
    totalComplaints: complaints.length,
    openCount,
    urgentOpenCount,
    overdueCount,
    escalatedCount,
    resolvedCount,
    averageRating: ratedCount > 0 ? round2(ratingSum / ratedCount) : 0,
    ratedCount,
    categoryBreakdown: Array.from(catMap.values()).sort((a, b) => b.count - a.count),
    staffPerformance: Array.from(staffMap.values())
      .map((s) => ({
        staffEmail: s.staffEmail,
        staffName: s.staffName,
        assigned: s.assigned,
        resolved: s.resolved,
        overdue: s.overdue,
        avgRating: s.ratedCount > 0 ? round2(s.ratingSum / s.ratedCount) : 0,
      }))
      .sort((a, b) => b.assigned - a.assigned),
  };
}

export function exportComplaintsToCsv(complaints: Complaint[]): string {
  const header = [
    'ticketId',
    'createdAt',
    'customerName',
    'email',
    'phone',
    'category',
    'priority',
    'status',
    'linkedOrderCode',
    'assignedStaffEmail',
    'resolutionDueAt',
    'isEscalated',
    'rating',
    'subject',
  ];
  const lines = [header.join(',')];
  for (const c of complaints) {
    lines.push(
      [
        c.ticketId,
        c.createdAt || '',
        c.customerName,
        c.email,
        c.phone,
        c.category,
        c.priority || 'MEDIUM',
        c.status,
        c.linkedOrderCode || '',
        c.assignedStaffEmail || '',
        c.resolutionDueAt || '',
        c.isEscalated ? 'YES' : 'NO',
        c.rating ?? '',
        c.subject,
      ]
        .map((v) => escapeCsvCell(String(v ?? '')))
        .join(',')
    );
  }
  return lines.join('\n');
}

// ---------------------------------------------------------------------------
// Ledger Calculations
// ---------------------------------------------------------------------------
export interface LedgerSummary {
  totalDebits: number;
  totalCredits: number;
  totalPayments: number;
  outstandingBalance: number;
  rowsWithBalance: Array<LedgerEntry & { runningBalance: number }>;
}

export function computeLedgerSummary(entries: LedgerEntry[]): LedgerSummary {
  const sorted = [...entries].sort((a, b) => {
    const dateCompare = a.entryDate.localeCompare(b.entryDate);
    if (dateCompare !== 0) return dateCompare;
    return (a.createdAt || '').localeCompare(b.createdAt || '');
  });

  let totalDebits = 0;
  let totalCredits = 0;
  let totalPayments = 0;
  let runningBalance = 0;

  const rowsWithBalance = sorted.map((entry) => {
    const amount = Number.isFinite(entry.amount) && entry.amount >= 0 ? entry.amount : 0;
    if (entry.entryType === 'DEBIT' || entry.entryType === 'ADJUSTMENT') {
      totalDebits += amount;
      runningBalance += amount;
    } else if (entry.entryType === 'CREDIT') {
      totalCredits += amount;
      runningBalance -= amount;
    } else if (entry.entryType === 'PAYMENT') {
      totalPayments += amount;
      runningBalance -= amount;
    }

    return {
      ...entry,
      runningBalance: round2(runningBalance),
    };
  });

  return {
    totalDebits: round2(totalDebits),
    totalCredits: round2(totalCredits),
    totalPayments: round2(totalPayments),
    outstandingBalance: round2(runningBalance),
    rowsWithBalance,
  };
}

export function formatCurrencyINR(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

// ---------------------------------------------------------------------------
// Form Validators
// ---------------------------------------------------------------------------
export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[0-9+\-\s()]{8,20}$/;

export function validateConnectEnquiryInput(input: {
  pharmacyName: string;
  ownerName: string;
  mobile: string;
  email: string;
  city: string;
  fullAddress: string;
  drugLicenceNumber: string;
  gstNumber: string;
  businessType: string;
  message: string;
}): ValidationResult {
  const errors: Record<string, string> = {};
  if (input.pharmacyName.trim().length < 2 || input.pharmacyName.trim().length > 160) {
    errors.pharmacyName = 'Enter pharmacy name (2–160 characters).';
  }
  if (input.ownerName.trim().length < 2 || input.ownerName.trim().length > 120) {
    errors.ownerName = 'Enter owner or proprietor name (2–120 characters).';
  }
  if (!PHONE_REGEX.test(input.mobile.trim())) {
    errors.mobile = 'Enter a valid 10-digit mobile number.';
  }
  if (!EMAIL_REGEX.test(input.email.trim()) || input.email.trim().length > 160) {
    errors.email = 'Enter a valid email address.';
  }
  if (input.city.trim().length < 2 || input.city.trim().length > 80) {
    errors.city = 'Enter your city or town.';
  }
  if (input.fullAddress.trim().length < 5 || input.fullAddress.trim().length > 400) {
    errors.fullAddress = 'Enter full business address (minimum 5 characters).';
  }
  if (input.drugLicenceNumber.trim().length < 2 || input.drugLicenceNumber.trim().length > 80) {
    errors.drugLicenceNumber = 'Drug Licence Number is required for wholesale verification.';
  }
  if (input.gstNumber.trim().length > 40) {
    errors.gstNumber = 'GST number must be 40 characters or fewer.';
  }
  if (input.businessType.trim().length < 2 || input.businessType.trim().length > 60) {
    errors.businessType = 'Select your business type.';
  }
  if (input.message.trim().length > 1500) {
    errors.message = 'Message must be 1500 characters or fewer.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateComplaintInput(input: {
  customerName: string;
  email: string;
  phone: string;
  category: string;
  subject: string;
  description: string;
}): ValidationResult {
  const errors: Record<string, string> = {};
  if (input.customerName.trim().length < 2 || input.customerName.trim().length > 120) {
    errors.customerName = 'Enter your full name (2–120 characters).';
  }
  if (!EMAIL_REGEX.test(input.email.trim()) || input.email.trim().length > 160) {
    errors.email = 'Enter a valid email address.';
  }
  if (!PHONE_REGEX.test(input.phone.trim())) {
    errors.phone = 'Enter a valid phone number.';
  }
  if (!ALL_ALLOWED_COMPLAINT_CATEGORIES.includes(input.category as ComplaintCategory)) {
    errors.category = 'Select a valid Support complaint category.';
  }
  if (input.subject.trim().length < 3 || input.subject.trim().length > 200) {
    errors.subject = 'Enter a clear subject (3–200 characters).';
  }
  if (input.description.trim().length < 5 || input.description.trim().length > 2000) {
    errors.description = 'Provide detailed description (minimum 5 characters).';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateProductInput(input: {
  name: string;
  brand: string;
  manufacturer: string;
  categoryId: string;
  sku: string;
  availabilityStatus: string;
  discountPercent?: number;
  maxDiscountPercent?: number;
}): ValidationResult {
  const errors: Record<string, string> = {};
  if (input.name.trim().length < 1 || input.name.trim().length > 160) {
    errors.name = 'Product name is required (max 160 chars).';
  }
  if (input.brand.trim().length < 1 || input.brand.trim().length > 120) {
    errors.brand = 'Brand is required.';
  }
  if (input.manufacturer.trim().length < 1 || input.manufacturer.trim().length > 160) {
    errors.manufacturer = 'Manufacturer is required.';
  }
  if (!input.categoryId.trim()) {
    errors.categoryId = 'Select a product category.';
  }
  if (input.sku.trim().length < 1 || input.sku.trim().length > 64) {
    errors.sku = 'SKU / Product Code is required.';
  }
  if (!['AVAILABLE', 'LIMITED', 'ON_REQUEST', 'UNAVAILABLE'].includes(input.availabilityStatus)) {
    errors.availabilityStatus = 'Select a valid availability status.';
  }
  if (
    input.discountPercent !== undefined &&
    input.maxDiscountPercent !== undefined &&
    input.discountPercent > input.maxDiscountPercent
  ) {
    errors.discountPercent = `Discount cannot exceed admin-configured limit (${input.maxDiscountPercent}%).`;
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

// ---------------------------------------------------------------------------
// CSV Product Import / Export (Backwards Compatible + Full Pricing Fields)
// ---------------------------------------------------------------------------
export interface CsvProductRow {
  name: string;
  brand: string;
  manufacturer: string;
  composition: string;
  categoryName: string;
  packSize: string;
  description: string;
  availabilityStatus: AvailabilityStatus;
  sku: string;
  barcode: string;
  hsnCode: string;
  mrp: number;
  purchasePrice: number;
  wholesalePrice: number;
  discountPercent: number;
  gstPercent: number;
  minOrderQty: number;
  stockQty: number;
  batchDetails: string;
  expiryDate: string;
}

function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

export function parseProductsCsv(csvText: string): {
  rows: CsvProductRow[];
  errors: string[];
} {
  const lines = csvText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    return { rows: [], errors: ['CSV must include a header row and at least one product row.'] };
  }

  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
  const colIndex = (candidates: string[]) => headers.findIndex((h) => candidates.includes(h));

  const idxName = colIndex(['name', 'productname']);
  const idxBrand = colIndex(['brand']);
  const idxManufacturer = colIndex(['manufacturer', 'mfg', 'company']);
  const idxComposition = colIndex(['composition', 'salt']);
  const idxCategory = colIndex(['category', 'categoryname', 'productcategory']);
  const idxPackSize = colIndex(['packsize', 'pack']);
  const idxDescription = colIndex(['description', 'productdescription']);
  const idxStatus = colIndex(['availabilitystatus', 'availability', 'status']);
  const idxSku = colIndex(['sku', 'productcode', 'code']);
  const idxBarcode = colIndex(['barcode', 'ean']);
  const idxHsn = colIndex(['hsncode', 'hsn']);
  const idxMrp = colIndex(['mrp']);
  const idxPurchase = colIndex(['purchaseprice', 'ptr', 'cost']);
  const idxWholesale = colIndex(['wholesaleprice', 'sellingprice', 'rate']);
  const idxDiscount = colIndex(['discountpercent', 'discount']);
  const idxGst = colIndex(['gstpercent', 'gst', 'tax']);
  const idxMoq = colIndex(['minorderqty', 'moq']);
  const idxStock = colIndex(['stockqty', 'stock', 'qty']);
  const idxBatch = colIndex(['batchdetails', 'batch', 'batchnumber']);
  const idxExpiry = colIndex(['expirydate', 'expiry']);

  if (idxName === -1 || idxBrand === -1 || idxSku === -1) {
    return {
      rows: [],
      errors: [
        'CSV header must include at least: name, brand, sku (plus optional manufacturer, category, composition, packSize, mrp, purchasePrice, wholesalePrice, discountPercent, gstPercent, minOrderQty, stockQty, barcode, hsnCode, batchDetails, expiryDate, availabilityStatus, description).',
      ],
    };
  }

  const rows: CsvProductRow[] = [];
  const errors: string[] = [];

  for (let i = 1; i < lines.length; i += 1) {
    const cells = parseCsvLine(lines[i]);
    const get = (idx: number) => (idx >= 0 && idx < cells.length ? cells[idx] : '');
    const getNum = (idx: number, fallback = 0) => {
      const n = Number(get(idx));
      return Number.isFinite(n) && n >= 0 ? n : fallback;
    };

    const name = get(idxName).slice(0, 160);
    const brand = get(idxBrand).slice(0, 120);
    const sku = get(idxSku).slice(0, 64);

    if (!name || !brand || !sku) {
      errors.push(`Row ${i + 1} skipped: missing required name, brand, or sku.`);
      continue;
    }

    const rawStatus = get(idxStatus).toUpperCase().replace(/\s+/g, '_');
    const availabilityStatus: AvailabilityStatus = (
      ['AVAILABLE', 'LIMITED', 'ON_REQUEST', 'UNAVAILABLE'].includes(rawStatus)
        ? rawStatus
        : 'ON_REQUEST'
    ) as AvailabilityStatus;

    rows.push({
      name,
      brand,
      manufacturer: (get(idxManufacturer) || brand).slice(0, 160),
      composition: get(idxComposition).slice(0, 300),
      categoryName: (get(idxCategory) || 'General Pharmaceuticals').slice(0, 100),
      packSize: get(idxPackSize).slice(0, 80),
      description: get(idxDescription).slice(0, 1500),
      availabilityStatus,
      sku,
      barcode: get(idxBarcode).slice(0, 64),
      hsnCode: get(idxHsn).slice(0, 20),
      mrp: getNum(idxMrp, 0),
      purchasePrice: getNum(idxPurchase, 0),
      wholesalePrice: getNum(idxWholesale, 0),
      discountPercent: Math.min(100, getNum(idxDiscount, 0)),
      gstPercent: Math.min(28, getNum(idxGst, 12)),
      minOrderQty: Math.max(1, Math.floor(getNum(idxMoq, 1))),
      stockQty: Math.floor(getNum(idxStock, 0)),
      batchDetails: get(idxBatch).slice(0, 200),
      expiryDate: get(idxExpiry).slice(0, 20),
    });
  }

  return { rows, errors };
}

function escapeCsvCell(value: string): string {
  if (/[",\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function exportProductsToCsv(products: Product[]): string {
  const header = [
    'sku',
    'barcode',
    'hsnCode',
    'name',
    'brand',
    'manufacturer',
    'composition',
    'categoryName',
    'packSize',
    'mrp',
    'purchasePrice',
    'wholesalePrice',
    'discountPercent',
    'gstPercent',
    'minOrderQty',
    'stockQty',
    'availabilityStatus',
    'batchDetails',
    'expiryDate',
    'description',
  ];
  const lines = [header.join(',')];
  for (const p of products) {
    lines.push(
      [
        p.sku,
        p.barcode || '',
        p.hsnCode || '',
        p.name,
        p.brand,
        p.manufacturer,
        p.composition,
        p.categoryName,
        p.packSize,
        p.mrp ?? 0,
        p.purchasePrice ?? 0,
        p.wholesalePrice ?? 0,
        p.discountPercent ?? 0,
        p.gstPercent ?? 12,
        p.minOrderQty ?? 1,
        p.stockQty ?? 0,
        p.availabilityStatus,
        p.batchDetails,
        p.expiryDate || '',
        p.description,
      ]
        .map((v) => escapeCsvCell(String(v ?? '')))
        .join(',')
    );
  }
  return lines.join('\n');
}

// ---------------------------------------------------------------------------
// Operational Activity Analytics
// ---------------------------------------------------------------------------
export interface AnalyticsSnapshot {
  monthlyActivity: Array<{
    month: string;
    registrations: number;
    approved: number;
    enquiries: number;
    complaints: number;
  }>;
  topEnquiredProducts: Array<{
    name: string;
    sku: string;
    count: number;
    totalQuantity: number;
  }>;
  enquiryStatusDistribution: Array<{
    status: string;
    count: number;
  }>;
  complaintStatusDistribution: Array<{
    status: string;
    count: number;
  }>;
}

function toMonthKey(iso?: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function withinDays(iso: string | null | undefined, days: number | null, nowMs: number): boolean {
  if (!days) return true;
  if (!iso) return false;
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return false;
  return nowMs - t <= days * 24 * 60 * 60 * 1000;
}

export function buildAnalyticsData(
  params: {
    users: UserProfile[];
    orderEnquiries: OrderEnquiry[];
    connectEnquiries: ConnectEnquiry[];
    complaints: Complaint[];
  },
  daysRange: number | null = null,
  nowMs = Date.now()
): AnalyticsSnapshot {
  const users = params.users.filter((u) => withinDays(u.createdAt, daysRange, nowMs));
  const orders = params.orderEnquiries.filter((o) => withinDays(o.createdAt, daysRange, nowMs));
  const connects = params.connectEnquiries.filter((c) => withinDays(c.createdAt, daysRange, nowMs));
  const complaints = params.complaints.filter((c) => withinDays(c.createdAt, daysRange, nowMs));

  const monthMap = new Map<
    string,
    { month: string; registrations: number; approved: number; enquiries: number; complaints: number }
  >();

  const ensureMonth = (key: string) => {
    let bucket = monthMap.get(key);
    if (!bucket) {
      bucket = { month: key, registrations: 0, approved: 0, enquiries: 0, complaints: 0 };
      monthMap.set(key, bucket);
    }
    return bucket;
  };

  for (const u of users) {
    const key = toMonthKey(u.createdAt);
    if (!key) continue;
    const b = ensureMonth(key);
    b.registrations += 1;
    if (u.status === 'APPROVED') b.approved += 1;
  }

  for (const o of orders) {
    const key = toMonthKey(o.createdAt);
    if (key) ensureMonth(key).enquiries += 1;
  }

  for (const c of connects) {
    const key = toMonthKey(c.createdAt);
    if (key) ensureMonth(key).enquiries += 1;
  }

  for (const cmp of complaints) {
    const key = toMonthKey(cmp.createdAt);
    if (key) ensureMonth(key).complaints += 1;
  }

  const monthlyActivity = Array.from(monthMap.values()).sort((a, b) =>
    a.month.localeCompare(b.month)
  );

  const productCountMap = new Map<
    string,
    { name: string; sku: string; count: number; totalQuantity: number }
  >();

  for (const order of orders) {
    for (const item of order.items) {
      const key = item.sku || item.productId;
      const existing = productCountMap.get(key);
      if (existing) {
        existing.count += 1;
        existing.totalQuantity += Number(item.quantity) || 0;
      } else {
        productCountMap.set(key, {
          name: item.productName,
          sku: item.sku,
          count: 1,
          totalQuantity: Number(item.quantity) || 0,
        });
      }
    }
  }

  const topEnquiredProducts = Array.from(productCountMap.values())
    .sort((a, b) => b.count - a.count || b.totalQuantity - a.totalQuantity)
    .slice(0, 8);

  const enquiryStatusMap = new Map<string, number>();
  for (const order of orders) {
    enquiryStatusMap.set(order.status, (enquiryStatusMap.get(order.status) || 0) + 1);
  }
  const enquiryStatusDistribution = Array.from(enquiryStatusMap.entries()).map(
    ([status, count]) => ({ status, count })
  );

  const complaintStatusMap = new Map<string, number>();
  for (const cmp of complaints) {
    complaintStatusMap.set(cmp.status, (complaintStatusMap.get(cmp.status) || 0) + 1);
  }
  const complaintStatusDistribution = Array.from(complaintStatusMap.entries()).map(
    ([status, count]) => ({ status, count })
  );

  return {
    monthlyActivity,
    topEnquiredProducts,
    enquiryStatusDistribution,
    complaintStatusDistribution,
  };
}
