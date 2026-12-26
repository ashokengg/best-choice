import React, { act } from "react";
import { mount } from "enzyme";
import FloatingCheckout from "./floatingCheckout";
import { CartProvider, useCart } from "../context/CartContext";
import { TEXT } from "../constants";
import { collectText } from "../../testUtils";
import {
  resetRouter,
  router,
  setPathname,
} from "../../__mocks__/nextNavigationMock";

type Cart = ReturnType<typeof useCart>;

function createHarness() {
  let api: Cart | null = null;
  function Probe() {
    api = useCart();
    return null;
  }
  function render(pathname: string) {
    setPathname(pathname);
    return mount(
      <CartProvider>
        <Probe />
        <FloatingCheckout />
      </CartProvider>,
    );
  }
  return { getApi: () => api!, render };
}

const item = {
  slug: "dosa",
  title: "Dosa",
  price: 60,
  img: "/images/dosa-photo.jpg",
};

describe("FloatingCheckout", () => {
  beforeEach(() => resetRouter());

  it("renders nothing when the cart is empty", () => {
    const { render } = createHarness();
    const wrapper = render("/");
    expect(wrapper.find(".floating-checkout")).toHaveLength(0);
  });

  it("renders totals and count when the cart has items", () => {
    const { render, getApi } = createHarness();
    const wrapper = render("/");
    act(() => {
      getApi().addToCart(item);
      getApi().addToCart(item);
    });
    wrapper.update();
    const text = collectText(wrapper.find(".floating-checkout"));
    expect(text).toContain(TEXT.floatingCheckout.viewCart(1));
    expect(text).toContain(TEXT.floatingCheckout.total(120));
  });

  it("hides on cart and checkout routes", () => {
    const { render, getApi } = createHarness();
    const path = "/cart";
    const wrapper = render(path);
    act(() => {
      getApi().addToCart(item);
    });
    wrapper.update();
    expect(wrapper.find(".floating-checkout")).toHaveLength(0);

    const checkout = createHarness();
    const wrapper2 = checkout.render("/checkout");
    act(() => {
      checkout.getApi().addToCart(item);
    });
    wrapper2.update();
    expect(wrapper2.find(".floating-checkout")).toHaveLength(0);

    const nested = createHarness();
    const wrapper3 = nested.render("/cart/summary");
    act(() => {
      nested.getApi().addToCart(item);
    });
    wrapper3.update();
    expect(wrapper3.find(".floating-checkout")).toHaveLength(0);
  });

  it("navigates to /cart when Proceed is clicked", () => {
    const { render, getApi } = createHarness();
    const wrapper = render("/");
    act(() => {
      getApi().addToCart(item);
    });
    wrapper.update();
    const buttons = wrapper.find("button");
    const proceed = buttons.filterWhere(
      (b) => collectText(b) === TEXT.floatingCheckout.checkout,
    );
    expect(proceed).toHaveLength(1);
    (proceed.prop("onClick") as () => void)();
    expect(router.push).toHaveBeenCalledWith("/cart");
  });

  it("clears the cart when Remove is clicked", () => {
    const { render, getApi } = createHarness();
    const wrapper = render("/");
    act(() => {
      getApi().addToCart(item);
    });
    wrapper.update();
    const remove = wrapper
      .find("button")
      .filterWhere((b) => collectText(b) === TEXT.floatingCheckout.remove);
    act(() => {
      (remove.prop("onClick") as () => void)();
    });
    wrapper.update();
    expect(getApi().cartItems).toEqual([]);
    expect(wrapper.find(".floating-checkout")).toHaveLength(0);
  });
});
