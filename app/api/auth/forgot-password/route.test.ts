jest.mock("@/lib/mongodb", () => ({
  connectToDatabase: jest.fn(async () => ({})),
}));
jest.mock("@/lib/passwordResetEmail", () => ({
  validatePasswordResetEmailConfig: jest.fn(),
  sendPasswordResetEmail: jest.fn(async () => undefined),
}));
jest.mock("@/models/User", () => ({
  __esModule: true,
  default: { findOne: jest.fn() },
}));
jest.mock("@/models/PasswordResetToken", () => ({
  __esModule: true,
  default: {
    findOne: jest.fn(),
    findOneAndUpdate: jest.fn(),
    deleteOne: jest.fn(),
  },
}));

import {
  sendPasswordResetEmail,
  validatePasswordResetEmailConfig,
} from "@/lib/passwordResetEmail";
import User from "@/models/User";
import PasswordResetToken from "@/models/PasswordResetToken";
import { TEXT } from "@/app/constants";
import { hashSessionToken } from "@/lib/auth";
import { POST } from "./route";

const userFindOne = User.findOne as jest.Mock;
const tokenFindOne = PasswordResetToken.findOne as jest.Mock;
const tokenFindOneAndUpdate = PasswordResetToken.findOneAndUpdate as jest.Mock;
const tokenDeleteOne = PasswordResetToken.deleteOne as jest.Mock;
const validateConfig = validatePasswordResetEmailConfig as jest.Mock;
const sendEmail = sendPasswordResetEmail as jest.Mock;

function request(body: unknown) {
  return new Request("http://localhost/api/auth/forgot-password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("POST /api/auth/forgot-password", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    validateConfig.mockImplementation(() => {});
    userFindOne.mockReturnValue({
      select: jest.fn(async () => ({
        _id: "user-1",
        email: "ada@example.com",
      })),
    });
    tokenFindOne.mockReturnValue({ select: jest.fn(async () => null) });
    tokenFindOneAndUpdate.mockResolvedValue({});
    tokenDeleteOne.mockResolvedValue({});
    sendEmail.mockResolvedValue(undefined);
  });

  it("returns 400 for invalid JSON", async () => {
    const response = await POST(request("{bad"));
    expect(response.status).toBe(400);
    expect((await response.json()).error).toBe(TEXT.api.requestJson);
  });

  it("returns 400 for non-object bodies", async () => {
    const response = await POST(request(null));
    expect(response.status).toBe(400);
    expect((await response.json()).error).toBe(
      TEXT.api.forgotPassword.invalidRequest,
    );
  });

  it("validates the email address", async () => {
    for (const email of ["", "not-an-email", "a@b", "a b@c.com"]) {
      const response = await POST(request({ email }));
      expect(response.status).toBe(400);
      expect((await response.json()).error).toBe(
        TEXT.api.forgotPassword.invalidEmail,
      );
    }
  });

  it("returns 503 when email configuration is incomplete", async () => {
    const consoleError = jest
      .spyOn(console, "error")
      .mockImplementation(() => {});
    validateConfig.mockImplementation(() => {
      throw new Error("not configured");
    });
    const response = await POST(request({ email: "ada@example.com" }));
    expect(response.status).toBe(503);
    expect((await response.json()).error).toBe(
      TEXT.api.forgotPassword.emailNotConfigured,
    );
    consoleError.mockRestore();
  });

  it("silently succeeds for unknown emails", async () => {
    userFindOne.mockReturnValue({ select: jest.fn(async () => null) });
    const response = await POST(request({ email: "nobody@example.com" }));
    expect(response.status).toBe(200);
    expect((await response.json()).message).toBe(
      TEXT.auth.resetEmailIfRegistered,
    );
    expect(tokenFindOneAndUpdate).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("creates a reset token and sends the email", async () => {
    const response = await POST(request({ email: "  ADA@Example.com " }));
    expect(response.status).toBe(200);
    expect(userFindOne).toHaveBeenCalledWith({ email: "ada@example.com" });
    expect(tokenFindOneAndUpdate).toHaveBeenCalledTimes(1);
    expect(sendEmail).toHaveBeenCalledTimes(1);

    const [email, token] = sendEmail.mock.calls[0];
    expect(email).toBe("ada@example.com");
    expect(token).toMatch(/^[a-f0-9]{64}$/);

    const updateSet = tokenFindOneAndUpdate.mock.calls[0][1].$set;
    expect(updateSet.tokenHash).toBe(hashSessionToken(token));
    expect(updateSet.expiresAt).toBeInstanceOf(Date);
  });

  it("skips sending when another reset was requested within the cooldown", async () => {
    tokenFindOne.mockReturnValue({
      select: jest.fn(async () => ({ requestedAt: new Date() })),
    });
    const response = await POST(request({ email: "ada@example.com" }));
    expect(response.status).toBe(200);
    expect(tokenFindOneAndUpdate).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("sends again once the cooldown has passed", async () => {
    tokenFindOne.mockReturnValue({
      select: jest.fn(async () => ({
        requestedAt: new Date(Date.now() - 5 * 60 * 1000),
      })),
    });
    await POST(request({ email: "ada@example.com" }));
    expect(sendEmail).toHaveBeenCalledTimes(1);
  });

  it("rolls back the token when sending the email fails", async () => {
    const consoleError = jest
      .spyOn(console, "error")
      .mockImplementation(() => {});
    sendEmail.mockRejectedValue(new Error("smtp down"));
    const response = await POST(request({ email: "ada@example.com" }));
    expect(response.status).toBe(503);
    expect((await response.json()).error).toBe(
      TEXT.api.forgotPassword.sendFailed,
    );
    expect(tokenDeleteOne).toHaveBeenCalledTimes(1);
    expect(tokenDeleteOne.mock.calls[0][0].userId).toBe("user-1");
    expect(tokenDeleteOne.mock.calls[0][0].tokenHash).toMatch(/^[a-f0-9]{64}$/);
    consoleError.mockRestore();
  });

  it("returns 503 on unexpected errors", async () => {
    const consoleError = jest
      .spyOn(console, "error")
      .mockImplementation(() => {});
    userFindOne.mockReturnValue({
      select: jest.fn(async () => {
        throw new Error("db down");
      }),
    });
    const response = await POST(request({ email: "ada@example.com" }));
    expect(response.status).toBe(503);
    consoleError.mockRestore();
  });
});
