jest.mock("@/lib/auth", () => ({ getAuthenticatedUser: jest.fn() }));
jest.mock("@/lib/mongodb", () => ({
  connectToDatabase: jest.fn(async () => ({})),
}));
jest.mock("@/models/User", () => ({
  __esModule: true,
  default: {
    countDocuments: jest.fn(),
    find: jest.fn(),
    findOneAndUpdate: jest.fn(),
  },
}));
jest.mock("@/models/Session", () => ({
  __esModule: true,
  default: { deleteMany: jest.fn() },
}));

import { getAuthenticatedUser } from "@/lib/auth";
import User from "@/models/User";
import Session from "@/models/Session";
import { TEXT } from "@/app/constants";
import { GET, PATCH } from "./route";

const getAuthUser = getAuthenticatedUser as jest.Mock;
const countDocuments = User.countDocuments as jest.Mock;
const userFind = User.find as jest.Mock;
const findOneAndUpdate = User.findOneAndUpdate as jest.Mock;
const sessionDeleteMany = Session.deleteMany as jest.Mock;

const adminId = "507f1f77bcf86cd799439012";
const admin = { id: adminId, role: "admin" };
const targetId = "507f1f77bcf86cd799439011";

function request(body: unknown) {
  return new Request("http://localhost/api/admin/users", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

function listQuery(users: Array<Record<string, unknown>>) {
  return {
    select: jest.fn().mockReturnThis(),
    sort: jest.fn().mockReturnThis(),
    skip: jest.fn().mockReturnThis(),
    limit: jest.fn().mockReturnThis(),
    lean: jest.fn(async () => users),
  };
}

describe("/api/admin/users", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getAuthUser.mockResolvedValue(admin);
    countDocuments.mockResolvedValue(1);
    userFind.mockReturnValue(
      listQuery([
        {
          _id: "user-1",
          name: "Ada",
          email: "ada@example.com",
          phone: "9876543210",
          role: "customer",
          createdAt: new Date("2024-01-01"),
        },
      ]),
    );
    findOneAndUpdate.mockReturnValue({
      select: jest.fn(async () => ({
        id: "user-1",
        _id: "user-1",
        name: "Ada",
        email: "ada@example.com",
        phone: "9876543210",
        role: "shopkeeper",
        createdAt: new Date("2024-01-01"),
      })),
    });
    sessionDeleteMany.mockResolvedValue({});
  });

  describe("GET", () => {
    it("returns 401 when not signed in", async () => {
      getAuthUser.mockResolvedValue(null);
      const response = await GET(
        new Request("http://localhost/api/admin/users"),
      );
      expect(response.status).toBe(401);
      expect((await response.json()).error).toBe(TEXT.api.loginRequired);
    });

    it("returns 403 for non-admin accounts", async () => {
      getAuthUser.mockResolvedValue({ id: "user-1", role: "shopkeeper" });
      const response = await GET(
        new Request("http://localhost/api/admin/users"),
      );
      expect(response.status).toBe(403);
      expect((await response.json()).error).toBe(TEXT.api.admin.required);
    });

    it("returns the paginated user list", async () => {
      const response = await GET(
        new Request("http://localhost/api/admin/users?page=1"),
      );
      expect(response.status).toBe(200);
      const body = await response.json();
      expect(body).toMatchObject({
        page: 1,
        pageSize: 25,
        total: 1,
        totalPages: 1,
      });
      expect(body.users[0]).toMatchObject({ id: "user-1", role: "customer" });
    });

    it("applies a case-insensitive search across name, email and phone", async () => {
      await GET(new Request("http://localhost/api/admin/users?q=ada%2B%2A"));
      expect(countDocuments).toHaveBeenCalledWith({
        $or: [
          { name: { $regex: "ada\\+\\*", $options: "i" } },
          { email: { $regex: "ada\\+\\*", $options: "i" } },
          { phone: { $regex: "ada\\+\\*", $options: "i" } },
        ],
      });
    });

    it.each(["page=0", "page=abc", "page=1.5", `q=${"x".repeat(101)}`])(
      "returns 400 for invalid query %s",
      async (query) => {
        const response = await GET(
          new Request(`http://localhost/api/admin/users?${query}`),
        );
        expect(response.status).toBe(400);
        expect((await response.json()).error).toBe(TEXT.api.admin.invalidQuery);
      },
    );

    it("clamps the page to the last page", async () => {
      countDocuments.mockResolvedValue(30);
      const response = await GET(
        new Request("http://localhost/api/admin/users?page=99"),
      );
      const body = await response.json();
      expect(body.page).toBe(2);
      expect(body.totalPages).toBe(2);
    });

    it("returns 500 when loading fails", async () => {
      const consoleError = jest
        .spyOn(console, "error")
        .mockImplementation(() => {});
      countDocuments.mockRejectedValue(new Error("db down"));
      const response = await GET(
        new Request("http://localhost/api/admin/users"),
      );
      expect(response.status).toBe(500);
      expect((await response.json()).error).toBe(TEXT.api.admin.loadFailed);
      consoleError.mockRestore();
    });
  });

  describe("PATCH", () => {
    it("returns 401 when not signed in", async () => {
      getAuthUser.mockResolvedValue(null);
      const response = await PATCH(request({}));
      expect(response.status).toBe(401);
    });

    it("returns 403 for non-admin accounts", async () => {
      getAuthUser.mockResolvedValue({ id: "user-1", role: "customer" });
      const response = await PATCH(request({}));
      expect(response.status).toBe(403);
    });

    it("returns 500 when access verification throws", async () => {
      const consoleError = jest
        .spyOn(console, "error")
        .mockImplementation(() => {});
      getAuthUser.mockRejectedValue(new Error("auth boom"));
      const response = await PATCH(request({}));
      expect(response.status).toBe(500);
      expect((await response.json()).error).toBe(TEXT.api.admin.verifyFailed);
      consoleError.mockRestore();
    });

    it("returns 400 for invalid JSON", async () => {
      const response = await PATCH(request("{bad"));
      expect(response.status).toBe(400);
      expect((await response.json()).error).toBe(TEXT.api.requestJson);
    });

    it.each([
      null,
      [],
      { userId: "bad", role: "shopkeeper" },
      { userId: targetId, role: "admin" },
      { userId: targetId, role: "superuser" },
    ])("returns 400 for invalid update %p", async (body) => {
      const response = await PATCH(request(body));
      expect(response.status).toBe(400);
      expect((await response.json()).error).toBe(TEXT.api.admin.invalidUpdate);
    });

    it("prevents changing the administrator own account", async () => {
      const response = await PATCH(
        request({ userId: adminId, role: "shopkeeper" }),
      );
      expect(response.status).toBe(400);
      expect((await response.json()).error).toBe(
        TEXT.api.admin.cannotChangeSelf,
      );
    });

    it("returns 404 when the user cannot be updated", async () => {
      findOneAndUpdate.mockReturnValue({ select: jest.fn(async () => null) });
      const response = await PATCH(
        request({ userId: targetId, role: "shopkeeper" }),
      );
      expect(response.status).toBe(404);
      expect((await response.json()).error).toBe(TEXT.api.admin.userNotFound);
    });

    it("updates the role and signs the user out of active sessions", async () => {
      const response = await PATCH(
        request({ userId: targetId, role: "shopkeeper" }),
      );
      expect(response.status).toBe(200);
      expect(findOneAndUpdate).toHaveBeenCalledWith(
        { _id: targetId, role: { $in: ["customer", "shopkeeper"] } },
        { $set: { role: "shopkeeper" } },
        { new: true, runValidators: true },
      );
      expect(sessionDeleteMany).toHaveBeenCalledWith({ userId: "user-1" });
      const body = await response.json();
      expect(body.user.role).toBe("shopkeeper");
      expect(body.message).toBe(TEXT.api.admin.accessUpdated);
    });

    it("returns 500 when saving fails", async () => {
      const consoleError = jest
        .spyOn(console, "error")
        .mockImplementation(() => {});
      findOneAndUpdate.mockImplementation(() => {
        throw new Error("db down");
      });
      const response = await PATCH(
        request({ userId: targetId, role: "shopkeeper" }),
      );
      expect(response.status).toBe(500);
      expect((await response.json()).error).toBe(TEXT.api.admin.updateFailed);
      consoleError.mockRestore();
    });
  });
});
