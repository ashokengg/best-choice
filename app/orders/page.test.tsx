import React from "react";
import { mount } from "enzyme";
import OrderHistoryPage from "./page";
import { TEXT } from "../constants";
import { collectText, flush, mockFetch } from "../../testUtils";

const order = {
  id: "order-1",
  items: [{ slug: "dosa", title: "Dosa", price: 60, quantity: 2 }],
  total: 140,
  transactionId: "TX123",
  paymentStatus: "Payment Pending",
  orderStatus: "Payment Pending",
  createdAt: "2024-01-01T10:00:00.000Z",
};

describe("app/orders page", () => {
  afterEach(() => jest.restoreAllMocks());

  it("shows a loading state then renders orders", async () => {
    mockFetch({ "/api/orders": { json: { orders: [order] } } });
    const wrapper = mount(<OrderHistoryPage />);
    expect(collectText(wrapper)).toContain(TEXT.orders.loading);
    await flush();
    wrapper.update();

    const text = collectText(wrapper);
    expect(text).toContain(TEXT.orders.heading);
    expect(text).toContain("#order-1");
    expect(text).toContain("2 × Dosa");
    expect(text).toContain(TEXT.money.symbol + 120);
    expect(text).toContain(TEXT.money.symbol + 140);
    expect(text).toContain("TX123");
    expect(text).toContain("Payment Pending");
  });

  it("shows the empty state when there are no orders", async () => {
    mockFetch({ "/api/orders": { json: { orders: [] } } });
    const wrapper = mount(<OrderHistoryPage />);
    await flush();
    wrapper.update();
    expect(collectText(wrapper)).toContain(TEXT.orders.empty);
  });

  it("prompts to log in on 401", async () => {
    mockFetch({
      "/api/orders": { ok: false, status: 401, json: { error: "log in" } },
    });
    const wrapper = mount(<OrderHistoryPage />);
    await flush();
    wrapper.update();
    expect(wrapper.find("a").prop("href")).toBe("/login");
    expect(collectText(wrapper)).toContain(TEXT.orders.loginPrompt);
  });

  it("shows an error message when loading fails", async () => {
    mockFetch({
      "/api/orders": { ok: false, status: 500, json: { error: "Boom" } },
    });
    const wrapper = mount(<OrderHistoryPage />);
    await flush();
    wrapper.update();
    expect(collectText(wrapper.find('[role="alert"]'))).toBe("Boom");
  });
});
