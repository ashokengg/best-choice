const mockSendMail = jest.fn();
const mockCreateTransport = jest.fn((config: unknown) => ({
  sendMail: mockSendMail,
}));
const createHashMock = jest.fn();

jest.mock("nodemailer", () => ({
  __esModule: true,
  default: {
    createTransport: (config: unknown) => mockCreateTransport(config),
  },
}));

import {
  sendPasswordResetEmail,
  validatePasswordResetEmailConfig,
} from "./passwordResetEmail";

const baseEnv = {
  SMTP_HOST: "smtp.example.com",
  SMTP_PORT: "587",
  SMTP_USER: "user@example.com",
  SMTP_PASSWORD: "secret",
  SMTP_FROM: "noreply@example.com",
  APP_URL: "https://shop.example.com/some/path",
};

describe("lib/passwordResetEmail", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    mockCreateTransport.mockClear();
    mockSendMail.mockReset();
    Object.assign(process.env, baseEnv);
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  describe("validatePasswordResetEmailConfig", () => {
    it("accepts a complete configuration", () => {
      expect(() => validatePasswordResetEmailConfig()).not.toThrow();
    });

    it.each(Object.keys(baseEnv))("throws when %s is missing", (key) => {
      delete (process.env as Record<string, string | undefined>)[key];
      expect(() => validatePasswordResetEmailConfig()).toThrow(
        "Password reset email is not configured",
      );
    });

    it.each(["0", "65536", "abc", "12.5"])(
      "throws for invalid port %s",
      (port) => {
        process.env.SMTP_PORT = port;
        expect(() => validatePasswordResetEmailConfig()).toThrow(
          "Password reset email is not configured",
        );
      },
    );

    it.each(["not a url", "ftp://shop.example.com"])(
      "throws for invalid APP_URL %s",
      (url) => {
        process.env.APP_URL = url;
        expect(() => validatePasswordResetEmailConfig()).toThrow(
          "APP_URL must be an absolute HTTP or HTTPS URL",
        );
      },
    );
  });

  describe("sendPasswordResetEmail", () => {
    it("sends the reset email with a token link", async () => {
      await sendPasswordResetEmail("customer@example.com", "token-123");

      expect(mockCreateTransport).toHaveBeenCalledWith({
        host: "smtp.example.com",
        port: 587,
        secure: false,
        auth: { user: "user@example.com", pass: "secret" },
      });
      expect(mockSendMail).toHaveBeenCalledTimes(1);
      const message = mockSendMail.mock.calls[0][0] as Record<string, string>;
      expect(message.to).toBe("customer@example.com");
      expect(message.from).toBe("noreply@example.com");
      expect(message.subject).toContain("Reset");
      expect(message.text).toContain(
        "https://shop.example.com/forgot-password?token=token-123",
      );
      expect(message.html).toContain(
        "https://shop.example.com/forgot-password?token=token-123",
      );
    });

    it("uses secure transport on port 465", async () => {
      process.env.SMTP_PORT = "465";
      await sendPasswordResetEmail("a@b.com", "t");
      expect(mockCreateTransport).toHaveBeenCalledWith(
        expect.objectContaining({ secure: true, port: 465 }),
      );
    });

    it("propagates send failures", async () => {
      mockSendMail.mockRejectedValue(new Error("smtp down"));
      await expect(sendPasswordResetEmail("a@b.com", "t")).rejects.toThrow(
        "smtp down",
      );
    });
  });

  // Reference mocked helper so TS doesn't complain about unused variable.
  it("exposes a createHash mock placeholder", () => {
    expect(typeof createHashMock).toBe("function");
  });
});
