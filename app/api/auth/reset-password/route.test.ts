jest.mock("bcryptjs", () => ({
  hash: jest.fn(async (pw: string) => `hashed:${pw}`),
}));
jest.mock("@/lib/mongodb", () => ({
  connectToDatabase: jest.fn(async () => ({})),
}));
jest.mock("@/models/PasswordResetToken", () => ({
  __esModule: true,
  default: { findOneAndDelete: jest.fn(), deleteMany: jest.fn() },
}));
jest.mock("@/models/Session", () => ({
  __esModule: true,
  default: { deleteMany: jest.fn() },
}));
jest.mock("@/models/User", () => ({
  __esModule: true,
  default: { updateOne: jest.fn() },
}));

import { hash } from "bcryptjs";
import PasswordResetToken from "@/models/PasswordResetToken";
import Session from "@/models/Session";
import User from "@/models/User";
import { TEXT } from "@/app/constants";
import { hashSessionToken } from "@/lib/auth";
import { POST } from "./route";

const tokenFindOneAndDelete = PasswordResetToken.findOneAndDelete as jest.Mock;
const tokenDeleteMany = PasswordResetToken.deleteMany as jest.Mock;
const sessionDeleteMany = Session.deleteMany as jest.Mock;
const userUpdateOne = User.updateOne as jest.Mock;

const validToken = "a".repeat(64);

function request(body: unknown) {
  return new Request("http://localhost/api/auth/reset-password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("POST /api/auth/reset-password", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    tokenFindOneAndDelete.mockResolvedValue({ userId: "user-1" });
    userUpdateOne.mockResolvedValue({ matchedCount: 1 });
    sessionDeleteMany.mockResolvedValue({});
    tokenDeleteMany.mockResolvedValue({});
  });

  it("returns 400 for invalid JSON", async () => {
    const response = await POST(request("{bad"));
    expect(response.status).toBe(400);
    expect((await response.json()).error).toBe(TEXT.api.requestJson);
  });

  it.each([null, []])("returns 400 for non-object body %p", async (body) => {
    const response = await POST(request(body));
    expect(response.status).toBe(400);
    expect((await response.json()).error).toBe(
      TEXT.api.resetPassword.invalidRequest,
    );
  });

  it.each(["", "short", "g".repeat(64), "a".repeat(63), "A".repeat(64)])(
    "rejects invalid tokens %s",
    async (token) => {
      const response = await POST(request({ token, password: "Password1!" }));
      expect(response.status).toBe(400);
      expect((await response.json()).error).toBe(
        TEXT.api.resetPassword.invalidToken,
      );
    },
  );

  it("validates the new password", async () => {
    const response = await POST(
      request({ token: validToken, password: "weak" }),
    );
    expect(response.status).toBe(400);
    expect((await response.json()).error).toBe(
      TEXT.api.resetPassword.invalidPassword,
    );
  });

  it("returns 400 when the reset token is invalid or expired", async () => {
    tokenFindOneAndDelete.mockResolvedValue(null);
    const response = await POST(
      request({ token: validToken, password: "Password1!" }),
    );
    expect(response.status).toBe(400);
    expect((await response.json()).error).toBe(
      TEXT.api.resetPassword.invalidToken,
    );
    expect(tokenFindOneAndDelete).toHaveBeenCalledWith({
      tokenHash: hashSessionToken(validToken),
      expiresAt: { $gt: expect.any(Date) },
    });
  });

  it("returns 400 when the user no longer exists", async () => {
    userUpdateOne.mockResolvedValue({ matchedCount: 0 });
    const response = await POST(
      request({ token: validToken, password: "Password1!" }),
    );
    expect(response.status).toBe(400);
    expect((await response.json()).error).toBe(
      TEXT.api.resetPassword.invalidToken,
    );
  });

  it("updates the password, deletes sessions and reset tokens", async () => {
    const response = await POST(
      request({ token: validToken, password: "Password1!" }),
    );
    expect(response.status).toBe(200);
    expect((await response.json()).message).toBe(
      TEXT.auth.passwordResetComplete,
    );
    expect(hash).toHaveBeenCalledWith("Password1!", 12);
    expect(userUpdateOne).toHaveBeenCalledWith(
      { _id: "user-1" },
      { $set: { passwordHash: "hashed:Password1!" } },
    );
    expect(sessionDeleteMany).toHaveBeenCalledWith({ userId: "user-1" });
    expect(tokenDeleteMany).toHaveBeenCalledWith({ userId: "user-1" });
  });

  it("returns 500 on unexpected errors", async () => {
    const consoleError = jest
      .spyOn(console, "error")
      .mockImplementation(() => {});
    tokenFindOneAndDelete.mockRejectedValue(new Error("db down"));
    const response = await POST(
      request({ token: validToken, password: "Password1!" }),
    );
    expect(response.status).toBe(500);
    expect((await response.json()).error).toBe(TEXT.api.resetPassword.failed);
    consoleError.mockRestore();
  });
});
