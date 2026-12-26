const mockCookieStore = {
  value: undefined as string | undefined,
  set: jest.fn(),
  get: jest.fn(() =>
    mockCookieStore.value ? { value: mockCookieStore.value } : undefined,
  ),
  delete: jest.fn(),
};

jest.mock("next/headers", () => ({
  cookies: jest.fn(async () => mockCookieStore),
}));

jest.mock("@/lib/mongodb", () => ({
  connectToDatabase: jest.fn(async () => ({})),
}));

jest.mock("@/models/Session", () => ({
  __esModule: true,
  default: { create: jest.fn(), findOne: jest.fn() },
}));

jest.mock("@/models/User", () => ({
  __esModule: true,
  default: { findById: jest.fn(), updateOne: jest.fn() },
}));

import { connectToDatabase } from "@/lib/mongodb";
import Session from "@/models/Session";
import User from "@/models/User";
import {
  SESSION_COOKIE,
  createUserSession,
  getAuthenticatedUser,
  hashSessionToken,
} from "./auth";

const sessionCreate = Session.create as jest.Mock;
const sessionFindOne = Session.findOne as jest.Mock;
const userFindById = User.findById as jest.Mock;
const userUpdateOne = User.updateOne as jest.Mock;

function sessionQuery(result: unknown) {
  return { select: jest.fn(async () => result) };
}

describe("lib/auth", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCookieStore.value = undefined;
    (connectToDatabase as jest.Mock).mockResolvedValue({});
  });

  describe("hashSessionToken", () => {
    it("returns a deterministic sha256 hex digest", () => {
      const hash = hashSessionToken("token");
      expect(hash).toMatch(/^[a-f0-9]{64}$/);
      expect(hashSessionToken("token")).toBe(hash);
      expect(hashSessionToken("other")).not.toBe(hash);
    });
  });

  describe("createUserSession", () => {
    it("creates a session and sets the session cookie", async () => {
      await createUserSession("user-1");
      expect(sessionCreate).toHaveBeenCalledTimes(1);
      const created = sessionCreate.mock.calls[0][0];
      expect(created.userId).toBe("user-1");
      expect(created.tokenHash).toMatch(/^[a-f0-9]{64}$/);
      expect(created.expiresAt).toBeInstanceOf(Date);
      expect(mockCookieStore.set).toHaveBeenCalledTimes(1);
      const [name, token, options] = mockCookieStore.set.mock.calls[0];
      expect(name).toBe(SESSION_COOKIE);
      expect(typeof token).toBe("string");
      expect(hashSessionToken(token)).toBe(created.tokenHash);
      expect(options).toEqual(
        expect.objectContaining({
          httpOnly: true,
          sameSite: "lax",
          path: "/",
        }),
      );
    });
  });

  describe("getAuthenticatedUser", () => {
    it("returns null when there is no session cookie", async () => {
      mockCookieStore.value = undefined;
      await expect(getAuthenticatedUser()).resolves.toBeNull();
      expect(connectToDatabase).not.toHaveBeenCalled();
    });

    it("returns null when no matching session exists", async () => {
      mockCookieStore.value = "token";
      sessionFindOne.mockReturnValue(sessionQuery(null));
      await expect(getAuthenticatedUser()).resolves.toBeNull();
      expect(sessionFindOne).toHaveBeenCalledWith(
        expect.objectContaining({
          tokenHash: hashSessionToken("token"),
          expiresAt: expect.objectContaining({ $gt: expect.any(Date) }),
        }),
      );
    });

    it("returns the user for a valid session", async () => {
      mockCookieStore.value = "token";
      sessionFindOne.mockReturnValue(sessionQuery({ userId: "user-1" }));
      const user = {
        _id: "user-1",
        name: "Ada",
        email: "ada@example.com",
        phone: "9876543210",
        role: "customer",
      };
      userFindById.mockReturnValue({ select: jest.fn(async () => user) });

      const result = await getAuthenticatedUser();
      expect(result).toBe(user);
      expect(userFindById).toHaveBeenCalledWith("user-1");
    });

    it("promotes the default admin email to admin role", async () => {
      mockCookieStore.value = "token";
      sessionFindOne.mockReturnValue(sessionQuery({ userId: "user-1" }));
      const user = {
        _id: "user-1",
        name: "Admin",
        email: "asokengg98@gmail.com",
        phone: "9876543210",
        role: "customer",
      };
      userFindById.mockReturnValue({ select: jest.fn(async () => user) });

      const result = await getAuthenticatedUser();
      expect(result).toBe(user);
      expect(user.role).toBe("admin");
      expect(userUpdateOne).toHaveBeenCalledWith(
        { _id: "user-1" },
        { $set: { role: "admin" } },
      );
    });

    it("returns null when the session user no longer exists", async () => {
      mockCookieStore.value = "token";
      sessionFindOne.mockReturnValue(sessionQuery({ userId: "user-1" }));
      userFindById.mockReturnValue({ select: jest.fn(async () => null) });
      await expect(getAuthenticatedUser()).resolves.toBeNull();
    });
  });
});
