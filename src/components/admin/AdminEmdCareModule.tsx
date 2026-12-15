import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Clock,
  Download,
  ExternalLink,
  FileText,
  History,
  Lock,
  MessageSquare,
  Paperclip,
  Send,
  ShieldAlert,
  Star,
} from 'lucide-react';
import {
  ALL_COMPLAINT_STATUSES,
  buildEmdCareAnalytics,
  buildWhatsAppSupportUrl,
  COMPLAINT_PRIORITIES,
  EMD_CARE_CATEGORIES,
  evaluateComplaintSla,
  exportComplaintsToCsv,
  sanitizeExternalUrl,
  validateComplaintStatusChange,
} from '../../lib/businessLogic';
import {
  addComplaintInternalNote,
  addComplaintMessage,
  adminUpdateComplaint,
  fetchComplaintAuditLogs,
  fetchComplaintInternalNotes,
  fetchComplaintMessages,
  saveSiteContent,
  uploadFileToStorage,
} from '../../lib/firestoreService';
import { downloadTextFile, exportComplaintsReportPdf } from '../../lib/pdfExport';
import type {
  Complaint,
  ComplaintAuditEntry,
  ComplaintInternalNote,
  ComplaintMessage,
  ComplaintPriority,
  ComplaintStatus,
  SiteContent,
  StaffAccount,
} from '../../types/emd';

interface AdminEmdCareModuleProps {
  adminUid: string;
  adminEmail: string;
  isSuperAdmin: boolean;
  complaints: Complaint[];
  staffAccounts: StaffAccount[];
  siteContent: SiteContent;
  onRefresh: () => Promise<void>;
  onSavedSiteContent: () => Promise<void>;
  onToast: (msg: string) => void;
}

function toDatetimeLocalValue(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function AdminEmdCareModule({
  adminUid,
  adminEmail,
  isSuperAdmin,
  complaints,
  staffAccounts,
  siteContent,
  onRefresh,
  onSavedSiteContent,
  onToast,
}: AdminEmdCareModuleProps) {
  const [subTab, setSubTab] = useState<'desk' | 'sla'>('desk');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [overdueOnly, setOverdueOnly] = useState(false);

  const [selected, setSelected] = useState<Complaint | null>(null);
  const [messages, setMessages] = useState<ComplaintMessage[]>([]);
  const [internalNotesList, setInternalNotesList] = useState<ComplaintInternalNote[]>([]);
  const [auditLogs, setAuditLogs] = useState<ComplaintAuditEntry[]>([]);
  const [loadingTicket, setLoadingTicket] = useState(false);

  // Ticket edit fields
  const [status, setStatus] = useState<ComplaintStatus>('NEW');
  const [priority, setPriority] = useState<ComplaintPriority>('MEDIUM');
  const [assignedEmail, setAssignedEmail] = useState('');
  const [resolutionDueLocal, setResolutionDueLocal] = useState('');
  const [isEscalated, setIsEscalated] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [lastWhatsappUrl, setLastWhatsappUrl] = useState<string>('');

  // Reply & private internal note
  const [replyText, setReplyText] = useState('');
  const [replyFile, setReplyFile] = useState<File | null>(null);
  const [newInternalNote, setNewInternalNote] = useState('');
  const [busy, setBusy] = useState(false);

  // SLA Settings form
  const [slaForm, setSlaForm] = useState({
    slaResponseHours: siteContent.slaResponseHours ?? 4,
    slaResolutionHoursUrgent: siteContent.slaResolutionHoursUrgent ?? 12,
    slaResolutionHoursHigh: siteContent.slaResolutionHoursHigh ?? 24,
    slaResolutionHoursMedium: siteContent.slaResolutionHoursMedium ?? 48,
    slaResolutionHoursLow: siteContent.slaResolutionHoursLow ?? 72,
  });

  const analytics = useMemo(() => buildEmdCareAnalytics(complaints), [complaints]);

  const filteredComplaints = useMemo(() => {
    const q = search.trim().toLowerCase();
    return complaints.filter((c) => {
      if (categoryFilter && c.category !== categoryFilter) return false;
      if (priorityFilter && (c.priority || 'MEDIUM') !== priorityFilter) return false;
      if (statusFilter && c.status !== statusFilter) return false;
      if (overdueOnly && !evaluateComplaintSla(c).isOverdue) return false;
      if (!q) return true;
      return (
        c.ticketId.toLowerCase().includes(q) ||
        c.customerName.toLowerCase().includes(q) ||
        c.subject.toLowerCase().includes(q) ||
        (c.linkedOrderCode || '').toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q)
      );
    });
  }, [complaints, search, categoryFilter, priorityFilter, statusFilter, overdueOnly]);

  const loadTicketDetails = async (c: Complaint) => {
    setSelected(c);
    setStatus(c.status === 'OPEN' ? 'NEW' : c.status);
    setPriority(c.priority || 'MEDIUM');
    setAssignedEmail(c.assignedStaffEmail || '');
    setResolutionDueLocal(toDatetimeLocalValue(c.resolutionDueAt));
    setIsEscalated(Boolean(c.isEscalated));
    setRejectionReason(c.rejectionReason || '');
    setValidationError(null);
    setLastWhatsappUrl('');
    setLoadingTicket(true);
    try {
      const [msgs, notes, audits] = await Promise.all([
        fetchComplaintMessages(c.id).catch(() => [] as ComplaintMessage[]),
        fetchComplaintInternalNotes(c.id).catch(() => [] as ComplaintInternalNote[]),
        fetchComplaintAuditLogs(c.id).catch(() => [] as ComplaintAuditEntry[]),
      ]);
      setMessages(msgs);
      setInternalNotesList(notes);
      setAuditLogs(audits);
    } finally {
      setLoadingTicket(false);
    }
  };

  const handleEscalateAllOverdue = async () => {
    const targets = complaints.filter(
      (c) => !c.isEscalated && evaluateComplaintSla(c).isOverdue
    );
    if (targets.length === 0) {
      onToast('No unescalated overdue complaints found.');
      return;
    }
    setBusy(true);
    try {
      for (const c of targets) {
        await adminUpdateComplaint(
          c,
          { status: c.status, priority: 'URGENT', isEscalated: true },
          adminEmail
        );
      }
      await onRefresh();
      onToast(`Escalated ${targets.length} overdue complaints to URGENT.`);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveTicket = async () => {
    if (!selected) return;
    const check = validateComplaintStatusChange(status, rejectionReason);
    if (!check.valid) {
      setValidationError(check.error || 'Invalid status update.');
      return;
    }
    setValidationError(null);
    setBusy(true);
    try {
      const matchedStaff = staffAccounts.find(
        (s) => s.email.toLowerCase() === assignedEmail.toLowerCase()
      );
      const assignedName =
        assignedEmail.toLowerCase() === adminEmail.toLowerCase()
          ? 'EMD PHARMA Super Admin'
          : matchedStaff?.displayName || assignedEmail;

      const resolutionDueIso = resolutionDueLocal
        ? new Date(resolutionDueLocal).toISOString()
        : selected.resolutionDueAt || '';

      const res = await adminUpdateComplaint(
        selected,
        {
          status,
          priority,
          assignedStaffEmail: assignedEmail,
          assignedStaffName: assignedName,
          resolutionDueAt: resolutionDueIso,
          isEscalated,
          rejectionReason: status === 'REJECTED' ? rejectionReason.trim() : '',
        },
        adminEmail
      );
      setLastWhatsappUrl(res.whatsappUrl);
      await onRefresh();
      const updatedTicket: Complaint = {
        ...selected,
        status,
        priority,
        assignedStaffEmail: assignedEmail,
        assignedStaffName: assignedName,
        resolutionDueAt: resolutionDueIso || null,
        isEscalated,
        rejectionReason: status === 'REJECTED' ? rejectionReason.trim() : '',
      };
      setSelected(updatedTicket);
      const audits = await fetchComplaintAuditLogs(selected.id).catch(() => [] as ComplaintAuditEntry[]);
      setAuditLogs(audits);
      onToast(`Updated Support ticket ${selected.ticketId} (${status.replace(/_/g, ' ')}).`);
    } finally {
      setBusy(false);
    }
  };

  const handlePostReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !replyText.trim()) return;
    setBusy(true);
    try {
      let attachmentUrl = '';
      let attachmentName = '';
      if (replyFile) {
        try {
          const uploaded = await uploadFileToStorage('complaints', replyFile);
          attachmentUrl = uploaded.url;
          attachmentName = uploaded.fileName;
        } catch {
          attachmentName = replyFile.name;
        }
      }
      await addComplaintMessage(
        {
          complaintId: selected.id,
          ticketId: selected.ticketId,
          complaintOwnerId: selected.customerId,
          senderId: adminUid,
          senderRole: 'admin',
          senderName: isSuperAdmin ? 'EMD PHARMA Support Team' : adminEmail,
          senderEmail: adminEmail,
          message: replyText.trim(),
          attachmentName,
          attachmentUrl,
        },
        selected
      );
      setReplyText('');
      setReplyFile(null);
      const [msgs, audits] = await Promise.all([
        fetchComplaintMessages(selected.id),
        fetchComplaintAuditLogs(selected.id).catch(() => [] as ComplaintAuditEntry[]),
      ]);
      setMessages(msgs);
      setAuditLogs(audits);
      onToast(`Reply sent to customer on ${selected.ticketId}.`);
    } finally {
      setBusy(false);
    }
  };

  const handleAddInternalNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !newInternalNote.trim()) return;
    setBusy(true);
    try {
      await addComplaintInternalNote({
        complaintId: selected.id,
        ticketId: selected.ticketId,
        authorEmail: adminEmail,
        authorName: isSuperAdmin ? 'Super Admin' : adminEmail,
        note: newInternalNote.trim(),
      });
      setNewInternalNote('');
      const notes = await fetchComplaintInternalNotes(selected.id);
      setInternalNotesList(notes);
      onToast('Private internal note saved (strictly hidden from customer).');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Sub-tab Switcher & Export Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg text-xs font-semibold">
          <button
            type="button"
            onClick={() => setSubTab('desk')}
            className={`px-3 py-1.5 rounded-md inline-flex items-center gap-1.5 ${
              subTab === 'desk' ? 'bg-white text-[#0F1F2E] shadow-xs' : 'text-slate-600'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            Support Tickets Desk ({complaints.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('sla')}
            className={`px-3 py-1.5 rounded-md inline-flex items-center gap-1.5 ${
              subTab === 'sla' ? 'bg-white text-[#0F1F2E] shadow-xs' : 'text-slate-600'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            SLA Configuration & Support Analytics
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const csv = exportComplaintsToCsv(filteredComplaints);
              downloadTextFile(
                `emd-support-complaints-${new Date().toISOString().slice(0, 10)}.csv`,
                csv,
                'text/csv;charset=utf-8'
              );
              onToast(`Exported ${filteredComplaints.length} complaints to CSV.`);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#159447] bg-[#EAF7EE] rounded-lg"
          >
            <Download className="w-3.5 h-3.5" />
            Export Excel/CSV
          </button>
          <button
            type="button"
            onClick={() => {
              void exportComplaintsReportPdf(filteredComplaints, siteContent);
              onToast('Downloaded Support PDF Report.');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#1769AA] rounded-lg"
          >
            <FileText className="w-3.5 h-3.5" />
            Export PDF Report
          </button>
        </div>
      </div>

      {/* Urgent & Overdue SLA Alerts Banner */}
      {(analytics.urgentOpenCount > 0 || analytics.overdueCount > 0) && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-red-900">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
            <span>
              <strong>Support SLA Alert:</strong> {analytics.urgentOpenCount} Urgent open ticket(s) ·{' '}
              {analytics.overdueCount} Overdue SLA ticket(s) · {analytics.escalatedCount} Escalated.
            </span>
          </div>
          <button
            type="button"
            disabled={busy || analytics.overdueCount === 0}
            onClick={() => void handleEscalateAllOverdue()}
            className="px-3 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 rounded-lg"
          >
            Escalate Overdue Tickets
          </button>
        </div>
      )}

      {subTab === 'desk' ? (
        <div className="space-y-4">
          {/* Filters */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Complaint ID, customer, subject, Order ID..."
              className="lg:col-span-4 px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="lg:col-span-3 px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
            >
              <option value="">All 9 Categories</option>
              {EMD_CARE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="lg:col-span-2 px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
            >
              <option value="">All Priorities</option>
              {COMPLAINT_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="lg:col-span-2 px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
            >
              <option value="">All Statuses</option>
              {ALL_COMPLAINT_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
            <label className="lg:col-span-1 flex items-center justify-center gap-1.5 text-xs font-semibold text-red-700 cursor-pointer">
              <input
                type="checkbox"
                checked={overdueOnly}
                onChange={(e) => setOverdueOnly(e.target.checked)}
              />
              Overdue
            </label>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Ticket List */}
            <div className="lg:col-span-5 space-y-2.5 max-h-[760px] overflow-y-auto pr-1">
              {filteredComplaints.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-6 text-sm text-slate-500">
                  No support complaints match your filters.
                </div>
              ) : (
                filteredComplaints.map((c) => {
                  const sla = evaluateComplaintSla(c);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => void loadTicketDetails(c)}
                      className={`w-full text-left bg-white border rounded-xl p-4 space-y-1.5 transition-colors ${
                        selected?.id === c.id
                          ? 'border-[#159447] bg-[#EAF7EE]/30'
                          : sla.isOverdue
                          ? 'border-red-300'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-mono font-bold text-[#1769AA]">{c.ticketId}</span>
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`px-1.5 py-0.5 rounded font-bold ${
                              c.priority === 'URGENT'
                                ? 'bg-red-100 text-red-800'
                                : c.priority === 'HIGH'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {c.priority || 'MEDIUM'}
                          </span>
                          <span className="font-semibold text-slate-700">
                            {c.status.replace(/_/g, ' ')}
                          </span>
                        </div>
                      </div>
                      <p className="text-sm font-bold text-[#0F1F2E] line-clamp-1">{c.subject}</p>
                      <p className="text-xs text-slate-500">
                        {c.customerName} · {c.category}
                      </p>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] pt-1">
                        <span className="text-slate-400">
                          {c.assignedStaffName || c.assignedStaffEmail || 'Unassigned'}
                          {c.linkedOrderCode ? ` · Ord: ${c.linkedOrderCode}` : ''}
                        </span>
                        {sla.isOverdue && (
                          <span className="font-bold text-red-600 inline-flex items-center gap-0.5">
                            <Clock className="w-3 h-3" /> OVERDUE
                          </span>
                        )}
                        {c.isEscalated && (
                          <span className="font-bold text-red-700">ESCALATED</span>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Selected Ticket Workbench */}
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-5">
              {!selected ? (
                <p className="text-sm text-slate-500 py-10 text-center">
                  Select a Support ticket from the left to assign staff, update status, reply to the customer, or add private internal notes.
                </p>
              ) : (
                <>
                  {/* Header & Customer Info */}
                  <div className="border-b border-slate-200 pb-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-mono font-bold text-[#1769AA]">
                        {selected.ticketId} · {selected.category}
                      </span>
                      <div className="flex items-center gap-2">
                        {selected.rating && selected.rating > 0 ? (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-600">
                            <Star className="w-3.5 h-3.5 fill-amber-500" /> {selected.rating}/5
                          </span>
                        ) : null}
                        <a
                          href={
                            lastWhatsappUrl ||
                            buildWhatsAppSupportUrl(
                              `EMD PHARMA Support Update (${selected.ticketId}): Your complaint "${selected.subject}" is currently ${selected.status.replace(/_/g, ' ')}.`,
                              selected.phone || undefined
                            )
                          }
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#159447] bg-[#EAF7EE] rounded-lg"
                        >
                          WhatsApp Customer <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </div>
                    <h3 className="text-base font-bold text-[#0F1F2E]">{selected.subject}</h3>
                    <p className="text-xs text-slate-600">
                      {selected.customerName}
                      {selected.pharmacyName ? ` (${selected.pharmacyName})` : ''} · {selected.email} ·{' '}
                      {selected.phone}
                    </p>
                    {(selected.linkedOrderCode || selected.batchOrInvoiceRef) && (
                      <p className="text-xs font-mono text-slate-600">
                        {selected.linkedOrderCode ? `Order ID: ${selected.linkedOrderCode}` : ''}{' '}
                        {selected.batchOrInvoiceRef ? `· Batch/Inv: ${selected.batchOrInvoiceRef}` : ''}
                      </p>
                    )}
                    <p className="text-xs text-slate-700 bg-slate-50 p-3 rounded-lg whitespace-pre-wrap">
                      {selected.description}
                    </p>
                    {selected.attachmentUrl && sanitizeExternalUrl(selected.attachmentUrl) && (
                      <a
                        href={sanitizeExternalUrl(selected.attachmentUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1769AA] hover:underline"
                      >
                        <Paperclip className="w-3.5 h-3.5" />
                        View Attached Proof ({selected.attachmentName || 'Attachment'})
                      </a>
                    )}
                  </div>

                  {/* Status, Assignment, Priority & Deadline Controls */}
                  <div className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Complaint Status
                        </label>
                        <select
                          value={status}
                          onChange={(e) => setStatus(e.target.value as ComplaintStatus)}
                          className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                        >
                          {ALL_COMPLAINT_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st.replace(/_/g, ' ')}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Priority
                        </label>
                        <select
                          value={priority}
                          onChange={(e) => setPriority(e.target.value as ComplaintPriority)}
                          className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                        >
                          {COMPLAINT_PRIORITIES.map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Assign Staff Member
                        </label>
                        <select
                          value={assignedEmail}
                          onChange={(e) => setAssignedEmail(e.target.value)}
                          className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                        >
                          <option value="">Unassigned</option>
                          <option value={adminEmail}>Super Admin ({adminEmail})</option>
                          {staffAccounts
                            .filter((s) => s.isActive)
                            .map((s) => (
                              <option key={s.id} value={s.email}>
                                {s.displayName} ({s.role})
                              </option>
                            ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Resolution Deadline (SLA)
                        </label>
                        <input
                          type="datetime-local"
                          value={resolutionDueLocal}
                          onChange={(e) => setResolutionDueLocal(e.target.value)}
                          className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                        />
                      </div>
                    </div>

                    {status === 'REJECTED' && (
                      <div>
                        <label className="block text-[11px] font-semibold text-red-700 mb-1">
                          Mandatory Rejection Explanation (visible to customer in history) *
                        </label>
                        <textarea
                          rows={2}
                          value={rejectionReason}
                          onChange={(e) => setRejectionReason(e.target.value)}
                          placeholder="Explain clearly why this complaint was rejected..."
                          className="w-full px-3 py-2 text-xs bg-white border border-red-300 rounded-lg"
                        />
                      </div>
                    )}

                    {validationError && (
                      <p className="text-xs font-semibold text-red-600">{validationError}</p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isEscalated}
                          onChange={(e) => setIsEscalated(e.target.checked)}
                        />
                        <ShieldAlert className="w-3.5 h-3.5" />
                        Escalate Ticket
                      </label>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleSaveTicket()}
                        className="px-4 py-2 text-xs font-semibold text-white bg-[#1769AA] hover:bg-[#12548A] rounded-lg"
                      >
                        {busy ? 'Saving...' : 'Save Ticket & Notify Customer'}
                      </button>
                    </div>
                  </div>

                  {/* Customer-Visible Conversation Thread */}
                  <div className="space-y-2.5">
                    <h4 className="text-xs font-bold text-[#0F1F2E]">
                      Customer Conversation Thread ({messages.length})
                    </h4>
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {loadingTicket ? (
                        <p className="text-xs text-slate-400">Loading thread...</p>
                      ) : messages.length === 0 ? (
                        <p className="text-xs text-slate-500">No replies posted yet.</p>
                      ) : (
                        messages.map((m) => (
                          <div
                            key={m.id}
                            className={`p-3 rounded-lg text-xs ${
                              m.senderRole === 'admin'
                                ? 'bg-[#EAF7EE] border border-[#159447]/20'
                                : 'bg-slate-100'
                            }`}
                          >
                            <div className="flex justify-between font-bold">
                              <span>
                                {m.senderName} ({m.senderRole})
                              </span>
                              <span className="font-normal text-slate-400">
                                {m.createdAt ? new Date(m.createdAt).toLocaleString('en-IN') : ''}
                              </span>
                            </div>
                            <p className="mt-1 whitespace-pre-wrap">{m.message}</p>
                            {m.attachmentUrl && sanitizeExternalUrl(m.attachmentUrl) && (
                              <a
                                href={sanitizeExternalUrl(m.attachmentUrl)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="mt-1 inline-flex items-center gap-1 text-[#1769AA] underline"
                              >
                                <Paperclip className="w-3 h-3" /> {m.attachmentName || 'Attachment'}
                              </a>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                    <form onSubmit={handlePostReply} className="space-y-2">
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={replyText}
                          onChange={(e) => setReplyText(e.target.value)}
                          placeholder="Write reply visible to customer..."
                          className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg"
                        />
                        <label className="px-2.5 py-2 text-xs text-slate-600 bg-slate-100 rounded-lg cursor-pointer inline-flex items-center">
                          <Paperclip className="w-3.5 h-3.5" />
                          <input
                            type="file"
                            className="sr-only"
                            onChange={(e) => setReplyFile(e.target.files?.[0] || null)}
                          />
                        </label>
                        <button
                          type="submit"
                          disabled={busy || !replyText.trim()}
                          className="inline-flex items-center gap-1 px-4 py-2 text-xs font-semibold text-white bg-[#159447] rounded-lg"
                        >
                          <Send className="w-3.5 h-3.5" />
                          Reply
                        </button>
                      </div>
                      {replyFile && (
                        <p className="text-[11px] text-[#1769AA]">Attached: {replyFile.name}</p>
                      )}
                    </form>
                  </div>

                  {/* Strictly Private Internal Notes (Separate Firestore Collection) */}
                  <div className="space-y-2.5 p-4 rounded-xl bg-amber-50/60 border border-amber-200">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-xs font-bold text-amber-900 inline-flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5" />
                        Private Internal Notes ({internalNotesList.length})
                      </h4>
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-amber-800">
                        Admin & Staff Only — Never Visible to Customer
                      </span>
                    </div>
                    {internalNotesList.length > 0 && (
                      <div className="space-y-1.5 max-h-36 overflow-y-auto">
                        {internalNotesList.map((n) => (
                          <div key={n.id} className="bg-white border border-amber-200/80 rounded-lg p-2.5 text-xs">
                            <p className="font-semibold text-amber-950">
                              {n.authorName}{' '}
                              <span className="font-normal text-slate-400">
                                {n.createdAt ? new Date(n.createdAt).toLocaleString('en-IN') : ''}
                              </span>
                            </p>
                            <p className="text-slate-700 mt-0.5">{n.note}</p>
                          </div>
                        ))}
                      </div>
                    )}
                    <form onSubmit={handleAddInternalNote} className="flex gap-2">
                      <input
                        type="text"
                        value={newInternalNote}
                        onChange={(e) => setNewInternalNote(e.target.value)}
                        placeholder="Add private internal investigation note..."
                        className="flex-1 px-3 py-1.5 text-xs bg-white border border-amber-300 rounded-lg"
                      />
                      <button
                        type="submit"
                        disabled={busy || !newInternalNote.trim()}
                        className="px-3 py-1.5 text-xs font-semibold text-amber-950 bg-amber-200 hover:bg-amber-300 rounded-lg"
                      >
                        Add Note
                      </button>
                    </form>
                  </div>

                  {/* Immutable Audit Trail */}
                  <div className="space-y-2 border-t border-slate-200 pt-3">
                    <h4 className="text-xs font-bold text-slate-700 inline-flex items-center gap-1.5">
                      <History className="w-3.5 h-3.5" />
                      Immutable Complaint Audit Trail ({auditLogs.length})
                    </h4>
                    {auditLogs.length === 0 ? (
                      <p className="text-xs text-slate-500">No audit entries recorded yet.</p>
                    ) : (
                      <div className="space-y-1 max-h-36 overflow-y-auto text-[11px]">
                        {auditLogs.map((a) => (
                          <div key={a.id} className="flex justify-between gap-2 py-1 border-b border-slate-100">
                            <span>
                              <strong className="text-[#1769AA]">{a.action}</strong> — {a.details}{' '}
                              <span className="text-slate-400">({a.actorEmail})</span>
                            </span>
                            <span className="font-mono text-slate-400 shrink-0">
                              {a.createdAt ? new Date(a.createdAt).toLocaleString('en-IN') : ''}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* SLA Configuration & Support Analytics Sub-Tab */
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: 'Total Tickets', value: analytics.totalComplaints },
              { label: 'Open / Active', value: analytics.openCount },
              { label: 'Urgent Open', value: analytics.urgentOpenCount },
              { label: 'Overdue SLA', value: analytics.overdueCount },
              { label: 'Resolved / Closed', value: analytics.resolvedCount },
              {
                label: 'Avg CSAT Rating',
                value: analytics.ratedCount > 0 ? `${analytics.averageRating}/5 (${analytics.ratedCount})` : 'N/A',
              },
            ].map((kpi) => (
              <div key={kpi.label} className="bg-white border border-slate-200 rounded-xl p-4">
                <p className="text-[11px] text-slate-500">{kpi.label}</p>
                <p className="text-lg font-mono font-bold text-[#0F1F2E] mt-1 tabular-nums">
                  {kpi.value}
                </p>
              </div>
            ))}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h3 className="text-sm font-bold text-[#0F1F2E]">
              Configurable Support SLA Deadlines (Hours)
            </h3>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await saveSiteContent({ ...siteContent, ...slaForm }, adminEmail);
                await onSavedSiteContent();
                onToast('Support SLA response and resolution deadlines saved.');
              }}
              className="grid grid-cols-2 md:grid-cols-6 gap-3 items-end"
            >
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">First Response (hrs)</label>
                <input
                  type="number"
                  min="1"
                  value={slaForm.slaResponseHours}
                  onChange={(e) =>
                    setSlaForm({ ...slaForm, slaResponseHours: Number(e.target.value) || 4 })
                  }
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">Urgent Resolve (hrs)</label>
                <input
                  type="number"
                  min="1"
                  value={slaForm.slaResolutionHoursUrgent}
                  onChange={(e) =>
                    setSlaForm({ ...slaForm, slaResolutionHoursUrgent: Number(e.target.value) || 12 })
                  }
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">High Resolve (hrs)</label>
                <input
                  type="number"
                  min="1"
                  value={slaForm.slaResolutionHoursHigh}
                  onChange={(e) =>
                    setSlaForm({ ...slaForm, slaResolutionHoursHigh: Number(e.target.value) || 24 })
                  }
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">Medium Resolve (hrs)</label>
                <input
                  type="number"
                  min="1"
                  value={slaForm.slaResolutionHoursMedium}
                  onChange={(e) =>
                    setSlaForm({ ...slaForm, slaResolutionHoursMedium: Number(e.target.value) || 48 })
                  }
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">Low Resolve (hrs)</label>
                <input
                  type="number"
                  min="1"
                  value={slaForm.slaResolutionHoursLow}
                  onChange={(e) =>
                    setSlaForm({ ...slaForm, slaResolutionHoursLow: Number(e.target.value) || 72 })
                  }
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold text-white bg-[#159447] rounded-lg"
              >
                Save SLA
              </button>
            </form>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-bold text-[#0F1F2E]">Staff Support Performance</h3>
              {analytics.staffPerformance.length === 0 ? (
                <p className="text-xs text-slate-500">No tickets assigned to staff yet.</p>
              ) : (
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-1.5">Staff</th>
                      <th className="py-1.5 text-right">Assigned</th>
                      <th className="py-1.5 text-right">Resolved</th>
                      <th className="py-1.5 text-right">Overdue</th>
                      <th className="py-1.5 text-right">CSAT</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {analytics.staffPerformance.map((sp) => (
                      <tr key={sp.staffEmail}>
                        <td className="py-2 font-semibold">{sp.staffName}</td>
                        <td className="py-2 text-right font-mono">{sp.assigned}</td>
                        <td className="py-2 text-right font-mono text-[#159447]">{sp.resolved}</td>
                        <td className="py-2 text-right font-mono text-red-600">{sp.overdue}</td>
                        <td className="py-2 text-right font-mono">
                          {sp.avgRating > 0 ? `${sp.avgRating}/5` : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-bold text-[#0F1F2E]">Complaint Category Analytics</h3>
              {analytics.categoryBreakdown.length === 0 ? (
                <p className="text-xs text-slate-500">No complaints recorded yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 text-xs">
                  {analytics.categoryBreakdown.map((row) => (
                    <div key={row.category} className="py-2 flex justify-between">
                      <span className="font-medium text-slate-700">{row.category}</span>
                      <span className="font-mono tabular-nums">
                        <strong>{row.count}</strong> total ·{' '}
                        <span className="text-[#159447]">{row.resolved} resolved</span>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
