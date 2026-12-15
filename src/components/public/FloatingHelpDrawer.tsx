import React, { useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  HelpCircle,
  MessageSquare,
  Paperclip,
  Search,
  X,
} from 'lucide-react';
import {
  buildWhatsAppSupportUrl,
  COMPLAINT_PRIORITIES,
  COMPLAINT_STATUS_FLOW,
  EMD_CARE_CATEGORIES,
  SUPPORT_CALL,
  SUPPORT_EMAIL,
  SUPPORT_WHATSAPP,
  validateComplaintInput,
} from '../../lib/businessLogic';
import {
  submitComplaint,
  trackComplaintByTicketId,
  uploadFileToStorage,
} from '../../lib/firestoreService';
import type {
  ComplaintCategory,
  ComplaintPriority,
  ComplaintStatusMirror,
  SiteContent,
  UserProfile,
} from '../../types/emd';

interface FloatingHelpDrawerProps {
  currentUserId?: string;
  profile?: UserProfile | null;
  userEmail?: string | null;
  userName?: string | null;
  siteContent?: SiteContent | null;
}

export function FloatingHelpDrawer({
  currentUserId,
  profile,
  userEmail,
  userName,
  siteContent,
}: FloatingHelpDrawerProps) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'submit' | 'track'>('submit');
  const [category, setCategory] = useState<ComplaintCategory>(EMD_CARE_CATEGORIES[0]);
  const [priority, setPriority] = useState<ComplaintPriority>('MEDIUM');
  const [linkedOrderCode, setLinkedOrderCode] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [ticketResult, setTicketResult] = useState<{
    ticketId: string;
    emailSent: boolean;
    emailMessage: string;
    whatsappUrl: string;
  } | null>(null);

  // Tracking state
  const [trackId, setTrackId] = useState('');
  const [tracking, setTracking] = useState(false);
  const [tracked, setTracked] = useState<ComplaintStatusMirror | null>(null);
  const [trackNotFound, setTrackNotFound] = useState(false);

  const whatsappNum = siteContent?.whatsappNumber || SUPPORT_WHATSAPP;
  const callNum = siteContent?.callNumber || SUPPORT_CALL;

  const handleOpen = (initialCat?: ComplaintCategory) => {
    if (initialCat) setCategory(initialCat);
    if (!customerName && (profile?.displayName || userName)) {
      setCustomerName(profile?.displayName || userName || '');
    }
    if (!email && (profile?.email || userEmail)) {
      setEmail(profile?.email || userEmail || '');
    }
    if (!phone && profile?.phone) {
      setPhone(profile.phone);
    }
    setOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    const validation = validateComplaintInput({
      customerName,
      email,
      phone,
      category,
      subject,
      description,
    });
    setErrors(validation.errors);
    if (!validation.valid) return;

    setSubmitting(true);
    try {
      let attachmentName = '';
      let attachmentUrl = '';
      if (attachmentFile) {
        attachmentName = attachmentFile.name;
        try {
          const uploaded = await uploadFileToStorage('complaints', attachmentFile);
          attachmentUrl = uploaded.url;
          attachmentName = uploaded.fileName;
        } catch {
          attachmentUrl = '';
        }
      }

      const res = await submitComplaint(
        {
          customerId: currentUserId || '',
          customerName: customerName.trim(),
          pharmacyName: profile?.pharmacyName || '',
          email: email.trim(),
          phone: phone.trim(),
          category,
          priority,
          linkedOrderCode: linkedOrderCode.trim(),
          subject: subject.trim(),
          description: description.trim(),
          attachmentName,
          attachmentUrl,
        },
        siteContent
      );

      setTicketResult(res);
      setSubject('');
      setDescription('');
      setLinkedOrderCode('');
      setAttachmentFile(null);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to submit complaint right now.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setTrackNotFound(false);
    setTracked(null);
    if (!trackId.trim()) return;
    setTracking(true);
    try {
      const result = await trackComplaintByTicketId(trackId);
      if (result) {
        setTracked(result);
      } else {
        setTrackNotFound(true);
      }
    } catch {
      setTrackNotFound(true);
    } finally {
      setTracking(false);
    }
  };

  const trackedStepIdx = tracked
    ? COMPLAINT_STATUS_FLOW.indexOf(tracked.status === 'OPEN' ? 'NEW' : tracked.status)
    : -1;

  return (
    <>
      <button
        type="button"
        onClick={() => handleOpen()}
        aria-label="Open EMD CARE Help and Support"
        className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#159447] hover:bg-[#107638] text-white text-sm font-semibold shadow-lg transition-transform hover:scale-[1.02] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#159447]"
      >
        <HelpCircle className="w-4 h-4 shrink-0" />
        <span>EMD CARE Help</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="EMD CARE Help and Complaint Center"
        >
          <div className="bg-white w-full max-w-lg h-full overflow-y-auto border-l border-slate-200 flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 sticky top-0 bg-white z-10">
              <div>
                <h2 className="text-base font-bold text-[#0F1F2E]">
                  EMD CARE — Help & Support
                </h2>
                <p className="text-xs text-slate-500">
                  WhatsApp: {whatsappNum} · Call: {callNum} · {SUPPORT_EMAIL}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close Help drawer"
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 flex-1">
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setTab('submit')}
                  className={`py-2 text-xs font-semibold rounded-md transition-colors ${
                    tab === 'submit'
                      ? 'bg-white text-[#0F1F2E] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Raise Complaint
                </button>
                <button
                  type="button"
                  onClick={() => setTab('track')}
                  className={`py-2 text-xs font-semibold rounded-md transition-colors ${
                    tab === 'track'
                      ? 'bg-white text-[#0F1F2E] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Track Ticket ID
                </button>
              </div>

              {tab === 'submit' ? (
                <>
                  {ticketResult ? (
                    <div className="bg-[#EAF7EE] border border-[#159447]/30 rounded-xl p-5 space-y-3">
                      <div className="flex items-start gap-3">
                        <CheckCircle2 className="w-5 h-5 text-[#159447] shrink-0 mt-0.5" />
                        <div className="space-y-1">
                          <h3 className="text-sm font-bold text-[#0F1F2E]">
                            EMD CARE Ticket Registered
                          </h3>
                          <p className="text-xs text-slate-700">
                            Ticket ID:{' '}
                            <span className="font-mono font-bold text-[#159447]">
                              {ticketResult.ticketId}
                            </span>
                          </p>
                        </div>
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed">
                        <strong>Notification Status:</strong> {ticketResult.emailMessage}
                      </p>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <a
                          href={ticketResult.whatsappUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#159447] hover:bg-[#107638] rounded-lg"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          WhatsApp ({whatsappNum})
                          <ExternalLink className="w-3 h-3" />
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            setTrackId(ticketResult.ticketId);
                            setTicketResult(null);
                            setTab('track');
                          }}
                          className="px-3.5 py-2 text-xs font-semibold text-[#1769AA] bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
                        >
                          Track This Ticket
                        </button>
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
                      {submitError && (
                        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                          {submitError}
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label htmlFor="help-cat" className="block text-xs font-medium text-slate-700 mb-1">
                            Complaint Category *
                          </label>
                          <select
                            id="help-cat"
                            value={category}
                            onChange={(e) => setCategory(e.target.value as ComplaintCategory)}
                            className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#159447]"
                          >
                            {EMD_CARE_CATEGORIES.map((cat) => (
                              <option key={cat} value={cat}>
                                {cat}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label htmlFor="help-prio" className="block text-xs font-medium text-slate-700 mb-1">
                            Priority
                          </label>
                          <select
                            id="help-prio"
                            value={priority}
                            onChange={(e) => setPriority(e.target.value as ComplaintPriority)}
                            className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#159447]"
                          >
                            {COMPLAINT_PRIORITIES.map((p) => (
                              <option key={p} value={p}>
                                {p}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div>
                        <label htmlFor="help-name" className="block text-xs font-medium text-slate-700 mb-1">
                          Customer Name *
                        </label>
                        <input
                          id="help-name"
                          type="text"
                          value={customerName}
                          onChange={(e) => setCustomerName(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#159447]"
                          placeholder="Full name or pharmacy representative"
                        />
                        {errors.customerName && (
                          <p className="text-xs text-red-600 mt-1">{errors.customerName}</p>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label htmlFor="help-email" className="block text-xs font-medium text-slate-700 mb-1">
                            Email *
                          </label>
                          <input
                            id="help-email"
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#159447]"
                            placeholder="pharmacy@example.com"
                          />
                          {errors.email && (
                            <p className="text-xs text-red-600 mt-1">{errors.email}</p>
                          )}
                        </div>
                        <div>
                          <label htmlFor="help-phone" className="block text-xs font-medium text-slate-700 mb-1">
                            Phone *
                          </label>
                          <input
                            id="help-phone"
                            type="tel"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#159447]"
                            placeholder="10-digit mobile number"
                          />
                          {errors.phone && (
                            <p className="text-xs text-red-600 mt-1">{errors.phone}</p>
                          )}
                        </div>
                      </div>

                      <div>
                        <label htmlFor="help-order" className="block text-xs font-medium text-slate-700 mb-1">
                          Order ID / Invoice Ref (Optional)
                        </label>
                        <input
                          id="help-order"
                          type="text"
                          value={linkedOrderCode}
                          onChange={(e) => setLinkedOrderCode(e.target.value)}
                          className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-[#159447]"
                          placeholder="e.g. EMD-ORD-... or Invoice No."
                        />
                      </div>

                      <div>
                        <label htmlFor="help-subject" className="block text-xs font-medium text-slate-700 mb-1">
                          Subject *
                        </label>
                        <input
                          id="help-subject"
                          type="text"
                          value={subject}
                          onChange={(e) => setSubject(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#159447]"
                          placeholder="Brief summary of the issue"
                        />
                        {errors.subject && (
                          <p className="text-xs text-red-600 mt-1">{errors.subject}</p>
                        )}
                      </div>

                      <div>
                        <label htmlFor="help-desc" className="block text-xs font-medium text-slate-700 mb-1">
                          Detailed Description *
                        </label>
                        <textarea
                          id="help-desc"
                          rows={3}
                          value={description}
                          onChange={(e) => setDescription(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#159447]"
                          placeholder="Describe the issue clearly, including product/batch/invoice details."
                        />
                        {errors.description && (
                          <p className="text-xs text-red-600 mt-1">{errors.description}</p>
                        )}
                      </div>

                      <div>
                        <label htmlFor="help-file" className="block text-xs font-medium text-slate-700 mb-1">
                          Upload Proof (Image / PDF / Invoice)
                        </label>
                        <label
                          htmlFor="help-file"
                          className="flex items-center gap-2 px-3 py-2 text-xs text-slate-600 border border-dashed border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                        >
                          <Paperclip className="w-4 h-4 shrink-0 text-slate-400" />
                          <span className="truncate">
                            {attachmentFile ? attachmentFile.name : 'Choose a file (optional)'}
                          </span>
                        </label>
                        <input
                          id="help-file"
                          type="file"
                          accept=".pdf,image/*"
                          onChange={(e) => setAttachmentFile(e.target.files?.[0] || null)}
                          className="sr-only"
                        />
                      </div>

                      <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
                        <button
                          type="submit"
                          disabled={submitting}
                          className="flex-1 py-2.5 px-4 text-sm font-semibold text-white bg-[#159447] hover:bg-[#107638] disabled:opacity-60 rounded-lg transition-colors"
                        >
                          {submitting ? 'Submitting Ticket...' : 'Submit EMD CARE Ticket'}
                        </button>
                        <a
                          href={buildWhatsAppSupportUrl(
                            `Hello EMD CARE Support, I need assistance regarding ${category}.`,
                            whatsappNum
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-1.5 py-2.5 px-4 text-sm font-medium text-[#1769AA] bg-[#EEF5FC] hover:bg-[#ddebfa] rounded-lg transition-colors"
                        >
                          <MessageSquare className="w-4 h-4" />
                          WhatsApp
                        </a>
                      </div>
                    </form>
                  )}
                </>
              ) : (
                <div className="space-y-4">
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Enter your EMD CARE Ticket ID (e.g. <span className="font-mono">EMD-CARE-...</span>) to view the latest ticket status.
                  </p>
                  <form onSubmit={handleTrack} className="flex gap-2">
                    <input
                      type="text"
                      value={trackId}
                      onChange={(e) => setTrackId(e.target.value)}
                      placeholder="EMD-CARE-YYMMDD-XXXX"
                      aria-label="Ticket ID"
                      className="flex-1 px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-[#1769AA]"
                    />
                    <button
                      type="submit"
                      disabled={tracking}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#1769AA] hover:bg-[#12548A] rounded-lg"
                    >
                      <Search className="w-4 h-4" />
                      {tracking ? 'Checking...' : 'Track'}
                    </button>
                  </form>

                  {tracked && (
                    <div className="p-4 rounded-xl bg-[#EEF5FC] border border-[#1769AA]/20 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-mono font-bold text-[#0F1F2E]">
                          {tracked.ticketId}
                        </p>
                        {tracked.priority && (
                          <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-white text-[#1769AA]">
                            {tracked.priority}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-slate-700">
                        <span>{tracked.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-[#159447]">
                          {tracked.status.replace(/_/g, ' ')}
                        </span>
                      </div>
                      {tracked.status !== 'REJECTED' && (
                        <div className="grid grid-cols-3 gap-1 pt-1">
                          {COMPLAINT_STATUS_FLOW.map((step, i) => (
                            <span
                              key={step}
                              className={`text-center py-1 rounded text-[10px] font-semibold ${
                                trackedStepIdx >= i
                                  ? 'bg-[#159447] text-white'
                                  : 'bg-white text-slate-500 border border-slate-200'
                              }`}
                            >
                              {step.replace(/_/g, ' ')}
                            </span>
                          ))}
                        </div>
                      )}
                      {tracked.updatedAt && (
                        <p className="text-xs text-slate-500">
                          Last updated: {new Date(tracked.updatedAt).toLocaleString('en-IN')}
                        </p>
                      )}
                    </div>
                  )}

                  {trackNotFound && (
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
                      No support ticket was found matching that ID. Please double-check the Ticket ID or contact WhatsApp Support at {whatsappNum}.
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
