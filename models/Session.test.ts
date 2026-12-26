import mongoose from "mongoose";

describe("models/Session", () => {
  beforeAll(() => {
    mongoose.deleteModel(/Session/);
  });

  it("registers the Session schema with required fields and expiry", async () => {
    const Session = require("./Session").default;
    const schema = Session.schema;

    expect(schema.path("userId").options.required).toBe(true);
    expect(schema.path("userId").options.ref).toBe("User");
    expect(schema.path("userId").options.index).toBe(true);
    expect(schema.path("tokenHash").options.required).toBe(true);
    expect(schema.path("tokenHash").options.unique).toBe(true);
    expect(schema.path("expiresAt").options.required).toBe(true);
  });

  it("validates a complete session document", async () => {
    const Session = require("./Session").default;
    const doc = new Session({
      userId: new mongoose.Types.ObjectId(),
      tokenHash: "hash",
      expiresAt: new Date(Date.now() + 60000),
    });
    await expect(doc.validate()).resolves.toBeUndefined();
  });

  it("rejects a session with missing required fields", async () => {
    const Session = require("./Session").default;
    const doc = new Session({});
    const errors = doc.validateSync()?.errors;
    expect(errors?.userId).toBeDefined();
    expect(errors?.tokenHash).toBeDefined();
    expect(errors?.expiresAt).toBeDefined();
  });
});
