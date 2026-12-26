import React from "react";
import { mount } from "enzyme";
import VadaProduct from "./VadaProduct";
import { CartProvider } from "../context/CartContext";
import { AvailabilityProvider } from "../context/AvailabilityContext";
import { FavoritesProvider } from "../context/FavoritesContext";
import { AccountRoleProvider } from "../context/AccountRoleContext";
import { PRODUCTS_BY_SLUG } from "../config/products";
import { TEXT } from "../constants";
import { collectText, flush, mockFetch } from "../../testUtils";
import { resetRouter, setPathname } from "../../__mocks__/nextNavigationMock";

function mountVada() {
  return mount(
    <AvailabilityProvider>
      <CartProvider>
        <FavoritesProvider>
          <AccountRoleProvider>
            <VadaProduct product={PRODUCTS_BY_SLUG["medu-vada"]} />
          </AccountRoleProvider>
        </FavoritesProvider>
      </CartProvider>
    </AvailabilityProvider>,
  );
}

describe("VadaProduct", () => {
  beforeEach(() => {
    resetRouter();
    setPathname("/medu-vada");
    window.localStorage.clear();
    mockFetch({
      "/api/availability": { json: { availability: { "medu-vada": true } } },
      "/api/auth/me": { json: { user: { role: "customer" } } },
    });
  });

  it("renders the vada product with a link to all vada types", async () => {
    const product = PRODUCTS_BY_SLUG["medu-vada"];
    const wrapper = mountVada();
    await flush();
    wrapper.update();

    expect(wrapper.find("h1").prop("children")).toBe(product.title);
    expect(wrapper.find("img").prop("alt")).toBe(product.title);
    expect(wrapper.find("ul").find("li")).toHaveLength(product.details!.length);
    const link = wrapper.find("a");
    expect(link.prop("href")).toBe("/vada");
    expect(link.prop("children")).toBe(TEXT.product.otherVadaTypes);
    const priceNode = wrapper
      .find("p")
      .filterWhere(
        (n) => collectText(n) === `${TEXT.money.symbol}${product.price}`,
      );
    expect(priceNode.length).toBeGreaterThan(0);
  });
});
