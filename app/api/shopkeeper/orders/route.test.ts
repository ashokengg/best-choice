jest.mock("@/lib/auth", () => ({ getAuthenticatedUser: jest.fn() }));
jest.mock("@/lib/mongodb", () => ({
  connectToDatabase: jest.fn(async () => ({})),
}));
jest.mock("@/models/Order", () => ({
  __esModule: true,
  default: { find: jest.fn(), findById: jest.fn() },
}));

import { getAuthenticatedUser } from "@/lib/auth";
import Order from "@/models/Order";
import { ORDER_STATUSES, TEXT } from "@/app/constants";
import { GET, PATCH } from "./route";

const getAuthUser = getAuthenticatedUser as jest.Mock;
const orderFind = Order.find as jest.Mock;
const orderFindById = Order.findById as jest.Mock;

const validOrderId = "507f1f77bcf86cd799439011";

function request(body: unknown) {
  return new Request("http://localhost/api/shopkeeper/orders", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

function listQuery(orders: Array<Record<string, unknown>>) {
  return {
    select: jest.fn().mockReturnThis(),
    sort: jest.fn().mockReturnThis(),
    lean: jest.fn(async () => orders),
  };
}

function makeOrder(overrides: Record<string, unknown> = {}) {
  return {
    paymentStatus: ORDER_STATUSES.paymentPending,
    orderStatus: ORDER_STATUSES.paymentPending,
    save: jest.fn(async () => undefined),
    ...overrides,
  };
}

describe("/api/shopkeeper/orders", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getAuthUser.mockResolvedValue({ role: "shopkeeper" });
    orderFind.mockReturnValue(listQuery([]));
  });

  describe("GET", () => {
    it("returns 401 when not signed in", async () => {
      getAuthUser.mockResolvedValue(null);
      const response = await GET();
      expect(response.status).toBe(401);
      expect((await response.json()).error).toBe(TEXT.api.loginRequired);
    });

    it("returns 403 for non-shopkeeper accounts", async () => {
      getAuthUser.mockResolvedValue({ role: "customer" });
      const response = await GET();
      expect(response.status).toBe(403);
      expect((await response.json()).error).toBe(TEXT.api.shopkeeperRequired);
    });

    it("returns all orders with customer details", async () => {
      orderFind.mockReturnValue(
        listQuery([
          {
            _id: "order-1",
            customerName: "Ada",
            mobile: "9876543210",
            items: [],
            total: 100,
            paymentMethod: "UPI",
            transactionId: "TX1",
            paymentStatus: ORDER_STATUSES.paymentPending,
            orderStatus: ORDER_STATUSES.paymentPending,
            createdAt: new Date("2024-01-01"),
          },
        ]),
      );
      const response = await GET();
      expect(response.status).toBe(200);
      const body = await response.json();
      expect(body.orders[0]).toEqual(
        expect.objectContaining({
          id: "order-1",
          customerName: "Ada",
          mobile: "9876543210",
        }),
      );
    });

    it("returns 500 when loading fails", async () => {
      const consoleError = jest
        .spyOn(console, "error")
        .mockImplementation(() => {});
      orderFind.mockReturnValue({
        select: jest.fn().mockReturnThis(),
        sort: jest.fn().mockReturnThis(),
        lean: jest.fn(async () => {
          throw new Error("db down");
        }),
      });
      const response = await GET();
      expect(response.status).toBe(500);
      expect((await response.json()).error).toBe(
        TEXT.api.shopkeeperOrders.loadFailed,
      );
      consoleError.mockRestore();
    });
  });

  describe("PATCH", () => {
    it("returns 401 when not signed in", async () => {
      getAuthUser.mockResolvedValue(null);
      const response = await PATCH(request({}));
      expect(response.status).toBe(401);
    });

    it("returns 403 for non-shopkeeper accounts", async () => {
      getAuthUser.mockResolvedValue({ role: "customer" });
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
      expect((await response.json()).error).toBe(TEXT.api.orders.verifyAccess);
      consoleError.mockRestore();
    });

    it("returns 400 for invalid JSON", async () => {
      const response = await PATCH(request("{bad"));
      expect(response.status).toBe(400);
      expect((await response.json()).error).toBe(TEXT.api.requestJson);
    });

    it("returns 400 for non-object bodies", async () => {
      const response = await PATCH(request([]));
      expect(response.status).toBe(400);
      expect((await response.json()).error).toBe(TEXT.api.orders.invalidUpdate);
    });

    it("returns 400 for an invalid order id", async () => {
      const response = await PATCH(
        request({
          orderId: "abc",
          paymentStatus: ORDER_STATUSES.paymentVerified,
        }),
      );
      expect(response.status).toBe(400);
      expect((await response.json()).error).toBe(
        TEXT.api.orders.invalidOrderId,
      );
    });

    it("returns 400 for an invalid status", async () => {
      const badPayment = await PATCH(
        request({ orderId: validOrderId, paymentStatus: "nope" }),
      );
      expect(badPayment.status).toBe(400);
      const badOrder = await PATCH(
        request({ orderId: validOrderId, orderStatus: "nope" }),
      );
      expect(badOrder.status).toBe(400);
      expect((await badOrder.json()).error).toBe(TEXT.api.orders.invalidStatus);
    });

    it("returns 404 when the order does not exist", async () => {
      orderFindById.mockResolvedValue(null);
      const response = await PATCH(
        request({
          orderId: validOrderId,
          paymentStatus: ORDER_STATUSES.paymentVerified,
        }),
      );
      expect(response.status).toBe(404);
      expect((await response.json()).error).toBe(TEXT.api.orders.notFound);
    });

    it("verifies a pending payment", async () => {
      const order = makeOrder();
      orderFindById.mockResolvedValue(order);
      const response = await PATCH(
        request({
          orderId: validOrderId,
          paymentStatus: ORDER_STATUSES.paymentVerified,
        }),
      );
      expect(response.status).toBe(200);
      expect(order.paymentStatus).toBe(ORDER_STATUSES.paymentVerified);
      expect(order.save).toHaveBeenCalled();
    });

    it("rejecting a payment also rejects the order", async () => {
      const order = makeOrder();
      orderFindById.mockResolvedValue(order);
      const response = await PATCH(
        request({
          orderId: validOrderId,
          paymentStatus: ORDER_STATUSES.paymentRejected,
        }),
      );
      expect(response.status).toBe(200);
      expect(order.paymentStatus).toBe(ORDER_STATUSES.paymentRejected);
      expect(order.orderStatus).toBe(ORDER_STATUSES.rejected);
    });

    it("returns 409 when the payment was already reviewed", async () => {
      orderFindById.mockResolvedValue(
        makeOrder({ paymentStatus: ORDER_STATUSES.paymentVerified }),
      );
      const response = await PATCH(
        request({
          orderId: validOrderId,
          paymentStatus: ORDER_STATUSES.paymentRejected,
        }),
      );
      expect(response.status).toBe(409);
      expect((await response.json()).error).toBe(
        TEXT.api.orders.paymentReviewed,
      );
    });

    it("requires a verified payment before order status updates", async () => {
      orderFindById.mockResolvedValue(
        makeOrder({ paymentStatus: ORDER_STATUSES.paymentPending }),
      );
      const response = await PATCH(
        request({
          orderId: validOrderId,
          orderStatus: ORDER_STATUSES.orderAccepted,
        }),
      );
      expect(response.status).toBe(409);
      expect((await response.json()).error).toBe(TEXT.api.orders.verifyPayment);
    });

    it("allows the valid order status transition chain", async () => {
      const chain: Array<[string, string]> = [
        [ORDER_STATUSES.paymentPending, ORDER_STATUSES.orderAccepted],
        [ORDER_STATUSES.orderAccepted, ORDER_STATUSES.preparing],
        [ORDER_STATUSES.preparing, ORDER_STATUSES.ready],
        [ORDER_STATUSES.ready, ORDER_STATUSES.completed],
      ];
      for (const [current, next] of chain) {
        const order = makeOrder({
          paymentStatus: ORDER_STATUSES.paymentVerified,
          orderStatus: current,
        });
        orderFindById.mockResolvedValue(order);
        const response = await PATCH(
          request({ orderId: validOrderId, orderStatus: next }),
        );
        expect(response.status).toBe(200);
        expect(order.orderStatus).toBe(next);
      }
    });

    it("returns 409 for an invalid order status transition", async () => {
      orderFindById.mockResolvedValue(
        makeOrder({
          paymentStatus: ORDER_STATUSES.paymentVerified,
          orderStatus: ORDER_STATUSES.paymentPending,
        }),
      );
      const response = await PATCH(
        request({ orderId: validOrderId, orderStatus: ORDER_STATUSES.ready }),
      );
      expect(response.status).toBe(409);
      expect((await response.json()).error).toBe(
        TEXT.api.orders.invalidTransition,
      );
    });

    it("returns 500 when saving the order fails", async () => {
      const consoleError = jest
        .spyOn(console, "error")
        .mockImplementation(() => {});
      const order = makeOrder();
      order.save.mockRejectedValue(new Error("db down"));
      orderFindById.mockResolvedValue(order);
      const response = await PATCH(
        request({
          orderId: validOrderId,
          paymentStatus: ORDER_STATUSES.paymentVerified,
        }),
      );
      expect(response.status).toBe(500);
      expect((await response.json()).error).toBe(TEXT.api.orders.updateFailed);
      consoleError.mockRestore();
    });
  });
});
