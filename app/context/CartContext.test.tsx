import React, { act } from "react";
import { mount } from "enzyme";
import {
  CartProvider,
  MAX_CART_TOTAL,
  MAX_ITEM_QUANTITY,
  useCart,
} from "./CartContext";

type Cart = ReturnType<typeof useCart>;

function createProbe() {
  const ref: { current: Cart | null } = { current: null };
  function Probe() {
    ref.current = useCart();
    return null;
  }
  function render() {
    return mount(
      <CartProvider>
        <Probe />
      </CartProvider>,
    );
  }
  return { ref, render };
}

const item = {
  slug: "dosa",
  title: "Dosa",
  price: 60,
  img: "/images/dosa-photo.jpg",
};
const other = {
  slug: "bonda",
  title: "Bonda",
  price: 40,
  img: "/images/bonda-photo.jpg",
};

describe("CartContext", () => {
  it("starts empty", () => {
    const { ref, render } = createProbe();
    render();
    expect(ref.current!.cartItems).toEqual([]);
    expect(ref.current!.cartCount).toBe(0);
  });

  it("adds items and increases quantity when adding duplicates", () => {
    const { ref, render } = createProbe();
    render();
    act(() => ref.current!.addToCart(item));
    act(() => ref.current!.addToCart(item));
    expect(ref.current!.cartItems).toEqual([{ ...item, quantity: 2 }]);
    expect(ref.current!.cartCount).toBe(2);
  });

  it("increaseQty/decreaseQty adjust quantity but never go below 1", () => {
    const { ref, render } = createProbe();
    render();
    act(() => ref.current!.addToCart(item));
    act(() => ref.current!.increaseQty(item.slug));
    expect(ref.current!.cartItems[0].quantity).toBe(2);
    act(() => ref.current!.decreaseQty(item.slug));
    act(() => ref.current!.decreaseQty(item.slug));
    expect(ref.current!.cartItems[0].quantity).toBe(1);
  });

  it("setQuantity only accepts valid integers within bounds", () => {
    const { ref, render } = createProbe();
    render();
    act(() => ref.current!.addToCart(item));
    act(() => ref.current!.setQuantity(item.slug, 5));
    expect(ref.current!.cartItems[0].quantity).toBe(5);
    act(() => ref.current!.setQuantity(item.slug, 0));
    act(() => ref.current!.setQuantity(item.slug, 1.5));
    act(() => ref.current!.setQuantity(item.slug, MAX_ITEM_QUANTITY + 1));
    expect(ref.current!.cartItems[0].quantity).toBe(5);
  });

  it("enforces the max quantity per item limit", () => {
    const { ref, render } = createProbe();
    render();
    act(() => ref.current!.addToCart(item));
    act(() => ref.current!.setQuantity(item.slug, MAX_ITEM_QUANTITY));
    act(() => ref.current!.increaseQty(item.slug));
    expect(ref.current!.cartItems[0].quantity).toBe(MAX_ITEM_QUANTITY);
    act(() => ref.current!.addToCart(item));
    expect(ref.current!.cartItems[0].quantity).toBe(MAX_ITEM_QUANTITY);
  });

  it("enforces the max cart total limit on add and increase", () => {
    const { ref, render } = createProbe();
    render();
    const expensive = { slug: "pav-bhaji", title: "Pav Bhaji", price: 50000 };
    act(() => ref.current!.addToCart(expensive));
    act(() => ref.current!.addToCart(expensive));
    // 1 item = 50000, adding second would be 100000 -> allowed (not > MAX_CART_TOTAL)
    expect(ref.current!.cartItems[0].quantity).toBe(2);
    act(() => ref.current!.increaseQty(expensive.slug));
    expect(ref.current!.cartItems[0].quantity).toBe(2);
    act(() => ref.current!.setQuantity(expensive.slug, 3));
    expect(ref.current!.cartItems[0].quantity).toBe(2);
    expect(2 * 50000).toBeLessThanOrEqual(MAX_CART_TOTAL);
  });

  it("removeItem and clearCart empty the cart", () => {
    const { ref, render } = createProbe();
    render();
    act(() => ref.current!.addToCart(item));
    act(() => ref.current!.addToCart(other));
    act(() => ref.current!.removeItem(item.slug));
    expect(ref.current!.cartItems.map((i) => i.slug)).toEqual([other.slug]);
    act(() => ref.current!.clearCart());
    expect(ref.current!.cartItems).toEqual([]);
    expect(ref.current!.cartCount).toBe(0);
  });

  it("throws when useCart is used outside the provider", () => {
    const consoleError = jest
      .spyOn(console, "error")
      .mockImplementation(() => {});
    function Bad() {
      useCart();
      return null;
    }
    expect(() => mount(<Bad />)).toThrow(
      "useCart must be used within a CartProvider",
    );
    consoleError.mockRestore();
  });
});
