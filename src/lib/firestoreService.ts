import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import {
  db,
  handleFirestoreError,
  OperationType,
  storage,
  toIsoString,
} from './firebase';
import {
  AUTHORIZED_ADMIN_EMAIL,
  calculateGstInvoiceTotals,
  computeComplaintSlaDeadlines,
  DEFAULT_SITE_CONTENT,
  generateEnquiryCode,
  generateTicketId,
  getSlaConfigFromSiteContent,
  isGuestStoreOrder,
  sanitizeCategorySlug,
  sanitizeExternalUrl,
  staffDocIdFromEmail,
  SUPPORT_WHATSAPP_E164,
} from './businessLogic';
import type {
  AdminLogEntry,
  AdminModule,
  AnnouncementItem,
  AvailabilityStatus,
  Category,
  Complaint,
  ComplaintAuditEntry,
  ComplaintCategory,
  ComplaintInternalNote,
  ComplaintMessage,
  ComplaintPriority,
  ComplaintStatus,
  ComplaintStatusMirror,
  ConnectEnquiry,
  ConnectEnquiryStatus,
  CustomerSpecialPrice,
  CustomerStatus,
  ExpenseRecord,
  HomepageSectionId,
  InventoryBatch,
  InvoiceLineItem,
  InvoicePaymentStatus,
  InvoiceRecord,
  LedgerEntry,
  LedgerEntryType,
  NotificationItem,
  NotificationType,
  OrderEnquiry,
  OrderEnquiryItem,
  OrderEnquiryStatus,
  PriceHistoryEntry,
  Product,
  PurchaseRecord,
  ReturnRequestRecord,
  SiteContent,
  StaffAccount,
  StaffRole,
  SupplierRecord,
  UserProfile,
} from '../types/emd';

function randomDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

function clamp(str: string | undefined | null, maxLen: number): string {
  return (str ?? '').trim().slice(0, maxLen);
}

// ---------------------------------------------------------------------------
// File Uploads (Firebase Storage)
// ---------------------------------------------------------------------------
export async function uploadFileToStorage(
  folder: 'products' | 'invoices' | 'complaints' | 'documents' | 'branding',
  file: File
): Promise<{ url: string; fileName: string }> {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
  const path = `${folder}/${Date.now()}_${safeName}`;
  const storageRef = ref(storage, path);
  await uploadBytes(storageRef, file);
  const url = await getDownloadURL(storageRef);
  return { url, fileName: safeName };
}

// ---------------------------------------------------------------------------
// Admin Audit Logging
// ---------------------------------------------------------------------------
export async function logAdminAction(
  adminEmail: string,
  action: string,
  targetCollection: string,
  targetId: string,
  details: string
): Promise<void> {
  const logId = randomDocId('log');
  const path = `admin_logs/${logId}`;
  const safeEmail = clamp(adminEmail, 160);
  try {
    await setDoc(doc(db, 'admin_logs', logId), {
      adminEmail: safeEmail.length >= 3 ? safeEmail : AUTHORIZED_ADMIN_EMAIL,
      action: clamp(action, 120) || 'ADMIN_ACTION',
      targetCollection: clamp(targetCollection, 60) || 'system',
      targetId: clamp(targetId, 128).replace(/[^a-zA-Z0-9_-]/g, '_') || 'doc',
      details: clamp(details, 1000),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchAdminLogs(): Promise<AdminLogEntry[]> {
  const path = 'admin_logs';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        adminEmail: String(data.adminEmail ?? ''),
        action: String(data.action ?? ''),
        targetCollection: String(data.targetCollection ?? ''),
        targetId: String(data.targetId ?? ''),
        details: String(data.details ?? ''),
        createdAt: toIsoString(data.createdAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

// ---------------------------------------------------------------------------
// Site Content / Full Website Builder & SLA Settings
// ---------------------------------------------------------------------------
export async function fetchSiteContent(): Promise<SiteContent> {
  try {
    const snap = await getDoc(doc(db, 'site_content', 'main'));
    if (!snap.exists()) return DEFAULT_SITE_CONTENT;
    const d = snap.data();
    return {
      ...DEFAULT_SITE_CONTENT,
      heroHeading: String(d.heroHeading || DEFAULT_SITE_CONTENT.heroHeading),
      heroDescription: String(d.heroDescription || DEFAULT_SITE_CONTENT.heroDescription),
      aboutTitle: String(d.aboutTitle || DEFAULT_SITE_CONTENT.aboutTitle),
      aboutBody: String(d.aboutBody || DEFAULT_SITE_CONTENT.aboutBody),
      contactPhone: String(d.contactPhone || DEFAULT_SITE_CONTENT.contactPhone),
      contactEmail: String(d.contactEmail || DEFAULT_SITE_CONTENT.contactEmail),
      contactAddress: String(d.contactAddress || DEFAULT_SITE_CONTENT.contactAddress),
      supportHours: String(d.supportHours || DEFAULT_SITE_CONTENT.supportHours),
      footerNotice: String(d.footerNotice || DEFAULT_SITE_CONTENT.footerNotice),
      companyName: String(d.companyName || DEFAULT_SITE_CONTENT.companyName),
      websiteTitle: String(d.websiteTitle || DEFAULT_SITE_CONTENT.websiteTitle),
      logoUrl: String(d.logoUrl || DEFAULT_SITE_CONTENT.logoUrl),
      faviconUrl: String(d.faviconUrl || DEFAULT_SITE_CONTENT.faviconUrl),
      primaryColor: String(d.primaryColor || DEFAULT_SITE_CONTENT.primaryColor),
      secondaryColor: String(d.secondaryColor || DEFAULT_SITE_CONTENT.secondaryColor),
      fontStyle: (d.fontStyle || DEFAULT_SITE_CONTENT.fontStyle) as SiteContent['fontStyle'],
      bannerImageUrl: String(d.bannerImageUrl || DEFAULT_SITE_CONTENT.bannerImageUrl),
      heroSubheading: String(d.heroSubheading || DEFAULT_SITE_CONTENT.heroSubheading),
      whatsappNumber: String(d.whatsappNumber || DEFAULT_SITE_CONTENT.whatsappNumber),
      callNumber: String(d.callNumber || DEFAULT_SITE_CONTENT.callNumber),
      socialInstagram: String(d.socialInstagram ?? ''),
      socialFacebook: String(d.socialFacebook ?? ''),
      sectionOrder: Array.isArray(d.sectionOrder)
        ? (d.sectionOrder as HomepageSectionId[])
        : DEFAULT_SITE_CONTENT.sectionOrder,
      hiddenSections: Array.isArray(d.hiddenSections)
        ? (d.hiddenSections as HomepageSectionId[])
        : [],
      termsBody: String(d.termsBody || DEFAULT_SITE_CONTENT.termsBody),
      privacyBody: String(d.privacyBody || DEFAULT_SITE_CONTENT.privacyBody),
      returnPolicyBody: String(d.returnPolicyBody || DEFAULT_SITE_CONTENT.returnPolicyBody),
      seoTitle: String(d.seoTitle || DEFAULT_SITE_CONTENT.seoTitle),
      seoDescription: String(d.seoDescription || DEFAULT_SITE_CONTENT.seoDescription),
      maxDiscountPercent: Number(d.maxDiscountPercent ?? DEFAULT_SITE_CONTENT.maxDiscountPercent),
      lowStockThreshold: Number(d.lowStockThreshold ?? DEFAULT_SITE_CONTENT.lowStockThreshold),
      nearExpiryDays: Number(d.nearExpiryDays ?? DEFAULT_SITE_CONTENT.nearExpiryDays),
      deliveryCities: Array.isArray(d.deliveryCities)
        ? d.deliveryCities.map(String)
        : DEFAULT_SITE_CONTENT.deliveryCities,
      deliveryPincodes: Array.isArray(d.deliveryPincodes)
        ? d.deliveryPincodes.map(String)
        : DEFAULT_SITE_CONTENT.deliveryPincodes,
      businessDrugLicence: String(d.businessDrugLicence ?? ''),
      businessGstNumber: String(d.businessGstNumber ?? ''),
      whatsappTemplateApproval: String(
        d.whatsappTemplateApproval || DEFAULT_SITE_CONTENT.whatsappTemplateApproval
      ),
      whatsappTemplateOrder: String(
        d.whatsappTemplateOrder || DEFAULT_SITE_CONTENT.whatsappTemplateOrder
      ),
      whatsappTemplateDispatch: String(
        d.whatsappTemplateDispatch || DEFAULT_SITE_CONTENT.whatsappTemplateDispatch
      ),
      whatsappTemplatePayment: String(
        d.whatsappTemplatePayment || DEFAULT_SITE_CONTENT.whatsappTemplatePayment
      ),
      slaResponseHours: Number(d.slaResponseHours ?? DEFAULT_SITE_CONTENT.slaResponseHours),
      slaResolutionHoursUrgent: Number(
        d.slaResolutionHoursUrgent ?? DEFAULT_SITE_CONTENT.slaResolutionHoursUrgent
      ),
      slaResolutionHoursHigh: Number(
        d.slaResolutionHoursHigh ?? DEFAULT_SITE_CONTENT.slaResolutionHoursHigh
      ),
      slaResolutionHoursMedium: Number(
        d.slaResolutionHoursMedium ?? DEFAULT_SITE_CONTENT.slaResolutionHoursMedium
      ),
      slaResolutionHoursLow: Number(
        d.slaResolutionHoursLow ?? DEFAULT_SITE_CONTENT.slaResolutionHoursLow
      ),
      updatedAt: toIsoString(d.updatedAt),
    };
  } catch {
    return DEFAULT_SITE_CONTENT;
  }
}

export async function saveSiteContent(
  content: SiteContent,
  adminEmail: string
): Promise<void> {
  const path = 'site_content/main';
  try {
    await setDoc(doc(db, 'site_content', 'main'), {
      heroHeading: clamp(content.heroHeading, 200),
      heroDescription: clamp(content.heroDescription, 600),
      aboutTitle: clamp(content.aboutTitle, 160),
      aboutBody: clamp(content.aboutBody, 2500),
      contactPhone: clamp(content.contactPhone, 30),
      contactEmail: clamp(content.contactEmail, 160),
      contactAddress: clamp(content.contactAddress, 400),
      supportHours: clamp(content.supportHours, 160),
      footerNotice: clamp(content.footerNotice, 400),
      companyName: clamp(content.companyName || 'EMD PHARMA', 120),
      websiteTitle: clamp(content.websiteTitle || DEFAULT_SITE_CONTENT.websiteTitle, 160),
      logoUrl: sanitizeExternalUrl(clamp(content.logoUrl || DEFAULT_SITE_CONTENT.logoUrl, 600)),
      faviconUrl: sanitizeExternalUrl(clamp(content.faviconUrl || DEFAULT_SITE_CONTENT.faviconUrl, 600)),
      primaryColor: clamp(content.primaryColor || '#159447', 20),
      secondaryColor: clamp(content.secondaryColor || '#1769AA', 20),
      fontStyle: content.fontStyle || 'jakarta',
      bannerImageUrl: sanitizeExternalUrl(clamp(content.bannerImageUrl || DEFAULT_SITE_CONTENT.bannerImageUrl, 600)),
      heroSubheading: clamp(content.heroSubheading || '', 160),
      whatsappNumber: clamp(content.whatsappNumber || '+91 7357204736', 30),
      callNumber: clamp(content.callNumber || '+91 8000540156', 30),
      socialInstagram: sanitizeExternalUrl(clamp(content.socialInstagram || '', 300)),
      socialFacebook: sanitizeExternalUrl(clamp(content.socialFacebook || '', 300)),
      sectionOrder: (content.sectionOrder || DEFAULT_SITE_CONTENT.sectionOrder || []).slice(0, 12),
      hiddenSections: (content.hiddenSections || []).slice(0, 12),
      termsBody: clamp(content.termsBody || DEFAULT_SITE_CONTENT.termsBody, 3000),
      privacyBody: clamp(content.privacyBody || DEFAULT_SITE_CONTENT.privacyBody, 3000),
      returnPolicyBody: clamp(content.returnPolicyBody || DEFAULT_SITE_CONTENT.returnPolicyBody, 3000),
      seoTitle: clamp(content.seoTitle || DEFAULT_SITE_CONTENT.seoTitle, 160),
      seoDescription: clamp(content.seoDescription || DEFAULT_SITE_CONTENT.seoDescription, 400),
      maxDiscountPercent: Math.max(0, Math.min(100, Number(content.maxDiscountPercent ?? 25))),
      lowStockThreshold: Math.max(0, Number(content.lowStockThreshold ?? 20)),
      nearExpiryDays: Math.max(1, Number(content.nearExpiryDays ?? 90)),
      deliveryCities: (content.deliveryCities || ['Bikaner', 'Nokha']).slice(0, 50),
      deliveryPincodes: (content.deliveryPincodes || []).slice(0, 200),
      businessDrugLicence: clamp(content.businessDrugLicence || '', 120),
      businessGstNumber: clamp(content.businessGstNumber || '', 40),
      whatsappTemplateApproval: clamp(content.whatsappTemplateApproval || '', 600),
      whatsappTemplateOrder: clamp(content.whatsappTemplateOrder || '', 600),
      whatsappTemplateDispatch: clamp(content.whatsappTemplateDispatch || '', 600),
      whatsappTemplatePayment: clamp(content.whatsappTemplatePayment || '', 600),
      slaResponseHours: Math.max(1, Number(content.slaResponseHours ?? 4)),
      slaResolutionHoursUrgent: Math.max(1, Number(content.slaResolutionHoursUrgent ?? 12)),
      slaResolutionHoursHigh: Math.max(1, Number(content.slaResolutionHoursHigh ?? 24)),
      slaResolutionHoursMedium: Math.max(1, Number(content.slaResolutionHoursMedium ?? 48)),
      slaResolutionHoursLow: Math.max(1, Number(content.slaResolutionHoursLow ?? 72)),
      updatedAt: serverTimestamp(),
    });
    await logAdminAction(
      adminEmail,
      'UPDATE_SITE_CONTENT',
      'site_content',
      'main',
      'Published Website Builder, Branding, Delivery Zones, and SLA settings.'
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function resetSiteContentToDefault(adminEmail: string): Promise<SiteContent> {
  await saveSiteContent(DEFAULT_SITE_CONTENT, adminEmail);
  await logAdminAction(
    adminEmail,
    'RESET_SITE_CONTENT',
    'site_content',
    'main',
    'Reset Website Builder and business settings to factory defaults.'
  );
  return DEFAULT_SITE_CONTENT;
}

// ---------------------------------------------------------------------------
// Categories & Products (with Dynamic Pricing & Price Change History)
// ---------------------------------------------------------------------------
export async function fetchCategories(includeInactive = false): Promise<Category[]> {
  const path = 'categories';
  try {
    const q = includeInactive
      ? query(collection(db, path), limit(100))
      : query(collection(db, path), where('isActive', '==', true), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: String(data.name ?? ''),
          slug: String(data.slug ?? ''),
          description: String(data.description ?? ''),
          displayOrder: Number(data.displayOrder ?? 0),
          isActive: Boolean(data.isActive),
          createdAt: toIsoString(data.createdAt),
          updatedAt: toIsoString(data.updatedAt),
        };
      })
      .sort((a, b) => a.displayOrder - b.displayOrder || a.name.localeCompare(b.name));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export const STANDARD_PHARMA_CATEGORIES: Array<{
  name: string;
  description: string;
  displayOrder: number;
}> = [
  { name: 'Tablets & Capsules', description: 'Prescription & OTC oral solid dosage formulations', displayOrder: 1 },
  { name: 'Syrups & Suspensions', description: 'Pediatric and adult oral liquids, tonics & dry syrups', displayOrder: 2 },
  { name: 'Injections & IV Fluids', description: 'Hospital injectables, vials, ampoules & infusion fluids', displayOrder: 3 },
  { name: 'Ointments, Creams & Drops', description: 'Topical dermatology creams, eye/ear/nasal drops', displayOrder: 4 },
  { name: 'Surgical & Medical Devices', description: 'Syringes, gloves, bandages, glucometers & hospital disposables', displayOrder: 5 },
  { name: 'Ayurvedic, OTC & Wellness', description: 'Immunity, nutrition, ORS, vitamins & general pharmacy OTC range', displayOrder: 6 },
];

export async function createCategory(
  input: { name: string; description: string; displayOrder: number; isActive: boolean },
  adminEmail: string
): Promise<Category> {
  const cleanName = clamp(input.name, 100);
  if (!cleanName) {
    throw new Error('Please enter a category name.');
  }
  const slug = sanitizeCategorySlug(cleanName);
  const id = randomDocId('cat');
  const path = `categories/${id}`;
  try {
    await setDoc(doc(db, 'categories', id), {
      name: cleanName,
      slug,
      description: clamp(input.description, 400),
      displayOrder: Number(input.displayOrder) || 0,
      isActive: Boolean(input.isActive),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logAdminAction(adminEmail, 'CREATE_CATEGORY', 'categories', id, `Created category ${cleanName}`);
    return {
      id,
      name: cleanName,
      slug,
      description: clamp(input.description, 400),
      displayOrder: Number(input.displayOrder) || 0,
      isActive: Boolean(input.isActive),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function seedStandardPharmaCategories(
  existingCategories: Category[],
  adminEmail: string
): Promise<Category[]> {
  const existingLower = new Set(existingCategories.map((c) => c.name.trim().toLowerCase()));
  const created: Category[] = [];
  for (const preset of STANDARD_PHARMA_CATEGORIES) {
    if (existingLower.has(preset.name.toLowerCase())) continue;
    const cat = await createCategory(
      {
        name: preset.name,
        description: preset.description,
        displayOrder: preset.displayOrder,
        isActive: true,
      },
      adminEmail
    );
    created.push(cat);
  }
  return created;
}

export async function updateCategory(
  id: string,
  input: { name: string; description: string; displayOrder: number; isActive: boolean },
  adminEmail: string
): Promise<void> {
  const path = `categories/${id}`;
  try {
    const cleanName = clamp(input.name, 100);
    const slug = sanitizeCategorySlug(cleanName, id);
    await updateDoc(doc(db, 'categories', id), {
      name: cleanName,
      slug,
      description: clamp(input.description, 400),
      displayOrder: Number(input.displayOrder) || 0,
      isActive: Boolean(input.isActive),
      updatedAt: serverTimestamp(),
    });
    await logAdminAction(adminEmail, 'UPDATE_CATEGORY', 'categories', id, `Updated category ${cleanName}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteCategory(id: string, adminEmail: string): Promise<void> {
  const path = `categories/${id}`;
  try {
    await deleteDoc(doc(db, 'categories', id));
    await logAdminAction(adminEmail, 'DELETE_CATEGORY', 'categories', id, `Deleted category ${id}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fetchProducts(includeUnpublished = false): Promise<Product[]> {
  const path = 'products';
  try {
    const q = includeUnpublished
      ? query(collection(db, path), limit(400))
      : query(collection(db, path), where('isPublished', '==', true), limit(400));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: String(data.name ?? ''),
          brand: String(data.brand ?? ''),
          manufacturer: String(data.manufacturer ?? ''),
          composition: String(data.composition ?? ''),
          categoryId: String(data.categoryId ?? ''),
          categoryName: String(data.categoryName ?? ''),
          packSize: String(data.packSize ?? ''),
          description: String(data.description ?? ''),
          imageUrl: String(data.imageUrl ?? ''),
          availabilityStatus: (data.availabilityStatus || 'ON_REQUEST') as AvailabilityStatus,
          sku: String(data.sku ?? ''),
          barcode: String(data.barcode ?? ''),
          hsnCode: String(data.hsnCode ?? ''),
          mrp: Number(data.mrp ?? 0),
          purchasePrice: Number(data.purchasePrice ?? 0),
          wholesalePrice: Number(data.wholesalePrice ?? 0),
          discountPercent: Number(data.discountPercent ?? 0),
          gstPercent: Number(data.gstPercent ?? 12),
          minOrderQty: Number(data.minOrderQty ?? 1),
          stockQty: Number(data.stockQty ?? 0),
          batchDetails: String(data.batchDetails ?? ''),
          expiryDate: String(data.expiryDate ?? ''),
          isPublished: Boolean(data.isPublished),
          createdAt: toIsoString(data.createdAt),
          updatedAt: toIsoString(data.updatedAt),
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createProduct(
  input: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>,
  adminEmail: string
): Promise<string> {
  const id = randomDocId('prod');
  const path = `products/${id}`;
  try {
    await setDoc(doc(db, 'products', id), {
      name: clamp(input.name, 160),
      brand: clamp(input.brand, 120),
      manufacturer: clamp(input.manufacturer, 160),
      composition: clamp(input.composition, 300),
      categoryId: clamp(input.categoryId, 128),
      categoryName: clamp(input.categoryName, 100),
      packSize: clamp(input.packSize, 80),
      description: clamp(input.description, 1500),
      imageUrl: sanitizeExternalUrl(clamp(input.imageUrl, 600)),
      availabilityStatus: input.availabilityStatus,
      sku: clamp(input.sku, 64),
      barcode: clamp(input.barcode || '', 64),
      hsnCode: clamp(input.hsnCode || '3004', 20),
      mrp: Math.max(0, Number(input.mrp) || 0),
      purchasePrice: Math.max(0, Number(input.purchasePrice) || 0),
      wholesalePrice: Math.max(0, Number(input.wholesalePrice) || 0),
      discountPercent: Math.max(0, Math.min(100, Number(input.discountPercent) || 0)),
      gstPercent: Math.max(0, Math.min(28, Number(input.gstPercent ?? 12))),
      minOrderQty: Math.max(1, Math.floor(Number(input.minOrderQty) || 1)),
      stockQty: Math.max(0, Math.floor(Number(input.stockQty) || 0)),
      batchDetails: clamp(input.batchDetails, 200),
      expiryDate: clamp(input.expiryDate || '', 20),
      isPublished: Boolean(input.isPublished),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logAdminAction(
      adminEmail,
      'CREATE_PRODUCT',
      'products',
      id,
      `Added product ${input.name} (${input.sku}), Wholesale ₹${input.wholesalePrice ?? 0}`
    );
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateProduct(
  id: string,
  input: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>,
  adminEmail: string,
  previousProduct?: Product | null,
  priceChangeReason = 'Catalog rate update'
): Promise<void> {
  const path = `products/${id}`;
  try {
    const nextMrp = Math.max(0, Number(input.mrp) || 0);
    const nextPurchase = Math.max(0, Number(input.purchasePrice) || 0);
    const nextWholesale = Math.max(0, Number(input.wholesalePrice) || 0);
    const nextDiscount = Math.max(0, Math.min(100, Number(input.discountPercent) || 0));

    await updateDoc(doc(db, 'products', id), {
      name: clamp(input.name, 160),
      brand: clamp(input.brand, 120),
      manufacturer: clamp(input.manufacturer, 160),
      composition: clamp(input.composition, 300),
      categoryId: clamp(input.categoryId, 128),
      categoryName: clamp(input.categoryName, 100),
      packSize: clamp(input.packSize, 80),
      description: clamp(input.description, 1500),
      imageUrl: sanitizeExternalUrl(clamp(input.imageUrl, 600)),
      availabilityStatus: input.availabilityStatus,
      sku: clamp(input.sku, 64),
      barcode: clamp(input.barcode || '', 64),
      hsnCode: clamp(input.hsnCode || '3004', 20),
      mrp: nextMrp,
      purchasePrice: nextPurchase,
      wholesalePrice: nextWholesale,
      discountPercent: nextDiscount,
      gstPercent: Math.max(0, Math.min(28, Number(input.gstPercent ?? 12))),
      minOrderQty: Math.max(1, Math.floor(Number(input.minOrderQty) || 1)),
      stockQty: Math.max(0, Math.floor(Number(input.stockQty) || 0)),
      batchDetails: clamp(input.batchDetails, 200),
      expiryDate: clamp(input.expiryDate || '', 20),
      isPublished: Boolean(input.isPublished),
      updatedAt: serverTimestamp(),
    });

    if (previousProduct) {
      const oldMrp = Number(previousProduct.mrp ?? 0);
      const oldPurchase = Number(previousProduct.purchasePrice ?? 0);
      const oldWholesale = Number(previousProduct.wholesalePrice ?? 0);
      const oldDiscount = Number(previousProduct.discountPercent ?? 0);
      if (
        oldMrp !== nextMrp ||
        oldPurchase !== nextPurchase ||
        oldWholesale !== nextWholesale ||
        oldDiscount !== nextDiscount
      ) {
        const histId = randomDocId('phist');
        await setDoc(doc(db, 'price_history', histId), {
          productId: id,
          productName: clamp(input.name, 160),
          oldMrp,
          newMrp: nextMrp,
          oldPurchasePrice: oldPurchase,
          newPurchasePrice: nextPurchase,
          oldWholesalePrice: oldWholesale,
          newWholesalePrice: nextWholesale,
          oldDiscountPercent: oldDiscount,
          newDiscountPercent: nextDiscount,
          changedBy: clamp(adminEmail, 160),
          reason: clamp(priceChangeReason, 400),
          createdAt: serverTimestamp(),
        });
      }
    }

    await logAdminAction(
      adminEmail,
      'UPDATE_PRODUCT',
      'products',
      id,
      `Updated product ${input.name} (${input.sku}), Wholesale ₹${nextWholesale}`
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function duplicateProduct(product: Product, adminEmail: string): Promise<string> {
  return createProduct(
    {
      ...product,
      name: `${product.name} (Copy)`.slice(0, 160),
      sku: `${product.sku}-COPY-${Math.random().toString(36).slice(2, 5).toUpperCase()}`.slice(0, 64),
      isPublished: false,
    },
    adminEmail
  );
}

export async function deleteProduct(id: string, productName: string, adminEmail: string): Promise<void> {
  const path = `products/${id}`;
  try {
    await deleteDoc(doc(db, 'products', id));
    await logAdminAction(adminEmail, 'DELETE_PRODUCT', 'products', id, `Deleted product ${productName}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Customer-Specific Pricing & Immutable Price History
// ---------------------------------------------------------------------------
export async function fetchCustomerSpecialPrices(customerId?: string): Promise<CustomerSpecialPrice[]> {
  const path = 'customer_prices';
  try {
    const q = customerId
      ? query(collection(db, path), where('customerId', '==', customerId), limit(300))
      : query(collection(db, path), limit(400));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        customerId: String(data.customerId ?? ''),
        customerLabel: String(data.customerLabel ?? ''),
        productId: String(data.productId ?? ''),
        productName: String(data.productName ?? ''),
        specialPrice: Number(data.specialPrice ?? 0),
        note: String(data.note ?? ''),
        updatedBy: String(data.updatedBy ?? ''),
        createdAt: toIsoString(data.createdAt),
        updatedAt: toIsoString(data.updatedAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function upsertCustomerSpecialPrice(
  input: {
    customerId: string;
    customerLabel: string;
    productId: string;
    productName: string;
    specialPrice: number;
    note: string;
  },
  adminEmail: string
): Promise<string> {
  const id = `${input.customerId}_${input.productId}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `customer_prices/${id}`;
  try {
    const existing = await getDoc(doc(db, 'customer_prices', id));
    if (existing.exists()) {
      await updateDoc(doc(db, 'customer_prices', id), {
        customerLabel: clamp(input.customerLabel, 160),
        productName: clamp(input.productName, 160),
        specialPrice: Math.max(0, Number(input.specialPrice) || 0),
        note: clamp(input.note, 300),
        updatedBy: clamp(adminEmail, 160),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'customer_prices', id), {
        customerId: clamp(input.customerId, 128),
        customerLabel: clamp(input.customerLabel, 160),
        productId: clamp(input.productId, 128),
        productName: clamp(input.productName, 160),
        specialPrice: Math.max(0, Number(input.specialPrice) || 0),
        note: clamp(input.note, 300),
        updatedBy: clamp(adminEmail, 160),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await logAdminAction(
      adminEmail,
      'SET_CUSTOMER_SPECIAL_PRICE',
      'customer_prices',
      id,
      `Set special rate ₹${input.specialPrice} for ${input.customerLabel} on ${input.productName}`
    );
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteCustomerSpecialPrice(id: string, adminEmail: string): Promise<void> {
  const path = `customer_prices/${id}`;
  try {
    await deleteDoc(doc(db, 'customer_prices', id));
    await logAdminAction(adminEmail, 'DELETE_CUSTOMER_SPECIAL_PRICE', 'customer_prices', id, `Removed customer special rate ${id}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fetchPriceHistory(): Promise<PriceHistoryEntry[]> {
  const path = 'price_history';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        productId: String(data.productId ?? ''),
        productName: String(data.productName ?? ''),
        oldMrp: Number(data.oldMrp ?? 0),
        newMrp: Number(data.newMrp ?? 0),
        oldPurchasePrice: Number(data.oldPurchasePrice ?? 0),
        newPurchasePrice: Number(data.newPurchasePrice ?? 0),
        oldWholesalePrice: Number(data.oldWholesalePrice ?? 0),
        newWholesalePrice: Number(data.newWholesalePrice ?? 0),
        oldDiscountPercent: Number(data.oldDiscountPercent ?? 0),
        newDiscountPercent: Number(data.newDiscountPercent ?? 0),
        changedBy: String(data.changedBy ?? ''),
        reason: String(data.reason ?? ''),
        createdAt: toIsoString(data.createdAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

// ---------------------------------------------------------------------------
// ERP: Batch Inventory, Suppliers, Purchases, Expenses, Returns, Staff RBAC
// ---------------------------------------------------------------------------
export async function fetchInventoryBatches(): Promise<InventoryBatch[]> {
  const path = 'inventory_batches';
  try {
    const snap = await getDocs(query(collection(db, path), limit(400)));
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          productId: String(data.productId ?? ''),
          productName: String(data.productName ?? ''),
          sku: String(data.sku ?? ''),
          batchNumber: String(data.batchNumber ?? ''),
          expiryDate: String(data.expiryDate ?? ''),
          quantity: Number(data.quantity ?? 0),
          damagedQty: Number(data.damagedQty ?? 0),
          returnedQty: Number(data.returnedQty ?? 0),
          purchaseRate: Number(data.purchaseRate ?? 0),
          mrp: Number(data.mrp ?? 0),
          supplierName: String(data.supplierName ?? ''),
          warehouseLocation: String(data.warehouseLocation ?? ''),
          notes: String(data.notes ?? ''),
          createdAt: toIsoString(data.createdAt),
          updatedAt: toIsoString(data.updatedAt),
        };
      })
      .sort((a, b) => (a.expiryDate || '9999').localeCompare(b.expiryDate || '9999'));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createInventoryBatch(
  input: Omit<InventoryBatch, 'id' | 'createdAt' | 'updatedAt'>,
  adminEmail: string
): Promise<string> {
  const id = randomDocId('bat');
  const path = `inventory_batches/${id}`;
  try {
    await setDoc(doc(db, 'inventory_batches', id), {
      productId: clamp(input.productId, 128),
      productName: clamp(input.productName, 160),
      sku: clamp(input.sku, 64),
      batchNumber: clamp(input.batchNumber, 80),
      expiryDate: clamp(input.expiryDate, 20),
      quantity: Math.max(0, Math.floor(Number(input.quantity) || 0)),
      damagedQty: Math.max(0, Math.floor(Number(input.damagedQty) || 0)),
      returnedQty: Math.max(0, Math.floor(Number(input.returnedQty) || 0)),
      purchaseRate: Math.max(0, Number(input.purchaseRate) || 0),
      mrp: Math.max(0, Number(input.mrp) || 0),
      supplierName: clamp(input.supplierName, 160),
      warehouseLocation: clamp(input.warehouseLocation, 120),
      notes: clamp(input.notes, 500),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logAdminAction(
      adminEmail,
      'ADD_INVENTORY_BATCH',
      'inventory_batches',
      id,
      `Added batch ${input.batchNumber} (${input.quantity} units) for ${input.productName}`
    );
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateInventoryBatch(
  id: string,
  updates: Partial<Pick<InventoryBatch, 'quantity' | 'damagedQty' | 'returnedQty' | 'warehouseLocation' | 'notes'>>,
  adminEmail: string
): Promise<void> {
  const path = `inventory_batches/${id}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.quantity !== undefined) payload.quantity = Math.max(0, Math.floor(Number(updates.quantity) || 0));
    if (updates.damagedQty !== undefined) payload.damagedQty = Math.max(0, Math.floor(Number(updates.damagedQty) || 0));
    if (updates.returnedQty !== undefined) payload.returnedQty = Math.max(0, Math.floor(Number(updates.returnedQty) || 0));
    if (updates.warehouseLocation !== undefined) payload.warehouseLocation = clamp(updates.warehouseLocation, 120);
    if (updates.notes !== undefined) payload.notes = clamp(updates.notes, 500);
    await updateDoc(doc(db, 'inventory_batches', id), payload);
    await logAdminAction(adminEmail, 'UPDATE_INVENTORY_BATCH', 'inventory_batches', id, `Updated batch stock ${id}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function fetchSuppliers(): Promise<SupplierRecord[]> {
  const path = 'suppliers';
  try {
    const snap = await getDocs(query(collection(db, path), limit(200)));
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: String(data.name ?? ''),
          contactPerson: String(data.contactPerson ?? ''),
          phone: String(data.phone ?? ''),
          email: String(data.email ?? ''),
          gstNumber: String(data.gstNumber ?? ''),
          city: String(data.city ?? ''),
          address: String(data.address ?? ''),
          openingBalance: Number(data.openingBalance ?? 0),
          notes: String(data.notes ?? ''),
          createdAt: toIsoString(data.createdAt),
          updatedAt: toIsoString(data.updatedAt),
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createSupplier(
  input: Omit<SupplierRecord, 'id' | 'createdAt' | 'updatedAt'>,
  adminEmail: string
): Promise<string> {
  const id = randomDocId('sup');
  const path = `suppliers/${id}`;
  try {
    await setDoc(doc(db, 'suppliers', id), {
      name: clamp(input.name, 160),
      contactPerson: clamp(input.contactPerson, 120),
      phone: clamp(input.phone, 24),
      email: clamp(input.email, 160),
      gstNumber: clamp(input.gstNumber, 40),
      city: clamp(input.city, 80),
      address: clamp(input.address, 400),
      openingBalance: Number(input.openingBalance) || 0,
      notes: clamp(input.notes, 500),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logAdminAction(adminEmail, 'CREATE_SUPPLIER', 'suppliers', id, `Added supplier ${input.name}`);
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchPurchases(): Promise<PurchaseRecord[]> {
  const path = 'purchases';
  try {
    const snap = await getDocs(query(collection(db, path), limit(300)));
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          supplierId: String(data.supplierId ?? ''),
          supplierName: String(data.supplierName ?? ''),
          billNumber: String(data.billNumber ?? ''),
          billDate: String(data.billDate ?? ''),
          productId: String(data.productId ?? ''),
          productName: String(data.productName ?? ''),
          batchNumber: String(data.batchNumber ?? ''),
          expiryDate: String(data.expiryDate ?? ''),
          quantity: Number(data.quantity ?? 0),
          purchaseRate: Number(data.purchaseRate ?? 0),
          gstPercent: Number(data.gstPercent ?? 12),
          totalAmount: Number(data.totalAmount ?? 0),
          paymentStatus: (data.paymentStatus || 'UNPAID') as InvoicePaymentStatus,
          notes: String(data.notes ?? ''),
          createdAt: toIsoString(data.createdAt),
          updatedAt: toIsoString(data.updatedAt),
        };
      })
      .sort((a, b) => b.billDate.localeCompare(a.billDate));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createPurchaseWithBatchInward(
  input: Omit<PurchaseRecord, 'id' | 'createdAt' | 'updatedAt'> & { sku?: string; mrp?: number },
  adminEmail: string
): Promise<string> {
  const id = randomDocId('pur');
  const path = `purchases/${id}`;
  try {
    await setDoc(doc(db, 'purchases', id), {
      supplierId: clamp(input.supplierId, 128),
      supplierName: clamp(input.supplierName, 160),
      billNumber: clamp(input.billNumber, 80),
      billDate: clamp(input.billDate, 20),
      productId: clamp(input.productId, 128),
      productName: clamp(input.productName, 160),
      batchNumber: clamp(input.batchNumber, 80),
      expiryDate: clamp(input.expiryDate, 20),
      quantity: Math.max(1, Math.floor(Number(input.quantity) || 1)),
      purchaseRate: Math.max(0, Number(input.purchaseRate) || 0),
      gstPercent: Math.max(0, Math.min(28, Number(input.gstPercent) || 0)),
      totalAmount: Math.max(0, Number(input.totalAmount) || 0),
      paymentStatus: input.paymentStatus,
      notes: clamp(input.notes, 500),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (input.productId && input.batchNumber) {
      await createInventoryBatch(
        {
          productId: input.productId,
          productName: input.productName,
          sku: input.sku || '',
          batchNumber: input.batchNumber,
          expiryDate: input.expiryDate,
          quantity: input.quantity,
          damagedQty: 0,
          returnedQty: 0,
          purchaseRate: input.purchaseRate,
          mrp: input.mrp || 0,
          supplierName: input.supplierName,
          warehouseLocation: 'Main Warehouse Bikaner',
          notes: `Inward via Purchase Bill ${input.billNumber}`,
        },
        adminEmail
      );
    }

    await logAdminAction(
      adminEmail,
      'RECORD_PURCHASE',
      'purchases',
      id,
      `Recorded purchase bill ${input.billNumber} from ${input.supplierName} (₹${input.totalAmount})`
    );
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchExpenses(): Promise<ExpenseRecord[]> {
  const path = 'expenses';
  try {
    const snap = await getDocs(query(collection(db, path), limit(300)));
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          expenseDate: String(data.expenseDate ?? ''),
          category: String(data.category ?? ''),
          description: String(data.description ?? ''),
          amount: Number(data.amount ?? 0),
          paymentMode: String(data.paymentMode ?? ''),
          referenceNo: String(data.referenceNo ?? ''),
          recordedBy: String(data.recordedBy ?? ''),
          createdAt: toIsoString(data.createdAt),
        };
      })
      .sort((a, b) => b.expenseDate.localeCompare(a.expenseDate));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createExpense(
  input: Omit<ExpenseRecord, 'id' | 'recordedBy' | 'createdAt'>,
  adminEmail: string
): Promise<string> {
  const id = randomDocId('exp');
  const path = `expenses/${id}`;
  try {
    await setDoc(doc(db, 'expenses', id), {
      expenseDate: clamp(input.expenseDate, 20),
      category: clamp(input.category, 100),
      description: clamp(input.description, 400),
      amount: Math.max(0, Number(input.amount) || 0),
      paymentMode: clamp(input.paymentMode, 40),
      referenceNo: clamp(input.referenceNo, 80),
      recordedBy: clamp(adminEmail, 160),
      createdAt: serverTimestamp(),
    });
    await logAdminAction(
      adminEmail,
      'RECORD_EXPENSE',
      'expenses',
      id,
      `Recorded expense ₹${input.amount} (${input.category})`
    );
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchReturnRequests(customerId?: string): Promise<ReturnRequestRecord[]> {
  const path = 'return_requests';
  try {
    const q = customerId
      ? query(collection(db, path), where('customerId', '==', customerId), limit(150))
      : query(collection(db, path), limit(250));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          orderId: String(data.orderId ?? ''),
          enquiryCode: String(data.enquiryCode ?? ''),
          customerId: String(data.customerId ?? ''),
          customerName: String(data.customerName ?? ''),
          reason: String(data.reason ?? ''),
          itemsSummary: String(data.itemsSummary ?? ''),
          refundAmount: Number(data.refundAmount ?? 0),
          status: (data.status || 'PENDING') as ReturnRequestRecord['status'],
          adminNote: String(data.adminNote ?? ''),
          createdAt: toIsoString(data.createdAt),
          updatedAt: toIsoString(data.updatedAt),
        };
      })
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function submitReturnRequest(input: {
  orderId: string;
  enquiryCode: string;
  customerId: string;
  customerName: string;
  reason: string;
  itemsSummary: string;
  refundAmount: number;
}): Promise<string> {
  const id = randomDocId('ret');
  const path = `return_requests/${id}`;
  try {
    await setDoc(doc(db, 'return_requests', id), {
      orderId: clamp(input.orderId, 128),
      enquiryCode: clamp(input.enquiryCode, 40),
      customerId: clamp(input.customerId, 128),
      customerName: clamp(input.customerName, 160),
      reason: clamp(input.reason, 1000),
      itemsSummary: clamp(input.itemsSummary, 1000),
      refundAmount: Math.max(0, Number(input.refundAmount) || 0),
      status: 'PENDING',
      adminNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function adminUpdateReturnRequest(
  ret: ReturnRequestRecord,
  status: ReturnRequestRecord['status'],
  refundAmount: number,
  adminNote: string,
  adminEmail: string
): Promise<void> {
  const path = `return_requests/${ret.id}`;
  try {
    await updateDoc(doc(db, 'return_requests', ret.id), {
      status,
      refundAmount: Math.max(0, Number(refundAmount) || 0),
      adminNote: clamp(adminNote, 500),
      updatedAt: serverTimestamp(),
    });
    await createCustomerNotification({
      targetUserId: ret.customerId,
      type: 'ENQUIRY_UPDATE',
      title: `Return Request (${ret.enquiryCode}) ${status}`,
      message: adminNote || `Your return request status has been updated to ${status}.`,
    });
    await logAdminAction(
      adminEmail,
      'UPDATE_RETURN_REQUEST',
      'return_requests',
      ret.id,
      `Set return request ${ret.id} to ${status} (₹${refundAmount})`
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function fetchStaffAccounts(): Promise<StaffAccount[]> {
  const path = 'staff_accounts';
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          email: String(data.email ?? ''),
          displayName: String(data.displayName ?? ''),
          role: (data.role || 'SUPPORT_STAFF') as StaffRole,
          allowedModules: Array.isArray(data.allowedModules)
            ? (data.allowedModules as AdminModule[])
            : [],
          isActive: Boolean(data.isActive),
          createdBy: String(data.createdBy ?? ''),
          createdAt: toIsoString(data.createdAt),
          updatedAt: toIsoString(data.updatedAt),
        };
      })
      .sort((a, b) => a.displayName.localeCompare(b.displayName));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function upsertStaffAccount(
  input: {
    email: string;
    displayName: string;
    role: StaffRole;
    allowedModules: AdminModule[];
    isActive: boolean;
  },
  superAdminEmail: string
): Promise<string> {
  const normalizedEmail = input.email.trim().toLowerCase();
  const id = staffDocIdFromEmail(normalizedEmail);
  const path = `staff_accounts/${id}`;
  try {
    const existing = await getDoc(doc(db, 'staff_accounts', id));
    if (existing.exists()) {
      await updateDoc(doc(db, 'staff_accounts', id), {
        displayName: clamp(input.displayName, 120),
        role: input.role,
        allowedModules: input.allowedModules.filter((m) => m !== 'staff').slice(0, 30),
        isActive: Boolean(input.isActive),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'staff_accounts', id), {
        email: clamp(normalizedEmail, 160),
        displayName: clamp(input.displayName, 120),
        role: input.role,
        allowedModules: input.allowedModules.filter((m) => m !== 'staff').slice(0, 30),
        isActive: Boolean(input.isActive),
        createdBy: clamp(superAdminEmail, 160),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await logAdminAction(
      superAdminEmail,
      'UPSERT_STAFF_ACCOUNT',
      'staff_accounts',
      id,
      `Configured staff ${normalizedEmail} as ${input.role} (active=${input.isActive})`
    );
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteStaffAccount(id: string, email: string, superAdminEmail: string): Promise<void> {
  const path = `staff_accounts/${id}`;
  try {
    await deleteDoc(doc(db, 'staff_accounts', id));
    await logAdminAction(superAdminEmail, 'DELETE_STAFF_ACCOUNT', 'staff_accounts', id, `Removed staff ${email}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Users / Customers
// ---------------------------------------------------------------------------
export async function fetchAllCustomers(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const q = query(collection(db, path), limit(300));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          uid: String(data.uid ?? d.id),
          displayName: String(data.displayName ?? ''),
          email: String(data.email ?? ''),
          photoURL: String(data.photoURL ?? ''),
          role: 'customer' as const,
          status: (data.status || 'PENDING') as CustomerStatus,
          pharmacyName: String(data.pharmacyName ?? ''),
          ownerName: String(data.ownerName ?? ''),
          phone: String(data.phone ?? ''),
          city: String(data.city ?? ''),
          address: String(data.address ?? ''),
          drugLicenceNumber: String(data.drugLicenceNumber ?? ''),
          gstNumber: String(data.gstNumber ?? ''),
          businessType: String(data.businessType ?? ''),
          drugLicenceDocUrl: String(data.drugLicenceDocUrl ?? ''),
          gstCertificateUrl: String(data.gstCertificateUrl ?? ''),
          creditLimit: Number(data.creditLimit ?? 0),
          specialDiscountEnabled: Boolean(data.specialDiscountEnabled),
          specialDiscountPercent: Number(data.specialDiscountPercent ?? 0),
          deletionRequested: Boolean(data.deletionRequested),
          adminNote: String(data.adminNote ?? ''),
          createdAt: toIsoString(data.createdAt),
          updatedAt: toIsoString(data.updatedAt),
        };
      })
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function updateCustomerProfile(
  uid: string,
  updates: Partial<
    Pick<
      UserProfile,
      | 'displayName'
      | 'pharmacyName'
      | 'ownerName'
      | 'phone'
      | 'city'
      | 'address'
      | 'drugLicenceNumber'
      | 'gstNumber'
      | 'businessType'
      | 'drugLicenceDocUrl'
      | 'gstCertificateUrl'
      | 'deletionRequested'
    >
  >,
  fallbackIdentity?: { email?: string; displayName?: string; photoURL?: string }
): Promise<void> {
  const path = `users/${uid}`;
  const userRef = doc(db, 'users', uid);
  try {
    const existing = await getDoc(userRef);
    if (!existing.exists()) {
      const safeEmail = clamp(fallbackIdentity?.email, 160) || `${uid}@customer.emdpharma.local`;
      const safeDisplayName =
        clamp(updates.displayName || fallbackIdentity?.displayName || updates.ownerName, 120) ||
        safeEmail.split('@')[0] ||
        'Wholesale Customer';
      await setDoc(userRef, {
        uid,
        displayName: safeDisplayName,
        email: safeEmail,
        photoURL: clamp(fallbackIdentity?.photoURL, 500),
        role: 'customer',
        status: 'PENDING',
        pharmacyName: clamp(updates.pharmacyName, 160),
        ownerName: clamp(updates.ownerName || safeDisplayName, 120),
        phone: clamp(updates.phone, 24),
        city: clamp(updates.city, 80),
        address: clamp(updates.address, 400),
        drugLicenceNumber: clamp(updates.drugLicenceNumber, 80),
        gstNumber: clamp(updates.gstNumber, 40),
        businessType: clamp(updates.businessType, 60),
        drugLicenceDocUrl: sanitizeExternalUrl(clamp(updates.drugLicenceDocUrl, 600)),
        gstCertificateUrl: sanitizeExternalUrl(clamp(updates.gstCertificateUrl, 600)),
        creditLimit: 0,
        deletionRequested: Boolean(updates.deletionRequested ?? false),
        adminNote: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return;
    }

    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.displayName !== undefined) payload.displayName = clamp(updates.displayName, 120) || 'Customer';
    if (updates.pharmacyName !== undefined) payload.pharmacyName = clamp(updates.pharmacyName, 160);
    if (updates.ownerName !== undefined) payload.ownerName = clamp(updates.ownerName, 120);
    if (updates.phone !== undefined) payload.phone = clamp(updates.phone, 24);
    if (updates.city !== undefined) payload.city = clamp(updates.city, 80);
    if (updates.address !== undefined) payload.address = clamp(updates.address, 400);
    if (updates.drugLicenceNumber !== undefined) payload.drugLicenceNumber = clamp(updates.drugLicenceNumber, 80);
    if (updates.gstNumber !== undefined) payload.gstNumber = clamp(updates.gstNumber, 40);
    if (updates.businessType !== undefined) payload.businessType = clamp(updates.businessType, 60);
    if (updates.drugLicenceDocUrl !== undefined) {
      payload.drugLicenceDocUrl = sanitizeExternalUrl(clamp(updates.drugLicenceDocUrl, 600));
    }
    if (updates.gstCertificateUrl !== undefined) {
      payload.gstCertificateUrl = sanitizeExternalUrl(clamp(updates.gstCertificateUrl, 600));
    }
    if (updates.deletionRequested !== undefined) payload.deletionRequested = Boolean(updates.deletionRequested);

    await updateDoc(userRef, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function adminUpdateCustomerDetails(
  uid: string,
  updates: Partial<
    Pick<
      UserProfile,
      | 'displayName'
      | 'pharmacyName'
      | 'ownerName'
      | 'phone'
      | 'city'
      | 'address'
      | 'drugLicenceNumber'
      | 'gstNumber'
      | 'businessType'
    >
  >,
  adminEmail: string
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.displayName !== undefined) payload.displayName = clamp(updates.displayName, 120) || 'Customer';
    if (updates.pharmacyName !== undefined) payload.pharmacyName = clamp(updates.pharmacyName, 160);
    if (updates.ownerName !== undefined) payload.ownerName = clamp(updates.ownerName, 120);
    if (updates.phone !== undefined) payload.phone = clamp(updates.phone, 24);
    if (updates.city !== undefined) payload.city = clamp(updates.city, 80);
    if (updates.address !== undefined) payload.address = clamp(updates.address, 400);
    if (updates.drugLicenceNumber !== undefined) payload.drugLicenceNumber = clamp(updates.drugLicenceNumber, 80);
    if (updates.gstNumber !== undefined) payload.gstNumber = clamp(updates.gstNumber, 40);
    if (updates.businessType !== undefined) payload.businessType = clamp(updates.businessType, 60);

    await updateDoc(doc(db, 'users', uid), payload);
    await logAdminAction(
      adminEmail,
      'UPDATE_CUSTOMER_DETAILS',
      'users',
      uid,
      `Updated customer profile details (${updates.pharmacyName || updates.displayName || uid}).`
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function adminUpdateCustomerStatus(
  uid: string,
  status: CustomerStatus,
  adminNote: string,
  adminEmail: string,
  creditLimit?: number,
  specialDiscount?: { enabled: boolean; percent: number }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const payload: Record<string, unknown> = {
      status,
      adminNote: clamp(adminNote, 500),
      updatedAt: serverTimestamp(),
    };
    if (creditLimit !== undefined && Number.isFinite(creditLimit) && creditLimit >= 0) {
      payload.creditLimit = creditLimit;
    }
    if (specialDiscount !== undefined) {
      const pct = Math.max(0, Math.min(15, Number(specialDiscount.percent) || 0));
      payload.specialDiscountEnabled = Boolean(specialDiscount.enabled && pct > 0);
      payload.specialDiscountPercent = specialDiscount.enabled ? pct : 0;
    }
    await updateDoc(doc(db, 'users', uid), payload);
    if (status === 'APPROVED' || status === 'REJECTED') {
      await createCustomerNotification({
        targetUserId: uid,
        type: status === 'APPROVED' ? 'ACCOUNT_APPROVED' : 'ACCOUNT_REJECTED',
        title:
          status === 'APPROVED'
            ? 'Your EMD PHARMA Wholesale Account is Approved'
            : 'Account Verification Update',
        message:
          status === 'APPROVED'
            ? 'Your pharmacy account has been verified and activated. Wholesale ordering, special rates, ledger, and GST invoices are now unlocked.'
            : `Your account verification status was updated to REJECTED.${adminNote ? ` Note: ${adminNote}` : ' Please contact EMD PHARMA support on WhatsApp +91 7357204736.'}`,
      });
    }
    await logAdminAction(
      adminEmail,
      `CUSTOMER_STATUS_${status}`,
      'users',
      uid,
      `Changed customer status to ${status}.${creditLimit !== undefined ? ` Credit Limit: ₹${creditLimit}.` : ''}${specialDiscount !== undefined ? ` Special Discount: ${specialDiscount.enabled ? `${specialDiscount.percent}%` : 'OFF'}.` : ''}${adminNote ? ` Note: ${adminNote}` : ''}`
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// ---------------------------------------------------------------------------
// Connect EMD Enquiries
// ---------------------------------------------------------------------------
export async function submitConnectEnquiry(
  input: Omit<ConnectEnquiry, 'id' | 'status' | 'internalNotes' | 'createdAt' | 'updatedAt'>
): Promise<{ id: string; emailSent: boolean; emailMessage: string; whatsappUrl: string }> {
  const id = randomDocId('conn');
  const path = `connect_enquiries/${id}`;
  try {
    await setDoc(doc(db, 'connect_enquiries', id), {
      pharmacyName: clamp(input.pharmacyName, 160),
      ownerName: clamp(input.ownerName, 120),
      mobile: clamp(input.mobile, 20),
      email: clamp(input.email, 160),
      city: clamp(input.city, 80),
      fullAddress: clamp(input.fullAddress, 400),
      drugLicenceNumber: clamp(input.drugLicenceNumber, 80),
      gstNumber: clamp(input.gstNumber, 40),
      businessType: clamp(input.businessType, 60),
      message: clamp(input.message, 1500),
      status: 'NEW',
      internalNotes: '',
      userId: clamp(input.userId, 128),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    let notifyRes = {
      emailSent: false,
      emailMessage: 'Saved in database. Contact +91 7357204736 via WhatsApp for immediate onboarding support.',
      whatsappUrl: `https://wa.me/${SUPPORT_WHATSAPP_E164}?text=${encodeURIComponent(
        `Hello EMD PHARMA, I submitted Connect EMD enquiry for ${input.pharmacyName} (${input.city}).`
      )}`,
    };
    try {
      const resp = await fetch('/api/notify/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      if (resp.ok) {
        const json = await resp.json();
        notifyRes = {
          emailSent: Boolean(json.emailSent),
          emailMessage: String(json.emailMessage || notifyRes.emailMessage),
          whatsappUrl: String(json.whatsappUrl || notifyRes.whatsappUrl),
        };
      }
    } catch {
      // Honest fallback
    }

    return { id, ...notifyRes };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchConnectEnquiries(userId?: string): Promise<ConnectEnquiry[]> {
  const path = 'connect_enquiries';
  try {
    const q = userId
      ? query(collection(db, path), where('userId', '==', userId), limit(100))
      : query(collection(db, path), limit(250));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          pharmacyName: String(data.pharmacyName ?? ''),
          ownerName: String(data.ownerName ?? ''),
          mobile: String(data.mobile ?? ''),
          email: String(data.email ?? ''),
          city: String(data.city ?? ''),
          fullAddress: String(data.fullAddress ?? ''),
          drugLicenceNumber: String(data.drugLicenceNumber ?? ''),
          gstNumber: String(data.gstNumber ?? ''),
          businessType: String(data.businessType ?? ''),
          message: String(data.message ?? ''),
          status: (data.status || 'NEW') as ConnectEnquiryStatus,
          internalNotes: String(data.internalNotes ?? ''),
          userId: String(data.userId ?? ''),
          createdAt: toIsoString(data.createdAt),
          updatedAt: toIsoString(data.updatedAt),
        };
      })
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function adminUpdateConnectEnquiry(
  id: string,
  status: ConnectEnquiryStatus,
  internalNotes: string,
  adminEmail: string
): Promise<void> {
  const path = `connect_enquiries/${id}`;
  try {
    await updateDoc(doc(db, 'connect_enquiries', id), {
      status,
      internalNotes: clamp(internalNotes, 1000),
      updatedAt: serverTimestamp(),
    });
    await logAdminAction(
      adminEmail,
      'UPDATE_CONNECT_ENQUIRY',
      'connect_enquiries',
      id,
      `Set Connect EMD enquiry status to ${status}.`
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// ---------------------------------------------------------------------------
// Order Enquiries / Wholesale Orders (Locked Pricing on Submission)
// ---------------------------------------------------------------------------
export async function submitOrderEnquiry(input: {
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
  deliveryCity?: string;
  deliveryPincode?: string;
  subtotalAmount?: number;
  taxAmount?: number;
  totalAmount?: number;
}): Promise<{ id: string; enquiryCode: string; createdAtIso: string }> {
  const id = randomDocId('ord');
  const orderSource = input.orderSource === 'EMD_STORE' ? 'EMD_STORE' : 'PORTAL';
  const enquiryCode = generateEnquiryCode(new Date(), orderSource === 'EMD_STORE' ? 'EMD-STR' : 'EMD-ORD');
  const path = `order_enquiries/${id}`;
  const cleanItems = input.items.slice(0, 50).map((it) => ({
    productId: clamp(it.productId, 128),
    productName: clamp(it.productName, 160),
    brand: clamp(it.brand, 120),
    sku: clamp(it.sku, 64),
    packSize: clamp(it.packSize, 80),
    quantity: Math.max(1, Math.floor(Number(it.quantity) || 1)),
    hsnCode: clamp(it.hsnCode || '3004', 20),
    batchNumber: clamp(it.batchNumber || '', 80),
    expiryDate: clamp(it.expiryDate || '', 20),
    mrp: Math.max(0, Number(it.mrp) || 0),
    agreedUnitPrice: Math.max(0, Number(it.agreedUnitPrice) || 0),
    purchaseCost: Math.max(0, Number(it.purchaseCost) || 0),
    discountPercent: Math.max(0, Number(it.discountPercent) || 0),
    gstPercent: Math.max(0, Number(it.gstPercent ?? 12)),
  }));

  try {
    await setDoc(doc(db, 'order_enquiries', id), {
      enquiryCode,
      customerId: clamp(input.customerId || 'EMD_STORE_GUEST', 128),
      customerName: clamp(input.customerName, 120),
      pharmacyName: clamp(input.pharmacyName, 160),
      customerEmail: clamp(input.customerEmail || '', 160),
      customerPhone: clamp(input.customerPhone || '', 24),
      deliveryAddress: clamp(input.deliveryAddress || '', 400),
      drugLicenceNumber: clamp(input.drugLicenceNumber || '', 80),
      paymentMode: clamp(input.paymentMode || 'UPI / Bank Transfer', 40),
      orderSource,
      items: cleanItems,
      notes: clamp(input.notes, 1000),
      quotationInfo: '',
      status: 'NEW',
      deliveryCity: clamp(input.deliveryCity || 'Bikaner', 80),
      deliveryPincode: clamp(input.deliveryPincode || '', 16),
      assignedDeliveryStaff: '',
      syncedToErp: false,
      invoiceGenerated: false,
      subtotalAmount: Math.max(0, Number(input.subtotalAmount) || 0),
      taxAmount: Math.max(0, Number(input.taxAmount) || 0),
      totalAmount: Math.max(0, Number(input.totalAmount) || 0),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    try {
      await setDoc(doc(db, 'order_status', enquiryCode), {
        enquiryCode,
        status: 'NEW',
        deliveryCity: clamp(input.deliveryCity || 'Bikaner', 80),
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Non-blocking status mirror
    }

    return { id, enquiryCode, createdAtIso: new Date().toISOString() };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function trackOrderByCode(
  rawCode: string
): Promise<{ enquiryCode: string; status: OrderEnquiryStatus; deliveryCity: string; updatedAt: string | null } | null> {
  const code = rawCode.trim().toUpperCase();
  if (!/^[A-Z0-9_-]{6,40}$/.test(code)) return null;
  try {
    const snap = await getDoc(doc(db, 'order_status', code));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      enquiryCode: String(data.enquiryCode ?? code),
      status: (data.status || 'NEW') as OrderEnquiryStatus,
      deliveryCity: String(data.deliveryCity ?? ''),
      updatedAt: toIsoString(data.updatedAt),
    };
  } catch {
    return null;
  }
}

export async function fetchOrderEnquiries(customerId?: string): Promise<OrderEnquiry[]> {
  const path = 'order_enquiries';
  try {
    const q = customerId
      ? query(collection(db, path), where('customerId', '==', customerId), limit(150))
      : query(collection(db, path), limit(300));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          enquiryCode: String(data.enquiryCode ?? ''),
          customerId: String(data.customerId ?? ''),
          customerName: String(data.customerName ?? ''),
          pharmacyName: String(data.pharmacyName ?? ''),
          customerEmail: String(data.customerEmail ?? ''),
          customerPhone: String(data.customerPhone ?? ''),
          deliveryAddress: String(data.deliveryAddress ?? ''),
          drugLicenceNumber: String(data.drugLicenceNumber ?? ''),
          paymentMode: String(data.paymentMode ?? ''),
          orderSource: (data.orderSource === 'EMD_STORE' ? 'EMD_STORE' : 'PORTAL') as 'PORTAL' | 'EMD_STORE',
          items: Array.isArray(data.items) ? (data.items as OrderEnquiryItem[]) : [],
          notes: String(data.notes ?? ''),
          quotationInfo: String(data.quotationInfo ?? ''),
          status: (data.status || 'NEW') as OrderEnquiryStatus,
          deliveryCity: String(data.deliveryCity ?? ''),
          deliveryPincode: String(data.deliveryPincode ?? ''),
          assignedDeliveryStaff: String(data.assignedDeliveryStaff ?? ''),
          syncedToErp: Boolean(data.syncedToErp),
          invoiceGenerated: Boolean(data.invoiceGenerated),
          subtotalAmount: Number(data.subtotalAmount ?? 0),
          taxAmount: Number(data.taxAmount ?? 0),
          totalAmount: Number(data.totalAmount ?? 0),
          createdAt: toIsoString(data.createdAt),
          updatedAt: toIsoString(data.updatedAt),
        };
      })
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function cancelOrderEnquiry(orderId: string): Promise<void> {
  const path = `order_enquiries/${orderId}`;
  try {
    await updateDoc(doc(db, 'order_enquiries', orderId), {
      status: 'CANCELLED',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function adminUpdateOrderEnquiry(
  order: OrderEnquiry,
  status: OrderEnquiryStatus,
  quotationInfo: string,
  adminEmail: string,
  extra?: { assignedDeliveryStaff?: string; syncedToErp?: boolean }
): Promise<void> {
  const path = `order_enquiries/${order.id}`;
  try {
    const payload: Record<string, unknown> = {
      status,
      quotationInfo: clamp(quotationInfo, 2000),
      updatedAt: serverTimestamp(),
    };
    if (extra?.assignedDeliveryStaff !== undefined) {
      payload.assignedDeliveryStaff = clamp(extra.assignedDeliveryStaff, 120);
    }
    if (extra?.syncedToErp !== undefined) {
      payload.syncedToErp = Boolean(extra.syncedToErp);
    }

    await updateDoc(doc(db, 'order_enquiries', order.id), payload);
    if (order.enquiryCode) {
      try {
        await setDoc(
          doc(db, 'order_status', order.enquiryCode),
          {
            enquiryCode: order.enquiryCode,
            status,
            deliveryCity: clamp(order.deliveryCity || 'Bikaner', 80),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      } catch {
        // Non-blocking status mirror update
      }
    }
    if (order.customerId && order.customerId !== 'EMD_STORE_GUEST') {
      await createCustomerNotification({
        targetUserId: order.customerId,
        type: 'ENQUIRY_UPDATE',
        title: `Order ${order.enquiryCode} Updated (${status.replace(/_/g, ' ')})`,
        message: quotationInfo
          ? `Status updated to ${status.replace(/_/g, ' ')}. Note: ${quotationInfo.slice(0, 240)}`
          : `Your wholesale order ${order.enquiryCode} is now ${status.replace(/_/g, ' ')}.`,
      });
    }
    await logAdminAction(
      adminEmail,
      'UPDATE_ORDER_ENQUIRY',
      'order_enquiries',
      order.id,
      `Updated ${order.enquiryCode} to ${status}.`
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function generateGstInvoiceFromOrder(
  order: OrderEnquiry,
  isInterState: boolean,
  adminEmail: string
): Promise<{ invoiceId: string; invoiceNumber: string; totalAmount: number }> {
  if (order.invoiceGenerated) {
    throw new Error(`GST Invoice has already been generated for order ${order.enquiryCode}. Duplicate billing is blocked.`);
  }
  const invoiceNumber = `GST-${new Date().getFullYear()}-${order.enquiryCode.slice(-4)}-${Math.floor(100 + Math.random() * 900)}`;
  const invoiceDate = new Date().toISOString().slice(0, 10);

  const calc = calculateGstInvoiceTotals(
    order.items.map((it) => ({
      productName: it.productName,
      hsnCode: it.hsnCode || '3004',
      batchNumber: it.batchNumber || '-',
      expiryDate: it.expiryDate || '-',
      quantity: it.quantity,
      mrp: it.mrp || 0,
      unitRate: it.agreedUnitPrice || it.mrp || 0,
      discountPercent: it.discountPercent || 0,
      gstPercent: it.gstPercent ?? 12,
    })),
    isInterState
  );

  const invoiceId = await adminCreateInvoice(
    {
      customerId: order.customerId,
      orderId: order.id,
      invoiceNumber,
      invoiceDate,
      totalAmount: calc.grandTotal,
      taxableAmount: calc.taxableAmount,
      cgstAmount: calc.cgstAmount,
      sgstAmount: calc.sgstAmount,
      igstAmount: calc.igstAmount,
      isInterState,
      isCreditNote: false,
      lineItems: calc.lineItems,
      paymentStatus: 'UNPAID',
      pdfUrl: '',
      pdfFileName: `${invoiceNumber}.pdf`,
      notes: `Auto-generated GST Tax Invoice from Order ${order.enquiryCode}`,
    },
    adminEmail
  );

  await updateDoc(doc(db, 'order_enquiries', order.id), {
    invoiceGenerated: true,
    syncedToErp: true,
    status: order.status === 'NEW' ? 'APPROVED' : order.status,
    updatedAt: serverTimestamp(),
  });

  if (!isGuestStoreOrder(order.customerId)) {
    await adminCreateLedgerEntry(
      {
        customerId: order.customerId,
        entryDate: invoiceDate,
        referenceNo: invoiceNumber,
        description: `GST Tax Invoice (${order.enquiryCode})`,
        entryType: 'DEBIT',
        amount: calc.grandTotal,
      },
      adminEmail
    );
  }

  return { invoiceId, invoiceNumber, totalAmount: calc.grandTotal };
}

// ---------------------------------------------------------------------------
// EMD CARE — Complaints, Private Internal Notes, Audit Logs & Messages
// ---------------------------------------------------------------------------
async function writeComplaintAudit(input: {
  complaintId: string;
  ticketId: string;
  actorEmail: string;
  actorRole: 'customer' | 'staff' | 'admin' | 'system';
  action: string;
  previousStatus?: string;
  newStatus?: string;
  details: string;
}): Promise<void> {
  const id = randomDocId('caud');
  try {
    await setDoc(doc(db, 'complaint_audit_logs', id), {
      complaintId: clamp(input.complaintId, 128),
      ticketId: clamp(input.ticketId, 40),
      actorEmail: clamp(input.actorEmail || 'guest', 160),
      actorRole: input.actorRole,
      action: clamp(input.action, 80),
      previousStatus: clamp(input.previousStatus || '', 40),
      newStatus: clamp(input.newStatus || '', 40),
      details: clamp(input.details, 1000),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Audit helper never crashes user flow if offline
  }
}

async function dispatchComplaintEventWebhook(payload: {
  ticketId: string;
  eventType: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  status: string;
  summary: string;
}): Promise<{ emailSent: boolean; emailMessage: string; whatsappUrl: string }> {
  const fallbackWhatsapp = `https://wa.me/${SUPPORT_WHATSAPP_E164}?text=${encodeURIComponent(
    `EMD CARE (${payload.ticketId}) - ${payload.eventType}: ${payload.summary}`
  )}`;
  try {
    const resp = await fetch('/api/notify/complaint-event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (resp.ok) {
      const json = await resp.json();
      return {
        emailSent: Boolean(json.emailSent),
        emailMessage: String(json.emailMessage || 'Saved in EMD CARE.'),
        whatsappUrl: String(json.whatsappUrl || fallbackWhatsapp),
      };
    }
  } catch {
    // Fallback cleanly
  }
  return {
    emailSent: false,
    emailMessage: 'Saved in EMD CARE database. Contact WhatsApp +91 7357204736 for urgent assistance.',
    whatsappUrl: fallbackWhatsapp,
  };
}

export async function submitComplaint(
  input: {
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
  },
  siteContent?: SiteContent | null
): Promise<{
  id: string;
  ticketId: string;
  emailSent: boolean;
  emailMessage: string;
  whatsappUrl: string;
}> {
  const ticketId = generateTicketId();
  const id = ticketId;
  const path = `complaints/${id}`;
  const priority: ComplaintPriority = input.priority || 'MEDIUM';
  const sla = computeComplaintSlaDeadlines(priority, getSlaConfigFromSiteContent(siteContent));

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'complaints', id), {
      ticketId,
      customerId: clamp(input.customerId, 128),
      customerName: clamp(input.customerName, 120),
      pharmacyName: clamp(input.pharmacyName || '', 160),
      email: clamp(input.email, 160),
      phone: clamp(input.phone, 24),
      category: input.category,
      priority,
      linkedOrderId: clamp(input.linkedOrderId || '', 128),
      linkedOrderCode: clamp(input.linkedOrderCode || '', 60),
      batchOrInvoiceRef: clamp(input.batchOrInvoiceRef || '', 120),
      subject: clamp(input.subject, 200),
      description: clamp(input.description, 2000),
      attachmentName: clamp(input.attachmentName, 200),
      attachmentUrl: sanitizeExternalUrl(clamp(input.attachmentUrl, 600)),
      status: 'NEW',
      internalNotes: '',
      assignedStaffEmail: '',
      assignedStaffName: '',
      responseDueAt: sla.responseDueAt,
      resolutionDueAt: sla.resolutionDueAt,
      firstResponseAt: '',
      resolvedAt: '',
      isEscalated: false,
      rejectionReason: '',
      reopenedCount: 0,
      reopenReason: '',
      rating: 0,
      feedbackComment: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'complaint_status', ticketId), {
      ticketId,
      category: input.category,
      priority,
      status: 'NEW',
      updatedAt: serverTimestamp(),
    });

    await batch.commit();

    await writeComplaintAudit({
      complaintId: id,
      ticketId,
      actorEmail: input.email,
      actorRole: 'customer',
      action: 'COMPLAINT_CREATED',
      newStatus: 'NEW',
      details: `Registered ${input.category} (${priority})${input.linkedOrderCode ? ` linked to Order ${input.linkedOrderCode}` : ''}.`,
    });

    if (input.customerId) {
      await createCustomerNotification({
        targetUserId: input.customerId,
        type: 'COMPLAINT_UPDATE',
        title: `EMD CARE Ticket ${ticketId} Registered`,
        message: `Your ${input.category} ("${input.subject}") is registered with priority ${priority}. Target resolution by ${new Date(sla.resolutionDueAt).toLocaleString('en-IN')}.`,
      }).catch(() => undefined);
    }

    const notifyRes = await dispatchComplaintEventWebhook({
      ticketId,
      eventType: 'REGISTERED',
      customerName: input.customerName,
      customerEmail: input.email,
      customerPhone: input.phone,
      status: 'NEW',
      summary: `${input.category}: ${input.subject}`,
    });

    return { id, ticketId, ...notifyRes };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function trackComplaintByTicketId(
  ticketId: string
): Promise<ComplaintStatusMirror | null> {
  const cleanId = ticketId.trim().toUpperCase();
  if (!/^[A-Z0-9_-]{4,40}$/.test(cleanId)) return null;
  const path = `complaint_status/${cleanId}`;
  try {
    const snap = await getDoc(doc(db, 'complaint_status', cleanId));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      ticketId: String(data.ticketId ?? cleanId),
      category: String(data.category ?? ''),
      priority: (data.priority || 'MEDIUM') as ComplaintPriority,
      status: (data.status || 'NEW') as ComplaintStatus,
      updatedAt: toIsoString(data.updatedAt),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function fetchComplaints(
  customerId?: string,
  assignedStaffEmail?: string
): Promise<Complaint[]> {
  const path = 'complaints';
  try {
    const q = customerId
      ? query(collection(db, path), where('customerId', '==', customerId), limit(150))
      : assignedStaffEmail
      ? query(
          collection(db, path),
          where('assignedStaffEmail', '==', assignedStaffEmail.toLowerCase()),
          limit(200)
        )
      : query(collection(db, path), limit(300));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ticketId: String(data.ticketId ?? d.id),
          customerId: String(data.customerId ?? ''),
          customerName: String(data.customerName ?? ''),
          pharmacyName: String(data.pharmacyName ?? ''),
          email: String(data.email ?? ''),
          phone: String(data.phone ?? ''),
          category: (data.category || 'General Enquiry') as ComplaintCategory,
          priority: (data.priority || 'MEDIUM') as ComplaintPriority,
          linkedOrderId: String(data.linkedOrderId ?? ''),
          linkedOrderCode: String(data.linkedOrderCode ?? ''),
          batchOrInvoiceRef: String(data.batchOrInvoiceRef ?? ''),
          subject: String(data.subject ?? ''),
          description: String(data.description ?? ''),
          attachmentName: String(data.attachmentName ?? ''),
          attachmentUrl: String(data.attachmentUrl ?? ''),
          status: (data.status || 'NEW') as ComplaintStatus,
          internalNotes: '',
          assignedStaffEmail: String(data.assignedStaffEmail ?? ''),
          assignedStaffName: String(data.assignedStaffName ?? ''),
          responseDueAt: data.responseDueAt ? String(data.responseDueAt) : null,
          resolutionDueAt: data.resolutionDueAt ? String(data.resolutionDueAt) : null,
          firstResponseAt: data.firstResponseAt ? String(data.firstResponseAt) : null,
          resolvedAt: data.resolvedAt ? String(data.resolvedAt) : null,
          isEscalated: Boolean(data.isEscalated),
          rejectionReason: String(data.rejectionReason ?? ''),
          reopenedCount: Number(data.reopenedCount ?? 0),
          reopenReason: String(data.reopenReason ?? ''),
          rating: Number(data.rating ?? 0),
          feedbackComment: String(data.feedbackComment ?? ''),
          createdAt: toIsoString(data.createdAt),
          updatedAt: toIsoString(data.updatedAt),
        };
      })
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function adminUpdateComplaint(
  complaint: Complaint,
  updates: {
    status: ComplaintStatus;
    priority?: ComplaintPriority;
    assignedStaffEmail?: string;
    assignedStaffName?: string;
    resolutionDueAt?: string;
    isEscalated?: boolean;
    rejectionReason?: string;
  },
  adminEmail: string
): Promise<{ whatsappUrl: string }> {
  const path = `complaints/${complaint.id}`;
  const nextStatus = updates.status;
  const nextPriority = updates.priority || complaint.priority || 'MEDIUM';
  const nextAssignedEmail = (updates.assignedStaffEmail ?? complaint.assignedStaffEmail ?? '').trim().toLowerCase();
  const nextAssignedName = (updates.assignedStaffName ?? complaint.assignedStaffName ?? '').trim();

  try {
    const patch: Record<string, unknown> = {
      status: nextStatus,
      priority: nextPriority,
      assignedStaffEmail: clamp(nextAssignedEmail, 160),
      assignedStaffName: clamp(nextAssignedName, 120),
      resolutionDueAt: clamp(updates.resolutionDueAt ?? complaint.resolutionDueAt ?? '', 40),
      isEscalated: Boolean(updates.isEscalated ?? complaint.isEscalated),
      rejectionReason: clamp(updates.rejectionReason ?? complaint.rejectionReason ?? '', 1000),
      updatedAt: serverTimestamp(),
    };
    if (nextStatus === 'RESOLVED' && !complaint.resolvedAt) {
      patch.resolvedAt = new Date().toISOString();
    }
    if (!complaint.firstResponseAt && nextStatus !== 'NEW' && nextStatus !== 'OPEN') {
      patch.firstResponseAt = new Date().toISOString();
    }

    const batch = writeBatch(db);
    batch.update(doc(db, 'complaints', complaint.id), patch);
    batch.set(
      doc(db, 'complaint_status', complaint.ticketId),
      {
        ticketId: complaint.ticketId,
        category: complaint.category,
        priority: nextPriority,
        status: nextStatus,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    await batch.commit();

    const assignmentChanged = nextAssignedEmail !== (complaint.assignedStaffEmail || '').toLowerCase();
    const statusChanged = nextStatus !== complaint.status;

    await writeComplaintAudit({
      complaintId: complaint.id,
      ticketId: complaint.ticketId,
      actorEmail: adminEmail,
      actorRole: 'admin',
      action: updates.isEscalated && !complaint.isEscalated
        ? 'COMPLAINT_ESCALATED'
        : assignmentChanged
        ? 'COMPLAINT_ASSIGNED'
        : 'STATUS_UPDATED',
      previousStatus: complaint.status,
      newStatus: nextStatus,
      details: [
        statusChanged ? `Status: ${complaint.status} -> ${nextStatus}` : '',
        assignmentChanged ? `Assigned to: ${nextAssignedName || nextAssignedEmail || 'Unassigned'}` : '',
        updates.isEscalated && !complaint.isEscalated ? 'Marked Escalated (Overdue)' : '',
        nextStatus === 'REJECTED' && updates.rejectionReason ? `Reason: ${updates.rejectionReason}` : '',
      ]
        .filter(Boolean)
        .join(' | ') || `Updated ticket settings (${nextPriority}).`,
    });

    let eventType = 'UNDER_REVIEW';
    if (nextStatus === 'RESOLVED') eventType = 'RESOLVED';
    else if (nextStatus === 'REJECTED') eventType = 'REJECTED';
    else if (assignmentChanged && !statusChanged) eventType = 'ASSIGNED';

    if (complaint.customerId) {
      await createCustomerNotification({
        targetUserId: complaint.customerId,
        type: 'COMPLAINT_UPDATE',
        title: `EMD CARE ${complaint.ticketId} — ${nextStatus.replace(/_/g, ' ')}`,
        message:
          nextStatus === 'REJECTED' && updates.rejectionReason
            ? `Ticket "${complaint.subject}" was rejected. Reason: ${updates.rejectionReason}`
            : `Your complaint "${complaint.subject}" is now ${nextStatus.replace(/_/g, ' ')}${nextAssignedName ? ` (Assigned: ${nextAssignedName})` : ''}.`,
      });
    }

    const webhookRes = await dispatchComplaintEventWebhook({
      ticketId: complaint.ticketId,
      eventType,
      customerName: complaint.customerName,
      customerEmail: complaint.email,
      customerPhone: complaint.phone,
      status: nextStatus,
      summary:
        nextStatus === 'REJECTED' && updates.rejectionReason
          ? `Rejected: ${updates.rejectionReason}`
          : `Status updated to ${nextStatus.replace(/_/g, ' ')}${nextAssignedName ? ` • Assigned to ${nextAssignedName}` : ''}`,
    });

    await logAdminAction(
      adminEmail,
      'UPDATE_COMPLAINT',
      'complaints',
      complaint.id,
      `Updated EMD CARE ${complaint.ticketId}: status=${nextStatus}, priority=${nextPriority}`
    );

    return { whatsappUrl: webhookRes.whatsappUrl };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function customerReopenComplaint(
  complaint: Complaint,
  reason: string,
  customerEmail: string
): Promise<void> {
  const path = `complaints/${complaint.id}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'complaints', complaint.id), {
      status: 'UNDER_REVIEW',
      reopenedCount: (complaint.reopenedCount || 0) + 1,
      reopenReason: clamp(reason, 1000),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'complaint_status', complaint.ticketId), {
      status: 'UNDER_REVIEW',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    await writeComplaintAudit({
      complaintId: complaint.id,
      ticketId: complaint.ticketId,
      actorEmail: customerEmail,
      actorRole: 'customer',
      action: 'COMPLAINT_REOPENED',
      previousStatus: complaint.status,
      newStatus: 'UNDER_REVIEW',
      details: `Customer reopened resolved ticket. Reason: ${reason}`,
    });

    await dispatchComplaintEventWebhook({
      ticketId: complaint.ticketId,
      eventType: 'REOPENED',
      customerName: complaint.customerName,
      customerEmail: complaint.email,
      customerPhone: complaint.phone,
      status: 'UNDER_REVIEW',
      summary: `Reopened by customer: ${reason}`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function customerSubmitComplaintFeedback(
  complaint: Complaint,
  rating: number,
  feedbackComment: string,
  customerEmail: string
): Promise<void> {
  const path = `complaints/${complaint.id}`;
  const safeRating = Math.max(1, Math.min(5, Math.round(rating)));
  try {
    await updateDoc(doc(db, 'complaints', complaint.id), {
      rating: safeRating,
      feedbackComment: clamp(feedbackComment, 1000),
      updatedAt: serverTimestamp(),
    });
    await writeComplaintAudit({
      complaintId: complaint.id,
      ticketId: complaint.ticketId,
      actorEmail: customerEmail,
      actorRole: 'customer',
      action: 'FEEDBACK_SUBMITTED',
      details: `Customer rated resolution ${safeRating}/5.${feedbackComment ? ` "${feedbackComment.slice(0, 200)}"` : ''}`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// Strictly private internal notes (Admin & authorized complaint staff ONLY)
export async function fetchComplaintInternalNotes(complaintId: string): Promise<ComplaintInternalNote[]> {
  const path = 'complaint_internal_notes';
  try {
    const q = query(collection(db, path), where('complaintId', '==', complaintId), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          complaintId: String(data.complaintId ?? ''),
          ticketId: String(data.ticketId ?? ''),
          authorEmail: String(data.authorEmail ?? ''),
          authorName: String(data.authorName ?? ''),
          note: String(data.note ?? ''),
          createdAt: toIsoString(data.createdAt),
        };
      })
      .sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function addComplaintInternalNote(input: {
  complaintId: string;
  ticketId: string;
  authorEmail: string;
  authorName: string;
  note: string;
}): Promise<void> {
  const id = randomDocId('cnote');
  const path = `complaint_internal_notes/${id}`;
  try {
    await setDoc(doc(db, 'complaint_internal_notes', id), {
      complaintId: clamp(input.complaintId, 128),
      ticketId: clamp(input.ticketId, 40),
      authorEmail: clamp(input.authorEmail, 160),
      authorName: clamp(input.authorName, 120),
      note: clamp(input.note, 2000),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchComplaintAuditLogs(complaintId: string): Promise<ComplaintAuditEntry[]> {
  const path = 'complaint_audit_logs';
  try {
    const q = query(collection(db, path), where('complaintId', '==', complaintId), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          complaintId: String(data.complaintId ?? ''),
          ticketId: String(data.ticketId ?? ''),
          actorEmail: String(data.actorEmail ?? ''),
          actorRole: (data.actorRole || 'system') as ComplaintAuditEntry['actorRole'],
          action: String(data.action ?? ''),
          previousStatus: String(data.previousStatus ?? ''),
          newStatus: String(data.newStatus ?? ''),
          details: String(data.details ?? ''),
          createdAt: toIsoString(data.createdAt),
        };
      })
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchComplaintMessages(
  complaintId: string,
  customerId?: string
): Promise<ComplaintMessage[]> {
  const path = 'complaint_messages';
  try {
    const q = customerId
      ? query(
          collection(db, path),
          where('complaintId', '==', complaintId),
          where('complaintOwnerId', '==', customerId),
          limit(100)
        )
      : query(collection(db, path), where('complaintId', '==', complaintId), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          complaintId: String(data.complaintId ?? ''),
          complaintOwnerId: String(data.complaintOwnerId ?? ''),
          senderId: String(data.senderId ?? ''),
          senderRole: (data.senderRole === 'admin' ? 'admin' : 'customer') as 'customer' | 'admin',
          senderName: String(data.senderName ?? ''),
          message: String(data.message ?? ''),
          attachmentName: String(data.attachmentName ?? ''),
          attachmentUrl: String(data.attachmentUrl ?? ''),
          createdAt: toIsoString(data.createdAt),
        };
      })
      .sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function addComplaintMessage(
  input: {
    complaintId: string;
    ticketId?: string;
    complaintOwnerId: string;
    senderId: string;
    senderRole: 'customer' | 'admin';
    senderName: string;
    senderEmail?: string;
    message: string;
    attachmentName?: string;
    attachmentUrl?: string;
  },
  complaintForNotification?: Complaint | null
): Promise<void> {
  const id = randomDocId('msg');
  const path = `complaint_messages/${id}`;
  try {
    await setDoc(doc(db, 'complaint_messages', id), {
      complaintId: clamp(input.complaintId, 128),
      complaintOwnerId: clamp(input.complaintOwnerId, 128),
      senderId: clamp(input.senderId, 128),
      senderRole: input.senderRole,
      senderName: clamp(input.senderName, 120),
      message: clamp(input.message, 1500),
      attachmentName: clamp(input.attachmentName || '', 200),
      attachmentUrl: sanitizeExternalUrl(clamp(input.attachmentUrl || '', 600)),
      createdAt: serverTimestamp(),
    });

    await writeComplaintAudit({
      complaintId: input.complaintId,
      ticketId: input.ticketId || input.complaintId,
      actorEmail: input.senderEmail || input.senderName,
      actorRole: input.senderRole === 'admin' ? 'admin' : 'customer',
      action: input.senderRole === 'admin' ? 'ADMIN_REPLIED' : 'CUSTOMER_REPLIED',
      details: input.message.slice(0, 200),
    });

    if (input.senderRole === 'admin' && complaintForNotification) {
      if (complaintForNotification.customerId) {
        await createCustomerNotification({
          targetUserId: complaintForNotification.customerId,
          type: 'COMPLAINT_UPDATE',
          title: `EMD CARE Reply on ${complaintForNotification.ticketId}`,
          message: `${input.senderName}: ${input.message.slice(0, 220)}`,
        }).catch(() => undefined);
      }
      await dispatchComplaintEventWebhook({
        ticketId: complaintForNotification.ticketId,
        eventType: 'ADMIN_REPLIED',
        customerName: complaintForNotification.customerName,
        customerEmail: complaintForNotification.email,
        customerPhone: complaintForNotification.phone,
        status: complaintForNotification.status,
        summary: `${input.senderName} replied: ${input.message.slice(0, 220)}`,
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

// ---------------------------------------------------------------------------
// Customer Ledger Entries
// ---------------------------------------------------------------------------
export async function fetchLedgerEntries(customerId?: string): Promise<LedgerEntry[]> {
  const path = 'ledger_entries';
  try {
    const q = customerId
      ? query(collection(db, path), where('customerId', '==', customerId), limit(300))
      : query(collection(db, path), limit(400));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        customerId: String(data.customerId ?? ''),
        entryDate: String(data.entryDate ?? ''),
        referenceNo: String(data.referenceNo ?? ''),
        description: String(data.description ?? ''),
        entryType: (data.entryType || 'DEBIT') as LedgerEntryType,
        amount: Number(data.amount ?? 0),
        correctionNote: String(data.correctionNote ?? ''),
        createdBy: String(data.createdBy ?? ''),
        createdAt: toIsoString(data.createdAt),
        updatedAt: toIsoString(data.updatedAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function adminCreateLedgerEntry(
  input: {
    customerId: string;
    entryDate: string;
    referenceNo: string;
    description: string;
    entryType: LedgerEntryType;
    amount: number;
  },
  adminEmail: string
): Promise<string> {
  const id = randomDocId('ldg');
  const path = `ledger_entries/${id}`;
  try {
    await setDoc(doc(db, 'ledger_entries', id), {
      customerId: clamp(input.customerId, 128),
      entryDate: clamp(input.entryDate, 20),
      referenceNo: clamp(input.referenceNo, 80),
      description: clamp(input.description, 300),
      entryType: input.entryType,
      amount: Math.max(0, Number(input.amount) || 0),
      correctionNote: '',
      createdBy: clamp(adminEmail, 160),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logAdminAction(
      adminEmail,
      'CREATE_LEDGER_ENTRY',
      'ledger_entries',
      id,
      `Recorded ${input.entryType} of INR ${input.amount} (${input.referenceNo}) for customer ${input.customerId}`
    );
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function adminCorrectLedgerEntry(
  id: string,
  input: {
    entryDate: string;
    referenceNo: string;
    description: string;
    entryType: LedgerEntryType;
    amount: number;
    correctionNote: string;
  },
  adminEmail: string
): Promise<void> {
  const path = `ledger_entries/${id}`;
  try {
    await updateDoc(doc(db, 'ledger_entries', id), {
      entryDate: clamp(input.entryDate, 20),
      referenceNo: clamp(input.referenceNo, 80),
      description: clamp(input.description, 300),
      entryType: input.entryType,
      amount: Math.max(0, Number(input.amount) || 0),
      correctionNote: clamp(input.correctionNote, 400),
      updatedAt: serverTimestamp(),
    });
    await logAdminAction(
      adminEmail,
      'CORRECT_LEDGER_ENTRY',
      'ledger_entries',
      id,
      `Corrected ledger entry ${input.referenceNo}: ${input.correctionNote}`
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// ---------------------------------------------------------------------------
// Invoices (GST Tax Invoices & Credit Notes)
// ---------------------------------------------------------------------------
export async function fetchInvoices(customerId?: string): Promise<InvoiceRecord[]> {
  const path = 'invoices';
  try {
    const q = customerId
      ? query(collection(db, path), where('customerId', '==', customerId), limit(200))
      : query(collection(db, path), limit(350));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          customerId: String(data.customerId ?? ''),
          orderId: String(data.orderId ?? ''),
          invoiceNumber: String(data.invoiceNumber ?? ''),
          invoiceDate: String(data.invoiceDate ?? ''),
          totalAmount: Number(data.totalAmount ?? 0),
          taxableAmount: data.taxableAmount !== undefined ? Number(data.taxableAmount) : undefined,
          cgstAmount: data.cgstAmount !== undefined ? Number(data.cgstAmount) : undefined,
          sgstAmount: data.sgstAmount !== undefined ? Number(data.sgstAmount) : undefined,
          igstAmount: data.igstAmount !== undefined ? Number(data.igstAmount) : undefined,
          isInterState: Boolean(data.isInterState),
          isCreditNote: Boolean(data.isCreditNote),
          lineItems: Array.isArray(data.lineItems) ? (data.lineItems as InvoiceLineItem[]) : undefined,
          paymentStatus: (data.paymentStatus || 'UNPAID') as InvoicePaymentStatus,
          pdfUrl: String(data.pdfUrl ?? ''),
          pdfFileName: String(data.pdfFileName ?? ''),
          notes: String(data.notes ?? ''),
          uploadedBy: String(data.uploadedBy ?? ''),
          createdAt: toIsoString(data.createdAt),
          updatedAt: toIsoString(data.updatedAt),
        };
      })
      .sort((a, b) => b.invoiceDate.localeCompare(a.invoiceDate));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function adminCreateInvoice(
  input: {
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
  },
  adminEmail: string
): Promise<string> {
  const id = randomDocId('inv');
  const path = `invoices/${id}`;
  try {
    const payload: Record<string, unknown> = {
      customerId: clamp(input.customerId, 128),
      orderId: clamp(input.orderId || '', 128),
      invoiceNumber: clamp(input.invoiceNumber, 80),
      invoiceDate: clamp(input.invoiceDate, 20),
      totalAmount: Math.max(0, Number(input.totalAmount) || 0),
      taxableAmount: Math.max(0, Number(input.taxableAmount ?? input.totalAmount) || 0),
      cgstAmount: Math.max(0, Number(input.cgstAmount ?? 0)),
      sgstAmount: Math.max(0, Number(input.sgstAmount ?? 0)),
      igstAmount: Math.max(0, Number(input.igstAmount ?? 0)),
      isInterState: Boolean(input.isInterState),
      isCreditNote: Boolean(input.isCreditNote),
      lineItems: Array.isArray(input.lineItems) ? input.lineItems.slice(0, 50) : [],
      paymentStatus: input.paymentStatus,
      pdfUrl: sanitizeExternalUrl(clamp(input.pdfUrl, 600)),
      pdfFileName: clamp(input.pdfFileName, 200),
      notes: clamp(input.notes, 400),
      uploadedBy: clamp(adminEmail, 160),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'invoices', id), payload);
    if (!isGuestStoreOrder(input.customerId)) {
      await createCustomerNotification({
        targetUserId: input.customerId,
        type: 'INVOICE_UPLOADED',
        title: `${input.isCreditNote ? 'GST Credit Note' : 'GST Invoice'} ${input.invoiceNumber} Available`,
        message: `A verified ${input.isCreditNote ? 'credit note' : 'GST tax invoice'} (${input.invoiceNumber}) dated ${input.invoiceDate} is available in your portal.`,
      });
    }
    await logAdminAction(
      adminEmail,
      input.isCreditNote ? 'CREATE_CREDIT_NOTE' : 'CREATE_GST_INVOICE',
      'invoices',
      id,
      `Issued ${input.invoiceNumber} (₹${input.totalAmount}) for customer ${input.customerId}`
    );
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function adminUpdateInvoiceStatus(
  id: string,
  invoiceNumber: string,
  paymentStatus: InvoicePaymentStatus,
  adminEmail: string
): Promise<void> {
  const path = `invoices/${id}`;
  try {
    await updateDoc(doc(db, 'invoices', id), {
      paymentStatus,
      updatedAt: serverTimestamp(),
    });
    await logAdminAction(
      adminEmail,
      'UPDATE_INVOICE_STATUS',
      'invoices',
      id,
      `Updated invoice ${invoiceNumber} payment status to ${paymentStatus}.`
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// ---------------------------------------------------------------------------
// Notifications & Announcements
// ---------------------------------------------------------------------------
export async function createCustomerNotification(input: {
  targetUserId: string;
  type: NotificationType;
  title: string;
  message: string;
}): Promise<void> {
  const id = randomDocId('ntf');
  const path = `notifications/${id}`;
  try {
    await setDoc(doc(db, 'notifications', id), {
      targetUserId: clamp(input.targetUserId, 128),
      type: input.type,
      title: clamp(input.title, 160),
      message: clamp(input.message, 1000),
      isRead: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchCustomerNotifications(uid: string): Promise<NotificationItem[]> {
  const path = 'notifications';
  try {
    const q = query(collection(db, path), where('targetUserId', '==', uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          targetUserId: String(data.targetUserId ?? ''),
          type: (data.type || 'BUSINESS_NOTICE') as NotificationType,
          title: String(data.title ?? ''),
          message: String(data.message ?? ''),
          isRead: Boolean(data.isRead),
          createdAt: toIsoString(data.createdAt),
          updatedAt: toIsoString(data.updatedAt),
        };
      })
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function markNotificationRead(id: string): Promise<void> {
  const path = `notifications/${id}`;
  try {
    await updateDoc(doc(db, 'notifications', id), {
      isRead: true,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function fetchAnnouncements(mode: 'public' | 'customer' | 'admin'): Promise<AnnouncementItem[]> {
  const path = 'announcements';
  try {
    const q =
      mode === 'admin'
        ? query(collection(db, path), limit(100))
        : mode === 'public'
        ? query(
            collection(db, path),
            where('isActive', '==', true),
            where('audience', '==', 'PUBLIC'),
            limit(50)
          )
        : query(collection(db, path), where('isActive', '==', true), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          title: String(data.title ?? ''),
          message: String(data.message ?? ''),
          audience: (data.audience === 'PUBLIC' ? 'PUBLIC' : 'CUSTOMERS') as 'PUBLIC' | 'CUSTOMERS',
          isActive: Boolean(data.isActive),
          createdAt: toIsoString(data.createdAt),
          updatedAt: toIsoString(data.updatedAt),
        };
      })
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function adminCreateAnnouncement(
  input: { title: string; message: string; audience: 'PUBLIC' | 'CUSTOMERS' },
  adminEmail: string
): Promise<string> {
  const id = randomDocId('ann');
  const path = `announcements/${id}`;
  try {
    await setDoc(doc(db, 'announcements', id), {
      title: clamp(input.title, 160),
      message: clamp(input.message, 1200),
      audience: input.audience,
      isActive: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logAdminAction(
      adminEmail,
      'PUBLISH_ANNOUNCEMENT',
      'announcements',
      id,
      `Published ${input.audience} announcement: ${input.title}`
    );
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function adminDeleteAnnouncement(id: string, adminEmail: string): Promise<void> {
  const path = `announcements/${id}`;
  try {
    await deleteDoc(doc(db, 'announcements', id));
    await logAdminAction(adminEmail, 'DELETE_ANNOUNCEMENT', 'announcements', id, `Removed announcement ${id}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
