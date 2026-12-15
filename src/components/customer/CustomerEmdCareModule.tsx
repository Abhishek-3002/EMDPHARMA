import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  MessageSquare,
  Paperclip,
  RotateCcw,
  Send,
  Star,
} from 'lucide-react';
import {
  buildWhatsAppSupportUrl,
  COMPLAINT_PRIORITIES,
  COMPLAINT_STATUS_FLOW,
  EMD_CARE_CATEGORIES,
  sanitizeExternalUrl,
  SUPPORT_CALL,
  SUPPORT_EMAIL,
  SUPPORT_WHATSAPP,
  validateComplaintInput,
} from '../../lib/businessLogic';
import {
  addComplaintMessage,
  customerReopenComplaint,
  customerSubmitComplaintFeedback,
  fetchComplaintMessages,
  submitComplaint,
  uploadFileToStorage,
} from '../../lib/firestoreService';
import type {
  Complaint,
  ComplaintCategory,
  ComplaintMessage,
  ComplaintPriority,
  OrderEnquiry,
  SiteContent,
  UserProfile,
} from '../../types/emd';

interface CustomerEmdCareModuleProps {
  profile: UserProfile;
  orders: OrderEnquiry[];
  complaints: Complaint[];
  siteContent: SiteContent;
  initialView?: 'tickets' | 'raise';
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}

export function CustomerEmdCareModule({
  profile,
  orders,
  complaints,
  siteContent,
  initialView = 'tickets',
  onRefresh,
  onToast,
}: CustomerEmdCareModuleProps) {
  const [view, setView] = useState<'tickets' | 'raise'>(initialView);
  const [selected, setSelected] = useState<Complaint | null>(null);
  const [messages, setMessages] = useState<ComplaintMessage[]>([]);
  const [loadingThread, setLoadingThread] = useState(false);

  // Raise form state
  const [category, setCategory] = useState<ComplaintCategory>(EMD_CARE_CATEGORIES[0]);
  const [priority, setPriority] = useState<ComplaintPriority>('MEDIUM');
  const [linkedOrderId, setLinkedOrderId] = useState('');
  const [batchOrInvoiceRef, setBatchOrInvoiceRef] = useState('');
  const [phone, setPhone] = useState(profile.phone || '');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  // Thread reply state
  const [replyText, setReplyText] = useState('');
  const [replyFile, setReplyFile] = useState<File | null>(null);
  const [sendingReply, setSendingReply] = useState(false);

  // Reopen & Feedback state
  const [showReopenBox, setShowReopenBox] = useState(false);
  const [reopenReason, setReopenReason] = useState('');
  const [reopening, setReopening] = useState(false);
  const [ratingVal, setRatingVal] = useState(5);
  const [feedbackComment, setFeedbackComment] = useState('');
  const [savingFeedback, setSavingFeedback] = useState(false);

  const whatsappNum = siteContent.whatsappNumber || SUPPORT_WHATSAPP;
  const callNum = siteContent.callNumber || SUPPORT_CALL;

  const openTicket = async (c: Complaint) => {
    setSelected(c);
    setShowReopenBox(false);
    setReopenReason('');
    setRatingVal(c.rating || 5);
    setFeedbackComment(c.feedbackComment || '');
    setLoadingThread(true);
    try {
      const msgs = await fetchComplaintMessages(c.id, profile.uid);
      setMessages(msgs);
    } finally {
      setLoadingThread(false);
    }
  };

  const handleRaiseComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateComplaintInput({
      customerName: profile.displayName || profile.pharmacyName,
      email: profile.email,
      phone: phone || profile.phone || '',
      category,
      subject,
      description,
    });
    setErrors(check.errors);
    if (!check.valid) return;

    setSubmitting(true);
    try {
      let attachmentName = '';
      let attachmentUrl = '';
      if (proofFile) {
        attachmentName = proofFile.name;
        try {
          const uploaded = await uploadFileToStorage('complaints', proofFile);
          attachmentUrl = uploaded.url;
          attachmentName = uploaded.fileName;
        } catch {
          attachmentUrl = '';
        }
      }

      const matchedOrder = orders.find((o) => o.id === linkedOrderId);
      const res = await submitComplaint(
        {
          customerId: profile.uid,
          customerName: profile.displayName || profile.pharmacyName,
          pharmacyName: profile.pharmacyName || '',
          email: profile.email,
          phone: phone.trim() || profile.phone || '',
          category,
          priority,
          linkedOrderId: matchedOrder?.id || '',
          linkedOrderCode: matchedOrder?.enquiryCode || '',
          batchOrInvoiceRef: batchOrInvoiceRef.trim(),
          subject: subject.trim(),
          description: description.trim(),
          attachmentName,
          attachmentUrl,
        },
        siteContent
      );

      setSubject('');
      setDescription('');
      setLinkedOrderId('');
      setBatchOrInvoiceRef('');
      setProofFile(null);
      await onRefresh();
      setView('tickets');
      onToast(`Support Ticket ${res.ticketId} registered successfully.`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !replyText.trim()) return;
    setSendingReply(true);
    try {
      let attachmentName = '';
      let attachmentUrl = '';
      if (replyFile) {
        attachmentName = replyFile.name;
        try {
          const uploaded = await uploadFileToStorage('complaints', replyFile);
          attachmentUrl = uploaded.url;
          attachmentName = uploaded.fileName;
        } catch {
          attachmentUrl = '';
        }
      }

      await addComplaintMessage({
        complaintId: selected.id,
        complaintOwnerId: profile.uid,
        senderId: profile.uid,
        senderRole: 'customer',
        senderName: profile.pharmacyName || profile.displayName,
        message: replyText.trim(),
        attachmentName,
        attachmentUrl,
      });

      setReplyText('');
      setReplyFile(null);
      const msgs = await fetchComplaintMessages(selected.id, profile.uid);
      setMessages(msgs);
      onToast('Reply added to your Support ticket.');
    } finally {
      setSendingReply(false);
    }
  };

  const handleReopen = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || reopenReason.trim().length < 5) {
      onToast('Please enter a brief reason (at least 5 characters) to reopen this ticket.');
      return;
    }
    setReopening(true);
    try {
      await customerReopenComplaint(selected, reopenReason.trim(), profile.email);
      setShowReopenBox(false);
      setReopenReason('');
      await onRefresh();
      setSelected({
        ...selected,
        status: 'UNDER_REVIEW',
        reopenedCount: (selected.reopenedCount || 0) + 1,
        reopenReason: reopenReason.trim(),
      });
      onToast(`Ticket ${selected.ticketId} reopened for support review.`);
    } finally {
      setReopening(false);
    }
  };

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSavingFeedback(true);
    try {
      await customerSubmitComplaintFeedback(
        selected,
        ratingVal,
        feedbackComment.trim(),
        profile.email
      );
      await onRefresh();
      setSelected({
        ...selected,
        rating: ratingVal,
        feedbackComment: feedbackComment.trim(),
      });
      onToast('Thank you for rating EMD PHARMA Support.');
    } finally {
      setSavingFeedback(false);
    }
  };

  const selectedStepIdx = selected
    ? COMPLAINT_STATUS_FLOW.indexOf(selected.status === 'OPEN' ? 'NEW' : selected.status)
    : -1;

  return (
    <div className="space-y-5">
      {/* Top Action Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#159447]">Support · Help & Complaint Management</p>
          <h2 className="text-lg font-bold text-[#0F1F2E]">
            Complaints, Order Support & Resolution Tracker
          </h2>
          <p className="text-xs text-slate-600">
            WhatsApp: {whatsappNum} · Call: {callNum} · {siteContent.contactEmail || SUPPORT_EMAIL}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setView('tickets')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors ${
              view === 'tickets'
                ? 'bg-[#159447] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            My Tickets ({complaints.length})
          </button>
          <button
            type="button"
            onClick={() => setView('raise')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors ${
              view === 'raise'
                ? 'bg-[#159447] text-white'
                : 'bg-[#EEF5FC] text-[#1769AA] hover:bg-[#ddebfa]'
            }`}
          >
            + Raise Complaint
          </button>
        </div>
      </div>

      {view === 'raise' ? (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div>
            <h3 className="text-base font-bold text-[#0F1F2E]">Register a New Support Complaint</h3>
            <p className="text-xs text-slate-500">
              Select the exact issue category, link an order if applicable, and attach photos or invoice PDFs.
            </p>
          </div>

          <form onSubmit={handleRaiseComplaint} className="space-y-4" noValidate>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Complaint Category *
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ComplaintCategory)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#159447]"
                >
                  {EMD_CARE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Priority
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as ComplaintPriority)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#159447]"
                >
                  {COMPLAINT_PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Contact Phone *
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="10-digit mobile number"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                {errors.phone && <p className="text-xs text-red-600 mt-1">{errors.phone}</p>}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Link to Order (Optional)
                </label>
                <select
                  value={linkedOrderId}
                  onChange={(e) => setLinkedOrderId(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                >
                  <option value="">Not linked to a specific order</option>
                  {orders.map((ord) => (
                    <option key={ord.id} value={ord.id}>
                      {ord.enquiryCode} ({ord.status}) — {ord.items.length} items
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Batch Number / GST Invoice Ref (Optional)
                </label>
                <input
                  type="text"
                  value={batchOrInvoiceRef}
                  onChange={(e) => setBatchOrInvoiceRef(e.target.value)}
                  placeholder="e.g. Batch B2410 / INV-2026-014"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Subject *
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Brief summary of the complaint"
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
              {errors.subject && <p className="text-xs text-red-600 mt-1">{errors.subject}</p>}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Detailed Description *
              </label>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Include product names, quantity affected, batch/expiry dates, or GST invoice discrepancy details..."
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
              {errors.description && <p className="text-xs text-red-600 mt-1">{errors.description}</p>}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Upload Proof (Images, PDFs, Invoice Copy)
              </label>
              <label className="flex items-center gap-2 px-3.5 py-2.5 text-xs text-slate-600 border border-dashed border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer">
                <Paperclip className="w-4 h-4 text-slate-400 shrink-0" />
                <span className="truncate">
                  {proofFile ? proofFile.name : 'Choose photo, PDF, or invoice proof (optional)'}
                </span>
                <input
                  type="file"
                  accept=".pdf,image/*"
                  onChange={(e) => setProofFile(e.target.files?.[0] || null)}
                  className="sr-only"
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-[#159447] hover:bg-[#107638] disabled:opacity-60 rounded-lg"
              >
                {submitting ? 'Registering Ticket...' : 'Submit Support Complaint'}
              </button>
              <a
                href={buildWhatsAppSupportUrl(
                  `Hello EMD PHARMA Support, I am ${profile.pharmacyName || profile.displayName} (${profile.email}). I need help with ${category}.`,
                  whatsappNum
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold text-[#1769AA] bg-[#EEF5FC] hover:bg-[#ddebfa] rounded-lg"
              >
                <MessageSquare className="w-4 h-4" />
                WhatsApp Support ({whatsappNum})
              </a>
            </div>
          </form>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Ticket List */}
          <div className="lg:col-span-5 space-y-3">
            {complaints.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
                <p className="text-sm text-slate-600">No support complaints raised yet.</p>
                <button
                  type="button"
                  onClick={() => setView('raise')}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#159447] rounded-lg"
                >
                  Raise Your First Ticket
                </button>
              </div>
            ) : (
              complaints.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => void openTicket(c)}
                  className={`w-full text-left bg-white border rounded-xl p-4 space-y-1.5 transition-colors ${
                    selected?.id === c.id
                      ? 'border-[#159447] bg-[#EAF7EE]/35'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-bold text-[#1769AA]">{c.ticketId}</span>
                    <span
                      className={`px-2 py-0.5 rounded font-semibold text-[11px] ${
                        c.status === 'RESOLVED' || c.status === 'CLOSED'
                          ? 'bg-[#EAF7EE] text-[#159447]'
                          : c.status === 'REJECTED'
                          ? 'bg-red-50 text-red-700'
                          : 'bg-[#EEF5FC] text-[#1769AA]'
                      }`}
                    >
                      {c.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-[#0F1F2E] line-clamp-1">{c.subject}</p>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                    <span>{c.category}</span>
                    {c.priority && <span>· {c.priority}</span>}
                    {c.linkedOrderCode && <span className="font-mono">· {c.linkedOrderCode}</span>}
                  </div>
                </button>
              ))
            )}
          </div>

          {/* Ticket Details & Actions */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
            {!selected ? (
              <div className="py-12 text-center text-sm text-slate-500">
                Select a complaint ticket to view live status, support replies, reopen options, or submit feedback.
              </div>
            ) : (
              <div className="space-y-5">
                <div className="border-b border-slate-200 pb-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-mono font-bold text-[#1769AA]">
                      {selected.ticketId} · {selected.priority || 'MEDIUM'} PRIORITY
                    </p>
                    <a
                      href={buildWhatsAppSupportUrl(
                        `Hello EMD PHARMA Support, following up on Ticket ${selected.ticketId} (${selected.category}): ${selected.subject}`,
                        whatsappNum
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#159447] hover:underline"
                    >
                      WhatsApp Follow-Up <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                  <h3 className="text-base font-bold text-[#0F1F2E]">{selected.subject}</h3>
                  <p className="text-xs text-slate-500">
                    Category: <strong>{selected.category}</strong>
                    {selected.linkedOrderCode ? ` · Order: ${selected.linkedOrderCode}` : ''}
                    {selected.batchOrInvoiceRef ? ` · Ref: ${selected.batchOrInvoiceRef}` : ''}
                  </p>
                  <p className="text-sm text-slate-700 leading-relaxed">{selected.description}</p>
                  {selected.attachmentName && (
                    <div className="text-xs pt-1">
                      {sanitizeExternalUrl(selected.attachmentUrl) ? (
                        <a
                          href={sanitizeExternalUrl(selected.attachmentUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-[#1769AA] hover:underline"
                        >
                          <Paperclip className="w-3.5 h-3.5" />
                          {selected.attachmentName}
                        </a>
                      ) : (
                        <span className="text-slate-500">Attachment: {selected.attachmentName}</span>
                      )}
                    </div>
                  )}
                </div>

                {/* Status Stepper or Rejection Notice */}
                {selected.status === 'REJECTED' ? (
                  <div className="p-4 rounded-xl bg-red-50 border border-red-200 space-y-1">
                    <div className="flex items-center gap-2 text-xs font-bold text-red-700">
                      <AlertCircle className="w-4 h-4" />
                      Complaint Rejected
                    </div>
                    <p className="text-xs text-red-800">
                      <strong>Explanation:</strong>{' '}
                      {selected.rejectionReason || 'Reviewed by EMD PHARMA administration.'}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold text-slate-500">Complaint Progress</p>
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                      {COMPLAINT_STATUS_FLOW.map((step, i) => (
                        <div
                          key={step}
                          className={`px-2 py-1.5 rounded-lg text-[10px] font-bold text-center ${
                            selectedStepIdx >= i
                              ? 'bg-[#159447] text-white'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {step.replace(/_/g, ' ')}
                        </div>
                      ))}
                    </div>
                    {selected.resolutionDueAt &&
                      selected.status !== 'RESOLVED' &&
                      selected.status !== 'CLOSED' && (
                        <p className="text-[11px] text-slate-500">
                          Target SLA Resolution:{' '}
                          {new Date(selected.resolutionDueAt).toLocaleString('en-IN')}
                        </p>
                      )}
                  </div>
                )}

                {/* Conversation Thread (Customer + Support Replies only — NEVER private internal notes) */}
                <div className="space-y-2.5">
                  <p className="text-xs font-bold text-[#0F1F2E]">Conversation History</p>
                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {loadingThread ? (
                      <p className="text-xs text-slate-500">Loading messages...</p>
                    ) : messages.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        No replies yet. Our Support team will respond shortly.
                      </p>
                    ) : (
                      messages.map((m) => (
                        <div
                          key={m.id}
                          className={`p-3 rounded-lg text-xs ${
                            m.senderRole === 'admin'
                              ? 'bg-[#EEF5FC] border border-[#1769AA]/15'
                              : 'bg-slate-100 border border-slate-200'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-bold text-[#0F1F2E]">
                              {m.senderName}{' '}
                              <span className="font-normal text-slate-500">
                                ({m.senderRole === 'admin' ? 'Support Team' : 'You'})
                              </span>
                            </p>
                            <span className="text-[10px] text-slate-400">
                              {m.createdAt ? new Date(m.createdAt).toLocaleString('en-IN') : ''}
                            </span>
                          </div>
                          <p className="mt-1 text-slate-800 whitespace-pre-wrap">{m.message}</p>
                          {m.attachmentName && sanitizeExternalUrl(m.attachmentUrl || '') && (
                            <a
                              href={sanitizeExternalUrl(m.attachmentUrl || '')}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 mt-1.5 text-[11px] font-semibold text-[#1769AA] hover:underline"
                            >
                              <Paperclip className="w-3 h-3" />
                              {m.attachmentName}
                            </a>
                          )}
                        </div>
                      ))
                    )}
                  </div>

                  {selected.status !== 'CLOSED' && selected.status !== 'REJECTED' && (
                    <form onSubmit={handleReply} className="space-y-2 pt-2">
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={replyText}
                          onChange={(e) => setReplyText(e.target.value)}
                          placeholder="Reply to Support team..."
                          className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg"
                        />
                        <button
                          type="submit"
                          disabled={sendingReply || !replyText.trim()}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1769AA] hover:bg-[#12548A] disabled:opacity-60 rounded-lg"
                        >
                          <Send className="w-3.5 h-3.5" />
                          Send
                        </button>
                      </div>
                      <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 cursor-pointer hover:text-slate-700">
                        <Paperclip className="w-3.5 h-3.5" />
                        <span>{replyFile ? replyFile.name : 'Attach photo / PDF proof (optional)'}</span>
                        <input
                          type="file"
                          accept=".pdf,image/*"
                          onChange={(e) => setReplyFile(e.target.files?.[0] || null)}
                          className="sr-only"
                        />
                      </label>
                    </form>
                  )}
                </div>

                {/* Reopen Resolved Complaint */}
                {selected.status === 'RESOLVED' && (
                  <div className="border-t border-slate-200 pt-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs text-slate-600">
                        Not fully resolved? You can reopen this ticket for further review.
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowReopenBox((v) => !v)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-300 rounded-lg hover:bg-amber-100"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Reopen Complaint
                      </button>
                    </div>
                    {showReopenBox && (
                      <form onSubmit={handleReopen} className="space-y-2">
                        <textarea
                          rows={2}
                          value={reopenReason}
                          onChange={(e) => setReopenReason(e.target.value)}
                          placeholder="Explain why this complaint needs to be reopened..."
                          className="w-full px-3 py-2 text-xs border border-amber-300 rounded-lg"
                        />
                        <button
                          type="submit"
                          disabled={reopening}
                          className="px-4 py-1.5 text-xs font-semibold text-white bg-amber-700 hover:bg-amber-800 rounded-lg"
                        >
                          {reopening ? 'Reopening...' : 'Confirm Reopen'}
                        </button>
                      </form>
                    )}
                  </div>
                )}

                {/* Feedback & 1-5 Star Rating on Resolved / Closed Tickets */}
                {(selected.status === 'RESOLVED' || selected.status === 'CLOSED') && (
                  <div className="border-t border-slate-200 pt-4 space-y-3">
                    <p className="text-xs font-bold text-[#0F1F2E]">
                      Rate Support Resolution Experience
                    </p>
                    {selected.rating && selected.rating > 0 ? (
                      <div className="p-3.5 rounded-lg bg-[#EAF7EE] border border-[#159447]/25 space-y-1 text-xs">
                        <div className="flex items-center gap-1 text-[#159447] font-bold">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Submitted Rating: {selected.rating} / 5 Stars</span>
                        </div>
                        {selected.feedbackComment && (
                          <p className="text-slate-700">"{selected.feedbackComment}"</p>
                        )}
                      </div>
                    ) : (
                      <form onSubmit={handleSubmitFeedback} className="space-y-2.5">
                        <div className="flex items-center gap-1.5">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button
                              key={star}
                              type="button"
                              onClick={() => setRatingVal(star)}
                              aria-label={`Rate ${star} stars`}
                              className={`p-1 rounded ${
                                star <= ratingVal ? 'text-amber-500' : 'text-slate-300'
                              }`}
                            >
                              <Star
                                className="w-5 h-5"
                                fill={star <= ratingVal ? 'currentColor' : 'none'}
                              />
                            </button>
                          ))}
                          <span className="text-xs font-semibold text-slate-700 ml-1">
                            {ratingVal} / 5
                          </span>
                        </div>
                        <input
                          type="text"
                          value={feedbackComment}
                          onChange={(e) => setFeedbackComment(e.target.value)}
                          placeholder="Optional feedback on resolution speed & quality..."
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                        />
                        <button
                          type="submit"
                          disabled={savingFeedback}
                          className="px-4 py-2 text-xs font-semibold text-white bg-[#159447] hover:bg-[#107638] rounded-lg"
                        >
                          {savingFeedback ? 'Saving...' : 'Submit Feedback'}
                        </button>
                      </form>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
