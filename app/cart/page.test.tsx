import React, { act } from "react";
import { mount } from "enzyme";
import CartPage from "./page";
import { CartProvider, useCart } from "../context/CartContext";
import { TEXT } from "../constants";
import { collectText, findButton } from "../../testUtils";
import { resetRouter, router } from "../../__mocks__/nextNavigationMock";

type Cart = ReturnType<typeof useCart>;

function renderCart() {
  let api: Cart | null = null;
  function Probe() {
    api = useCart();
    return null;
  }
  const wrapper = mount(
    <CartProvider>
      <Probe />
      <CartPage />
    </CartProvider>,
  );
  return { wrapper, getApi: () => api! };
}

const dosa = {
  slug: "dosa",
  title: "Dosa",
  price: 60,
  img: "/images/dosa-photo.jpg",
};
const bonda = {
  slug: "bonda",
  title: "Bonda",
  price: 40,
  img: "/images/bonda-photo.jpg",
};

describe("app/cart page", () => {
  beforeEach(() => resetRouter());

  it("renders the empty state", () => {
    const { wrapper } = renderCart();
    expect(collectText(wrapper)).toContain(TEXT.cart.empty);
    expect(findButton(wrapper, TEXT.cart.backHome)).toHaveLength(1);
  });

  it("navigates home from the empty state", () => {
    const { wrapper } = renderCart();
    (findButton(wrapper, TEXT.cart.backHome).prop("onClick") as () => void)();
    expect(router.push).toHaveBeenCalledWith("/");
  });

  it("lists items, quantities, subtotal, delivery and total", () => {
    const { wrapper, getApi } = renderCart();
    act(() => {
      getApi().addToCart(dosa);
      getApi().addToCart(dosa);
      getApi().addToCart(bonda);
    });
    wrapper.update();

    const text = collectText(wrapper);
    expect(text).toContain(TEXT.cart.heading(3));
    expect(text).toContain("Dosa");
    expect(text).toContain(TEXT.cart.each(60));
    expect(text).toContain(TEXT.cart.quantity(2));
    expect(text).toContain(TEXT.money.symbol + 160); // 120 + 40
    expect(text).toContain(TEXT.money.symbol + 20);
    expect(text).toContain(TEXT.money.symbol + 180);
  });

  it("increases, decreases and removes items", () => {
    const { wrapper, getApi } = renderCart();
    act(() => {
      getApi().addToCart(dosa);
      getApi().addToCart(dosa);
    });
    wrapper.update();

    const decrease = wrapper
      .find("button")
      .filterWhere(
        (b) => b.prop("aria-label") === TEXT.quantity.decrease("Dosa"),
      );
    const increase = wrapper
      .find("button")
      .filterWhere((b) => b.prop("aria-label") === TEXT.cart.increase("Dosa"));
    expect(decrease).toHaveLength(1);
    expect(increase).toHaveLength(1);

    act(() => {
      (increase.prop("onClick") as () => void)();
    });
    expect(getApi().cartItems[0].quantity).toBe(3);

    act(() => {
      (
        wrapper
          .find("button")
          .filterWhere(
            (b) => b.prop("aria-label") === TEXT.quantity.decrease("Dosa"),
          )
          .prop("onClick") as () => void
      )();
    });
    expect(getApi().cartItems[0].quantity).toBe(2);
  });

  it("removes all items and navigates to checkout", () => {
    const { wrapper, getApi } = renderCart();
    act(() => {
      getApi().addToCart(dosa);
      getApi().addToCart(bonda);
    });
    wrapper.update();

    const removeAll = wrapper
      .find("button")
      .filterWhere((b) => collectText(b) === TEXT.cart.removeAll);
    expect(removeAll).toHaveLength(1);
    act(() => {
      (removeAll.prop("onClick") as () => void)();
    });
    expect(getApi().cartItems).toEqual([]);

    const { wrapper: wrapper2, getApi: getApi2 } = renderCart();
    act(() => {
      getApi2().addToCart(dosa);
    });
    wrapper2.update();
    const checkout = findButton(wrapper2, TEXT.cart.checkout);
    expect(checkout).toHaveLength(1);
    (checkout.prop("onClick") as () => void)();
    expect(router.push).toHaveBeenCalledWith("/checkout");
  });

  it("navigates to the menu from ADD MORE", () => {
    const { wrapper, getApi } = renderCart();
    act(() => {
      getApi().addToCart(dosa);
    });
    wrapper.update();
    const addMore = findButton(wrapper, TEXT.cart.addMore);
    (addMore.prop("onClick") as () => void)();
    expect(router.push).toHaveBeenCalledWith("/");
  });
});
