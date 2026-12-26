jest.mock("@/lib/auth", () => ({ getAuthenticatedUser: jest.fn() }));
jest.mock("@/lib/mongodb", () => ({
  connectToDatabase: jest.fn(async () => ({})),
}));
jest.mock("@/models/FestivalSettings", () => ({
  __esModule: true,
  default: { findOne: jest.fn(), updateOne: jest.fn() },
}));

import { getAuthenticatedUser } from "@/lib/auth";
import FestivalSettings from "@/models/FestivalSettings";
import { TEXT } from "@/app/constants";
import { GET, PATCH } from "./route";

const getAuthUser = getAuthenticatedUser as jest.Mock;
const findOne = FestivalSettings.findOne as jest.Mock;
const updateOne = FestivalSettings.updateOne as jest.Mock;

function request(body: unknown) {
  return new Request("http://localhost/api/festival-animation", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("/api/festival-animation", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getAuthUser.mockResolvedValue({ role: "shopkeeper" });
    findOne.mockReturnValue({
      select: jest.fn(async () => ({ makarSankrantiAnimationEnabled: true })),
    });
    updateOne.mockResolvedValue({});
  });

  describe("GET", () => {
    it("returns enabled true when the setting is on", async () => {
      const response = await GET();
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ enabled: true });
      expect(findOne).toHaveBeenCalledWith({ key: "festival" });
    });

    it("returns enabled false when no document exists", async () => {
      findOne.mockReturnValue({ select: jest.fn(async () => null) });
      const response = await GET();
      expect(await response.json()).toEqual({ enabled: false });
    });

    it("returns 500 when loading fails", async () => {
      const consoleError = jest
        .spyOn(console, "error")
        .mockImplementation(() => {});
      findOne.mockImplementation(() => {
        throw new Error("db down");
      });
      const response = await GET();
      expect(response.status).toBe(500);
      expect((await response.json()).error).toBe(
        TEXT.api.festivalAnimation.loadFailed,
      );
      consoleError.mockRestore();
    });
  });

  describe("PATCH", () => {
    it("returns 401 for anonymous requests", async () => {
      getAuthUser.mockResolvedValue(null);
      const response = await PATCH(request({ enabled: true }));
      expect(response.status).toBe(401);
    });

    it("returns 403 for non-shopkeepers", async () => {
      getAuthUser.mockResolvedValue({ role: "customer" });
      const response = await PATCH(request({ enabled: true }));
      expect(response.status).toBe(403);
    });

    it("returns 400 for invalid JSON", async () => {
      const response = await PATCH(request("{bad"));
      expect(response.status).toBe(400);
      expect((await response.json()).error).toBe(TEXT.api.requestJson);
    });

    it.each([null, [], {}, { enabled: "yes" }, { enabled: 1 }])(
      "returns 400 for invalid setting %p",
      async (body) => {
        const response = await PATCH(request(body));
        expect(response.status).toBe(400);
        expect((await response.json()).error).toBe(
          TEXT.api.festivalAnimation.invalidSetting,
        );
      },
    );

    it("updates the setting and returns the new value", async () => {
      const response = await PATCH(request({ enabled: true }));
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ enabled: true });
      expect(updateOne).toHaveBeenCalledWith(
        { key: "festival" },
        { $set: { makarSankrantiAnimationEnabled: true } },
        { upsert: true },
      );
    });

    it("returns 500 when the update fails", async () => {
      const consoleError = jest
        .spyOn(console, "error")
        .mockImplementation(() => {});
      updateOne.mockRejectedValue(new Error("db down"));
      const response = await PATCH(request({ enabled: false }));
      expect(response.status).toBe(500);
      expect((await response.json()).error).toBe(
        TEXT.api.festivalAnimation.updateFailed,
      );
      consoleError.mockRestore();
    });
  });
});
