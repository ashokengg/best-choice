import React from "react";
import { mount } from "enzyme";
import SearchProductsModal from "./SearchProductsModal";
import { CartProvider } from "../context/CartContext";
import { AvailabilityProvider } from "../context/AvailabilityContext";
import { FavoritesProvider } from "../context/FavoritesContext";
import { AccountRoleProvider } from "../context/AccountRoleContext";
import { TEXT } from "../constants";
import { collectText, flush, mockFetch } from "../../testUtils";
import { resetRouter, setPathname } from "../../__mocks__/nextNavigationMock";

function renderModal(searchTerm: string, onClose = jest.fn()) {
  const wrapper = mount(
    <AvailabilityProvider>
      <CartProvider>
        <FavoritesProvider>
          <AccountRoleProvider>
            <SearchProductsModal searchTerm={searchTerm} onClose={onClose} />
          </AccountRoleProvider>
        </FavoritesProvider>
      </CartProvider>
    </AvailabilityProvider>,
  );
  return { wrapper, onClose };
}

describe("SearchProductsModal", () => {
  beforeEach(() => {
    resetRouter();
    setPathname("/about");
    window.localStorage.clear();
    mockFetch({
      "/api/availability": {
        json: { availability: { dosa: true, bonda: true } },
      },
      "/api/auth/me": { json: { user: { role: "customer" } } },
    });
  });

  afterEach(() => {
    document.body.style.overflow = "";
  });

  it("locks body scroll and renders matching products", async () => {
    const { wrapper } = renderModal("dosa");
    await flush();
    wrapper.update();

    expect(document.body.style.overflow).toBe("hidden");
    expect(wrapper.find(".search-products-modal")).toHaveLength(1);
    expect(wrapper.find(".search-product-card")).toHaveLength(1);
    expect(collectText(wrapper.find(".search-products-heading"))).toContain(
      TEXT.search.results("dosa"),
    );
  });

  it("shows a no-results message when nothing matches", async () => {
    const { wrapper } = renderModal("zzzz");
    await flush();
    wrapper.update();
    expect(collectText(wrapper.find(".search-products-empty"))).toBe(
      TEXT.search.noResults("zzzz"),
    );
  });

  it("closes on overlay click, close button, and Escape key", async () => {
    const { wrapper, onClose } = renderModal("dosa");
    await flush();
    wrapper.update();

    const overlay = wrapper.find(".search-products-overlay");
    (overlay.prop("onMouseDown") as (e: unknown) => void)({
      target: "overlay-el",
      currentTarget: "overlay-el",
    });
    expect(onClose).toHaveBeenCalledTimes(1);

    const closeButton = wrapper.find(".search-products-close");
    (closeButton.prop("onClick") as () => void)();
    expect(onClose).toHaveBeenCalledTimes(2);

    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(onClose).toHaveBeenCalledTimes(3);

    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it("closes when a details link is clicked", async () => {
    const { wrapper, onClose } = renderModal("dosa");
    await flush();
    wrapper.update();
    const link = wrapper.find(".search-product-actions a");
    (link.prop("onClick") as (e: unknown) => void)({ preventDefault: () => {} });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(link.prop("href")).toBe("/dosa");
  });
});
