import mongoose from "mongoose";

describe("models/FestivalSettings", () => {
  beforeAll(() => {
    mongoose.deleteModel(/FestivalSettings/);
  });

  it("registers the FestivalSettings schema", () => {
    const FestivalSettings = require("./FestivalSettings").default;
    const schema = FestivalSettings.schema;

    expect(schema.path("key").options.required).toBe(true);
    expect(schema.path("key").options.unique).toBe(true);
    expect(schema.path("makarSankrantiAnimationEnabled").options.default).toBe(
      false,
    );
  });

  it("defaults the animation flag to false and validates with a key", async () => {
    const FestivalSettings = require("./FestivalSettings").default;
    const doc = new FestivalSettings({ key: "festival" });
    expect(doc.makarSankrantiAnimationEnabled).toBe(false);
    await expect(doc.validate()).resolves.toBeUndefined();
  });
});
