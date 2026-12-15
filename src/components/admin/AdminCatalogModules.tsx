import React, { useEffect, useMemo, useState } from 'react';
import {
  Copy,
  Download,
  Eye,
  EyeOff,
  FolderPlus,
  History,
  Pencil,
  Plus,
  Sparkles,
  Tag,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  exportProductsToCsv,
  formatCurrencyINR,
  parseProductsCsv,
  resolveEffectiveProductPrice,
  round2,
  slugify,
  validateProductInput,
} from '../../lib/businessLogic';
import {
  createCategory,
  createProduct,
  deleteCategory,
  deleteCustomerSpecialPrice,
  deleteProduct,
  duplicateProduct,
  seedStandardPharmaCategories,
  updateCategory,
  updateProduct,
  uploadFileToStorage,
  upsertCustomerSpecialPrice,
} from '../../lib/firestoreService';
import { downloadTextFile } from '../../lib/pdfExport';
import type {
  AvailabilityStatus,
  Category,
  CustomerSpecialPrice,
  PriceHistoryEntry,
  Product,
  SiteContent,
  UserProfile,
} from '../../types/emd';

interface CatalogProps {
  adminEmail: string;
  categories: Category[];
  products: Product[];
  siteContent?: SiteContent;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}

export function AdminProductsManager({
  adminEmail,
  categories,
  products,
  siteContent,
  onRefresh,
  onToast,
}: CatalogProps) {
  const maxDiscount = siteContent?.maxDiscountPercent ?? 25;
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [priceChangeReason, setPriceChangeReason] = useState('Wholesale rate revision');
  const [search, setSearch] = useState('');
  const [form, setForm] = useState({
    name: '',
    brand: '',
    manufacturer: '',
    composition: '',
    categoryId: categories[0]?.id || '',
    packSize: '',
    description: '',
    imageUrl: '',
    availabilityStatus: 'AVAILABLE' as AvailabilityStatus,
    sku: '',
    barcode: '',
    hsnCode: '3004',
    mrp: '',
    purchasePrice: '',
    wholesalePrice: '',
    discountPercent: '0',
    gstPercent: '12',
    minOrderQty: '1',
    stockQty: '0',
    batchDetails: '',
    expiryDate: '',
    isPublished: true,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);

  // Inline quick category creation inside Product Form
  const [showQuickCat, setShowQuickCat] = useState(false);
  const [quickCatName, setQuickCatName] = useState('');
  const [quickCatDesc, setQuickCatDesc] = useState('');
  const [quickCatBusy, setQuickCatBusy] = useState(false);

  // Keep categoryId synchronized when categories load or change
  useEffect(() => {
    if (categories.length > 0 && !form.categoryId) {
      setForm((prev) => ({ ...prev, categoryId: categories[0].id }));
    }
  }, [categories, form.categoryId]);

  const handleQuickCreateCategory = async () => {
    const trimmed = quickCatName.trim();
    if (!trimmed) {
      onToast('Error: Please enter a category name first.');
      return;
    }
    setQuickCatBusy(true);
    try {
      const created = await createCategory(
        {
          name: trimmed,
          description: quickCatDesc.trim(),
          displayOrder: categories.length + 1,
          isActive: true,
        },
        adminEmail
      );
      await onRefresh();
      setForm((prev) => ({ ...prev, categoryId: created.id }));
      setQuickCatName('');
      setQuickCatDesc('');
      setShowQuickCat(false);
      setErrors((prev) => ({ ...prev, categoryId: '' }));
      onToast(`Created category "${created.name}" and selected it.`);
    } catch (err) {
      onToast(`Error creating category: ${err instanceof Error ? err.message : 'Please try again.'}`);
    } finally {
      setQuickCatBusy(false);
    }
  };

  const handleSeedCategories = async () => {
    setQuickCatBusy(true);
    try {
      const added = await seedStandardPharmaCategories(categories, adminEmail);
      await onRefresh();
      if (added.length > 0) {
        setForm((prev) => ({ ...prev, categoryId: prev.categoryId || added[0].id }));
        onToast(`Added ${added.length} standard pharmaceutical categories.`);
      } else {
        onToast('All standard pharmaceutical categories already exist.');
      }
    } catch (err) {
      onToast(`Error loading categories: ${err instanceof Error ? err.message : 'Please try again.'}`);
    } finally {
      setQuickCatBusy(false);
    }
  };

  // Bulk Edit state
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkDiscount, setBulkDiscount] = useState('');
  const [bulkWholesaleDeltaPct, setBulkWholesaleDeltaPct] = useState('');
  const [bulkReason, setBulkReason] = useState('Bulk wholesale price update');
  const [bulkBusy, setBulkBusy] = useState(false);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.composition.toLowerCase().includes(q) ||
        (p.barcode || '').toLowerCase().includes(q)
    );
  }, [products, search]);

  const resetForm = () => {
    setEditingId(null);
    setEditingProduct(null);
    setPriceChangeReason('Wholesale rate revision');
    setForm({
      name: '',
      brand: '',
      manufacturer: '',
      composition: '',
      categoryId: categories[0]?.id || '',
      packSize: '',
      description: '',
      imageUrl: '',
      availabilityStatus: 'AVAILABLE',
      sku: '',
      barcode: '',
      hsnCode: '3004',
      mrp: '',
      purchasePrice: '',
      wholesalePrice: '',
      discountPercent: '0',
      gstPercent: '12',
      minOrderQty: '1',
      stockQty: '0',
      batchDetails: '',
      expiryDate: '',
      isPublished: true,
    });
    setErrors({});
  };

  const handleImageUpload = async (file: File | null) => {
    if (!file) return;
    setUploadingImg(true);
    try {
      const uploaded = await uploadFileToStorage('products', file);
      setForm((prev) => ({ ...prev, imageUrl: uploaded.url }));
      onToast('Product image uploaded.');
    } catch {
      onToast('Storage upload unavailable — you may paste a verified HTTPS image URL instead.');
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const discountNum = Number(form.discountPercent) || 0;
    const check = validateProductInput({
      name: form.name,
      brand: form.brand,
      manufacturer: form.manufacturer,
      categoryId: form.categoryId,
      sku: form.sku,
      availabilityStatus: form.availabilityStatus,
      discountPercent: discountNum,
      maxDiscountPercent: maxDiscount,
    });
    setErrors(check.errors);
    if (!check.valid) return;

    const category = categories.find((c) => c.id === form.categoryId);
    if (!category) {
      setErrors({ categoryId: 'Please create and select a product category first.' });
      return;
    }

    setBusy(true);
    try {
      const payload = {
        name: form.name,
        brand: form.brand,
        manufacturer: form.manufacturer,
        composition: form.composition,
        categoryId: form.categoryId,
        categoryName: category.name,
        packSize: form.packSize,
        description: form.description,
        imageUrl: form.imageUrl,
        availabilityStatus: form.availabilityStatus,
        sku: form.sku,
        barcode: form.barcode,
        hsnCode: form.hsnCode || '3004',
        mrp: Math.max(0, Number(form.mrp) || 0),
        purchasePrice: Math.max(0, Number(form.purchasePrice) || 0),
        wholesalePrice: Math.max(0, Number(form.wholesalePrice) || 0),
        discountPercent: Math.max(0, Math.min(maxDiscount, discountNum)),
        gstPercent: Math.max(0, Math.min(28, Number(form.gstPercent) || 0)),
        minOrderQty: Math.max(1, Math.floor(Number(form.minOrderQty) || 1)),
        stockQty: Math.max(0, Math.floor(Number(form.stockQty) || 0)),
        batchDetails: form.batchDetails,
        expiryDate: form.expiryDate,
        isPublished: form.isPublished,
      };
      if (editingId) {
        await updateProduct(
          editingId,
          payload,
          adminEmail,
          editingProduct,
          priceChangeReason || 'Catalog rate update'
        );
        onToast(`Updated "${form.name}" and synced live wholesale pricing.`);
      } else {
        await createProduct(payload, adminEmail);
        onToast(`Added product "${form.name}" to catalogue.`);
      }
      resetForm();
      await onRefresh();
    } catch (err) {
      onToast(`Error saving product: ${err instanceof Error ? err.message : 'Please check all fields and try again.'}`);
    } finally {
      setBusy(false);
    }
  };

  const handleBulkApply = async () => {
    if (selectedIds.length === 0) return;
    const hasDisc = bulkDiscount.trim() !== '';
    const hasDelta = bulkWholesaleDeltaPct.trim() !== '';
    if (!hasDisc && !hasDelta) {
      onToast('Enter a bulk discount % or wholesale % adjustment.');
      return;
    }
    const discVal = hasDisc ? Math.max(0, Math.min(maxDiscount, Number(bulkDiscount) || 0)) : null;
    const deltaVal = hasDelta ? Number(bulkWholesaleDeltaPct) || 0 : null;

    setBulkBusy(true);
    try {
      let updated = 0;
      for (const id of selectedIds) {
        const prod = products.find((p) => p.id === id);
        if (!prod) continue;
        const nextWholesale =
          deltaVal !== null
            ? Math.max(0, round2((prod.wholesalePrice || 0) * (1 + deltaVal / 100)))
            : prod.wholesalePrice || 0;
        const nextDiscount = discVal !== null ? discVal : prod.discountPercent || 0;
        await updateProduct(
          prod.id,
          {
            name: prod.name,
            brand: prod.brand,
            manufacturer: prod.manufacturer,
            composition: prod.composition,
            categoryId: prod.categoryId,
            categoryName: prod.categoryName,
            packSize: prod.packSize,
            description: prod.description,
            imageUrl: prod.imageUrl,
            availabilityStatus: prod.availabilityStatus,
            sku: prod.sku,
            barcode: prod.barcode,
            hsnCode: prod.hsnCode,
            mrp: prod.mrp,
            purchasePrice: prod.purchasePrice,
            wholesalePrice: nextWholesale,
            discountPercent: nextDiscount,
            gstPercent: prod.gstPercent,
            minOrderQty: prod.minOrderQty,
            stockQty: prod.stockQty,
            batchDetails: prod.batchDetails,
            expiryDate: prod.expiryDate,
            isPublished: prod.isPublished,
          },
          adminEmail,
          prod,
          bulkReason || 'Bulk price update'
        );
        updated += 1;
      }
      setSelectedIds([]);
      setBulkDiscount('');
      setBulkWholesaleDeltaPct('');
      await onRefresh();
      onToast(`Bulk updated ${updated} products and recorded immutable price history.`);
    } catch (err) {
      onToast(`Error during bulk update: ${err instanceof Error ? err.message : 'Please try again.'}`);
    } finally {
      setBulkBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-[#0F1F2E]">
              {editingId ? 'Edit Product & Dynamic Pricing' : 'Add Verified Product'}
            </h2>
            <p className="text-xs text-slate-500">
              Approved price updates sync immediately across the website, catalogue, and new orders while preserving historical confirmed invoices.
            </p>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-medium text-slate-600 hover:underline"
            >
              Cancel Edit
            </button>
          )}
        </div>

        {categories.length === 0 && (
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-amber-900">
              <p className="font-bold">No product categories created yet.</p>
              <p className="text-amber-800 mt-0.5">
                Load 6 ready-made pharma categories in 1 click or add your own custom category below.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={quickCatBusy}
                onClick={() => void handleSeedCategories()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#159447] hover:bg-[#107638] disabled:opacity-60 rounded-lg"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {quickCatBusy ? 'Creating...' : 'Load 6 Standard Pharma Categories'}
              </button>
              <button
                type="button"
                onClick={() => setShowQuickCat(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#1769AA] bg-white border border-amber-300 hover:bg-amber-100/40 rounded-lg"
              >
                <FolderPlus className="w-3.5 h-3.5" />
                Create Custom Category
              </button>
            </div>
          </div>
        )}

        {showQuickCat && (
          <div className="p-4 rounded-xl bg-[#EEF5FC]/70 border border-[#1769AA]/25 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[#0F1F2E] flex items-center gap-1.5">
                <FolderPlus className="w-4 h-4 text-[#1769AA]" />
                Quick Create Product Category
              </p>
              <button
                type="button"
                onClick={() => setShowQuickCat(false)}
                className="text-xs font-medium text-slate-600 hover:underline"
              >
                Close
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
              <input
                type="text"
                value={quickCatName}
                onChange={(e) => setQuickCatName(e.target.value)}
                placeholder="Category name (e.g., Tablets & Capsules, Syrups)"
                className="md:col-span-5 px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
              />
              <input
                type="text"
                value={quickCatDesc}
                onChange={(e) => setQuickCatDesc(e.target.value)}
                placeholder="Short description (optional)"
                className="md:col-span-5 px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
              />
              <button
                type="button"
                disabled={quickCatBusy}
                onClick={() => void handleQuickCreateCategory()}
                className="md:col-span-2 px-3 py-2 text-xs font-semibold text-white bg-[#159447] hover:bg-[#107638] disabled:opacity-60 rounded-lg"
              >
                {quickCatBusy ? 'Creating...' : 'Create & Select'}
              </button>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3.5">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Product Name *</label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                placeholder="e.g., Paracetamol 500mg Tablets"
              />
              {errors.name && <p className="text-xs text-red-600 mt-1">{errors.name}</p>}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Brand *</label>
              <input
                type="text"
                value={form.brand}
                onChange={(e) => setForm({ ...form, brand: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              {errors.brand && <p className="text-xs text-red-600 mt-1">{errors.brand}</p>}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Manufacturer *</label>
              <input
                type="text"
                value={form.manufacturer}
                onChange={(e) => setForm({ ...form, manufacturer: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              {errors.manufacturer && <p className="text-xs text-red-600 mt-1">{errors.manufacturer}</p>}
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="block text-xs font-medium text-slate-700">Category *</label>
                <button
                  type="button"
                  onClick={() => setShowQuickCat((v) => !v)}
                  className="text-[11px] font-semibold text-[#159447] hover:underline"
                >
                  + New Category
                </button>
              </div>
              <select
                value={form.categoryId}
                onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
              >
                <option value="">Select category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              {errors.categoryId && <p className="text-xs text-red-600 mt-1">{errors.categoryId}</p>}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">SKU / Code *</label>
              <input
                type="text"
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
              {errors.sku && <p className="text-xs text-red-600 mt-1">{errors.sku}</p>}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Barcode</label>
              <input
                type="text"
                value={form.barcode}
                onChange={(e) => setForm({ ...form, barcode: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">HSN Code</label>
              <input
                type="text"
                value={form.hsnCode}
                onChange={(e) => setForm({ ...form, hsnCode: e.target.value })}
                placeholder="3004"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Composition / Salt</label>
              <input
                type="text"
                value={form.composition}
                onChange={(e) => setForm({ ...form, composition: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Pack Size</label>
              <input
                type="text"
                value={form.packSize}
                onChange={(e) => setForm({ ...form, packSize: e.target.value })}
                placeholder="e.g., 10x10 Strips"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Availability *</label>
              <select
                value={form.availabilityStatus}
                onChange={(e) =>
                  setForm({ ...form, availabilityStatus: e.target.value as AvailabilityStatus })
                }
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
              >
                <option value="AVAILABLE">Available</option>
                <option value="LIMITED">Limited</option>
                <option value="ON_REQUEST">On Request</option>
                <option value="UNAVAILABLE">Unavailable</option>
              </select>
            </div>
          </div>

          {/* Dynamic Pricing & Stock Control Block */}
          <div className="p-4 rounded-xl bg-[#EAF7EE]/40 border border-[#159447]/20 space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-[#159447]">
              Dynamic Pricing, GST & Batch Details (Max Discount Limit: {maxDiscount}%)
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">MRP (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.mrp}
                  onChange={(e) => setForm({ ...form, mrp: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">Purchase (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.purchasePrice}
                  onChange={(e) => setForm({ ...form, purchasePrice: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">Wholesale (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.wholesalePrice}
                  onChange={(e) => setForm({ ...form, wholesalePrice: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">Discount (%)</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max={maxDiscount}
                  value={form.discountPercent}
                  onChange={(e) => setForm({ ...form, discountPercent: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                />
                {errors.discountPercent && (
                  <p className="text-[11px] text-red-600 mt-0.5">{errors.discountPercent}</p>
                )}
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">GST (%)</label>
                <select
                  value={form.gstPercent}
                  onChange={(e) => setForm({ ...form, gstPercent: e.target.value })}
                  className="w-full px-2 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                >
                  <option value="0">0%</option>
                  <option value="5">5%</option>
                  <option value="12">12%</option>
                  <option value="18">18%</option>
                  <option value="28">28%</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">Min Order Qty</label>
                <input
                  type="number"
                  min="1"
                  value={form.minOrderQty}
                  onChange={(e) => setForm({ ...form, minOrderQty: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">Stock Qty</label>
                <input
                  type="number"
                  min="0"
                  value={form.stockQty}
                  onChange={(e) => setForm({ ...form, stockQty: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">Expiry Date</label>
                <input
                  type="date"
                  value={form.expiryDate}
                  onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
                  className="w-full px-2 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">
                  Batch Number / Details
                </label>
                <input
                  type="text"
                  value={form.batchDetails}
                  onChange={(e) => setForm({ ...form, batchDetails: e.target.value })}
                  placeholder="e.g., B-2026-04A"
                  className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                />
              </div>
              {editingId && (
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Price Change Audit Reason (saved to immutable Price History if rates change)
                  </label>
                  <input
                    type="text"
                    value={priceChangeReason}
                    onChange={(e) => setPriceChangeReason(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                  />
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Product Image URL or Upload
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={form.imageUrl}
                  onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                  placeholder="https://... or /assets/... (or upload image)"
                  className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                <label className="px-3 py-2 text-xs font-semibold text-[#1769AA] bg-[#EEF5FC] rounded-lg cursor-pointer whitespace-nowrap">
                  {uploadingImg ? 'Uploading...' : 'Upload'}
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => void handleImageUpload(e.target.files?.[0] || null)}
                  />
                </label>
              </div>
            </div>
            <div className="flex items-end">
              <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer pb-2">
                <input
                  type="checkbox"
                  checked={form.isPublished}
                  onChange={(e) => setForm({ ...form, isPublished: e.target.checked })}
                  className="rounded border-slate-300"
                />
                Published in Public & Customer Catalogue
              </label>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold text-white bg-[#159447] hover:bg-[#107638] disabled:opacity-60 rounded-lg"
          >
            <Plus className="w-4 h-4" />
            {busy ? 'Saving...' : editingId ? 'Update Product & Sync Prices' : 'Add Product'}
          </button>
        </form>
      </div>

      {/* Bulk Price / Discount Editor */}
      {selectedIds.length > 0 && (
        <div className="bg-[#EEF5FC] border border-[#1769AA]/30 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold text-[#0F1F2E]">
              Bulk Edit ({selectedIds.length} products selected)
            </p>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="text-xs text-slate-600 hover:underline"
            >
              Clear Selection
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
            <input
              type="number"
              step="0.1"
              min="0"
              max={maxDiscount}
              value={bulkDiscount}
              onChange={(e) => setBulkDiscount(e.target.value)}
              placeholder={`Set Discount % (max ${maxDiscount}%)`}
              className="md:col-span-3 px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
            />
            <input
              type="number"
              step="0.5"
              value={bulkWholesaleDeltaPct}
              onChange={(e) => setBulkWholesaleDeltaPct(e.target.value)}
              placeholder="Wholesale % Change (e.g. +5 or -3)"
              className="md:col-span-3 px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
            />
            <input
              type="text"
              value={bulkReason}
              onChange={(e) => setBulkReason(e.target.value)}
              placeholder="Audit reason..."
              className="md:col-span-4 px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
            />
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => void handleBulkApply()}
              className="md:col-span-2 px-3 py-2 text-xs font-semibold text-white bg-[#1769AA] rounded-lg"
            >
              {bulkBusy ? 'Updating...' : 'Apply Bulk'}
            </button>
          </div>
        </div>
      )}

      {/* Product Table */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-base font-bold text-[#0F1F2E]">
            Catalogue Products ({filteredProducts.length} / {products.length})
          </h3>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, brand, SKU, barcode, salt..."
            className="w-full sm:w-72 px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
          />
        </div>
        {filteredProducts.length === 0 ? (
          <p className="text-sm text-slate-500">No products found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-2">
                    <input
                      type="checkbox"
                      aria-label="Select all visible products"
                      checked={
                        filteredProducts.length > 0 &&
                        filteredProducts.every((p) => selectedIds.includes(p.id))
                      }
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedIds(filteredProducts.map((p) => p.id));
                        } else {
                          setSelectedIds([]);
                        }
                      }}
                    />
                  </th>
                  <th className="py-2 pr-3">Product / Brand</th>
                  <th className="py-2 px-2">SKU / HSN</th>
                  <th className="py-2 px-2 text-right">MRP</th>
                  <th className="py-2 px-2 text-right">Wholesale</th>
                  <th className="py-2 px-2 text-right">Effective (incl. GST)</th>
                  <th className="py-2 px-2 text-right">Stock</th>
                  <th className="py-2 px-2">Status</th>
                  <th className="py-2 pl-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProducts.map((p) => {
                  const eff = resolveEffectiveProductPrice(p, null, maxDiscount);
                  return (
                    <tr key={p.id}>
                      <td className="py-2.5 pr-2">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(p.id)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedIds((prev) => [...prev, p.id]);
                            } else {
                              setSelectedIds((prev) => prev.filter((id) => id !== p.id));
                            }
                          }}
                        />
                      </td>
                      <td className="py-2.5 pr-3">
                        <p className="font-semibold text-slate-900">{p.name}</p>
                        <p className="text-[11px] text-slate-500">
                          {p.brand} · {p.categoryName}
                        </p>
                      </td>
                      <td className="py-2.5 px-2 font-mono">
                        <div>{p.sku}</div>
                        <div className="text-[11px] text-slate-400">HSN {p.hsnCode || '3004'}</div>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                        {formatCurrencyINR(p.mrp || 0)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                        {formatCurrencyINR(p.wholesalePrice || 0)}
                        {(p.discountPercent || 0) > 0 && (
                          <div className="text-[10px] text-[#159447]">-{p.discountPercent}%</div>
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono font-semibold tabular-nums text-[#1769AA]">
                        {formatCurrencyINR(eff.finalUnitPrice)}
                        <div className="text-[10px] text-slate-400">GST {eff.gstPercent}%</div>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                        {p.stockQty ?? 0}
                      </td>
                      <td className="py-2.5 px-2 font-semibold">
                        <span className={p.isPublished ? 'text-[#159447]' : 'text-slate-400'}>
                          {p.availabilityStatus.replace('_', ' ')}
                        </span>
                        {!p.isPublished && <span className="block text-[10px] text-slate-400">Hidden</span>}
                      </td>
                      <td className="py-2.5 pl-2 text-right whitespace-nowrap space-x-1">
                        <button
                          type="button"
                          title={p.isPublished ? 'Hide product' : 'Publish product'}
                          onClick={async () => {
                            try {
                              await updateProduct(
                                p.id,
                                { ...p, isPublished: !p.isPublished },
                                adminEmail,
                                p,
                                p.isPublished ? 'Deactivated product' : 'Published product'
                              );
                              await onRefresh();
                              onToast(p.isPublished ? `Hidden "${p.name}".` : `Published "${p.name}".`);
                            } catch (err) {
                              onToast(`Error updating visibility: ${err instanceof Error ? err.message : 'Try again.'}`);
                            }
                          }}
                          className="p-1.5 text-slate-600 hover:bg-slate-100 rounded-lg inline-flex"
                        >
                          {p.isPublished ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          title="Duplicate product"
                          onClick={async () => {
                            try {
                              await duplicateProduct(p, adminEmail);
                              await onRefresh();
                              onToast(`Duplicated "${p.name}" as draft.`);
                            } catch (err) {
                              onToast(`Error duplicating product: ${err instanceof Error ? err.message : 'Try again.'}`);
                            }
                          }}
                          className="p-1.5 text-slate-600 hover:bg-slate-100 rounded-lg inline-flex"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Edit product"
                          onClick={() => {
                            setEditingId(p.id);
                            setEditingProduct(p);
                            setForm({
                              name: p.name,
                              brand: p.brand,
                              manufacturer: p.manufacturer,
                              composition: p.composition,
                              categoryId: p.categoryId,
                              packSize: p.packSize,
                              description: p.description,
                              imageUrl: p.imageUrl,
                              availabilityStatus: p.availabilityStatus,
                              sku: p.sku,
                              barcode: p.barcode || '',
                              hsnCode: p.hsnCode || '3004',
                              mrp: String(p.mrp ?? ''),
                              purchasePrice: String(p.purchasePrice ?? ''),
                              wholesalePrice: String(p.wholesalePrice ?? ''),
                              discountPercent: String(p.discountPercent ?? 0),
                              gstPercent: String(p.gstPercent ?? 12),
                              minOrderQty: String(p.minOrderQty ?? 1),
                              stockQty: String(p.stockQty ?? 0),
                              batchDetails: p.batchDetails,
                              expiryDate: p.expiryDate || '',
                              isPublished: p.isPublished,
                            });
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                          className="p-1.5 text-[#1769AA] hover:bg-slate-100 rounded-lg inline-flex"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Delete product"
                          onClick={async () => {
                            try {
                              await deleteProduct(p.id, p.name, adminEmail);
                              await onRefresh();
                              onToast(`Deleted "${p.name}".`);
                            } catch (err) {
                              onToast(`Error deleting product: ${err instanceof Error ? err.message : 'Try again.'}`);
                            }
                          }}
                          className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg inline-flex"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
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

export function AdminDynamicPricingManager({
  adminEmail,
  customers,
  products,
  specialPrices,
  priceHistory,
  onRefresh,
  onToast,
}: {
  adminEmail: string;
  customers: UserProfile[];
  products: Product[];
  specialPrices: CustomerSpecialPrice[];
  priceHistory: PriceHistoryEntry[];
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}) {
  const [customerId, setCustomerId] = useState(customers[0]?.uid || '');
  const [productId, setProductId] = useState(products[0]?.id || '');
  const [specialPrice, setSpecialPrice] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSaveSpecial = async (e: React.FormEvent) => {
    e.preventDefault();
    const cust = customers.find((c) => c.uid === customerId);
    const prod = products.find((p) => p.id === productId);
    const priceNum = Number(specialPrice);
    if (!cust || !prod || !Number.isFinite(priceNum) || priceNum <= 0) {
      onToast('Select customer, product, and enter a valid special price > ₹0.');
      return;
    }
    setBusy(true);
    try {
      await upsertCustomerSpecialPrice(
        {
          customerId: cust.uid,
          customerLabel: cust.pharmacyName || cust.displayName || cust.email,
          productId: prod.id,
          productName: prod.name,
          specialPrice: priceNum,
          note,
        },
        adminEmail
      );
      setSpecialPrice('');
      setNote('');
      await onRefresh();
      onToast(`Saved customer-specific rate ₹${priceNum} for ${cust.pharmacyName || cust.displayName}.`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Tag className="w-5 h-5 text-[#159447]" />
          <div>
            <h2 className="text-base font-bold text-[#0F1F2E]">
              Customer-Specific Special Wholesale Pricing
            </h2>
            <p className="text-xs text-slate-600">
              Override standard wholesale rate for specific pharmacies. Applies automatically in their Customer Portal and new orders without affecting past invoices.
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveSpecial} className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <select
            required
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
            className="md:col-span-3 px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
          >
            <option value="">Select Pharmacy / Customer</option>
            {customers.map((c) => (
              <option key={c.uid} value={c.uid}>
                {c.pharmacyName || c.displayName} ({c.email})
              </option>
            ))}
          </select>
          <select
            required
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
            className="md:col-span-4 px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
          >
            <option value="">Select Product</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} (Std: ₹{p.wholesalePrice ?? 0})
              </option>
            ))}
          </select>
          <input
            type="number"
            step="0.01"
            min="0.01"
            required
            value={specialPrice}
            onChange={(e) => setSpecialPrice(e.target.value)}
            placeholder="Special Rate (₹)"
            className="md:col-span-2 px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
          />
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Agreement note"
            className="md:col-span-2 px-3 py-2 text-xs border border-slate-300 rounded-lg"
          />
          <button
            type="submit"
            disabled={busy}
            className="md:col-span-1 px-3 py-2 text-xs font-semibold text-white bg-[#159447] rounded-lg"
          >
            {busy ? '...' : 'Save'}
          </button>
        </form>

        {specialPrices.length === 0 ? (
          <p className="text-xs text-slate-500 pt-2">
            No customer-specific special rates configured yet. All approved customers currently receive standard wholesale pricing.
          </p>
        ) : (
          <div className="overflow-x-auto pt-2">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3">Customer / Pharmacy</th>
                  <th className="py-2 px-2">Product</th>
                  <th className="py-2 px-2 text-right">Special Rate</th>
                  <th className="py-2 px-2">Note</th>
                  <th className="py-2 pl-2 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {specialPrices.map((sp) => (
                  <tr key={sp.id}>
                    <td className="py-2 pr-3 font-semibold text-[#0F1F2E]">{sp.customerLabel}</td>
                    <td className="py-2 px-2">{sp.productName}</td>
                    <td className="py-2 px-2 text-right font-mono font-bold text-[#159447] tabular-nums">
                      {formatCurrencyINR(sp.specialPrice)}
                    </td>
                    <td className="py-2 px-2 text-slate-500">{sp.note || '—'}</td>
                    <td className="py-2 pl-2 text-right">
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteCustomerSpecialPrice(sp.id, adminEmail);
                          await onRefresh();
                          onToast('Removed special customer price.');
                        }}
                        className="text-red-600 hover:underline font-semibold"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <History className="w-5 h-5 text-[#1769AA]" />
          <div>
            <h3 className="text-base font-bold text-[#0F1F2E]">
              Immutable Price Change History ({priceHistory.length})
            </h3>
            <p className="text-xs text-slate-600">
              Audit log protected against tampering in Firestore. Tracks every MRP, Purchase, Wholesale, and Discount revision.
            </p>
          </div>
        </div>

        {priceHistory.length === 0 ? (
          <p className="text-xs text-slate-500">
            No price revisions recorded yet. Edit any product price to automatically log history here.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 px-2">Product</th>
                  <th className="py-2 px-2">MRP</th>
                  <th className="py-2 px-2">Wholesale</th>
                  <th className="py-2 px-2">Discount</th>
                  <th className="py-2 px-2">Reason / By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {priceHistory.map((h) => (
                  <tr key={h.id}>
                    <td className="py-2 pr-3 font-mono whitespace-nowrap">
                      {h.createdAt ? new Date(h.createdAt).toLocaleString('en-IN') : '—'}
                    </td>
                    <td className="py-2 px-2 font-semibold">{h.productName}</td>
                    <td className="py-2 px-2 font-mono">
                      ₹{h.oldMrp} → ₹{h.newMrp}
                    </td>
                    <td className="py-2 px-2 font-mono font-semibold text-[#159447]">
                      ₹{h.oldWholesalePrice} → ₹{h.newWholesalePrice}
                    </td>
                    <td className="py-2 px-2 font-mono">
                      {h.oldDiscountPercent}% → {h.newDiscountPercent}%
                    </td>
                    <td className="py-2 px-2 text-slate-600">
                      {h.reason} <span className="text-slate-400">({h.changedBy})</span>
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

export function AdminCategoriesManager({
  adminEmail,
  categories,
  onRefresh,
  onToast,
}: Omit<CatalogProps, 'products' | 'siteContent'>) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [displayOrder, setDisplayOrder] = useState(0);
  const [isActive, setIsActive] = useState(true);
  const [busy, setBusy] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [catError, setCatError] = useState<string | null>(null);

  const resetCategoryForm = () => {
    setEditingId(null);
    setName('');
    setDescription('');
    setDisplayOrder(0);
    setIsActive(true);
    setCatError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCatError(null);
    if (!name.trim()) {
      setCatError('Please enter a category name.');
      return;
    }
    setBusy(true);
    try {
      if (editingId) {
        await updateCategory(editingId, { name, description, displayOrder, isActive }, adminEmail);
        onToast(`Updated category "${name.trim()}".`);
      } else {
        await createCategory({ name, description, displayOrder, isActive }, adminEmail);
        onToast(`Created category "${name.trim()}".`);
      }
      resetCategoryForm();
      await onRefresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to save category. Please try again.';
      setCatError(msg);
      onToast(`Error: ${msg}`);
    } finally {
      setBusy(false);
    }
  };

  const handleSeedDefaults = async () => {
    setSeeding(true);
    setCatError(null);
    try {
      const added = await seedStandardPharmaCategories(categories, adminEmail);
      await onRefresh();
      if (added.length > 0) {
        onToast(`Added ${added.length} standard pharmaceutical categories.`);
      } else {
        onToast('All standard pharmaceutical categories already exist.');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load standard categories.';
      setCatError(msg);
      onToast(`Error: ${msg}`);
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#0F1F2E]">
              {editingId ? 'Edit Product Category' : 'Add Product Category'}
            </h2>
            <p className="text-xs text-slate-500">
              Categories appear in the EMD STORE filter bar and inside the Product Management form.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {editingId && (
              <button
                type="button"
                onClick={resetCategoryForm}
                className="px-3 py-1.5 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg"
              >
                Cancel Edit
              </button>
            )}
            <button
              type="button"
              disabled={seeding}
              onClick={() => void handleSeedDefaults()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-[#159447] bg-[#EAF7EE] hover:bg-[#d8f1e0] disabled:opacity-60 rounded-lg"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {seeding ? 'Loading...' : 'Load 6 Standard Pharma Categories'}
            </button>
          </div>
        </div>

        {catError && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
            {catError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Category name (e.g., Tablets & Capsules)"
              className="md:col-span-4 px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short category description"
              className="md:col-span-5 px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <input
              type="number"
              value={displayOrder}
              onChange={(e) => setDisplayOrder(Number(e.target.value) || 0)}
              placeholder="Order"
              aria-label="Display order"
              className="md:col-span-1 px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
            />
            <button
              type="submit"
              disabled={busy}
              className="md:col-span-2 px-4 py-2 text-sm font-semibold text-white bg-[#159447] hover:bg-[#107638] disabled:opacity-60 rounded-lg"
            >
              {busy ? 'Saving...' : editingId ? 'Update' : 'Add Category'}
            </button>
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="rounded border-slate-300"
            />
            Active (visible on EMD STORE and Public Catalogue)
          </label>
        </form>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
        <h3 className="text-base font-bold text-[#0F1F2E]">Categories ({categories.length})</h3>
        {categories.length === 0 ? (
          <p className="text-sm text-slate-500">
            No categories created yet. Use the form above or click &ldquo;Load 6 Standard Pharma Categories&rdquo;.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {categories.map((c) => (
              <div key={c.id} className="py-3 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-bold text-[#0F1F2E]">
                    {c.name}{' '}
                    <span className="text-xs font-normal text-slate-500">
                      · Order #{c.displayOrder} · {c.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </p>
                  {c.description && <p className="text-xs text-slate-600 mt-0.5">{c.description}</p>}
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(c.id);
                      setName(c.name);
                      setDescription(c.description);
                      setDisplayOrder(c.displayOrder);
                      setIsActive(c.isActive);
                      setCatError(null);
                    }}
                    className="text-xs font-semibold text-[#1769AA] hover:underline"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await deleteCategory(c.id, adminEmail);
                        await onRefresh();
                        onToast(`Deleted category "${c.name}".`);
                      } catch (err) {
                        onToast(`Error deleting category: ${err instanceof Error ? err.message : 'Try again.'}`);
                      }
                    }}
                    className="text-xs font-semibold text-red-700 hover:underline"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function AdminImportExportManager({
  adminEmail,
  categories,
  products,
  onRefresh,
  onToast,
}: CatalogProps) {
  const [csvText, setCsvText] = useState('');
  const [importLog, setImportLog] = useState<string[]>([]);
  const [importing, setImporting] = useState(false);

  const handleFileRead = async (file: File | null) => {
    if (!file) return;
    const text = await file.text();
    setCsvText(text);
  };

  const handleImport = async () => {
    const parsed = parseProductsCsv(csvText);
    if (parsed.rows.length === 0) {
      setImportLog(parsed.errors);
      return;
    }

    setImporting(true);
    const logs: string[] = [...parsed.errors];
    try {
      const catMap = new Map<string, Category>();
      for (const c of categories) {
        catMap.set(c.name.toLowerCase(), c);
        catMap.set(c.slug.toLowerCase(), c);
      }

      let importedCount = 0;
      for (const row of parsed.rows) {
        const key = row.categoryName.toLowerCase();
        let cat = catMap.get(key) || catMap.get(slugify(row.categoryName));
        if (!cat) {
          cat = await createCategory(
            {
              name: row.categoryName,
              description: `Imported category for ${row.categoryName}`,
              displayOrder: catMap.size + 1,
              isActive: true,
            },
            adminEmail
          );
          catMap.set(cat.name.toLowerCase(), cat);
          catMap.set(cat.slug.toLowerCase(), cat);
        }

        await createProduct(
          {
            name: row.name,
            brand: row.brand,
            manufacturer: row.manufacturer,
            composition: row.composition,
            categoryId: cat.id,
            categoryName: cat.name,
            packSize: row.packSize,
            description: row.description,
            imageUrl: '',
            availabilityStatus: row.availabilityStatus,
            sku: row.sku,
            barcode: row.barcode,
            hsnCode: row.hsnCode,
            mrp: row.mrp,
            purchasePrice: row.purchasePrice,
            wholesalePrice: row.wholesalePrice,
            discountPercent: row.discountPercent,
            gstPercent: row.gstPercent,
            minOrderQty: row.minOrderQty,
            stockQty: row.stockQty,
            batchDetails: row.batchDetails,
            expiryDate: row.expiryDate,
            isPublished: true,
          },
          adminEmail
        );
        importedCount += 1;
      }

      logs.unshift(`Successfully imported ${importedCount} verified products with pricing into Firestore.`);
      setImportLog(logs);
      setCsvText('');
      await onRefresh();
      onToast(`Imported ${importedCount} products.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Import failed.';
      logs.unshift(`Error: ${msg}`);
      setImportLog(logs);
      onToast(`Error importing CSV: ${msg}`);
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#0F1F2E]">Export Product Catalogue (Excel / CSV)</h2>
            <p className="text-xs text-slate-600">
              Download all verified products including MRP, Purchase Price, Wholesale Price, GST %, HSN, and Stock in CSV format.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              const csv = exportProductsToCsv(products);
              downloadTextFile('emd-pharma-products.csv', csv, 'text/csv;charset=utf-8');
              onToast('Exported product catalogue CSV.');
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1769AA] hover:bg-[#12548A] rounded-lg"
          >
            <Download className="w-4 h-4" />
            Export CSV ({products.length})
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-[#0F1F2E]">Import Products from Excel / CSV</h2>
          <p className="text-xs text-slate-600">
            Required: <span className="font-mono">sku, name, brand</span>. Optional:
            <span className="font-mono">
              {' '}
              manufacturer, composition, categoryName, packSize, availabilityStatus, barcode, hsnCode, mrp, purchasePrice, wholesalePrice, discountPercent, gstPercent, minOrderQty, stockQty, batchDetails, expiryDate, description
            </span>
            .
          </p>
        </div>

        <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#159447] bg-[#EAF7EE] rounded-lg cursor-pointer">
          <Upload className="w-4 h-4" />
          Upload .CSV File
          <input
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            onChange={(e) => void handleFileRead(e.target.files?.[0] || null)}
          />
        </label>

        <textarea
          rows={6}
          value={csvText}
          onChange={(e) => setCsvText(e.target.value)}
          placeholder="sku,name,brand,manufacturer,categoryName,mrp,purchasePrice,wholesalePrice,discountPercent,gstPercent,stockQty,batchDetails,expiryDate"
          className="w-full p-3 text-xs font-mono border border-slate-300 rounded-lg"
        />

        <button
          type="button"
          disabled={importing || !csvText.trim()}
          onClick={() => void handleImport()}
          className="px-5 py-2.5 text-sm font-semibold text-white bg-[#159447] hover:bg-[#107638] disabled:opacity-60 rounded-lg"
        >
          {importing ? 'Importing Products...' : 'Import Verified CSV Rows'}
        </button>

        {importLog.length > 0 && (
          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1">
            {importLog.map((line, i) => (
              <p key={i} className="text-slate-700">
                {line}
              </p>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
