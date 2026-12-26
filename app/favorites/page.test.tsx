import React from "react";
import { mount } from "enzyme";
import FavoritesPage from "./page";
import { CartProvider } from "../context/CartContext";
import { AvailabilityProvider } from "../context/AvailabilityContext";
import { FavoritesProvider } from "../context/FavoritesContext";
import { AccountRoleProvider } from "../context/AccountRoleContext";
import { TEXT } from "../constants";
import { collectText, flush, mockFetch } from "../../testUtils";
import {
  resetRouter,
  router,
  setPathname,
} from "../../__mocks__/nextNavigationMock";

function renderFavorites(role: string | null, favorites: string[] = []) {
  window.localStorage.setItem(
    "tiffinnest-favorites",
    JSON.stringify(favorites),
  );
  if (role === null) {
    mockFetch({ "/api/auth/me": { ok: false, status: 401, json: {} } });
  } else {
    mockFetch({
      "/api/auth/me": { json: { user: { role, email: "user@example.com" } } },
    });
  }
  return mount(
    <AvailabilityProvider>
      <CartProvider>
        <FavoritesProvider>
          <AccountRoleProvider>
            <FavoritesPage />
          </AccountRoleProvider>
        </FavoritesProvider>
      </CartProvider>
    </AvailabilityProvider>,
  );
}

describe("app/favorites page", () => {
  beforeEach(() => {
    resetRouter();
    setPathname("/favorites");
    window.localStorage.clear();
  });

  it("renders the empty favourites message for customers with no favorites", async () => {
    const wrapper = renderFavorites("customer", []);
    await flush();
    wrapper.update();
    expect(collectText(wrapper)).toContain(TEXT.favorites.heading);
    expect(collectText(wrapper)).toContain(TEXT.favorites.empty);
  });

  it("lists saved favourite products", async () => {
    const wrapper = renderFavorites("customer", ["dosa", "bonda"]);
    await flush();
    wrapper.update();
    const cards = wrapper.find("article");
    expect(cards).toHaveLength(2);
    expect(collectText(cards.at(0))).toContain("Dosa");
    expect(collectText(cards.at(1))).toContain("Bonda");
  });

  it("shows the heading for anonymous visitors (can use favorites)", async () => {
    const wrapper = renderFavorites(null, []);
    await flush();
    wrapper.update();
    expect(collectText(wrapper)).toContain(TEXT.favorites.heading);
  });

  it("redirects privileged accounts back to the home page", async () => {
    const wrapper = renderFavorites("shopkeeper");
    await flush();
    wrapper.update();
    expect(router.replace).toHaveBeenCalledWith("/");
    expect(collectText(wrapper)).not.toContain(TEXT.favorites.heading);
  });
});
