import mongoose from "mongoose";
import { DEFAULT_SPECIAL_ITEMS } from "@/app/config/specialItems";

describe("models/SpecialItems", () => {
  beforeAll(() => {
    mongoose.deleteModel(/SpecialItems/);
  });

  it("registers the SpecialItems schema", () => {
    const SpecialItems = require("./SpecialItems").default;
    const schema = SpecialItems.schema;

    expect(schema.path("key").options.required).toBe(true);
    expect(schema.path("key").options.unique).toBe(true);
    expect(schema.path("items").instance).toBe("Array");
  });

  it("defaults items to the default special items", () => {
    const SpecialItems = require("./SpecialItems").default;
    const doc = new SpecialItems({ key: "header" });
    expect(doc.items).toEqual(DEFAULT_SPECIAL_ITEMS);
  });

  it("accepts custom items", async () => {
    const SpecialItems = require("./SpecialItems").default;
    const doc = new SpecialItems({ key: "header", items: ["dosa"] });
    expect(doc.items).toEqual(["dosa"]);
    await expect(doc.validate()).resolves.toBeUndefined();
  });
});
