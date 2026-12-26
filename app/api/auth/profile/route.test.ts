jest.mock("@/lib/auth", () => ({ getAuthenticatedUser: jest.fn() }));
jest.mock("@/lib/mongodb", () => ({
  connectToDatabase: jest.fn(async () => ({})),
}));
jest.mock("@/models/User", () => ({
  __esModule: true,
  default: { findOne: jest.fn(), findByIdAndUpdate: jest.fn() },
}));

import { getAuthenticatedUser } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import User from "@/models/User";
import { PATCH } from "./route";

const getAuthUser = getAuthenticatedUser as jest.Mock;
const userFindOne = User.findOne as jest.Mock;
const userFindByIdAndUpdate = User.findByIdAndUpdate as jest.Mock;

function request(body: unknown) {
  return new Request("http://localhost/api/auth/profile", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

const valid = {
  firstName: "Ada",
  lastName: "Byron",
  email: "ada.byron@example.com",
  phone: "9876543210",
};

const existingUser = { _id: "user-1", id: "user-1" };

describe("PATCH /api/auth/profile", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getAuthUser.mockResolvedValue(existingUser);
    userFindOne.mockReturnValue({ select: jest.fn(async () => null) });
    userFindByIdAndUpdate.mockReturnValue({
      select: jest.fn(async () => ({
        firstName: "Ada",
        lastName: "Byron",
        name: "Ada Byron",
        email: "ada.byron@example.com",
        phone: "9876543210",
        role: "customer",
      })),
    });
  });

  it("returns 401 when not signed in", async () => {
    getAuthUser.mockResolvedValue(null);
    const response = await PATCH(request(valid));
    expect(response.status).toBe(401);
  });

  it("returns 400 for invalid JSON", async () => {
    const response = await PATCH(request("{bad"));
    expect(response.status).toBe(400);
    expect((await response.json()).error).toBe(
      "Request body must be valid JSON.",
    );
  });

  it.each([null, []])(
    "returns 400 for non-object body %p",
    async (body) => {
      const response = await PATCH(request(body));
      expect(response.status).toBe(400);
      expect((await response.json()).error).toBe("Invalid profile details.");
    },
  );

  it("validates required names", async () => {
    for (const patch of [
      { firstName: "" },
      { lastName: "   " },
      { firstName: "x".repeat(51) },
      { lastName: "x".repeat(51) },
    ]) {
      const response = await PATCH(request({ ...valid, ...patch }));
      expect(response.status).toBe(400);
      expect((await response.json()).error).toBe(
        "First name and last name are required.",
      );
    }
  });

  it("validates the mobile number", async () => {
    const response = await PATCH(request({ ...valid, phone: "1234567890" }));
    expect(response.status).toBe(400);
    expect((await response.json()).error).toBe(
      "Enter a valid 10-digit mobile number.",
    );
  });

  it("validates the email when provided", async () => {
    const response = await PATCH(request({ ...valid, email: "nope" }));
    expect(response.status).toBe(400);
    expect((await response.json()).error).toBe("Enter a valid email address.");
  });

  it("returns 409 when the mobile number belongs to another account", async () => {
    userFindOne.mockReturnValueOnce({
      select: jest.fn(async () => ({ _id: "other" })),
    });
    const response = await PATCH(request(valid));
    expect(response.status).toBe(409);
    expect((await response.json()).error).toBe(
      "This mobile number is already registered.",
    );
  });

  it("returns 409 when the email belongs to another account", async () => {
    userFindOne
      .mockReturnValueOnce({ select: jest.fn(async () => null) })
      .mockReturnValueOnce({ select: jest.fn(async () => ({ _id: "other" })) });
    const response = await PATCH(request(valid));
    expect(response.status).toBe(409);
    expect((await response.json()).error).toBe(
      "This email is already registered.",
    );
  });

  it("returns 404 when the account cannot be updated", async () => {
    userFindByIdAndUpdate.mockReturnValue({
      select: jest.fn(async () => null),
    });
    const response = await PATCH(request(valid));
    expect(response.status).toBe(404);
    expect((await response.json()).error).toBe("User account not found.");
  });

  it("updates the profile successfully", async () => {
    const response = await PATCH(request(valid));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      user: {
        firstName: "Ada",
        lastName: "Byron",
        name: "Ada Byron",
        email: "ada.byron@example.com",
        phone: "9876543210",
        role: "customer",
      },
    });
    expect(connectToDatabase).toHaveBeenCalled();
    expect(userFindByIdAndUpdate).toHaveBeenCalledWith(
      "user-1",
      {
        $set: {
          firstName: "Ada",
          lastName: "Byron",
          name: "Ada Byron",
          email: "ada.byron@example.com",
          phone: "9876543210",
        },
      },
      { new: true, runValidators: true },
    );
  });

  it("returns 500 on unexpected errors", async () => {
    const consoleError = jest
      .spyOn(console, "error")
      .mockImplementation(() => {});
    userFindOne.mockImplementation(() => {
      throw new Error("db down");
    });
    const response = await PATCH(request(valid));
    expect(response.status).toBe(500);
    expect((await response.json()).error).toBe("Could not update profile.");
    consoleError.mockRestore();
  });
});
