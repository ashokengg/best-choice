const mockConnect = jest.fn();

jest.mock("mongoose", () => ({
  __esModule: true,
  default: { connect: (...args: unknown[]) => mockConnect(...args) },
}));

function loadMongodb() {
  let mod: typeof import("./mongodb") | undefined;
  jest.isolateModules(() => {
    mod = require("./mongodb");
  });
  return mod!;
}

describe("lib/mongodb", () => {
  const originalUri = process.env.MONGODB_URI;

  beforeEach(() => {
    mockConnect.mockReset();
    const g = globalThis as unknown as { mongooseCache?: unknown };
    delete g.mongooseCache;
  });

  afterAll(() => {
    process.env.MONGODB_URI = originalUri;
  });

  it("throws when MONGODB_URI is not configured", async () => {
    delete process.env.MONGODB_URI;
    const { connectToDatabase } = loadMongodb();
    await expect(connectToDatabase()).rejects.toThrow(
      "MONGODB_URI is not configured",
    );
    expect(mockConnect).not.toHaveBeenCalled();
  });

  it("connects once and caches the connection", async () => {
    process.env.MONGODB_URI = "mongodb://localhost:27017/test";
    const fakeConnection = { id: 1 };
    mockConnect.mockResolvedValue(fakeConnection);
    const { connectToDatabase } = loadMongodb();

    const first = await connectToDatabase();
    const second = await connectToDatabase();
    expect(first).toBe(fakeConnection);
    expect(second).toBe(fakeConnection);
    expect(mockConnect).toHaveBeenCalledTimes(1);
    expect(mockConnect).toHaveBeenCalledWith("mongodb://localhost:27017/test");
  });

  it("reuses an existing cached connection", async () => {
    process.env.MONGODB_URI = "mongodb://localhost:27017/test";
    const fakeConnection = { id: 2 };
    (globalThis as unknown as { mongooseCache: unknown }).mongooseCache = {
      connection: fakeConnection,
      promise: null,
    };
    const { connectToDatabase } = loadMongodb();

    await expect(connectToDatabase()).resolves.toBe(fakeConnection);
    expect(mockConnect).not.toHaveBeenCalled();
  });

  it("clears the cached promise and re-throws on connection failure", async () => {
    process.env.MONGODB_URI = "mongodb://localhost:27017/test";
    mockConnect.mockRejectedValueOnce(new Error("connection refused"));
    const { connectToDatabase } = loadMongodb();

    await expect(connectToDatabase()).rejects.toThrow("connection refused");
    const cache = (
      globalThis as unknown as { mongooseCache: { promise: unknown } }
    ).mongooseCache;
    expect(cache.promise).toBeNull();
  });
});
