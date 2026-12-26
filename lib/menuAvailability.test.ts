jest.mock("@/models/Availability", () => ({
  __esModule: true,
  default: { findOneAndUpdate: jest.fn() },
}));

import Availability from "@/models/Availability";
import { DEFAULT_AVAILABILITY } from "@/app/config/availability";
import { getMenuAvailability } from "./menuAvailability";

const findOneAndUpdate = Availability.findOneAndUpdate as jest.Mock;

describe("lib/menuAvailability", () => {
  beforeEach(() => findOneAndUpdate.mockReset());

  it("upserts the default document and maps stored values over defaults", async () => {
    const stored = new Map<string, boolean>([
      ["dosa", true],
      ["bonda", false],
    ]);
    findOneAndUpdate.mockResolvedValue({ items: stored });

    const result = await getMenuAvailability();

    expect(findOneAndUpdate).toHaveBeenCalledWith(
      { key: "menu" },
      { $setOnInsert: { items: DEFAULT_AVAILABILITY } },
      { new: true, upsert: true, setDefaultsOnInsert: true },
    );
    expect(result.dosa).toBe(true);
    expect(result.bonda).toBe(false);
    // Slugs missing from the stored map fall back to defaults.
    expect(result.bajji).toBe(DEFAULT_AVAILABILITY.bajji);
    expect(Object.keys(result).sort()).toEqual(
      Object.keys(DEFAULT_AVAILABILITY).sort(),
    );
  });

  it("falls back to all defaults when stored items are missing entries", async () => {
    findOneAndUpdate.mockResolvedValue({ items: new Map() });
    const result = await getMenuAvailability();
    expect(result).toEqual(DEFAULT_AVAILABILITY);
  });
});
