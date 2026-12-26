jest.mock("@/lib/auth", () => ({ getAuthenticatedUser: jest.fn() }));
jest.mock("@/lib/mongodb", () => ({
  connectToDatabase: jest.fn(async () => ({})),
}));
jest.mock("@/lib/menuAvailability", () => ({ getMenuAvailability: jest.fn() }));
jest.mock("@/models/Availability", () => ({
  __esModule: true,
  default: { updateOne: jest.fn() },
}));

import { DEFAULT_AVAILABILITY } from "@/app/config/availability";
import { getAuthenticatedUser } from "@/lib/auth";
import { getMenuAvailability } from "@/lib/menuAvailability";
import Availability from "@/models/Availability";
import { TEXT } from "@/app/constants";
import { GET, PATCH } from "./route";

const getAuthUser = getAuthenticatedUser as jest.Mock;
const getMenu = getMenuAvailability as jest.Mock;
const availabilityUpdateOne = Availability.updateOne as jest.Mock;

function request(body: unknown) {
  return new Request("http://localhost/api/availability", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("/api/availability", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getAuthUser.mockResolvedValue({
      role: "shopkeeper",
      email: "shop@example.com",
    });
    getMenu.mockResolvedValue({ ...DEFAULT_AVAILABILITY });
    availabilityUpdateOne.mockResolvedValue({});
  });

  describe("GET", () => {
    it("returns the menu availability", async () => {
      const response = await GET();
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({
        availability: DEFAULT_AVAILABILITY,
      });
    });

    it("returns 500 when loading fails", async () => {
      const consoleError = jest
        .spyOn(console, "error")
        .mockImplementation(() => {});
      getMenu.mockRejectedValue(new Error("db down"));
      const response = await GET();
      expect(response.status).toBe(500);
      expect((await response.json()).error).toBe(
        TEXT.api.availability.loadFailed,
      );
      consoleError.mockRestore();
    });
  });

  describe("PATCH", () => {
    it("returns 401 for anonymous requests", async () => {
      getAuthUser.mockResolvedValue(null);
      const response = await PATCH(
        request({ slug: "dosa", isAvailable: true }),
      );
      expect(response.status).toBe(401);
      expect((await response.json()).error).toBe(
        TEXT.api.shopkeeperLoginRequired,
      );
    });

    it("returns 403 for non-shopkeeper accounts", async () => {
      getAuthUser.mockResolvedValue({ role: "customer" });
      const response = await PATCH(
        request({ slug: "dosa", isAvailable: true }),
      );
      expect(response.status).toBe(403);
      expect((await response.json()).error).toBe(TEXT.api.shopkeeperRequired);
    });

    it("allows the default admin account", async () => {
      getAuthUser.mockResolvedValue({
        role: "admin",
        email: "asokengg98@gmail.com",
      });
      const response = await PATCH(
        request({ slug: "dosa", isAvailable: true }),
      );
      expect(response.status).toBe(200);
    });

    it("returns 400 for invalid JSON", async () => {
      const response = await PATCH(request("{bad"));
      expect(response.status).toBe(400);
      expect((await response.json()).error).toBe(TEXT.api.requestJson);
    });

    it("returns 400 for non-object bodies", async () => {
      const response = await PATCH(request([]));
      expect(response.status).toBe(400);
      expect((await response.json()).error).toBe(
        TEXT.api.availability.invalidUpdate,
      );
    });

    it.each([
      { slug: "unknown", isAvailable: true },
      { slug: "dosa", isAvailable: "yes" },
      { slug: 42, isAvailable: true },
      { isAvailable: true },
    ])("returns 400 for invalid payload %p", async (body) => {
      const response = await PATCH(request(body));
      expect(response.status).toBe(400);
      expect((await response.json()).error).toBe(
        TEXT.api.availability.invalidItem,
      );
    });

    it("updates availability and returns the refreshed snapshot", async () => {
      const response = await PATCH(
        request({ slug: "dosa", isAvailable: true }),
      );
      expect(response.status).toBe(200);
      expect(availabilityUpdateOne).toHaveBeenCalledWith(
        { key: "menu" },
        { $set: { "items.dosa": true } },
      );
      expect(await response.json()).toEqual({
        availability: DEFAULT_AVAILABILITY,
      });
    });

    it("returns 500 when the update fails", async () => {
      const consoleError = jest
        .spyOn(console, "error")
        .mockImplementation(() => {});
      availabilityUpdateOne.mockRejectedValue(new Error("db down"));
      const response = await PATCH(
        request({ slug: "dosa", isAvailable: true }),
      );
      expect(response.status).toBe(500);
      expect((await response.json()).error).toBe(
        TEXT.api.availability.updateFailed,
      );
      consoleError.mockRestore();
    });
  });
});
