jest.mock("@/lib/auth", () => ({ getAuthenticatedUser: jest.fn() }));

import { getAuthenticatedUser } from "@/lib/auth";
import { TEXT } from "@/app/constants";
import { GET } from "./route";

const getAuthUser = getAuthenticatedUser as jest.Mock;

describe("GET /api/auth/me", () => {
  beforeEach(() => jest.clearAllMocks());

  it("returns 401 when not signed in", async () => {
    getAuthUser.mockResolvedValue(null);
    const response = await GET();
    expect(response.status).toBe(401);
    expect((await response.json()).error).toBe(TEXT.api.loginRequired);
  });

  it("returns the signed-in user", async () => {
    getAuthUser.mockResolvedValue({
      id: "user-1",
      name: "Ada Lovelace",
      email: "ada@example.com",
      phone: "9876543210",
      role: "customer",
    });
    const response = await GET();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      user: {
        id: "user-1",
        name: "Ada Lovelace",
        email: "ada@example.com",
        phone: "9876543210",
        role: "customer",
      },
    });
  });

  it("returns 500 when loading the account fails", async () => {
    const consoleError = jest
      .spyOn(console, "error")
      .mockImplementation(() => {});
    getAuthUser.mockRejectedValue(new Error("boom"));
    const response = await GET();
    expect(response.status).toBe(500);
    expect((await response.json()).error).toBe(
      TEXT.api.login.accountLoadFailed,
    );
    consoleError.mockRestore();
  });
});
