import nodemailer from 'nodemailer';
import { connectToDatabase } from '@/lib/mongodb';
import GetTogetherEmailJob from '@/models/GetTogetherEmailJob';

type ThankYouEmail = { to: string; name: string; groupName: string; closingMessage: string; memoryUrl: string };

function getEmailConfig() {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, SMTP_FROM, APP_URL } = process.env;
  const port = Number(SMTP_PORT);
  if (!SMTP_HOST || !SMTP_PORT || !Number.isInteger(port) || port < 1 || port > 65535 || !SMTP_USER || !SMTP_PASSWORD || !SMTP_FROM || !APP_URL) return null;
  try {
    const appUrl = new URL(APP_URL);
    if (!['http:', 'https:'].includes(appUrl.protocol)) return null;
    return { host: SMTP_HOST, port, user: SMTP_USER, password: SMTP_PASSWORD, from: SMTP_FROM, appUrl: appUrl.origin };
  } catch { return null; }
}

export function isGetTogetherThankYouEmailConfigured() {
  return Boolean(getEmailConfig());
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character] ?? character);
}

async function sendEmail(job: ThankYouEmail) {
  const config = getEmailConfig();
  if (!config) throw new Error('Thank-you email delivery is not configured.');
  const transporter = nodemailer.createTransport({ host: config.host, port: config.port, secure: config.port === 465, auth: { user: config.user, pass: config.password } });
  const memoryUrl = new URL(job.memoryUrl, config.appUrl).toString();
  const hello = job.name ? `Hi ${job.name},` : 'Hello,';
  const message = job.closingMessage ? `\n\n${job.closingMessage}` : '';
  await transporter.sendMail({
    from: config.from,
    to: job.to,
    subject: `Thank you for joining ${job.groupName}`,
    text: `${hello}\n\nThank you for being part of ${job.groupName}. Our Memories: ${memoryUrl}${message}`,
    html: `<p>${escapeHtml(hello)}</p><p>Thank you for being part of <strong>${escapeHtml(job.groupName)}</strong>.</p><p><a href="${escapeHtml(memoryUrl)}">View Our Memories</a></p>${job.closingMessage ? `<p>${escapeHtml(job.closingMessage).replace(/\n/g, '<br>')}</p>` : ''}`,
  });
}

export async function queueGetTogetherThankYouEmails(input: {
  groupId: string; groupName: string; closingMessage: string; memoryUrl: string;
  people: Array<{ _id: unknown; name: string; contactEmail?: string; emailConsent?: boolean }>;
}) {
  const recipientsByEmail = new Map<string, (typeof input.people)[number]>();
  for (const person of input.people) {
    const email = person.contactEmail?.trim().toLowerCase();
    if (person.emailConsent && email && !recipientsByEmail.has(email)) recipientsByEmail.set(email, person);
  }
  const recipients = [...recipientsByEmail.entries()];
  if (!recipients.length) return 0;
  await GetTogetherEmailJob.bulkWrite(recipients.map(([email, person]) => ({
    updateOne: {
      filter: { groupId: input.groupId, recipientEmail: email },
      update: { $setOnInsert: {
        groupId: input.groupId, sourcePersonId: person._id, recipientEmail: email,
        displayName: person.name, groupName: input.groupName, closingMessage: input.closingMessage,
        memoryUrl: input.memoryUrl, status: 'PENDING', attemptCount: 0, nextAttemptAt: new Date(),
      } }, upsert: true,
    },
  })), { ordered: false });
  return recipients.length;
}

export async function processGetTogetherThankYouEmails(groupId: string) {
  if (!getEmailConfig()) return { processed: 0, sent: 0, configured: false };
  await connectToDatabase();
  const now = new Date();
  let processed = 0;
  let sent = 0;
  while (processed < 10) {
    const job = await GetTogetherEmailJob.findOneAndUpdate({
      groupId,
      attemptCount: { $lt: 5 },
      $or: [
        { status: 'PENDING', nextAttemptAt: { $lte: now } },
        { status: 'FAILED', nextAttemptAt: { $lte: now } },
        { status: 'PROCESSING', lockedUntil: { $lt: now } },
      ],
    }, { $set: { status: 'PROCESSING', lockedUntil: new Date(Date.now() + 60_000) }, $inc: { attemptCount: 1 } }, { new: true });
    if (!job) break;
    processed += 1;
    try {
      await sendEmail({ to: job.recipientEmail, name: job.displayName, groupName: job.groupName, closingMessage: job.closingMessage, memoryUrl: job.memoryUrl });
      await GetTogetherEmailJob.updateOne({ _id: job._id, status: 'PROCESSING' }, { $set: { status: 'SENT', sentAt: new Date(), lastError: '', lockedUntil: null } });
      sent += 1;
    } catch (error) {
      const attempts = job.attemptCount;
      const delayMs = Math.min(60 * 60 * 1000, 60_000 * (2 ** Math.max(0, attempts - 1)));
      await GetTogetherEmailJob.updateOne({ _id: job._id, status: 'PROCESSING' }, {
        $set: { status: 'FAILED', nextAttemptAt: new Date(Date.now() + delayMs), lockedUntil: null, lastError: error instanceof Error ? error.message.slice(0, 500) : 'Email delivery failed.' },
      });
    }
  }
  return { processed, sent, configured: true };
}
