jest.mock("@/lib/auth", () => ({ getAuthenticatedUser: jest.fn() }));
jest.mock("@/lib/mongodb", () => ({
  connectToDatabase: jest.fn(async () => ({})),
}));
jest.mock("@/lib/menuAvailability", () => ({ getMenuAvailability: jest.fn() }));
jest.mock("@/models/Order", () => ({
  __esModule: true,
  default: { find: jest.fn(), create: jest.fn() },
  ORDER_PAYMENT_METHODS: ["upi", "bank"],
}));
jest.mock("@/lib/orderNotifications", () => ({
  notifyOrderChannels: jest.fn(async () => ({
    email: { sent: true },
    whatsapp: { sent: true },
  })),
}));

import { getAuthenticatedUser } from "@/lib/auth";
import { getMenuAvailability } from "@/lib/menuAvailability";
import Order from "@/models/Order";
import { DEFAULT_AVAILABILITY } from "@/app/config/availability";
import {
  DELIVERY_FEE,
  ORDER_NOTIFICATION_EMAIL,
  ORDER_NOTIFICATION_WHATSAPP,
} from "@/app/config/shop";
import { notifyOrderChannels } from "@/lib/orderNotifications";
import { PRODUCTS_BY_SLUG } from "@/app/config/products";
import { TEXT } from "@/app/constants";
import { GET, POST } from "./route";

const getAuthUser = getAuthenticatedUser as jest.Mock;
const getMenu = getMenuAvailability as jest.Mock;
const orderFind = Order.find as jest.Mock;
const orderCreate = Order.create as jest.Mock;
const notifyChannels = notifyOrderChannels as jest.Mock;

function listQuery(orders: Array<Record<string, unknown>>) {
  return {
    select: jest.fn().mockReturnThis(),
    sort: jest.fn().mockReturnThis(),
    lean: jest.fn(async () => orders),
  };
}

function formRequest(fields: Record<string, string>, file?: File) {
  const form = new FormData();
  Object.entries(fields).forEach(([key, value]) => form.set(key, value));
  if (file) form.set("screenshot", file);
  return { formData: async () => form } as unknown as Request;
}

const pngFile = () =>
  new File([new Uint8Array([1, 2, 3])], "receipt.png", { type: "image/png" });

const validFields = {
  customerName: "Ada Lovelace",
  mobile: "9876543210",
  transactionId: "TX123",
  items: JSON.stringify([{ slug: "bonda", quantity: 2 }]),
};

describe("/api/orders", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getAuthUser.mockResolvedValue({ id: "user-1" });
    getMenu.mockResolvedValue({ ...DEFAULT_AVAILABILITY, bonda: true });
    orderCreate.mockResolvedValue({ _id: "order-1" });
    orderFind.mockReturnValue(listQuery([]));
  });

  describe("GET", () => {
    it("returns 401 when not signed in", async () => {
      getAuthUser.mockResolvedValue(null);
      const response = await GET();
      expect(response.status).toBe(401);
      expect((await response.json()).error).toBe(TEXT.api.loginRequired);
    });

    it("returns the order history mapped to response shape", async () => {
      orderFind.mockReturnValue(
        listQuery([
          {
            _id: "order-1",
            items: [{ slug: "bonda", title: "Bonda", price: 40, quantity: 2 }],
            total: 100,
            transactionId: "TX1",
            paymentStatus: "Payment Pending",
            orderStatus: "Payment Pending",
            createdAt: new Date("2024-01-01"),
          },
        ]),
      );
      const response = await GET();
      expect(response.status).toBe(200);
      const body = await response.json();
      expect(body.orders).toHaveLength(1);
      expect(body.orders[0]).toEqual({
        id: "order-1",
        items: [{ slug: "bonda", title: "Bonda", price: 40, quantity: 2 }],
        total: 100,
        transactionId: "TX1",
        paymentStatus: "Payment Pending",
        orderStatus: "Payment Pending",
        createdAt: expect.any(String),
      });
      expect(orderFind).toHaveBeenCalledWith({ userId: "user-1" });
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
      expect((await response.json()).error).toBe(TEXT.api.orders.loadFailed);
      consoleError.mockRestore();
    });
  });

  describe("POST", () => {
    it("returns 400 for invalid form data", async () => {
      const request = {
        formData: async () => {
          throw new Error("bad");
        },
      } as unknown as Request;
      const response = await POST(request);
      expect(response.status).toBe(400);
      expect((await response.json()).error).toBe(
        TEXT.api.orders.invalidSubmission,
      );
    });

    it("returns 401 when not signed in", async () => {
      getAuthUser.mockResolvedValue(null);
      const response = await POST(formRequest(validFields, pngFile()));
      expect(response.status).toBe(401);
      expect((await response.json()).error).toBe(
        TEXT.api.orders.loginBeforeOrder,
      );
    });

    it("returns 400 when items are not valid JSON", async () => {
      const response = await POST(
        formRequest({ ...validFields, items: "not-json" }, pngFile()),
      );
      expect(response.status).toBe(400);
      expect((await response.json()).error).toBe(TEXT.api.orders.invalidItems);
    });

    it.each([
      { customerName: "" },
      { customerName: "x".repeat(101) },
      { mobile: "12345" },
      { mobile: "9876543210abc" },
      { transactionId: "" },
      { transactionId: "x".repeat(101) },
    ])("returns 400 for invalid contact fields %p", async (patch) => {
      const response = await POST(
        formRequest({ ...validFields, ...patch }, pngFile()),
      );
      expect(response.status).toBe(400);
      expect((await response.json()).error).toBe(
        TEXT.api.orders.invalidContact,
      );
    });

    it("rejects a missing or invalid screenshot", async () => {
      const missing = await POST(formRequest(validFields));
      expect(missing.status).toBe(400);
      expect((await missing.json()).error).toBe(TEXT.api.orders.invalidContact);

      const wrongType = new File(["x"], "file.txt", { type: "text/plain" });
      const wrongResponse = await POST(formRequest(validFields, wrongType));
      expect(wrongResponse.status).toBe(400);

      const huge = new File([new Uint8Array(5 * 1024 * 1024 + 1)], "huge.png", {
        type: "image/png",
      });
      const hugeResponse = await POST(formRequest(validFields, huge));
      expect(hugeResponse.status).toBe(400);
      expect((await hugeResponse.json()).error).toBe(
        TEXT.api.orders.invalidContact,
      );
    });

    it.each<[unknown[]]>([
      [[]],
      [new Array(31).fill({ slug: "bonda", quantity: 1 })],
    ])("returns 400 when the item count is out of range", async (items) => {
        const response = await POST(
          formRequest(
            { ...validFields, items: JSON.stringify(items) },
            pngFile(),
          ),
        );
        expect(response.status).toBe(400);
        expect((await response.json()).error).toBe(
          TEXT.api.orders.emptyOrTooMany,
        );
      },
    );

    it("returns 400 for an invalid item entry", async () => {
      const response = await POST(
        formRequest(
          { ...validFields, items: JSON.stringify(["nope"]) },
          pngFile(),
        ),
      );
      expect(response.status).toBe(400);
      expect((await response.json()).error).toBe(TEXT.api.orders.invalidItem);
    });

    it.each([
      [{ slug: "unknown", quantity: 1 }],
      [{ slug: "bonda", quantity: 0 }],
      [{ slug: "bonda", quantity: 100 }],
      [{ slug: "bonda", quantity: 1.5 }],
      [{ slug: "bonda", quantity: "2" }],
    ])("returns 400 for invalid product quantity %p", async (item) => {
      const response = await POST(
        formRequest(
          { ...validFields, items: JSON.stringify([item]) },
          pngFile(),
        ),
      );
      expect(response.status).toBe(400);
      expect((await response.json()).error).toBe(
        TEXT.api.orders.invalidProductQuantity,
      );
    });

    it("returns 409 when an item is unavailable", async () => {
      getMenu.mockResolvedValue({ ...DEFAULT_AVAILABILITY, bonda: false });
      const response = await POST(formRequest(validFields, pngFile()));
      expect(response.status).toBe(409);
      expect((await response.json()).error).toBe(
        TEXT.api.orders.unavailable("Bonda"),
      );
    });

    it("creates the order with server-side prices and returns 201", async () => {
      const response = await POST(formRequest(validFields, pngFile()));
      expect(response.status).toBe(201);
      const body = await response.json();
      expect(body.orderId).toBe("order-1");
      const product = PRODUCTS_BY_SLUG.bonda;
      const expectedTotal = product.price * 2 + DELIVERY_FEE;
      expect(body.total).toBe(expectedTotal);
      expect(orderCreate).toHaveBeenCalledWith({
        userId: "user-1",
        customerName: "Ada Lovelace",
        mobile: "9876543210",
        items: [
          {
            slug: product.slug,
            title: product.title,
            price: product.price,
            img: product.img,
            quantity: 2,
          },
        ],
        total: expectedTotal,
        paymentMethod: "upi",
        transactionId: "TX123",
        screenshot: expect.any(Buffer),
        screenshotContentType: "image/png",
      });
    });

    it("emails and WhatsApps the order details to the shop owner", async () => {
      orderCreate.mockResolvedValue({
        _id: "order-1",
        createdAt: new Date("2026-12-27T10:00:00Z"),
      });
      const response = await POST(
        formRequest({ ...validFields, paymentMethod: "bank" }, pngFile()),
      );
      expect(response.status).toBe(201);
      const product = PRODUCTS_BY_SLUG.bonda;
      const expectedTotal = product.price * 2 + DELIVERY_FEE;

      expect(orderCreate).toHaveBeenCalledWith(
        expect.objectContaining({ paymentMethod: "bank" }),
      );
      expect(notifyChannels).toHaveBeenCalledTimes(1);
      expect(notifyChannels).toHaveBeenCalledWith(
        {
          orderId: "order-1",
          customerName: "Ada Lovelace",
          mobile: "9876543210",
          items: [
            {
              slug: product.slug,
              title: product.title,
              price: product.price,
              quantity: 2,
            },
          ],
          total: expectedTotal,
          paymentMethod: TEXT.checkout.bankPaymentMethod,
          transactionId: "TX123",
          createdAt: new Date("2026-12-27T10:00:00Z"),
        },
        {
          emailRecipients: [ORDER_NOTIFICATION_EMAIL],
          whatsAppRecipient: ORDER_NOTIFICATION_WHATSAPP,
        },
      );
    });

    it("still returns 201 when notification delivery fails", async () => {
      const consoleError = jest
        .spyOn(console, "error")
        .mockImplementation(() => {});
      notifyChannels.mockRejectedValueOnce(new Error("smtp down"));
      const response = await POST(formRequest(validFields, pngFile()));
      expect(response.status).toBe(201);
      consoleError.mockRestore();
    });

    it("returns 500 when creating the order fails", async () => {
      const consoleError = jest
        .spyOn(console, "error")
        .mockImplementation(() => {});
      orderCreate.mockRejectedValue(new Error("db down"));
      const response = await POST(formRequest(validFields, pngFile()));
      expect(response.status).toBe(500);
      expect((await response.json()).error).toBe(TEXT.api.orders.submitFailed);
      consoleError.mockRestore();
    });
  });
});
