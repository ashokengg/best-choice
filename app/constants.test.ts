import { ORDER_STATUSES, TEXT } from "./constants";

describe("app/constants", () => {
  it("exposes app metadata and money symbol", () => {
    expect(TEXT.app.name).toBe("TiffinNest");
    expect(TEXT.app.description).toContain("Lalitha Home Foods");
    expect(TEXT.money.symbol).toBe("₹");
  });

  it("builds parameterized copy strings", () => {
    expect(TEXT.header.favoritesAria(3)).toBe("Favourites, 3 saved");
    expect(TEXT.home.productInfo("Dosa")).toBe("More information about Dosa");
    expect(TEXT.quantity.maximumPerItem(100)).toBe("Maximum 100 per item.");
    expect(TEXT.cart.heading(2)).toBe("🛒 Ordering Number of Items (2)");
    expect(TEXT.cart.each(60)).toBe("₹60 each");
    expect(TEXT.cart.quantity(4)).toBe("Quantity: 4");
    expect(TEXT.checkout.orderId("abc")).toBe("Your order ID is #abc.");
    expect(TEXT.checkout.each(30)).toBe("₹30 each");
    expect(TEXT.floatingCheckout.viewCart(2)).toBe("🛒 View Cart (2 items)");
    expect(TEXT.floatingCheckout.total(120)).toBe("Total: ₹120");
    expect(TEXT.admin.page(1, 3, 60)).toBe("Page 1 of 3 · 60 accounts");
    expect(TEXT.search.results("dosa")).toBe("Results for “dosa”");
    expect(TEXT.search.noResults("x")).toBe("No menu items match “x”.");
    expect(TEXT.api.specialItems.invalidSelection(5)).toBe(
      "Select up to 5 different menu items.",
    );
    expect(TEXT.api.orders.unavailable("Dosa")).toBe(
      "Dosa is not currently available.",
    );
  });

  it("defines order statuses", () => {
    expect(ORDER_STATUSES.paymentPending).toBe(TEXT.checkout.paymentPending);
    expect(ORDER_STATUSES.paymentVerified).toBe("Payment Verified");
    expect(ORDER_STATUSES.paymentRejected).toBe("Payment Rejected");
    expect(ORDER_STATUSES.orderAccepted).toBe("Order Accepted");
    expect(ORDER_STATUSES.preparing).toBe("Preparing");
    expect(ORDER_STATUSES.ready).toBe("Ready");
    expect(ORDER_STATUSES.completed).toBe("Completed");
    expect(ORDER_STATUSES.rejected).toBe("Rejected");
  });
});
