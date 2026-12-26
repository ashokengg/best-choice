jest.mock("@/lib/auth", () => ({ getAuthenticatedUser: jest.fn() }));
jest.mock("@/lib/mongodb", () => ({
  connectToDatabase: jest.fn(async () => ({})),
}));
jest.mock("@/models/Order", () => ({
  __esModule: true,
  default: { findById: jest.fn() },
}));

import { getAuthenticatedUser } from "@/lib/auth";
import Order from "@/models/Order";
import { TEXT } from "@/app/constants";
import { GET } from "./route";

const getAuthUser = getAuthenticatedUser as jest.Mock;
const orderFindById = Order.findById as jest.Mock;

const validId = "507f1f77bcf86cd799439011";

function call(id: string) {
  return GET(
    new Request("http://localhost/api/shopkeeper/orders/x/screenshot"),
    {
      params: Promise.resolve({ id }),
    },
  );
}

describe("GET /api/shopkeeper/orders/[id]/screenshot", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getAuthUser.mockResolvedValue({ role: "shopkeeper" });
    orderFindById.mockReturnValue({
      select: jest.fn(async () => ({
        screenshot: Buffer.from("image-bytes"),
        screenshotContentType: "image/png",
      })),
    });
  });

  it("returns 401 when not signed in", async () => {
    getAuthUser.mockResolvedValue(null);
    const response = await call(validId);
    expect(response.status).toBe(401);
    expect((await response.json()).error).toBe(TEXT.api.loginRequired);
  });

  it("returns 403 for non-shopkeeper accounts", async () => {
    getAuthUser.mockResolvedValue({ role: "customer" });
    const response = await call(validId);
    expect(response.status).toBe(403);
    expect((await response.json()).error).toBe(TEXT.api.shopkeeperRequired);
  });

  it("returns 400 for an invalid order id", async () => {
    const response = await call("not-an-id");
    expect(response.status).toBe(400);
    expect((await response.json()).error).toBe(TEXT.api.orders.invalidOrderId);
  });

  it("returns 404 when the order is missing", async () => {
    orderFindById.mockReturnValue({ select: jest.fn(async () => null) });
    const response = await call(validId);
    expect(response.status).toBe(404);
    expect((await response.json()).error).toBe(TEXT.api.orders.notFound);
  });

  it("streams the screenshot with safety headers", async () => {
    const response = await call(validId);
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("image/png");
    expect(response.headers.get("Content-Disposition")).toBe("inline");
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
  });

  it("returns 500 when loading fails", async () => {
    const consoleError = jest
      .spyOn(console, "error")
      .mockImplementation(() => {});
    orderFindById.mockImplementation(() => {
      throw new Error("db down");
    });
    const response = await call(validId);
    expect(response.status).toBe(500);
    expect((await response.json()).error).toBe(
      TEXT.api.orders.screenshotFailed,
    );
    consoleError.mockRestore();
  });
});
