import React from "react";
import { mount } from "enzyme";
import VadaPage from "./page";
import { CartProvider } from "../context/CartContext";
import { AvailabilityProvider } from "../context/AvailabilityContext";
import { FavoritesProvider } from "../context/FavoritesContext";
import { AccountRoleProvider } from "../context/AccountRoleContext";
import { VADA_PRODUCTS } from "../config/products";
import { TEXT } from "../constants";
import { collectText, flush, mockFetch } from "../../testUtils";
import { resetRouter, setPathname } from "../../__mocks__/nextNavigationMock";

describe("app/vada page", () => {
  beforeEach(() => {
    resetRouter();
    setPathname("/vada");
    window.localStorage.clear();
    mockFetch({
      "/api/availability": {
        json: { availability: { "medu-vada": true, "masala-vada": true } },
      },
      "/api/auth/me": { json: { user: { role: "customer" } } },
    });
  });

  it("lists both vada types with details links", async () => {
    const wrapper = mount(
      <AvailabilityProvider>
        <CartProvider>
          <FavoritesProvider>
            <AccountRoleProvider>
              <VadaPage />
            </AccountRoleProvider>
          </FavoritesProvider>
        </CartProvider>
      </AvailabilityProvider>,
    );
    await flush();
    wrapper.update();

    expect(wrapper.find("h1").prop("children")).toBe(TEXT.product.chooseVada);
    expect(wrapper.find("article")).toHaveLength(VADA_PRODUCTS.length);
    const detailsLinks = wrapper.find("a");
    expect(detailsLinks.map((a) => a.prop("href"))).toEqual(
      VADA_PRODUCTS.map((product) => `/${product.slug}`),
    );
    expect(collectText(wrapper)).toContain(
      TEXT.money.symbol + VADA_PRODUCTS[0].price,
    );
  });
});
