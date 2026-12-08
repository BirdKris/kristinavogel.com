// Contact form backend, shared by the JSON endpoint (src/pages/api/contact.ts)
// and the no-JavaScript fallback (src/pages/contact/send.astro).
//
// Configuration (environment variables, read at runtime):
//   SMTP_URL      e.g. smtps://user%40example.com:password@smtp.example.com:465
//                 (URL-encode special characters in user name and password)
//   CONTACT_TO    recipient of the messages (default: hello@kristinavogel.com)
//   CONTACT_FROM  optional sender address; defaults to the SMTP user name if it is an
//                 email address, otherwise to CONTACT_TO
import nodemailer, { type Transporter } from 'nodemailer';
import { CONTACT_FROM, CONTACT_TO, SMTP_URL } from 'astro:env/server';

/** Field limits – keep in sync with the maxlength attributes in src/components/ContactForm.astro. */
export const LIMITS = { firstName: 100, lastName: 100, email: 254, message: 5000 } as const;

/** Rate limit per client IP: at most MAX_REQUESTS submissions within WINDOW_MS. */
const MAX_REQUESTS = 5;
const WINDOW_MS = 15 * 60 * 1000;

// Messages shown to visitors (page content, therefore German).
const MESSAGES = {
  success: 'Danke für deine Nachricht! Ich melde mich so bald wie möglich bei dir.',
  missing: 'Bitte fülle alle Felder aus.',
  tooLong: 'Eine deiner Angaben ist zu lang. Bitte kürze sie und versuche es noch einmal.',
  invalidEmail: 'Bitte gib eine gültige E-Mail-Adresse an.',
  privacy: 'Bitte bestätige, dass du die Datenschutzerklärung gelesen hast.',
  rateLimited: 'Du hast in kurzer Zeit sehr viele Nachrichten gesendet. Bitte versuche es später noch einmal.',
  failed:
    'Das hat leider nicht geklappt. Bitte versuche es später noch einmal oder schreib mir direkt an hello@kristinavogel.com.',
} as const;

export interface ContactResult {
  ok: boolean;
  /** HTTP status code for the response. */
  status: number;
  /** Message for the visitor. */
  message: string;
}

interface ContactMessage {
  firstName: string;
  lastName: string;
  email: string;
  message: string;
}

// Pragmatic check: something@something.tld, no whitespace.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const field = (data: FormData, name: string) => {
  const value = data.get(name);
  return typeof value === 'string' ? value.trim() : '';
};

/** Removes line breaks so a value can safely be used in a mail header. */
const singleLine = (value: string) => value.replace(/[\r\n]+/g, ' ');

function validate(data: FormData): ContactMessage | ContactResult {
  const input: ContactMessage = {
    firstName: singleLine(field(data, 'firstName')),
    lastName: singleLine(field(data, 'lastName')),
    email: field(data, 'email'),
    message: field(data, 'message'),
  };
  const fail = (message: string): ContactResult => ({ ok: false, status: 400, message });

  if (Object.values(input).some((value) => value === '')) return fail(MESSAGES.missing);
  for (const [name, limit] of Object.entries(LIMITS)) {
    if (input[name as keyof ContactMessage].length > limit) return fail(MESSAGES.tooLong);
  }
  if (!EMAIL_PATTERN.test(input.email)) return fail(MESSAGES.invalidEmail);
  if (field(data, 'privacy') !== 'yes') return fail(MESSAGES.privacy);
  return input;
}

// --- Rate limiting (in memory – fine for a single container) -----------------------------

const recentRequests = new Map<string, number[]>();

function isRateLimited(clientIp: string, now = Date.now()): boolean {
  const timestamps = (recentRequests.get(clientIp) ?? []).filter((time) => now - time < WINDOW_MS);
  const limited = timestamps.length >= MAX_REQUESTS;
  if (!limited) timestamps.push(now);
  recentRequests.set(clientIp, timestamps);

  // Forget clients that have been quiet for a whole window, so the map cannot grow forever.
  if (recentRequests.size > 1000) {
    for (const [ip, times] of recentRequests) {
      if (times.every((time) => now - time >= WINDOW_MS)) recentRequests.delete(ip);
    }
  }
  return limited;
}

// --- Sending -----------------------------------------------------------------------------

let transporter: Transporter | undefined;

function getTransporter(smtpUrl: string): Transporter {
  transporter ??= nodemailer.createTransport({
    url: smtpUrl,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });
  return transporter;
}

/** Sender address: CONTACT_FROM, else the SMTP user name (if it is an email address), else CONTACT_TO. */
function senderAddress(smtpUrl: string): string {
  if (CONTACT_FROM) return CONTACT_FROM;
  try {
    const user = decodeURIComponent(new URL(smtpUrl).username);
    if (EMAIL_PATTERN.test(user)) return user;
  } catch {
    // Unparsable URL – nodemailer will report the actual problem when sending.
  }
  return CONTACT_TO;
}

async function send(input: ContactMessage): Promise<void> {
  const name = `${input.firstName} ${input.lastName}`;
  const text = [
    'Neue Nachricht über das Kontaktformular auf kristinavogel.com',
    '',
    `Name:   ${name}`,
    `E-Mail: ${input.email}`,
    '',
    input.message,
  ].join('\n');

  if (!SMTP_URL) {
    if (import.meta.env.DEV) {
      // Local development without SMTP: show the message in the terminal instead.
      console.info(`[contact] SMTP_URL is not set – message not sent:\n${text}`);
      return;
    }
    throw new Error('SMTP_URL is not set');
  }

  await getTransporter(SMTP_URL).sendMail({
    from: { name: 'Kontaktformular kristinavogel.com', address: senderAddress(SMTP_URL) },
    to: CONTACT_TO,
    replyTo: { name, address: input.email },
    subject: `Kontaktanfrage von ${name}`,
    text,
  });
}

/** Validates, rate-limits and sends a submitted contact form. */
export async function handleContact(data: FormData, clientIp: string): Promise<ContactResult> {
  // Honeypot: the hidden "website" field is only filled in by bots. Pretend success.
  if (field(data, 'website') !== '') return { ok: true, status: 200, message: MESSAGES.success };

  const input = validate(data);
  if ('ok' in input) return input;

  if (isRateLimited(clientIp)) return { ok: false, status: 429, message: MESSAGES.rateLimited };

  try {
    await send(input);
    return { ok: true, status: 200, message: MESSAGES.success };
  } catch (error) {
    console.error('[contact] Sending failed:', error);
    return { ok: false, status: SMTP_URL ? 502 : 503, message: MESSAGES.failed };
  }
}

/** Reads the form data of a request; returns undefined for bodies that are not form data. */
export async function readForm(request: Request): Promise<FormData | undefined> {
  try {
    return await request.formData();
  } catch {
    return undefined;
  }
}

/** Response for requests whose body could not be read as form data. */
export const BAD_REQUEST: ContactResult = { ok: false, status: 400, message: MESSAGES.missing };

/** Client IP as seen by Astro (taken from X-Forwarded-For behind the trusted Caddy proxy). */
export function clientIpOf(clientAddress: () => string): string {
  try {
    return clientAddress() || 'unknown';
  } catch {
    return 'unknown';
  }
}
