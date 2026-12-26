jest.mock("bcryptjs", () => ({ compare: jest.fn() }));
jest.mock("@/lib/mongodb", () => ({
  connectToDatabase: jest.fn(async () => ({})),
}));
jest.mock("@/lib/auth", () => ({
  createUserSession: jest.fn(async () => undefined),
}));
jest.mock("@/models/User", () => ({
  __esModule: true,
  default: { findOne: jest.fn() },
}));

import { compare } from "bcryptjs";
import { createUserSession } from "@/lib/auth";
import User from "@/models/User";
import { TEXT } from "@/app/constants";
import { POST } from "./route";

const userFindOne = User.findOne as jest.Mock;

function request(body: unknown) {
  return new Request("http://localhost/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

function queryResult(user: unknown) {
  return { select: jest.fn(async () => user) };
}

const user = {
  id: "user-1",
  name: "Ada Lovelace",
  email: "ada@example.com",
  phone: "9876543210",
  passwordHash: "hashed",
};

describe("POST /api/auth/login", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    userFindOne.mockReturnValue(queryResult(user));
    (compare as jest.Mock).mockResolvedValue(true);
  });

  it("returns 400 for invalid JSON", async () => {
    const response = await POST(request("{bad"));
    expect(response.status).toBe(400);
    expect((await response.json()).error).toBe(TEXT.api.requestJson);
  });

  it.each([null, []])(
    "returns 400 for non-object body %p",
    async (body) => {
      const response = await POST(request(body));
      expect(response.status).toBe(400);
      expect((await response.json()).error).toBe(TEXT.api.login.invalidDetails);
    },
  );

  it("requires credentials", async () => {
    const response = await POST(request({ identifier: "  ", password: "x" }));
    expect(response.status).toBe(400);
    expect((await response.json()).error).toBe(
      TEXT.api.login.credentialsRequired,
    );

    const response2 = await POST(
      request({ identifier: "a@b.com", password: "" }),
    );
    expect(response2.status).toBe(400);
    expect((await response2.json()).error).toBe(
      TEXT.api.login.credentialsRequired,
    );
  });

  it("normalizes email identifiers and signs in", async () => {
    const response = await POST(
      request({ identifier: "  ADA@Example.com ", password: "pw" }),
    );
    expect(response.status).toBe(200);
    expect(userFindOne).toHaveBeenCalledWith({
      $or: [{ email: "ada@example.com" }, { phone: "ada@example.com" }],
    });
    expect(compare).toHaveBeenCalledWith("pw", "hashed");
    expect(createUserSession).toHaveBeenCalledWith("user-1");
    expect((await response.json()).user).toEqual({
      id: "user-1",
      name: "Ada Lovelace",
      email: "ada@example.com",
      phone: "9876543210",
    });
  });

  it("queries by phone for non-email identifiers", async () => {
    await POST(request({ identifier: "9876543210", password: "pw" }));
    expect(userFindOne).toHaveBeenCalledWith({
      $or: [{ email: "9876543210" }, { phone: "9876543210" }],
    });
  });

  it("returns 401 when the user is not found", async () => {
    userFindOne.mockReturnValue(queryResult(null));
    const response = await POST(
      request({ identifier: "ada@example.com", password: "pw" }),
    );
    expect(response.status).toBe(401);
    expect((await response.json()).error).toBe(
      TEXT.api.login.invalidCredentials,
    );
  });

  it("returns 401 when the password is wrong", async () => {
    (compare as jest.Mock).mockResolvedValue(false);
    const response = await POST(
      request({ identifier: "ada@example.com", password: "wrong" }),
    );
    expect(response.status).toBe(401);
    expect((await response.json()).error).toBe(
      TEXT.api.login.invalidCredentials,
    );
  });

  it("returns 500 on unexpected errors", async () => {
    const consoleError = jest
      .spyOn(console, "error")
      .mockImplementation(() => {});
    userFindOne.mockImplementation(() => {
      throw new Error("db down");
    });
    const response = await POST(
      request({ identifier: "ada@example.com", password: "pw" }),
    );
    expect(response.status).toBe(500);
    expect((await response.json()).error).toBe(TEXT.api.login.failed);
    consoleError.mockRestore();
  });
});
