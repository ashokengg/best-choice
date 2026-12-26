const mockCookieStore = {
  token: undefined as string | undefined,
  get: jest.fn(() =>
    mockCookieStore.token ? { value: mockCookieStore.token } : undefined,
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
  default: { deleteOne: jest.fn() },
}));

import { connectToDatabase } from "@/lib/mongodb";
import Session from "@/models/Session";
import { TEXT } from "@/app/constants";
import { SESSION_COOKIE, hashSessionToken } from "@/lib/auth";
import { POST } from "./route";

const sessionDeleteOne = Session.deleteOne as jest.Mock;

describe("POST /api/auth/logout", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCookieStore.token = undefined;
    (connectToDatabase as jest.Mock).mockResolvedValue({});
  });

  it("deletes the cookie and session for a signed-in user", async () => {
    mockCookieStore.token = "token-1";
    const response = await POST();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ success: true });
    expect(mockCookieStore.delete).toHaveBeenCalledWith(SESSION_COOKIE);
    expect(sessionDeleteOne).toHaveBeenCalledWith({
      tokenHash: hashSessionToken("token-1"),
    });
  });

  it("still clears the cookie when there is no session token", async () => {
    const response = await POST();
    expect(response.status).toBe(200);
    expect(mockCookieStore.delete).toHaveBeenCalledWith(SESSION_COOKIE);
    expect(sessionDeleteOne).not.toHaveBeenCalled();
  });

  it("returns 500 when deleting the session fails", async () => {
    const consoleError = jest
      .spyOn(console, "error")
      .mockImplementation(() => {});
    mockCookieStore.token = "token-1";
    sessionDeleteOne.mockRejectedValue(new Error("db down"));
    const response = await POST();
    expect(response.status).toBe(500);
    expect((await response.json()).error).toBe(TEXT.api.login.logoutFailed);
    consoleError.mockRestore();
  });
});
