import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import nodemailer from 'nodemailer';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SUPPORT_EMAIL = 'EMDPHARMATEAM@GMAIL.COM';
const SUPPORT_CALL = '+91 8000540156';
const SUPPORT_WHATSAPP_DISPLAY = '+91 7357204736';
const SUPPORT_WHATSAPP_E164 = '917357204736';
const PORT = Number(process.env.PORT) || 3000;

const DEFAULT_DELIVERY_PINCODES = new Set([
  '334001', '334002', '334003', '334004', '334005', '334006',
  '334022', '334023', '334201', '334202', '334401', '334403',
  '334801', '334802', '334803', '334804',
]);

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\r\n]+/g, ' ').trim().slice(0, maxLen);
}

function sanitizeMultiline(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function isSmtpConfigured(): boolean {
  return Boolean(
    process.env.SMTP_HOST &&
      process.env.SMTP_USER &&
      process.env.SMTP_PASS
  );
}

function isWhatsAppApiConfigured(): boolean {
  return Boolean(
    process.env.WHATSAPP_API_URL &&
      process.env.WHATSAPP_API_TOKEN
  );
}

async function sendSupportEmail(subject: string, textBody: string): Promise<{
  emailSent: boolean;
  emailMessage: string;
}> {
  if (!isSmtpConfigured()) {
    return {
      emailSent: false,
      emailMessage:
        'Automated email dispatch is not configured (SMTP_HOST, SMTP_USER, and SMTP_PASS must be set in server environment variables). Your record is saved in Firestore; please use WhatsApp Support (+91 7357204736) for immediate contact.',
    };
  }

  try {
    const port = Number(process.env.SMTP_PORT) || 587;
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });

    await transporter.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to: SUPPORT_EMAIL,
      subject,
      text: textBody,
    });

    return {
      emailSent: true,
      emailMessage: `Email notification delivered to ${SUPPORT_EMAIL}.`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown SMTP error';
    return {
      emailSent: false,
      emailMessage: `Email dispatch failed (${msg}). Your record is saved in Firestore.`,
    };
  }
}

function buildWhatsappLink(message: string, targetPhoneE164 = SUPPORT_WHATSAPP_E164): string {
  const digits = targetPhoneE164.replace(/[^0-9]/g, '') || SUPPORT_WHATSAPP_E164;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

// ---------------------------------------------------------------------------
// Secure Server-Side 6-Digit Email OTP Store (scrypt-hashed, rate-limited)
// ---------------------------------------------------------------------------
interface OtpRecord {
  hashHex: string;
  saltHex: string;
  expiresAt: number;
  lastSentAt: number;
  attempts: number;
  mode: 'admin' | 'customer';
}

const EMAIL_OTP_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_RESEND_COOLDOWN_MS = 45 * 1000;
const OTP_MAX_ATTEMPTS = 5;
const otpStore = new Map<string, OtpRecord>();

function pruneExpiredOtps(): void {
  const now = Date.now();
  for (const [k, rec] of otpStore.entries()) {
    if (rec.expiresAt <= now) {
      otpStore.delete(k);
    }
  }
  if (otpStore.size > 500) {
    const oldestKey = otpStore.keys().next().value;
    if (oldestKey) otpStore.delete(oldestKey);
  }
}

function hashOtpCode(code: string, saltHex: string): Buffer {
  return crypto.scryptSync(code, saltHex, 32);
}

async function sendTransactionalEmail(
  toEmail: string,
  subject: string,
  textBody: string
): Promise<{ sent: boolean; message: string }> {
  if (!isSmtpConfigured()) {
    return {
      sent: false,
      message:
        '6-digit Email OTP delivery requires SMTP_HOST, SMTP_USER, and SMTP_PASS in server secrets. You can use the 1-Click Passwordless Email Link or Continue with Google right away.',
    };
  }
  try {
    const port = Number(process.env.SMTP_PORT) || 587;
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
    await transporter.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to: toEmail,
      subject,
      text: textBody,
    });
    return {
      sent: true,
      message: `A 6-digit verification code has been sent to ${toEmail}. It expires in 10 minutes.`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'SMTP error';
    return {
      sent: false,
      message: `Unable to send OTP email (${msg}). Please use the Passwordless Email Link or Continue with Google.`,
    };
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      service: 'EMD PHARMA API',
      emailIntegrationConfigured: isSmtpConfigured(),
      whatsappApiConfigured: isWhatsAppApiConfigured(),
      whatsappNumber: SUPPORT_WHATSAPP_DISPLAY,
      callNumber: SUPPORT_CALL,
      supportEmail: SUPPORT_EMAIL,
      deliveryZones: ['Bikaner', 'Nokha'],
    });
  });

  app.get('/api/auth/otp/status', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      smtpConfigured: isSmtpConfigured(),
    });
  });

  app.post('/api/auth/otp/send', async (req: Request, res: Response) => {
    pruneExpiredOtps();
    const rawEmail = sanitizeText(req.body?.email, 160).toLowerCase();
    const mode = req.body?.mode === 'admin' ? 'admin' : 'customer';

    if (!EMAIL_OTP_REGEX.test(rawEmail)) {
      res.status(400).json({ ok: false, message: 'Please enter a valid email address.' });
      return;
    }

    const key = `${mode}:${rawEmail}`;
    const existing = otpStore.get(key);
    const now = Date.now();
    if (existing && now - existing.lastSentAt < OTP_RESEND_COOLDOWN_MS) {
      const waitSec = Math.ceil((OTP_RESEND_COOLDOWN_MS - (now - existing.lastSentAt)) / 1000);
      res.status(429).json({
        ok: false,
        message: `Please wait ${waitSec} seconds before requesting another Email OTP.`,
      });
      return;
    }

    if (!isSmtpConfigured()) {
      res.status(503).json({
        ok: false,
        smtpConfigured: false,
        message:
          'SMTP email server is not configured yet for 6-digit OTP delivery. Use "Send Instant Email Sign-In Link" (works via Firebase Auth) or "Continue with Google" right above.',
      });
      return;
    }

    const code = String(crypto.randomInt(100000, 1000000));
    const saltHex = crypto.randomBytes(16).toString('hex');
    const hashHex = hashOtpCode(code, saltHex).toString('hex');

    const mailRes = await sendTransactionalEmail(
      rawEmail,
      `[EMD PHARMA] Your ${mode === 'admin' ? 'Admin' : 'Customer'} Login Verification OTP: ${code}`,
      [
        `Hello,`,
        ``,
        `Your EMD PHARMA (${mode === 'admin' ? 'EMD DESK Admin' : 'Wholesale Customer'}) one-time verification code is:`,
        ``,
        `    ${code}`,
        ``,
        `This code is valid for 10 minutes. Never share this OTP with anyone.`,
        ``,
        `EMD PHARMA — Emerald Medical Distributors, Bikaner & Nokha`,
      ].join('\n')
    );

    if (!mailRes.sent) {
      res.status(502).json({ ok: false, smtpConfigured: true, message: mailRes.message });
      return;
    }

    otpStore.set(key, {
      hashHex,
      saltHex,
      expiresAt: now + OTP_TTL_MS,
      lastSentAt: now,
      attempts: 0,
      mode,
    });

    res.json({
      ok: true,
      smtpConfigured: true,
      message: mailRes.message,
    });
  });

  app.post('/api/auth/otp/verify', (req: Request, res: Response) => {
    pruneExpiredOtps();
    const rawEmail = sanitizeText(req.body?.email, 160).toLowerCase();
    const rawCode = sanitizeText(req.body?.code, 12).replace(/[^0-9]/g, '');
    const mode = req.body?.mode === 'admin' ? 'admin' : 'customer';

    if (!EMAIL_OTP_REGEX.test(rawEmail) || rawCode.length !== 6) {
      res.status(400).json({ ok: false, message: 'Enter your email and the 6-digit OTP code.' });
      return;
    }

    const key = `${mode}:${rawEmail}`;
    const record = otpStore.get(key);
    if (!record || record.expiresAt <= Date.now()) {
      otpStore.delete(key);
      res.status(400).json({
        ok: false,
        message: 'OTP has expired or was not requested. Please request a fresh 6-digit OTP.',
      });
      return;
    }

    if (record.attempts >= OTP_MAX_ATTEMPTS) {
      otpStore.delete(key);
      res.status(429).json({
        ok: false,
        message: 'Maximum OTP verification attempts exceeded. Please request a new OTP.',
      });
      return;
    }

    const expectedBuf = Buffer.from(record.hashHex, 'hex');
    const candidateBuf = hashOtpCode(rawCode, record.saltHex);
    const matches =
      expectedBuf.length === candidateBuf.length &&
      crypto.timingSafeEqual(expectedBuf, candidateBuf);

    if (!matches) {
      record.attempts += 1;
      otpStore.set(key, record);
      res.status(401).json({
        ok: false,
        message: `Incorrect OTP code. ${Math.max(0, OTP_MAX_ATTEMPTS - record.attempts)} attempts remaining.`,
      });
      return;
    }

    otpStore.delete(key);
    res.json({
      ok: true,
      verifiedEmail: rawEmail,
      message: `Email OTP verified for ${rawEmail}.`,
    });
  });

  app.get('/api/delivery/check', (req: Request, res: Response) => {
    const raw = sanitizeText(req.query.q, 80).toLowerCase();
    const pin = raw.replace(/[^0-9]/g, '');
    const isBikaner =
      raw.includes('bikaner') ||
      raw.includes('बीकानेर') ||
      (pin.length === 6 && DEFAULT_DELIVERY_PINCODES.has(pin) && !pin.startsWith('3348'));
    const isNokha =
      raw.includes('nokha') ||
      raw.includes('नोखा') ||
      (pin.length === 6 && pin.startsWith('3348') && DEFAULT_DELIVERY_PINCODES.has(pin));

    if (isBikaner || isNokha) {
      res.json({
        available: true,
        zone: isNokha ? 'Nokha, Bikaner District' : 'Bikaner, Rajasthan',
        dispatchWindow: isNokha
          ? 'Scheduled B2B Wholesale Dispatch (Same Day / Next Business Day)'
          : 'Same-Day B2B Wholesale Delivery (Bikaner City & Industrial Areas)',
      });
      return;
    }

    res.json({
      available: false,
      zone: null,
      message:
        'Wholesale delivery is currently available exclusively in Bikaner and Nokha, Rajasthan.',
    });
  });

  app.post('/api/notify/complaint', async (req: Request, res: Response) => {
    const ticketId = sanitizeText(req.body?.ticketId, 40);
    const customerName = sanitizeText(req.body?.customerName, 120);
    const email = sanitizeText(req.body?.email, 160);
    const phone = sanitizeText(req.body?.phone, 24);
    const category = sanitizeText(req.body?.category, 60);
    const subject = sanitizeText(req.body?.subject, 200);
    const description = sanitizeMultiline(req.body?.description, 1500);

    if (!ticketId || !customerName || !email || !category || !subject) {
      res.status(400).json({
        ok: false,
        emailSent: false,
        emailMessage: 'Missing required complaint notification fields.',
      });
      return;
    }

    const emailSubject = `[EMD PHARMA Support ${ticketId}] ${category}: ${subject}`;
    const emailBody = [
      'New Support Complaint Registered on EMD PHARMA Portal',
      '------------------------------------------------------',
      `Ticket ID: ${ticketId}`,
      `Category: ${category}`,
      `Customer Name: ${customerName}`,
      `Email: ${email}`,
      `Phone: ${phone || 'Not provided'}`,
      `Subject: ${subject}`,
      '',
      'Details:',
      description,
    ].join('\n');

    const whatsappText = `Hello EMD PHARMA Support, I have registered Ticket ${ticketId} (${category}) - ${subject}. Name: ${customerName}, Phone: ${phone}.`;
    const emailResult = await sendSupportEmail(emailSubject, emailBody);

    res.json({
      ok: true,
      ticketId,
      emailSent: emailResult.emailSent,
      emailMessage: emailResult.emailMessage,
      whatsappUrl: buildWhatsappLink(whatsappText),
    });
  });

  app.post('/api/notify/complaint-event', async (req: Request, res: Response) => {
    const ticketId = sanitizeText(req.body?.ticketId, 40);
    const eventType = sanitizeText(req.body?.eventType, 40);
    const customerName = sanitizeText(req.body?.customerName, 120);
    const customerEmail = sanitizeText(req.body?.customerEmail, 160);
    const customerPhone = sanitizeText(req.body?.customerPhone, 24);
    const status = sanitizeText(req.body?.status, 40);
    const summary = sanitizeMultiline(req.body?.summary, 800);

    if (!ticketId || !eventType) {
      res.status(400).json({ ok: false, message: 'Missing ticketId or eventType.' });
      return;
    }

    const eventLabels: Record<string, string> = {
      REGISTERED: 'Complaint Registered',
      ASSIGNED: 'Complaint Assigned',
      UNDER_REVIEW: 'Complaint Under Review',
      ADMIN_REPLIED: 'Support Team Replied',
      RESOLVED: 'Complaint Resolved',
      REOPENED: 'Complaint Reopened',
      REJECTED: 'Complaint Rejected',
    };
    const label = eventLabels[eventType] || 'Complaint Updated';
    const messageText = `EMD CARE (${ticketId}) — ${label}. Status: ${status || 'UPDATED'}. ${summary || 'Check your EMD PHARMA portal for details.'}`;

    let whatsappApiSent = false;
    let whatsappMessage = 'Direct WhatsApp click-to-chat link generated (configure WHATSAPP_API_URL and WHATSAPP_API_TOKEN for automated Business API push).';

    if (isWhatsAppApiConfigured() && customerPhone) {
      try {
        const resp = await fetch(process.env.WHATSAPP_API_URL as string, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${process.env.WHATSAPP_API_TOKEN}`,
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: customerPhone.replace(/[^0-9]/g, ''),
            type: 'text',
            text: { body: messageText },
          }),
        });
        whatsappApiSent = resp.ok;
        whatsappMessage = resp.ok
          ? 'Authorized WhatsApp Business API notification sent.'
          : `WhatsApp Business API returned HTTP ${resp.status}.`;
      } catch (err) {
        whatsappMessage = `WhatsApp Business API dispatch error: ${err instanceof Error ? err.message : 'unknown'}`;
      }
    }

    const emailResult = await sendSupportEmail(
      `[EMD CARE ${ticketId}] ${label}`,
      [
        `Ticket ID: ${ticketId}`,
        `Event: ${label}`,
        `Customer: ${customerName} (${customerEmail})`,
        `Phone: ${customerPhone || 'Not provided'}`,
        `Status: ${status}`,
        '',
        summary,
      ].join('\n')
    );

    const targetDigits = customerPhone.replace(/[^0-9]/g, '');
    res.json({
      ok: true,
      ticketId,
      eventType,
      emailSent: emailResult.emailSent,
      emailMessage: emailResult.emailMessage,
      whatsappApiSent,
      whatsappMessage,
      whatsappUrl: buildWhatsappLink(
        messageText,
        targetDigits.length >= 10 ? (targetDigits.length === 10 ? `91${targetDigits}` : targetDigits) : SUPPORT_WHATSAPP_E164
      ),
    });
  });

  app.post('/api/notify/connect', async (req: Request, res: Response) => {
    const pharmacyName = sanitizeText(req.body?.pharmacyName, 160);
    const ownerName = sanitizeText(req.body?.ownerName, 120);
    const mobile = sanitizeText(req.body?.mobile, 24);
    const email = sanitizeText(req.body?.email, 160);
    const city = sanitizeText(req.body?.city, 80);
    const drugLicenceNumber = sanitizeText(req.body?.drugLicenceNumber, 80);
    const businessType = sanitizeText(req.body?.businessType, 60);

    if (!pharmacyName || !ownerName || !mobile) {
      res.status(400).json({
        ok: false,
        emailSent: false,
        emailMessage: 'Missing required pharmacy enquiry details.',
      });
      return;
    }

    const emailSubject = `[EMD PHARMA Connect] New Wholesale Enquiry: ${pharmacyName} (${city})`;
    const emailBody = [
      'New Connect EMD Wholesale Partnership Enquiry',
      '---------------------------------------------',
      `Pharmacy Name: ${pharmacyName}`,
      `Owner Name: ${ownerName}`,
      `Mobile: ${mobile}`,
      `Email: ${email}`,
      `City: ${city}`,
      `Drug Licence No: ${drugLicenceNumber}`,
      `Business Type: ${businessType}`,
    ].join('\n');

    const whatsappText = `Hello EMD PHARMA, I submitted a Connect EMD wholesale enquiry for ${pharmacyName} (${city}). Owner: ${ownerName}, DL No: ${drugLicenceNumber}.`;
    const emailResult = await sendSupportEmail(emailSubject, emailBody);

    res.json({
      ok: true,
      emailSent: emailResult.emailSent,
      emailMessage: emailResult.emailMessage,
      whatsappUrl: buildWhatsappLink(whatsappText),
    });
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EMD PHARMA server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((error) => {
  console.error('Failed to start EMD PHARMA server:', error);
  process.exit(1);
});
