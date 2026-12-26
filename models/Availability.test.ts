import mongoose from "mongoose";
import { DEFAULT_AVAILABILITY } from "@/app/config/availability";

describe("models/Availability", () => {
  beforeAll(() => {
    mongoose.deleteModel(/Availability/);
  });

  it("registers the Availability schema with a key and map of booleans", () => {
    const Availability = require("./Availability").default;
    const schema = Availability.schema;

    expect(schema.path("key").options.required).toBe(true);
    expect(schema.path("key").options.unique).toBe(true);
    expect(schema.path("items").instance).toBe("Map");
    expect(schema.path("items").options.of).toBeDefined();
  });

  it("defaults items to the default availability map", () => {
    const Availability = require("./Availability").default;
    const doc = new Availability({ key: "menu" });
    const items = doc.items as Map<string, boolean>;
    expect(items.get("dosa")).toBe(DEFAULT_AVAILABILITY.dosa);
    expect(items.get("bonda")).toBe(DEFAULT_AVAILABILITY.bonda);
  });

  it("validates a document with a key", async () => {
    const Availability = require("./Availability").default;
    const doc = new Availability({ key: "menu" });
    await expect(doc.validate()).resolves.toBeUndefined();
  });
});
