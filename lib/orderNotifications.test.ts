const mockSendMail = jest.fn();
const mockCreateTransport = jest.fn((_config: unknown) => ({
  sendMail: mockSendMail,
}));

jest.mock("nodemailer", () => ({
  __esModule: true,
  default: {
    createTransport: (config: unknown) => mockCreateTransport(config),
  },
}));

// Fresh module per test so the cached SMTP config does not leak between cases.
function loadModule() {
  jest.resetModules();
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require("./orderNotifications") as typeof import("./orderNotifications");
}

const order = {
  orderId: "order-1",
  customerName: "Ashok kadimi",
  mobile: "9666216153",
  items: [
    { slug: "bonda", title: "Bonda", price: 40, quantity: 2 },
    { slug: "bajji", title: "Bajji", price: 30, quantity: 1 },
  ],
  total: 130,
  paymentMethod: "UPI",
  transactionId: "TX999",
  createdAt: new Date("2026-12-27T10:00:00Z"),
};

const smtpEnv = {
  SMTP_HOST: "smtp.example.com",
  SMTP_PORT: "465",
  SMTP_USER: "user@example.com",
  SMTP_PASSWORD: "secret",
  SMTP_FROM: "TiffinNest <no-reply@example.com>",
};

const whatsAppEnv = {
  WHATSAPP_ACCESS_TOKEN: "token-123",
  WHATSAPP_PHONE_NUMBER_ID: "1234567890",
};

describe("lib/orderNotifications", () => {
  const originalEnv = process.env;
  const originalFetch = global.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env = {
      ...originalEnv,
      ...smtpEnv,
      ...whatsAppEnv,
    };
    delete process.env.WHATSAPP_TEMPLATE_NAME;
    delete process.env.WHATSAPP_TEMPLATE_LANG;
  });

  afterAll(() => {
    process.env = originalEnv;
    global.fetch = originalFetch;
  });

  describe("email", () => {
    it("sends an order summary email to the configured recipient", async () => {
      const { sendOrderNotificationEmail } = loadModule();
      const result = await sendOrderNotificationEmail(order, [
        "owner@example.com",
      ]);

      expect(result).toEqual({ sent: true });
      expect(mockCreateTransport).toHaveBeenCalledWith({
        host: "smtp.example.com",
        port: 465,
        secure: true,
        auth: { user: "user@example.com", pass: "secret" },
      });
      const message = mockSendMail.mock.calls[0][0] as Record<string, unknown>;
      expect(message.to).toBe("owner@example.com");
      expect(message.from).toBe("TiffinNest <no-reply@example.com>");
      expect(String(message.subject)).toContain("#order-1");
      expect(String(message.text)).toContain("Ashok kadimi");
      expect(String(message.text)).toContain("2 x Bonda");
      expect(String(message.text)).toContain("₹80");
      expect(String(message.text)).toContain("Total: ₹130");
      expect(String(message.text)).toContain("TX999");
      expect(String(message.html)).toContain("Bajji");
    });

    it("reports not configured when SMTP variables are missing", async () => {
      process.env = { ...originalEnv };
      delete process.env.SMTP_HOST;
      delete process.env.SMTP_PORT;
      delete process.env.SMTP_USER;
      delete process.env.SMTP_PASSWORD;
      delete process.env.SMTP_FROM;
      const { sendOrderNotificationEmail } = loadModule();
      const result = await sendOrderNotificationEmail(order, [
        "owner@example.com",
      ]);

      expect(result.sent).toBe(false);
      expect(result.error).toBeTruthy();
      expect(mockSendMail).not.toHaveBeenCalled();
    });

    it("does not throw when SMTP delivery fails", async () => {
      const consoleError = jest
        .spyOn(console, "error")
        .mockImplementation(() => {});
      mockSendMail.mockRejectedValueOnce(new Error("smtp down"));
      const { sendOrderNotificationEmail } = loadModule();
      const result = await sendOrderNotificationEmail(order, [
        "owner@example.com",
      ]);

      expect(result.sent).toBe(false);
      consoleError.mockRestore();
    });
  });

  describe("whatsapp", () => {
    it("sends a free-form order summary via the Cloud API when no template is set", async () => {
      const fetchMock = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        text: async () => "",
      });
      global.fetch = fetchMock as unknown as typeof fetch;

      const { sendOrderNotificationWhatsApp } = loadModule();
      const result = await sendOrderNotificationWhatsApp(order, "9666216153");

      expect(result).toEqual({ sent: true });
      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
      expect(url).toBe("https://graph.facebook.com/v20.0/1234567890/messages");
      expect((init.headers as Record<string, string>).Authorization).toBe(
        "Bearer token-123",
      );
      const body = JSON.parse(String(init.body));
      expect(body.messaging_product).toBe("whatsapp");
      expect(body.to).toBe("9666216153");
      expect(body.type).toBe("text");
      expect(body.text.body).toContain("Order ID: #order-1");
      expect(body.text.body).toContain("Ashok kadimi");
      expect(body.text.body).toContain("2 x Bonda — ₹80");
      expect(body.text.body).toContain("Total: ₹130");
    });

    it("uses a template message when a template name is configured", async () => {
      process.env.WHATSAPP_TEMPLATE_NAME = "order_notification";
      process.env.WHATSAPP_TEMPLATE_LANG = "en";
      const fetchMock = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        text: async () => "",
      });
      global.fetch = fetchMock as unknown as typeof fetch;

      const { sendOrderNotificationWhatsApp } = loadModule();
      await sendOrderNotificationWhatsApp(order, "+91 96662 16153");

      const body = JSON.parse(String(fetchMock.mock.calls[0][1].body));
      expect(body.to).toBe("919666216153");
      expect(body.type).toBe("template");
      expect(body.template.name).toBe("order_notification");
      expect(body.template.language.code).toBe("en");
      expect(
        body.template.components[0].parameters.map(
          (p: { text: string }) => p.text,
        ),
      ).toEqual(["order-1", "Ashok kadimi", "UPI", "₹130", "TX999"]);
    });

    it("reports not configured when Cloud API env is missing", async () => {
      delete process.env.WHATSAPP_ACCESS_TOKEN;
      delete process.env.WHATSAPP_PHONE_NUMBER_ID;
      const fetchMock = jest.fn();
      global.fetch = fetchMock as unknown as typeof fetch;

      const { sendOrderNotificationWhatsApp } = loadModule();
      const result = await sendOrderNotificationWhatsApp(order, "9666216153");

      expect(result.sent).toBe(false);
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it("does not throw when the WhatsApp API returns an error", async () => {
      const consoleError = jest
        .spyOn(console, "error")
        .mockImplementation(() => {});
      const fetchMock = jest.fn().mockResolvedValue({
        ok: false,
        status: 400,
        text: async () => "bad request",
      });
      global.fetch = fetchMock as unknown as typeof fetch;

      const { sendOrderNotificationWhatsApp } = loadModule();
      const result = await sendOrderNotificationWhatsApp(order, "9666216153");

      expect(result.sent).toBe(false);
      consoleError.mockRestore();
    });
  });

  describe("notifyOrderChannels", () => {
    it("tries both channels and returns their outcomes", async () => {
      const fetchMock = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        text: async () => "",
      });
      global.fetch = fetchMock as unknown as typeof fetch;
      const { notifyOrderChannels } = loadModule();

      const result = await notifyOrderChannels(order, {
        emailRecipients: ["owner@example.com"],
        whatsAppRecipient: "9666216153",
      });

      expect(result.email.sent).toBe(true);
      expect(result.whatsapp.sent).toBe(true);
      expect(mockSendMail).toHaveBeenCalledTimes(1);
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
  });
});
