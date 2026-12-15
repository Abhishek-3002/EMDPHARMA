export type CustomerStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'BLOCKED';

export type AvailabilityStatus = 'AVAILABLE' | 'LIMITED' | 'ON_REQUEST' | 'UNAVAILABLE';

export type LanguageCode = 'en' | 'hi';

export type ConnectEnquiryStatus =
  | 'NEW'
  | 'CONTACTED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'REJECTED';

export type OrderEnquiryStatus =
  | 'NEW'
  | 'REVIEWING'
  | 'QUOTED'
  | 'APPROVED'
  | 'PROCESSING'
  | 'PACKED'
  | 'DISPATCHED'
  | 'OUT_FOR_DELIVERY'
  | 'CONFIRMED'
  | 'DELIVERED'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'RETURN_REQUESTED';

export type ComplaintCategory =
  | 'Order Related Complaint'
  | 'Payment Related Complaint'
  | 'Wrong Product Complaint'
  | 'Damaged Product Complaint'
  | 'Batch and Expiry Complaint'
  | 'Delivery Complaint'
  | 'Invoice and GST Complaint'
  | 'Login and Account Support'
  | 'General Enquiry'
  // Legacy compatibility
  | 'Product Problem'
  | 'Website Problem'
  | 'Login Problem'
  | 'Order Enquiry Problem'
  | 'Other Support';

export type ComplaintPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

export type ComplaintStatus =
  | 'NEW'
  | 'PENDING'
  | 'UNDER_REVIEW'
  | 'IN_PROGRESS'
  | 'RESOLVED'
  | 'CLOSED'
  | 'REJECTED'
  | 'OPEN';

export type LedgerEntryType = 'DEBIT' | 'CREDIT' | 'PAYMENT' | 'ADJUSTMENT';

export type InvoicePaymentStatus = 'UNPAID' | 'PARTIAL' | 'PAID';

export type NotificationType =
  | 'ACCOUNT_APPROVED'
  | 'ACCOUNT_REJECTED'
  | 'NEW_PRODUCT'
  | 'ENQUIRY_UPDATE'
  | 'COMPLAINT_UPDATE'
  | 'INVOICE_UPLOADED'
  | 'BUSINESS_NOTICE';

export type StaffRole =
  | 'SUPER_ADMIN'
  | 'OWNER'
  | 'MANAGER'
  | 'SALES_STAFF'
  | 'INVENTORY_MANAGER'
  | 'BILLING_STAFF'
  | 'DELIVERY_STAFF'
  | 'SUPPORT_STAFF';

export type HomepageSectionId =
  | 'hero'
  | 'delivery'
  | 'about'
  | 'services'
  | 'categories'
  | 'why-choose'
  | 'support';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  role: 'customer';
  status: CustomerStatus;
  pharmacyName: string;
  ownerName: string;
  phone: string;
  city: string;
  address: string;
  drugLicenceNumber: string;
  gstNumber: string;
  businessType: string;
  drugLicenceDocUrl?: string;
  gstCertificateUrl?: string;
  creditLimit?: number;
  specialDiscountEnabled?: boolean;
  specialDiscountPercent?: number;
  deletionRequested: boolean;
  adminNote: string;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  displayOrder: number;
  isActive: boolean;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface Product {
  id: string;
  name: string;
  brand: string;
  manufacturer: string;
  composition: string;
  categoryId: string;
  categoryName: string;
  packSize: string;
  description: string;
  imageUrl: string;
  availabilityStatus: AvailabilityStatus;
  sku: string;
  barcode?: string;
  hsnCode?: string;
  mrp?: number;
  purchasePrice?: number;
  wholesalePrice?: number;
  discountPercent?: number;
  gstPercent?: number;
  minOrderQty?: number;
  stockQty?: number;
  batchDetails: string;
  expiryDate?: string;
  isPublished: boolean;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface CustomerSpecialPrice {
  id: string;
  customerId: string;
  customerLabel: string;
  productId: string;
  productName: string;
  specialPrice: number;
  note: string;
  updatedBy: string;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface PriceHistoryEntry {
  id: string;
  productId: string;
  productName: string;
  oldMrp: number;
  newMrp: number;
  oldPurchasePrice: number;
  newPurchasePrice: number;
  oldWholesalePrice: number;
  newWholesalePrice: number;
  oldDiscountPercent: number;
  newDiscountPercent: number;
  changedBy: string;
  reason: string;
  createdAt?: string | null;
}

export interface InventoryBatch {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  batchNumber: string;
  expiryDate: string;
  quantity: number;
  damagedQty: number;
  returnedQty: number;
  purchaseRate: number;
  mrp: number;
  supplierName: string;
  warehouseLocation: string;
  notes: string;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface SupplierRecord {
  id: string;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  gstNumber: string;
  city: string;
  address: string;
  openingBalance: number;
  notes: string;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface PurchaseRecord {
  id: string;
  supplierId: string;
  supplierName: string;
  billNumber: string;
  billDate: string;
  productId: string;
  productName: string;
  batchNumber: string;
  expiryDate: string;
  quantity: number;
  purchaseRate: number;
  gstPercent: number;
  totalAmount: number;
  paymentStatus: InvoicePaymentStatus;
  notes: string;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface ExpenseRecord {
  id: string;
  expenseDate: string;
  category: string;
  description: string;
  amount: number;
  paymentMode: string;
  referenceNo: string;
  recordedBy: string;
  createdAt?: string | null;
}

export interface ReturnRequestRecord {
  id: string;
  orderId: string;
  enquiryCode: string;
  customerId: string;
  customerName: string;
  reason: string;
  itemsSummary: string;
  refundAmount: number;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'PROCESSED';
  adminNote: string;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface StaffAccount {
  id: string;
  email: string;
  displayName: string;
  role: StaffRole;
  allowedModules: AdminModule[];
  isActive: boolean;
  createdBy: string;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface ConnectEnquiry {
  id: string;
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
  status: ConnectEnquiryStatus;
  internalNotes: string;
  userId: string;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface OrderEnquiryItem {
  productId: string;
  productName: string;
  brand: string;
  sku: string;
  packSize: string;
  quantity: number;
  hsnCode?: string;
  batchNumber?: string;
  expiryDate?: string;
  mrp?: number;
  agreedUnitPrice?: number;
  purchaseCost?: number;
  discountPercent?: number;
  gstPercent?: number;
}

export interface OrderEnquiry {
  id: string;
  enquiryCode: string;
  customerId: string;
  customerName: string;
  pharmacyName: string;
  customerEmail: string;
  customerPhone?: string;
  deliveryAddress?: string;
  drugLicenceNumber?: string;
  paymentMode?: string;
  orderSource?: 'PORTAL' | 'EMD_STORE';
  items: OrderEnquiryItem[];
  notes: string;
  quotationInfo: string;
  status: OrderEnquiryStatus;
  deliveryCity?: string;
  deliveryPincode?: string;
  assignedDeliveryStaff?: string;
  syncedToErp?: boolean;
  invoiceGenerated?: boolean;
  subtotalAmount?: number;
  taxAmount?: number;
  totalAmount?: number;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface OrderStatusMirror {
  enquiryCode: string;
  status: OrderEnquiryStatus;
  deliveryCity?: string;
  updatedAt?: string | null;
}

export interface Complaint {
  id: string;
  ticketId: string;
  customerId: string;
  customerName: string;
  pharmacyName?: string;
  email: string;
  phone: string;
  category: ComplaintCategory;
  priority?: ComplaintPriority;
  linkedOrderId?: string;
  linkedOrderCode?: string;
  batchOrInvoiceRef?: string;
  subject: string;
  description: string;
  attachmentName: string;
  attachmentUrl: string;
  status: ComplaintStatus;
  /** Kept empty for customer safety; real private notes live in /complaint_internal_notes */
  internalNotes: string;
  assignedStaffEmail?: string;
  assignedStaffName?: string;
  responseDueAt?: string | null;
  resolutionDueAt?: string | null;
  firstResponseAt?: string | null;
  resolvedAt?: string | null;
  isEscalated?: boolean;
  rejectionReason?: string;
  reopenedCount?: number;
  reopenReason?: string;
  rating?: number;
  feedbackComment?: string;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface ComplaintInternalNote {
  id: string;
  complaintId: string;
  ticketId: string;
  authorEmail: string;
  authorName: string;
  note: string;
  createdAt?: string | null;
}

export interface ComplaintAuditEntry {
  id: string;
  complaintId: string;
  ticketId: string;
  actorEmail: string;
  actorRole: 'customer' | 'staff' | 'admin' | 'system';
  action: string;
  previousStatus?: string;
  newStatus?: string;
  details: string;
  createdAt?: string | null;
}

export interface ComplaintStatusMirror {
  ticketId: string;
  category: string;
  priority?: ComplaintPriority;
  status: ComplaintStatus;
  updatedAt?: string | null;
}

export interface ComplaintMessage {
  id: string;
  complaintId: string;
  complaintOwnerId: string;
  senderId: string;
  senderRole: 'customer' | 'admin';
  senderName: string;
  message: string;
  attachmentName?: string;
  attachmentUrl?: string;
  createdAt?: string | null;
}

export interface LedgerEntry {
  id: string;
  customerId: string;
  entryDate: string;
  referenceNo: string;
  description: string;
  entryType: LedgerEntryType;
  amount: number;
  correctionNote: string;
  createdBy: string;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface InvoiceLineItem {
  productName: string;
  hsnCode: string;
  batchNumber: string;
  expiryDate: string;
  quantity: number;
  mrp: number;
  unitRate: number;
  discountPercent: number;
  gstPercent: number;
  taxableValue: number;
  cgst: number;
  sgst: number;
  igst: number;
  lineTotal: number;
}

export interface InvoiceRecord {
  id: string;
  customerId: string;
  orderId?: string;
  invoiceNumber: string;
  invoiceDate: string;
  totalAmount: number;
  taxableAmount?: number;
  cgstAmount?: number;
  sgstAmount?: number;
  igstAmount?: number;
  isInterState?: boolean;
  isCreditNote?: boolean;
  lineItems?: InvoiceLineItem[];
  paymentStatus: InvoicePaymentStatus;
  pdfUrl: string;
  pdfFileName: string;
  notes: string;
  uploadedBy: string;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface NotificationItem {
  id: string;
  targetUserId: string;
  type: NotificationType;
  title: string;
  message: string;
  isRead: boolean;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface AnnouncementItem {
  id: string;
  title: string;
  message: string;
  audience: 'PUBLIC' | 'CUSTOMERS';
  isActive: boolean;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface SiteContent {
  heroHeading: string;
  heroDescription: string;
  aboutTitle: string;
  aboutBody: string;
  contactPhone: string;
  contactEmail: string;
  contactAddress: string;
  supportHours: string;
  footerNotice: string;
  // Extended Website Builder & Business Settings (all optional for backwards compat)
  companyName?: string;
  websiteTitle?: string;
  logoUrl?: string;
  faviconUrl?: string;
  primaryColor?: string;
  secondaryColor?: string;
  fontStyle?: 'jakarta' | 'manrope' | 'dm-sans';
  bannerImageUrl?: string;
  heroSubheading?: string;
  whatsappNumber?: string;
  callNumber?: string;
  socialInstagram?: string;
  socialFacebook?: string;
  sectionOrder?: HomepageSectionId[];
  hiddenSections?: HomepageSectionId[];
  termsBody?: string;
  privacyBody?: string;
  returnPolicyBody?: string;
  seoTitle?: string;
  seoDescription?: string;
  maxDiscountPercent?: number;
  lowStockThreshold?: number;
  nearExpiryDays?: number;
  deliveryCities?: string[];
  deliveryPincodes?: string[];
  businessDrugLicence?: string;
  businessGstNumber?: string;
  whatsappTemplateApproval?: string;
  whatsappTemplateOrder?: string;
  whatsappTemplateDispatch?: string;
  whatsappTemplatePayment?: string;
  // EMD CARE SLA Settings (hours)
  slaResponseHours?: number;
  slaResolutionHoursUrgent?: number;
  slaResolutionHoursHigh?: number;
  slaResolutionHoursMedium?: number;
  slaResolutionHoursLow?: number;
  updatedAt?: string | null;
}

export interface AdminLogEntry {
  id: string;
  adminEmail: string;
  action: string;
  targetCollection: string;
  targetId: string;
  details: string;
  createdAt?: string | null;
}

export type PublicPage =
  | 'home'
  | 'store'
  | 'about'
  | 'products'
  | 'categories'
  | 'connect'
  | 'help'
  | 'contact'
  | 'privacy'
  | 'terms'
  | 'returns'
  | 'policies'
  | 'payments'
  | 'customer-login'
  | 'admin-login';

export type CustomerModule =
  | 'overview'
  | 'profile'
  | 'catalogue'
  | 'enquiry-cart'
  | 'orders'
  | 'returns'
  | 'connect'
  | 'complaints'
  | 'help'
  | 'notifications'
  | 'ledger'
  | 'invoices'
  | 'settings';

export type AdminModule =
  | 'overview'
  | 'customers'
  | 'approvals'
  | 'products'
  | 'pricing'
  | 'categories'
  | 'import-export'
  | 'inventory'
  | 'suppliers'
  | 'expenses'
  | 'connect-enquiries'
  | 'order-enquiries'
  | 'returns'
  | 'complaints'
  | 'ledger'
  | 'invoices'
  | 'notifications'
  | 'cms'
  | 'policies'
  | 'analytics'
  | 'staff'
  | 'logs'
  | 'settings';
