import React, { act } from "react";
import { mount } from "enzyme";
import ShopkeeperOrdersPage from "./page";
import { ORDER_STATUSES, TEXT } from "../../constants";
import { collectText, flush, findButton, mockFetch } from "../../../testUtils";

const order = {
  id: "order-1",
  customerName: "Ada Lovelace",
  mobile: "9876543210",
  items: [{ slug: "dosa", title: "Dosa", price: 60, quantity: 2 }],
  total: 140,
  transactionId: "TX123",
  paymentStatus: ORDER_STATUSES.paymentPending,
  orderStatus: ORDER_STATUSES.paymentPending,
  createdAt: "2024-01-01T10:00:00.000Z",
};

function render() {
  return mount(<ShopkeeperOrdersPage />);
}

describe("app/shopkeeper/orders page", () => {
  afterEach(() => jest.restoreAllMocks());

  it("renders order details and available actions", async () => {
    mockFetch({ "/api/shopkeeper/orders": { json: { orders: [order] } } });
    const wrapper = render();
    expect(collectText(wrapper)).toContain(TEXT.shopkeeperOrders.loading);
    await flush();
    wrapper.update();

    const text = collectText(wrapper);
    expect(text).toContain("#order-1");
    expect(text).toContain("Ada Lovelace");
    expect(text).toContain("2 × Dosa");
    expect(text).toContain(TEXT.money.symbol + 140);
    expect(text).toContain("TX123");
    expect(wrapper.find("a").map((a) => a.prop("href"))).toContain(
      "/api/shopkeeper/orders/order-1/screenshot",
    );
    expect(
      findButton(wrapper, TEXT.shopkeeperOrders.verifyPayment).prop("disabled"),
    ).toBe(false);
    expect(
      findButton(wrapper, TEXT.shopkeeperOrders.rejectPayment).prop("disabled"),
    ).toBe(false);
    expect(
      findButton(wrapper, TEXT.shopkeeperOrders.acceptOrder).prop("disabled"),
    ).toBe(true);
  });

  it("shows the login prompt on 401 and access denied on 403", async () => {
    mockFetch({
      "/api/shopkeeper/orders": { ok: false, status: 401, json: {} },
    });
    const wrapper = render();
    await flush();
    wrapper.update();
    expect(collectText(wrapper)).toContain(TEXT.shopkeeperOrders.loginPrompt);
    expect(wrapper.find("a").map((a) => a.prop("href"))).toContain(
      "/login?next=%2Fshopkeeper%2Forders",
    );

    mockFetch({
      "/api/shopkeeper/orders": { ok: false, status: 403, json: {} },
    });
    const wrapper2 = render();
    await flush();
    wrapper2.update();
    expect(collectText(wrapper2)).toContain(TEXT.shopkeeperOrders.noAccess);
  });

  it("shows the empty state", async () => {
    mockFetch({ "/api/shopkeeper/orders": { json: { orders: [] } } });
    const wrapper = render();
    await flush();
    wrapper.update();
    expect(collectText(wrapper)).toContain(TEXT.shopkeeperOrders.empty);
  });

  it("verifies a payment via PATCH and reloads orders", async () => {
    const fetchMock = mockFetch({
      "/api/shopkeeper/orders": { json: { orders: [order] } },
      "PATCH /api/shopkeeper/orders": { json: { success: true } },
    });
    const wrapper = render();
    await flush();
    wrapper.update();
    fetchMock.mockClear();

    await act(async () => {
      (
        findButton(wrapper, TEXT.shopkeeperOrders.verifyPayment).prop(
          "onClick",
        ) as () => void
      )();
    });
    await flush();
    wrapper.update();

    const patchCall = fetchMock.mock.calls.find(
      ([, init]) => init?.method === "PATCH",
    );
    expect(patchCall).toBeTruthy();
    expect(JSON.parse(String(patchCall![1]!.body))).toEqual({
      orderId: "order-1",
      paymentStatus: ORDER_STATUSES.paymentVerified,
    });
    expect(
      fetchMock.mock.calls.filter(
        ([, init]) => !init || init.method === undefined,
      ).length,
    ).toBeGreaterThan(0);
  });

  it("enables order progress actions once payment is verified", async () => {
    mockFetch({
      "/api/shopkeeper/orders": {
        json: {
          orders: [
            {
              ...order,
              paymentStatus: ORDER_STATUSES.paymentVerified,
              orderStatus: ORDER_STATUSES.orderAccepted,
            },
          ],
        },
      },
    });
    const wrapper = render();
    await flush();
    wrapper.update();
    expect(
      findButton(wrapper, TEXT.shopkeeperOrders.verifyPayment).prop("disabled"),
    ).toBe(true);
    expect(
      findButton(wrapper, TEXT.shopkeeperOrders.rejectPayment).prop("disabled"),
    ).toBe(true);
    expect(
      findButton(wrapper, TEXT.shopkeeperOrders.acceptOrder).prop("disabled"),
    ).toBe(true);
    expect(
      findButton(wrapper, TEXT.shopkeeperOrders.markPreparing).prop("disabled"),
    ).toBe(false);
    expect(
      findButton(wrapper, TEXT.shopkeeperOrders.markReady).prop("disabled"),
    ).toBe(true);
    expect(
      findButton(wrapper, TEXT.shopkeeperOrders.completeOrder).prop("disabled"),
    ).toBe(true);
  });

  it("shows an error when loading or updating fails", async () => {
    mockFetch({
      "/api/shopkeeper/orders": {
        ok: false,
        status: 500,
        json: { error: "Load failed" },
      },
    });
    const wrapper = render();
    await flush();
    wrapper.update();
    expect(collectText(wrapper.find('[role="alert"]'))).toBe("Load failed");

    mockFetch({
      "/api/shopkeeper/orders": { json: { orders: [order] } },
      "PATCH /api/shopkeeper/orders": {
        ok: false,
        status: 409,
        json: { error: "Bad transition" },
      },
    });
    const wrapper2 = render();
    await flush();
    wrapper2.update();
    await act(async () => {
      (
        findButton(wrapper2, TEXT.shopkeeperOrders.verifyPayment).prop(
          "onClick",
        ) as () => void
      )();
    });
    await flush();
    wrapper2.update();
    expect(collectText(wrapper2.find('[role="alert"]'))).toContain(
      "Bad transition",
    );
  });
});
