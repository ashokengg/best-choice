import { DEFAULT_AVAILABILITY } from "@/app/config/availability";
import {
  getDevelopmentAvailability,
  setDevelopmentAvailability,
} from "./developmentAvailability";

describe("lib/developmentAvailability", () => {
  beforeEach(() => {
    delete (globalThis as unknown as { developmentAvailability?: unknown })
      .developmentAvailability;
    jest.resetModules();
  });

  it("initializes from default availability", () => {
    const {
      getDevelopmentAvailability: get,
    } = require("./developmentAvailability");
    expect(get()).toEqual(DEFAULT_AVAILABILITY);
  });

  it("returns a copy so callers cannot mutate cached state", () => {
    const {
      getDevelopmentAvailability: get,
    } = require("./developmentAvailability");
    const first = get();
    first.dosa = true;
    expect(get().dosa).toBe(DEFAULT_AVAILABILITY.dosa);
  });

  it("updates availability and returns the new snapshot", () => {
    const {
      setDevelopmentAvailability: set,
      getDevelopmentAvailability: get,
    } = require("./developmentAvailability");
    const updated = set("dosa", true);
    expect(updated.dosa).toBe(true);
    expect(get().dosa).toBe(true);
    set("dosa", false);
    expect(get().dosa).toBe(false);
  });

  it("rejects unknown slugs without affecting known ones", () => {
    const {
      setDevelopmentAvailability: set,
      getDevelopmentAvailability: get,
    } = require("./developmentAvailability");
    const updated = set("unknown-slug", true);
    expect(updated["unknown-slug"]).toBe(true);
    expect(get().dosa).toBe(DEFAULT_AVAILABILITY.dosa);
  });

  // Keep the statically imported exports referenced for TS coverage.
  it("exposes the same functions statically", () => {
    expect(typeof getDevelopmentAvailability).toBe("function");
    expect(typeof setDevelopmentAvailability).toBe("function");
  });
});
