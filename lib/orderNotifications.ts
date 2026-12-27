import nodemailer from "nodemailer";
import { TEXT } from "@/app/constants";

export type OrderNotificationItem = {
  slug: string;
  title: string;
  price: number;
  quantity: number;
};

export type OrderNotification = {
  orderId: string;
  customerName: string;
  mobile: string;
  items: OrderNotificationItem[];
  total: number;
  paymentMethod?: string;
  transactionId: string;
  createdAt: Date;
};

type SmtpConfig = {
  host: string;
  port: number;
  user: string;
  password: string;
  from: string;
};

/** Compiled once (env does not change at runtime). Read lazily so tests and
 *  runtimes without SMTP configured simply skip the email channel. */
let cachedSmtp: SmtpConfig | null | undefined;

function getSmtpConfig(): SmtpConfig | null {
  if (cachedSmtp !== undefined) return cachedSmtp;
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, SMTP_FROM } =
    process.env;
  const port = Number(SMTP_PORT);
  if (
    !SMTP_HOST ||
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535 ||
    !SMTP_USER ||
    !SMTP_PASSWORD ||
    !SMTP_FROM
  ) {
    cachedSmtp = null;
    return null;
  }
  cachedSmtp = {
    host: SMTP_HOST,
    port,
    user: SMTP_USER,
    password: SMTP_PASSWORD,
    from: SMTP_FROM,
  };
  return cachedSmtp;
}

export function isOrderEmailConfigured() {
  return getSmtpConfig() !== null;
}

export function isOrderWhatsAppConfigured() {
  return Boolean(
    process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID,
  );
}

function normalizeWhatsAppNumber(raw: string) {
  return raw.replace(/[^\d]/g, "");
}

function formatAmount(amount: number) {
  return `${TEXT.money.symbol}${amount}`;
}

export function buildOrderEmailContent(order: OrderNotification) {
  const lines = [
    `Order ID: #${order.orderId}`,
    `Customer: ${order.customerName}`,
    `Mobile: ${order.mobile}`,
    `Payment method: ${order.paymentMethod || "UPI"}`,
    `Transaction/reference ID: ${order.transactionId}`,
    `Order time: ${order.createdAt.toLocaleString()}`,
    "",
    "Items:",
    ...order.items.map(
      (item) =>
        `${item.quantity} x ${item.title} — ${formatAmount(item.price * item.quantity)}`,
    ),
    "",
    `Total: ${formatAmount(order.total)}`,
  ];
  const text = lines.join("\n");
  const html = `
    <h2>${TEXT.orderNotifications.heading}</h2>
    <p><strong>Order ID:</strong> #${escapeHtml(order.orderId)}</p>
    <p><strong>Customer:</strong> ${escapeHtml(order.customerName)}</p>
    <p><strong>Mobile:</strong> ${escapeHtml(order.mobile)}</p>
    <p><strong>Payment method:</strong> ${escapeHtml(order.paymentMethod || "UPI")}</p>
    <p><strong>Transaction/reference ID:</strong> ${escapeHtml(order.transactionId)}</p>
    <p><strong>Order time:</strong> ${escapeHtml(order.createdAt.toLocaleString())}</p>
    <table border="1" cellpadding="6" cellspacing="0" style="border-collapse:collapse">
      <thead><tr><th align="left">Item</th><th>Qty</th><th align="right">Amount</th></tr></thead>
      <tbody>
        ${order.items
          .map(
            (item) =>
              `<tr><td>${escapeHtml(item.title)}</td><td align="center">${item.quantity}</td><td align="right">${formatAmount(item.price * item.quantity)}</td></tr>`,
          )
          .join("")}
      </tbody>
      <tfoot><tr><td colspan="3" align="right"><strong>Total: ${formatAmount(order.total)}</strong></td></tr></tfoot>
    </table>
  `.trim();
  return {
    subject: TEXT.orderNotifications.subject(order.orderId),
    text,
    html,
  };
}

function escapeHtml(value: string) {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        character
      ] ?? character,
  );
}

export async function sendOrderNotificationEmail(
  order: OrderNotification,
  recipients: string[],
): Promise<{ sent: boolean; error?: string }> {
  const to = recipients.map((r) => r.trim()).filter(Boolean);
  const config = getSmtpConfig();
  if (!config || to.length === 0) {
    return { sent: false, error: TEXT.orderNotifications.emailNotConfigured };
  }
  try {
    const transporter = nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.port === 465,
      auth: { user: config.user, pass: config.password },
    });
    const content = buildOrderEmailContent(order);
    await transporter.sendMail({
      from: config.from,
      to: to.join(", "),
      ...content,
    });
    return { sent: true };
  } catch (error) {
    console.error("Could not send order notification email:", error);
    return { sent: false, error: "email send failed" };
  }
}

export function buildOrderWhatsAppMessage(order: OrderNotification) {
  const itemLines = order.items
    .map(
      (item) =>
        `• ${item.quantity} x ${item.title} — ${formatAmount(item.price * item.quantity)}`,
    )
    .join("\n");
  return [
    `🛒 *${TEXT.orderNotifications.heading}*`,
    `Order ID: #${order.orderId}`,
    `Customer: ${order.customerName}`,
    `Mobile: ${order.mobile}`,
    `Payment method: ${order.paymentMethod || "UPI"}`,
    `Transaction ID: ${order.transactionId}`,
    "",
    itemLines,
    "",
    `Total: ${formatAmount(order.total)}`,
  ].join("\n");
}

/**
 * Sends the order summary via WhatsApp Cloud API when configured. When the
 * optional `WHATSAPP_TEMPLATE_NAME` is set a template message is sent, which is
 * what Meta requires for business-initiated messages outside the 24h window.
 */
export async function sendOrderNotificationWhatsApp(
  order: OrderNotification,
  recipient: string,
): Promise<{ sent: boolean; error?: string }> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const number = normalizeWhatsAppNumber(recipient);
  if (!token || !phoneNumberId || !number) {
    return {
      sent: false,
      error: TEXT.orderNotifications.whatsappNotConfigured,
    };
  }
  const templateName = process.env.WHATSAPP_TEMPLATE_NAME?.trim();
  const templateLang = process.env.WHATSAPP_TEMPLATE_LANG?.trim() || "en_US";

  const requestBody = templateName
    ? {
        messaging_product: "whatsapp",
        to: number,
        type: "template",
        template: {
          name: templateName,
          language: { code: templateLang },
          components: [
            {
              type: "body",
              parameters: [
                { type: "text", text: order.orderId },
                { type: "text", text: order.customerName },
                { type: "text", text: `${order.paymentMethod || "UPI"}` },
                { type: "text", text: formatAmount(order.total) },
                { type: "text", text: order.transactionId },
              ],
            },
          ],
        },
      }
    : {
        messaging_product: "whatsapp",
        to: number,
        type: "text",
        text: { preview_url: false, body: buildOrderWhatsAppMessage(order) },
      };

  try {
    const response = await fetch(
      `https://graph.facebook.com/v20.0/${phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestBody),
      },
    );
    if (!response.ok) {
      const details = await response.text().catch(() => "");
      console.error(
        "WhatsApp order notification failed:",
        response.status,
        details.slice(0, 500),
      );
      return { sent: false, error: `whatsapp http ${response.status}` };
    }
    return { sent: true };
  } catch (error) {
    console.error("Could not send WhatsApp order notification:", error);
    return { sent: false, error: "whatsapp request failed" };
  }
}

export async function notifyOrderChannels(
  order: OrderNotification,
  opts: { emailRecipients: string[]; whatsAppRecipient: string },
) {
  const [email, whatsapp] = await Promise.all([
    sendOrderNotificationEmail(order, opts.emailRecipients),
    sendOrderNotificationWhatsApp(order, opts.whatsAppRecipient),
  ]);
  return { email, whatsapp };
}
