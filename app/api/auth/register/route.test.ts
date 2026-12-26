jest.mock("bcryptjs", () => ({
  hash: jest.fn(async (pw: string) => `hashed:${pw}`),
}));
jest.mock("@/lib/mongodb", () => ({
  connectToDatabase: jest.fn(async () => ({})),
}));
jest.mock("@/models/User", () => ({
  __esModule: true,
  default: { create: jest.fn() },
}));

import { hash } from "bcryptjs";
import { connectToDatabase } from "@/lib/mongodb";
import User from "@/models/User";
import { TEXT } from "@/app/constants";
import { POST } from "./route";

const userCreate = User.create as jest.Mock;

function jsonRequest(body: unknown) {
  return new Request("http://localhost/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function rawRequest(body: string) {
  return new Request("http://localhost/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
  });
}

const valid = {
  firstName: "Ada",
  lastName: "Lovelace",
  email: "Ada@Example.com",
  phone: "9876543210",
  password: "Password1!",
};

describe("POST /api/auth/register", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    userCreate.mockResolvedValue({
      id: "user-1",
      name: "Ada Lovelace",
      email: "ada@example.com",
      phone: "9876543210",
    });
  });

  it("returns 400 for invalid JSON", async () => {
    const response = await POST(rawRequest("{not json"));
    expect(response.status).toBe(400);
    expect((await response.json()).error).toBe(TEXT.api.requestJson);
  });

  it.each([null, [], "string", 42])(
    "returns 400 for non-object body %p",
    async (body) => {
      const response = await POST(jsonRequest(body));
      expect(response.status).toBe(400);
      expect((await response.json()).error).toBe(
        TEXT.api.register.invalidDetails,
      );
    },
  );

  it("validates names", async () => {
    for (const body of [
      { ...valid, firstName: "" },
      { ...valid, lastName: "   " },
      { ...valid, firstName: "x".repeat(51) },
      { ...valid, lastName: "x".repeat(51) },
    ]) {
      const response = await POST(jsonRequest(body));
      expect(response.status).toBe(400);
      expect((await response.json()).error).toBe(TEXT.api.register.name);
    }
  });

  it("validates email when provided", async () => {
    const response = await POST(
      jsonRequest({ ...valid, email: "not-an-email" }),
    );
    expect(response.status).toBe(400);
    expect((await response.json()).error).toBe(TEXT.api.register.email);
  });

  it("allows an empty email", async () => {
    const response = await POST(jsonRequest({ ...valid, email: "" }));
    expect(response.status).toBe(201);
  });

  it.each(["1234567890", "5876543210", "987654321", "98765432101", "abc"])(
    "validates the mobile number %s",
    async (phone) => {
      const response = await POST(jsonRequest({ ...valid, phone }));
      expect(response.status).toBe(400);
      expect((await response.json()).error).toBe(TEXT.api.register.mobile);
    },
  );

  it("validates the password strength rules", async () => {
    for (const password of [
      "Short1!",
      "password1!",
      "PASSWORD1!",
      "Password!!",
      "Password1",
    ]) {
      const response = await POST(jsonRequest({ ...valid, password }));
      expect(response.status).toBe(400);
      expect((await response.json()).error).toBe(TEXT.api.register.password);
    }
  });

  it("creates a user and returns 201", async () => {
    const response = await POST(jsonRequest(valid));
    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body.user).toEqual({
      id: "user-1",
      name: "Ada Lovelace",
      email: "ada@example.com",
      phone: "9876543210",
    });
    expect(connectToDatabase).toHaveBeenCalled();
    expect(hash).toHaveBeenCalledWith("Password1!", 12);
    expect(userCreate).toHaveBeenCalledWith({
      firstName: "Ada",
      lastName: "Lovelace",
      name: "Ada Lovelace",
      email: "ada@example.com",
      phone: "9876543210",
      passwordHash: "hashed:Password1!",
      role: undefined,
    });
  });

  it("assigns the admin role to the default admin email", async () => {
    await POST(jsonRequest({ ...valid, email: "asokengg98@gmail.com" }));
    expect(userCreate).toHaveBeenCalledWith(
      expect.objectContaining({ email: "asokengg98@gmail.com", role: "admin" }),
    );
  });

  it("returns 409 on duplicate key errors", async () => {
    userCreate.mockRejectedValue({ code: 11000 });
    const response = await POST(jsonRequest(valid));
    expect(response.status).toBe(409);
    expect((await response.json()).error).toBe(TEXT.api.register.duplicate);
  });

  it("returns 500 on unexpected errors", async () => {
    const consoleError = jest
      .spyOn(console, "error")
      .mockImplementation(() => {});
    userCreate.mockRejectedValue(new Error("boom"));
    const response = await POST(jsonRequest(valid));
    expect(response.status).toBe(500);
    expect((await response.json()).error).toBe(TEXT.api.register.failed);
    consoleError.mockRestore();
  });
});
