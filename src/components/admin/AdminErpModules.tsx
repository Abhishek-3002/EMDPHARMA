import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Boxes,
  Building2,
  Plus,
  Receipt,
  RotateCcw,
  Shield,
  Trash2,
} from 'lucide-react';
import {
  analyzeInventoryBatches,
  EXPENSE_CATEGORIES,
  formatCurrencyINR,
  round2,
  STAFF_ROLE_PRESETS,
} from '../../lib/businessLogic';
import {
  adminUpdateReturnRequest,
  createExpense,
  createInventoryBatch,
  createPurchaseWithBatchInward,
  createSupplier,
  deleteStaffAccount,
  updateInventoryBatch,
  upsertStaffAccount,
} from '../../lib/firestoreService';
import type {
  AdminModule,
  ExpenseRecord,
  InventoryBatch,
  InvoicePaymentStatus,
  Product,
  PurchaseRecord,
  ReturnRequestRecord,
  SiteContent,
  StaffAccount,
  StaffRole,
  SupplierRecord,
} from '../../types/emd';

// ---------------------------------------------------------------------------
// 1. Batch-Wise Inventory Manager (Never Merges Distinct Batches)
// ---------------------------------------------------------------------------
export function AdminInventoryManager({
  adminEmail,
  products,
  batches,
  siteContent,
  onRefresh,
  onToast,
}: {
  adminEmail: string;
  products: Product[];
  batches: InventoryBatch[];
  siteContent: SiteContent;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}) {
  const [productId, setProductId] = useState(products[0]?.id || '');
  const [batchNumber, setBatchNumber] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [quantity, setQuantity] = useState('');
  const [purchaseRate, setPurchaseRate] = useState('');
  const [mrp, setMrp] = useState('');
  const [supplierName, setSupplierName] = useState('');
  const [warehouseLocation, setWarehouseLocation] = useState('Main Warehouse Bikaner');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);

  const [editQty, setEditQty] = useState<Record<string, string>>({});
  const [editDamaged, setEditDamaged] = useState<Record<string, string>>({});
  const [editReturned, setEditReturned] = useState<Record<string, string>>({});

  const analysis = useMemo(
    () =>
      analyzeInventoryBatches(
        batches,
        siteContent.lowStockThreshold ?? 20,
        siteContent.nearExpiryDays ?? 90
      ),
    [batches, siteContent.lowStockThreshold, siteContent.nearExpiryDays]
  );

  const handleAddBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    const prod = products.find((p) => p.id === productId);
    if (!prod || !batchNumber.trim() || !expiryDate) {
      onToast('Select product, enter batch number, and set expiry date.');
      return;
    }
    setBusy(true);
    try {
      await createInventoryBatch(
        {
          productId: prod.id,
          productName: prod.name,
          sku: prod.sku,
          batchNumber: batchNumber.trim(),
          expiryDate,
          quantity: Math.max(0, Math.floor(Number(quantity) || 0)),
          damagedQty: 0,
          returnedQty: 0,
          purchaseRate: Number(purchaseRate) || prod.purchasePrice || 0,
          mrp: Number(mrp) || prod.mrp || 0,
          supplierName: supplierName.trim(),
          warehouseLocation: warehouseLocation.trim() || 'Main Warehouse Bikaner',
          notes: notes.trim(),
        },
        adminEmail
      );
      setBatchNumber('');
      setExpiryDate('');
      setQuantity('');
      setPurchaseRate('');
      setMrp('');
      setNotes('');
      await onRefresh();
      onToast(`Recorded separate batch ${batchNumber} for ${prod.name}.`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Live Inventory Alerts */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Total Live Stock Units</p>
          <p className="text-2xl font-mono font-bold text-[#0F1F2E] tabular-nums">
            {analysis.totalStockUnits}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            Valuation: <span className="font-mono font-semibold">{formatCurrencyINR(analysis.totalStockValuation)}</span>
          </p>
        </div>
        <div className="bg-white border border-amber-200 rounded-xl p-4">
          <p className="text-xs text-amber-700 font-medium">Low-Stock Batches</p>
          <p className="text-2xl font-mono font-bold text-amber-700 tabular-nums">
            {analysis.lowStockBatches.length}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            Threshold ≤ {siteContent.lowStockThreshold ?? 20} units
          </p>
        </div>
        <div className="bg-white border border-orange-200 rounded-xl p-4">
          <p className="text-xs text-orange-700 font-medium">Near-Expiry Alerts</p>
          <p className="text-2xl font-mono font-bold text-orange-700 tabular-nums">
            {analysis.nearExpiryBatches.length}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            Within {siteContent.nearExpiryDays ?? 90} days
          </p>
        </div>
        <div className="bg-white border border-red-200 rounded-xl p-4">
          <p className="text-xs text-red-700 font-medium">Expired Batches</p>
          <p className="text-2xl font-mono font-bold text-red-700 tabular-nums">
            {analysis.expiredBatches.length}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            Damaged: {analysis.totalDamagedUnits} · Returned: {analysis.totalReturnedUnits}
          </p>
        </div>
      </div>

      {/* Add Batch Form */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Boxes className="w-5 h-5 text-[#159447]" />
          <div>
            <h2 className="text-base font-bold text-[#0F1F2E]">Add Separate Inventory Batch</h2>
            <p className="text-xs text-slate-600">
              Different batches and expiry dates are strictly maintained as independent records for pharmaceutical compliance.
            </p>
          </div>
        </div>

        <form onSubmit={handleAddBatch} className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <select
            required
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
            className="md:col-span-4 px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
          >
            <option value="">Select Product</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.sku})
              </option>
            ))}
          </select>
          <input
            type="text"
            required
            value={batchNumber}
            onChange={(e) => setBatchNumber(e.target.value)}
            placeholder="Batch No. *"
            className="md:col-span-2 px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
          />
          <input
            type="date"
            required
            value={expiryDate}
            onChange={(e) => setExpiryDate(e.target.value)}
            aria-label="Batch Expiry Date"
            className="md:col-span-2 px-3 py-2 text-xs border border-slate-300 rounded-lg"
          />
          <input
            type="number"
            min="0"
            required
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            placeholder="Qty *"
            className="md:col-span-2 px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
          />
          <input
            type="number"
            step="0.01"
            min="0"
            value={purchaseRate}
            onChange={(e) => setPurchaseRate(e.target.value)}
            placeholder="Purchase Rate ₹"
            className="md:col-span-2 px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
          />
          <input
            type="number"
            step="0.01"
            min="0"
            value={mrp}
            onChange={(e) => setMrp(e.target.value)}
            placeholder="MRP ₹"
            className="md:col-span-2 px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
          />
          <input
            type="text"
            value={supplierName}
            onChange={(e) => setSupplierName(e.target.value)}
            placeholder="Supplier Name"
            className="md:col-span-3 px-3 py-2 text-xs border border-slate-300 rounded-lg"
          />
          <input
            type="text"
            value={warehouseLocation}
            onChange={(e) => setWarehouseLocation(e.target.value)}
            placeholder="Rack / Warehouse Location"
            className="md:col-span-3 px-3 py-2 text-xs border border-slate-300 rounded-lg"
          />
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Batch notes"
            className="md:col-span-2 px-3 py-2 text-xs border border-slate-300 rounded-lg"
          />
          <button
            type="submit"
            disabled={busy}
            className="md:col-span-2 px-4 py-2 text-xs font-semibold text-white bg-[#159447] rounded-lg"
          >
            {busy ? 'Saving...' : 'Add Batch'}
          </button>
        </form>
      </div>

      {/* Batches Table */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
        <h3 className="text-base font-bold text-[#0F1F2E]">
          Batch-Wise Stock Ledger ({batches.length} Batches)
        </h3>
        {batches.length === 0 ? (
          <p className="text-xs text-slate-500">No inventory batches recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3">Product / Batch</th>
                  <th className="py-2 px-2">Expiry</th>
                  <th className="py-2 px-2">Supplier / Rack</th>
                  <th className="py-2 px-2 text-right">Purchase / MRP</th>
                  <th className="py-2 px-2">Available Qty</th>
                  <th className="py-2 px-2">Damaged</th>
                  <th className="py-2 px-2">Returned</th>
                  <th className="py-2 pl-2 text-right">Save</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {batches.map((b) => {
                  const isExpired = analysis.expiredBatches.some((x) => x.id === b.id);
                  const isNear = analysis.nearExpiryBatches.some((x) => x.id === b.id);
                  const qVal = editQty[b.id] ?? String(b.quantity);
                  const dVal = editDamaged[b.id] ?? String(b.damagedQty);
                  const rVal = editReturned[b.id] ?? String(b.returnedQty);

                  return (
                    <tr key={b.id} className={isExpired ? 'bg-red-50/50' : isNear ? 'bg-amber-50/40' : ''}>
                      <td className="py-2.5 pr-3">
                        <p className="font-semibold text-[#0F1F2E]">{b.productName}</p>
                        <p className="font-mono text-[11px] text-slate-500">
                          Batch: {b.batchNumber} {b.sku ? `· ${b.sku}` : ''}
                        </p>
                      </td>
                      <td className="py-2.5 px-2 font-mono whitespace-nowrap">
                        <div>{b.expiryDate || '—'}</div>
                        {isExpired && (
                          <span className="text-[10px] font-bold text-red-700 inline-flex items-center gap-0.5">
                            <AlertTriangle className="w-3 h-3" /> EXPIRED
                          </span>
                        )}
                        {!isExpired && isNear && (
                          <span className="text-[10px] font-bold text-orange-700">NEAR EXPIRY</span>
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-slate-600">
                        <div>{b.supplierName || '—'}</div>
                        <div className="text-[11px] text-slate-400">{b.warehouseLocation}</div>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                        <div>₹{b.purchaseRate}</div>
                        <div className="text-[11px] text-slate-400">MRP ₹{b.mrp}</div>
                      </td>
                      <td className="py-2.5 px-2">
                        <input
                          type="number"
                          min="0"
                          value={qVal}
                          onChange={(e) => setEditQty({ ...editQty, [b.id]: e.target.value })}
                          className="w-20 px-2 py-1 font-mono border border-slate-300 rounded"
                        />
                      </td>
                      <td className="py-2.5 px-2">
                        <input
                          type="number"
                          min="0"
                          value={dVal}
                          onChange={(e) => setEditDamaged({ ...editDamaged, [b.id]: e.target.value })}
                          className="w-16 px-2 py-1 font-mono border border-slate-300 rounded"
                        />
                      </td>
                      <td className="py-2.5 px-2">
                        <input
                          type="number"
                          min="0"
                          value={rVal}
                          onChange={(e) => setEditReturned({ ...editReturned, [b.id]: e.target.value })}
                          className="w-16 px-2 py-1 font-mono border border-slate-300 rounded"
                        />
                      </td>
                      <td className="py-2.5 pl-2 text-right">
                        <button
                          type="button"
                          onClick={async () => {
                            await updateInventoryBatch(
                              b.id,
                              {
                                quantity: Number(qVal) || 0,
                                damagedQty: Number(dVal) || 0,
                                returnedQty: Number(rVal) || 0,
                              },
                              adminEmail
                            );
                            await onRefresh();
                            onToast(`Updated batch ${b.batchNumber} stock.`);
                          }}
                          className="px-2.5 py-1 text-xs font-semibold text-white bg-[#1769AA] rounded"
                        >
                          Update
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

// ---------------------------------------------------------------------------
// 2. Suppliers & Purchase Bills (Auto-Inward Batch Stock)
// ---------------------------------------------------------------------------
export function AdminSuppliersPurchasesManager({
  adminEmail,
  suppliers,
  purchases,
  products,
  onRefresh,
  onToast,
}: {
  adminEmail: string;
  suppliers: SupplierRecord[];
  purchases: PurchaseRecord[];
  products: Product[];
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}) {
  const [supForm, setSupForm] = useState({
    name: '',
    contactPerson: '',
    phone: '',
    email: '',
    gstNumber: '',
    city: 'Bikaner',
    address: '',
    openingBalance: '0',
    notes: '',
  });
  const [purForm, setPurForm] = useState({
    supplierId: suppliers[0]?.id || '',
    billNumber: '',
    billDate: new Date().toISOString().slice(0, 10),
    productId: products[0]?.id || '',
    batchNumber: '',
    expiryDate: '',
    quantity: '10',
    purchaseRate: '',
    gstPercent: '12',
    paymentStatus: 'UNPAID' as InvoicePaymentStatus,
    notes: '',
  });
  const [busy, setBusy] = useState(false);

  const computedPurTotal = useMemo(() => {
    const qty = Math.max(0, Number(purForm.quantity) || 0);
    const rate = Math.max(0, Number(purForm.purchaseRate) || 0);
    const gst = Math.max(0, Number(purForm.gstPercent) || 0);
    return round2(qty * rate * (1 + gst / 100));
  }, [purForm.quantity, purForm.purchaseRate, purForm.gstPercent]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Add Supplier */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Building2 className="w-5 h-5 text-[#1769AA]" />
            <h2 className="text-base font-bold text-[#0F1F2E]">Add Pharma Supplier / C&F</h2>
          </div>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!supForm.name.trim()) return;
              setBusy(true);
              try {
                await createSupplier(
                  {
                    ...supForm,
                    openingBalance: Number(supForm.openingBalance) || 0,
                  },
                  adminEmail
                );
                setSupForm({
                  name: '',
                  contactPerson: '',
                  phone: '',
                  email: '',
                  gstNumber: '',
                  city: 'Bikaner',
                  address: '',
                  openingBalance: '0',
                  notes: '',
                });
                await onRefresh();
                onToast('Supplier added to ERP master.');
              } finally {
                setBusy(false);
              }
            }}
            className="grid grid-cols-1 sm:grid-cols-2 gap-3"
          >
            <input
              type="text"
              required
              value={supForm.name}
              onChange={(e) => setSupForm({ ...supForm, name: e.target.value })}
              placeholder="Supplier Company Name *"
              className="sm:col-span-2 px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
            <input
              type="text"
              value={supForm.contactPerson}
              onChange={(e) => setSupForm({ ...supForm, contactPerson: e.target.value })}
              placeholder="Contact Person"
              className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
            <input
              type="text"
              value={supForm.phone}
              onChange={(e) => setSupForm({ ...supForm, phone: e.target.value })}
              placeholder="Phone"
              className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
            <input
              type="text"
              value={supForm.gstNumber}
              onChange={(e) => setSupForm({ ...supForm, gstNumber: e.target.value })}
              placeholder="GSTIN"
              className="px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
            />
            <input
              type="text"
              value={supForm.city}
              onChange={(e) => setSupForm({ ...supForm, city: e.target.value })}
              placeholder="City"
              className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
            <button
              type="submit"
              disabled={busy}
              className="sm:col-span-2 px-4 py-2 text-xs font-semibold text-white bg-[#1769AA] rounded-lg"
            >
              Add Supplier
            </button>
          </form>
        </div>

        {/* Record Purchase Bill + Auto Batch Inward */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Plus className="w-5 h-5 text-[#159447]" />
            <div>
              <h2 className="text-base font-bold text-[#0F1F2E]">Record Purchase Bill & Stock Inward</h2>
              <p className="text-[11px] text-slate-500">
                Automatically creates a separate batch in Inventory Management.
              </p>
            </div>
          </div>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const sup = suppliers.find((s) => s.id === purForm.supplierId);
              const prod = products.find((p) => p.id === purForm.productId);
              if (!sup || !prod || !purForm.billNumber.trim()) {
                onToast('Select supplier, product, and enter purchase bill number.');
                return;
              }
              setBusy(true);
              try {
                await createPurchaseWithBatchInward(
                  {
                    supplierId: sup.id,
                    supplierName: sup.name,
                    billNumber: purForm.billNumber.trim(),
                    billDate: purForm.billDate,
                    productId: prod.id,
                    productName: prod.name,
                    sku: prod.sku,
                    mrp: prod.mrp,
                    batchNumber: purForm.batchNumber.trim(),
                    expiryDate: purForm.expiryDate,
                    quantity: Math.max(1, Math.floor(Number(purForm.quantity) || 1)),
                    purchaseRate: Number(purForm.purchaseRate) || 0,
                    gstPercent: Number(purForm.gstPercent) || 0,
                    totalAmount: computedPurTotal,
                    paymentStatus: purForm.paymentStatus,
                    notes: purForm.notes,
                  },
                  adminEmail
                );
                setPurForm((prev) => ({
                  ...prev,
                  billNumber: '',
                  batchNumber: '',
                  expiryDate: '',
                  purchaseRate: '',
                  notes: '',
                }));
                await onRefresh();
                onToast('Purchase bill recorded and stock batch added.');
              } finally {
                setBusy(false);
              }
            }}
            className="grid grid-cols-1 sm:grid-cols-2 gap-3"
          >
            <select
              required
              value={purForm.supplierId}
              onChange={(e) => setPurForm({ ...purForm, supplierId: e.target.value })}
              className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
            >
              <option value="">Select Supplier</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <select
              required
              value={purForm.productId}
              onChange={(e) => setPurForm({ ...purForm, productId: e.target.value })}
              className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
            >
              <option value="">Select Product</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              value={purForm.billNumber}
              onChange={(e) => setPurForm({ ...purForm, billNumber: e.target.value })}
              placeholder="Purchase Bill No. *"
              className="px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
            />
            <input
              type="date"
              value={purForm.billDate}
              onChange={(e) => setPurForm({ ...purForm, billDate: e.target.value })}
              className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
            <input
              type="text"
              required
              value={purForm.batchNumber}
              onChange={(e) => setPurForm({ ...purForm, batchNumber: e.target.value })}
              placeholder="Batch Number *"
              className="px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
            />
            <input
              type="date"
              required
              value={purForm.expiryDate}
              onChange={(e) => setPurForm({ ...purForm, expiryDate: e.target.value })}
              aria-label="Purchase Batch Expiry"
              className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
            <input
              type="number"
              min="1"
              required
              value={purForm.quantity}
              onChange={(e) => setPurForm({ ...purForm, quantity: e.target.value })}
              placeholder="Qty"
              className="px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
            />
            <input
              type="number"
              step="0.01"
              min="0"
              required
              value={purForm.purchaseRate}
              onChange={(e) => setPurForm({ ...purForm, purchaseRate: e.target.value })}
              placeholder="Purchase Rate ₹"
              className="px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
            />
            <div className="sm:col-span-2 flex items-center justify-between gap-3 pt-1">
              <span className="text-xs font-mono font-bold text-[#0F1F2E]">
                Total (incl. {purForm.gstPercent}% GST): {formatCurrencyINR(computedPurTotal)}
              </span>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#159447] rounded-lg"
              >
                Save Purchase & Inward
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Lists */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
        <h3 className="text-base font-bold text-[#0F1F2E]">
          Purchase Bills ({purchases.length}) · Suppliers ({suppliers.length})
        </h3>
        {purchases.length === 0 ? (
          <p className="text-xs text-slate-500">No purchase bills recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3">Date / Bill No.</th>
                  <th className="py-2 px-2">Supplier</th>
                  <th className="py-2 px-2">Product / Batch</th>
                  <th className="py-2 px-2 text-right">Qty × Rate</th>
                  <th className="py-2 pl-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {purchases.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2 pr-3 font-mono">
                      <div>{p.billNumber}</div>
                      <div className="text-[11px] text-slate-400">{p.billDate}</div>
                    </td>
                    <td className="py-2 px-2 font-semibold">{p.supplierName}</td>
                    <td className="py-2 px-2">
                      <div>{p.productName}</div>
                      <div className="font-mono text-[11px] text-slate-400">
                        {p.batchNumber} · Exp {p.expiryDate}
                      </div>
                    </td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums">
                      {p.quantity} × ₹{p.purchaseRate}
                    </td>
                    <td className="py-2 pl-2 text-right font-mono font-bold tabular-nums">
                      {formatCurrencyINR(p.totalAmount)}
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

// ---------------------------------------------------------------------------
// 3. Operating Expenses & Customer Return Requests
// ---------------------------------------------------------------------------
export function AdminExpensesReturnsManager({
  mode,
  adminEmail,
  expenses,
  returns,
  onRefresh,
  onToast,
}: {
  mode: 'expenses' | 'returns';
  adminEmail: string;
  expenses: ExpenseRecord[];
  returns: ReturnRequestRecord[];
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}) {
  const [expDate, setExpDate] = useState(new Date().toISOString().slice(0, 10));
  const [expCat, setExpCat] = useState(EXPENSE_CATEGORIES[0]);
  const [expDesc, setExpDesc] = useState('');
  const [expAmt, setExpAmt] = useState('');
  const [expMode, setExpMode] = useState('Bank Transfer / UPI');
  const [expRef, setExpRef] = useState('');

  const [retNoteMap, setRetNoteMap] = useState<Record<string, string>>({});
  const [retRefundMap, setRetRefundMap] = useState<Record<string, string>>({});

  if (mode === 'expenses') {
    const totalExp = expenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);
    return (
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Receipt className="w-5 h-5 text-[#1769AA]" />
              <div>
                <h2 className="text-base font-bold text-[#0F1F2E]">Record Operating Expense</h2>
                <p className="text-xs text-slate-600">
                  Deducted automatically in Real Net Profit calculations (Reports & Analytics).
                </p>
              </div>
            </div>
            <p className="text-sm font-mono font-bold text-[#0F1F2E]">
              Total Recorded: {formatCurrencyINR(totalExp)}
            </p>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!expDesc.trim() || !expAmt) return;
              await createExpense(
                {
                  expenseDate: expDate,
                  category: expCat,
                  description: expDesc.trim(),
                  amount: Number(expAmt) || 0,
                  paymentMode: expMode,
                  referenceNo: expRef.trim(),
                },
                adminEmail
              );
              setExpDesc('');
              setExpAmt('');
              setExpRef('');
              await onRefresh();
              onToast('Operating expense recorded.');
            }}
            className="grid grid-cols-1 md:grid-cols-12 gap-3"
          >
            <input
              type="date"
              value={expDate}
              onChange={(e) => setExpDate(e.target.value)}
              className="md:col-span-2 px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
            <select
              value={expCat}
              onChange={(e) => setExpCat(e.target.value)}
              className="md:col-span-3 px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              value={expDesc}
              onChange={(e) => setExpDesc(e.target.value)}
              placeholder="Expense description *"
              className="md:col-span-3 px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
            <input
              type="number"
              step="0.01"
              min="0"
              required
              value={expAmt}
              onChange={(e) => setExpAmt(e.target.value)}
              placeholder="Amount ₹ *"
              className="md:col-span-2 px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
            />
            <button
              type="submit"
              className="md:col-span-2 px-4 py-2 text-xs font-semibold text-white bg-[#159447] rounded-lg"
            >
              Record Expense
            </button>
            <input
              type="text"
              value={expMode}
              onChange={(e) => setExpMode(e.target.value)}
              placeholder="Payment mode"
              className="md:col-span-6 px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
            />
            <input
              type="text"
              value={expRef}
              onChange={(e) => setExpRef(e.target.value)}
              placeholder="Voucher / UTR reference (optional)"
              className="md:col-span-6 px-3 py-1.5 text-xs font-mono border border-slate-300 rounded-lg"
            />
          </form>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <h3 className="text-base font-bold text-[#0F1F2E]">Expense Ledger ({expenses.length})</h3>
          {expenses.length === 0 ? (
            <p className="text-xs text-slate-500">No expenses logged yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-3">Date</th>
                    <th className="py-2 px-2">Category</th>
                    <th className="py-2 px-2">Description</th>
                    <th className="py-2 px-2">Mode / Ref</th>
                    <th className="py-2 pl-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {expenses.map((ex) => (
                    <tr key={ex.id}>
                      <td className="py-2 pr-3 font-mono">{ex.expenseDate}</td>
                      <td className="py-2 px-2 font-semibold">{ex.category}</td>
                      <td className="py-2 px-2">{ex.description}</td>
                      <td className="py-2 px-2 text-slate-500">
                        {ex.paymentMode} {ex.referenceNo ? `· ${ex.referenceNo}` : ''}
                      </td>
                      <td className="py-2 pl-2 text-right font-mono font-bold tabular-nums">
                        {formatCurrencyINR(ex.amount)}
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

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
      <div className="flex items-center gap-2">
        <RotateCcw className="w-5 h-5 text-[#1769AA]" />
        <div>
          <h2 className="text-base font-bold text-[#0F1F2E]">
            Customer Return & Credit Note Requests ({returns.length})
          </h2>
          <p className="text-xs text-slate-600">
            Review pharmacy return requests for damaged, wrong-product, or near-expiry items.
          </p>
        </div>
      </div>

      {returns.length === 0 ? (
        <p className="text-sm text-slate-500 py-4">No return requests submitted yet.</p>
      ) : (
        <div className="space-y-3">
          {returns.map((ret) => {
            const noteVal = retNoteMap[ret.id] ?? ret.adminNote;
            const refundVal = retRefundMap[ret.id] ?? String(ret.refundAmount ?? 0);
            return (
              <div key={ret.id} className="border border-slate-200 rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-[#0F1F2E]">
                      {ret.customerName}{' '}
                      <span className="font-mono text-xs text-[#1769AA]">({ret.enquiryCode})</span>
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">Reason: {ret.reason}</p>
                    <p className="text-xs text-slate-500 mt-0.5">Items: {ret.itemsSummary}</p>
                  </div>
                  <span className="text-xs font-mono font-bold px-2.5 py-1 rounded bg-slate-100 text-[#0F1F2E]">
                    {ret.status}
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={refundVal}
                    onChange={(e) => setRetRefundMap({ ...retRefundMap, [ret.id]: e.target.value })}
                    placeholder="Approved Credit ₹"
                    className="md:col-span-2 px-3 py-1.5 text-xs font-mono border border-slate-300 rounded-lg"
                  />
                  <input
                    type="text"
                    value={noteVal}
                    onChange={(e) => setRetNoteMap({ ...retNoteMap, [ret.id]: e.target.value })}
                    placeholder="Credit Note / Resolution note..."
                    className="md:col-span-5 px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                  <div className="md:col-span-5 flex flex-wrap gap-2 justify-end">
                    {(['APPROVED', 'PROCESSED', 'REJECTED'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={async () => {
                          await adminUpdateReturnRequest(
                            ret,
                            st,
                            Number(refundVal) || 0,
                            noteVal,
                            adminEmail
                          );
                          await onRefresh();
                          onToast(`Return request marked ${st}.`);
                        }}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-lg ${
                          st === 'REJECTED'
                            ? 'text-red-700 bg-red-50 hover:bg-red-100'
                            : 'text-white bg-[#159447] hover:bg-[#107638]'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 4. Staff & Role-Based Access Control (SUPER ADMIN ONLY)
// ---------------------------------------------------------------------------
const ASSIGNABLE_MODULES: Array<{ id: AdminModule; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'customers', label: 'Customers' },
  { id: 'approvals', label: 'Approvals' },
  { id: 'products', label: 'Products' },
  { id: 'pricing', label: 'Dynamic Pricing' },
  { id: 'categories', label: 'Categories' },
  { id: 'import-export', label: 'CSV Import/Export' },
  { id: 'inventory', label: 'Batch Inventory' },
  { id: 'suppliers', label: 'Suppliers & Purchases' },
  { id: 'expenses', label: 'Expenses' },
  { id: 'connect-enquiries', label: 'Connect Enquiries' },
  { id: 'order-enquiries', label: 'Orders' },
  { id: 'returns', label: 'Returns' },
  { id: 'complaints', label: 'Support & Complaints' },
  { id: 'ledger', label: 'Customer Ledger' },
  { id: 'invoices', label: 'GST Invoices' },
  { id: 'notifications', label: 'Notifications' },
  { id: 'cms', label: 'Website Builder' },
  { id: 'analytics', label: 'Analytics & Profit' },
  { id: 'logs', label: 'Activity Logs' },
  { id: 'settings', label: 'Settings & Backup' },
];

export function AdminStaffManager({
  superAdminEmail,
  staffAccounts,
  onRefresh,
  onToast,
}: {
  superAdminEmail: string;
  staffAccounts: StaffAccount[];
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}) {
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState<StaffRole>('SUPPORT_STAFF');
  const [allowedModules, setAllowedModules] = useState<AdminModule[]>(
    STAFF_ROLE_PRESETS.SUPPORT_STAFF
  );
  const [isActive, setIsActive] = useState(true);
  const [busy, setBusy] = useState(false);

  const handleRoleChange = (nextRole: StaffRole) => {
    setRole(nextRole);
    setAllowedModules(STAFF_ROLE_PRESETS[nextRole].filter((m) => m !== 'staff'));
  };

  const toggleModule = (mod: AdminModule) => {
    setAllowedModules((prev) =>
      prev.includes(mod) ? prev.filter((m) => m !== mod) : [...prev, mod]
    );
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Shield className="w-5 h-5 text-[#159447]" />
          <div>
            <h2 className="text-base font-bold text-[#0F1F2E]">
              Staff & Role-Based Access Control (Super Admin Only)
            </h2>
            <p className="text-xs text-slate-600">
              Grant scoped admin panel access to Google/Email verified staff accounts. Support staff can view only assigned Support tickets unless granted full access.
            </p>
          </div>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!email.trim() || !displayName.trim()) return;
            setBusy(true);
            try {
              await upsertStaffAccount(
                {
                  email: email.trim(),
                  displayName: displayName.trim(),
                  role,
                  allowedModules,
                  isActive,
                },
                superAdminEmail
              );
              setEmail('');
              setDisplayName('');
              await onRefresh();
              onToast(`Saved staff access for ${email.trim()}.`);
            } finally {
              setBusy(false);
            }
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Staff Google / Login Email *"
              className="md:col-span-2 px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Staff Full Name *"
              className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
            <select
              value={role}
              onChange={(e) => handleRoleChange(e.target.value as StaffRole)}
              className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
            >
              {(Object.keys(STAFF_ROLE_PRESETS) as StaffRole[])
                .filter((r) => r !== 'SUPER_ADMIN')
                .map((r) => (
                  <option key={r} value={r}>
                    {r.replace(/_/g, ' ')}
                  </option>
                ))}
            </select>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-700">Allowed Admin Modules:</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
              {ASSIGNABLE_MODULES.map((m) => (
                <label
                  key={m.id}
                  className="inline-flex items-center gap-2 text-xs text-slate-700 bg-slate-50 px-2.5 py-1.5 rounded-lg cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={allowedModules.includes(m.id)}
                    onChange={() => toggleModule(m.id)}
                  />
                  <span>{m.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
              />
              Account Active (can log in via Admin Access)
            </label>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#159447] rounded-lg"
            >
              {busy ? 'Saving...' : 'Save Staff Permissions'}
            </button>
          </div>
        </form>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
        <h3 className="text-base font-bold text-[#0F1F2E]">
          Configured Staff Accounts ({staffAccounts.length})
        </h3>
        {staffAccounts.length === 0 ? (
          <p className="text-xs text-slate-500">
            No additional staff configured yet. Only Super Admin ({superAdminEmail}) has access.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {staffAccounts.map((st) => (
              <div key={st.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-[#0F1F2E]">
                    {st.displayName}{' '}
                    <span className="text-xs font-mono text-[#1769AA]">[{st.role}]</span>{' '}
                    {!st.isActive && <span className="text-xs text-red-600">(Disabled)</span>}
                  </p>
                  <p className="text-xs font-mono text-slate-500">{st.email}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Modules: {st.allowedModules.join(', ')}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEmail(st.email);
                      setDisplayName(st.displayName);
                      setRole(st.role);
                      setAllowedModules(st.allowedModules);
                      setIsActive(st.isActive);
                    }}
                    className="px-3 py-1.5 text-xs font-semibold text-[#1769AA] bg-[#EEF5FC] rounded-lg"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteStaffAccount(st.id, st.email, superAdminEmail);
                      await onRefresh();
                      onToast(`Removed staff ${st.email}.`);
                    }}
                    className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg"
                    aria-label={`Remove ${st.email}`}
                  >
                    <Trash2 className="w-4 h-4" />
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
