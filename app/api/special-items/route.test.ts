jest.mock("@/lib/auth", () => ({ getAuthenticatedUser: jest.fn() }));
jest.mock("@/lib/mongodb", () => ({
  connectToDatabase: jest.fn(async () => ({})),
}));
jest.mock("@/models/SpecialItems", () => ({
  __esModule: true,
  default: { findOneAndUpdate: jest.fn(), updateOne: jest.fn() },
}));

import {
  DEFAULT_SPECIAL_ITEMS,
  MAX_SPECIAL_ITEMS,
} from "@/app/config/specialItems";
import { getAuthenticatedUser } from "@/lib/auth";
import SpecialItems from "@/models/SpecialItems";
import { TEXT } from "@/app/constants";
import { GET, PUT } from "./route";

const getAuthUser = getAuthenticatedUser as jest.Mock;
const findOneAndUpdate = SpecialItems.findOneAndUpdate as jest.Mock;
const updateOne = SpecialItems.updateOne as jest.Mock;

function request(body: unknown) {
  return new Request("http://localhost/api/special-items", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("/api/special-items", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getAuthUser.mockResolvedValue({ role: "shopkeeper" });
    findOneAndUpdate.mockResolvedValue({ items: DEFAULT_SPECIAL_ITEMS });
    updateOne.mockResolvedValue({});
  });

  describe("GET", () => {
    it("returns the stored special items", async () => {
      const response = await GET();
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ items: DEFAULT_SPECIAL_ITEMS });
    });

    it("filters out invalid, duplicate and excess slugs", async () => {
      findOneAndUpdate.mockResolvedValue({
        items: [
          "dosa",
          "dosa",
          "nope",
          123,
          "bonda",
          "bajji",
          "puri",
          "vada",
          "samosa",
          "idli",
          "upma",
        ],
      });
      const response = await GET();
      const body = await response.json();
      expect(body.items).toEqual(["dosa", "bonda", "bajji", "puri", "vada"]);
      expect(body.items.length).toBe(MAX_SPECIAL_ITEMS);
    });

    it("falls back to defaults when items is not an array", async () => {
      findOneAndUpdate.mockResolvedValue({ items: null });
      const response = await GET();
      expect((await response.json()).items).toEqual(DEFAULT_SPECIAL_ITEMS);
    });

    it("returns 500 when loading fails", async () => {
      const consoleError = jest
        .spyOn(console, "error")
        .mockImplementation(() => {});
      findOneAndUpdate.mockRejectedValue(new Error("db down"));
      const response = await GET();
      expect(response.status).toBe(500);
      expect((await response.json()).error).toBe(
        TEXT.api.specialItems.loadFailed,
      );
      consoleError.mockRestore();
    });
  });

  describe("PUT", () => {
    it("returns 401 for anonymous requests", async () => {
      getAuthUser.mockResolvedValue(null);
      const response = await PUT(request({ items: [] }));
      expect(response.status).toBe(401);
    });

    it("returns 403 for non-shopkeepers", async () => {
      getAuthUser.mockResolvedValue({ role: "customer" });
      const response = await PUT(request({ items: [] }));
      expect(response.status).toBe(403);
    });

    it("returns 400 for invalid JSON", async () => {
      const response = await PUT(request("{bad"));
      expect(response.status).toBe(400);
      expect((await response.json()).error).toBe(TEXT.api.requestJson);
    });

    it.each([null, [], {}, { items: "dosa" }])(
      "returns 400 for invalid list %p",
      async (body) => {
        const response = await PUT(request(body));
        expect(response.status).toBe(400);
        expect((await response.json()).error).toBe(
          TEXT.api.specialItems.invalidList,
        );
      },
    );

    it.each([
      { items: ["nope"] },
      { items: [42] },
      { items: ["dosa", "dosa"] },
      { items: ["dosa", "bonda", "bajji", "puri", "vada", "samosa"] },
    ])("returns 400 for invalid selection %p", async (body) => {
      const response = await PUT(request(body));
      expect(response.status).toBe(400);
      expect((await response.json()).error).toBe(
        TEXT.api.specialItems.invalidSelection(MAX_SPECIAL_ITEMS),
      );
    });

    it("saves valid special items and returns the refreshed list", async () => {
      findOneAndUpdate.mockResolvedValue({ items: ["dosa", "bonda"] });
      const response = await PUT(request({ items: ["dosa", "bonda"] }));
      expect(response.status).toBe(200);
      expect(updateOne).toHaveBeenCalledWith(
        { key: "header" },
        { $set: { items: ["dosa", "bonda"] } },
        { upsert: true },
      );
      expect(await response.json()).toEqual({ items: ["dosa", "bonda"] });
    });

    it("returns 500 when saving fails", async () => {
      const consoleError = jest
        .spyOn(console, "error")
        .mockImplementation(() => {});
      updateOne.mockRejectedValue(new Error("db down"));
      const response = await PUT(request({ items: ["dosa"] }));
      expect(response.status).toBe(500);
      expect((await response.json()).error).toBe(
        TEXT.api.specialItems.saveFailed,
      );
      consoleError.mockRestore();
    });
  });
});
