import React, { act } from "react";
import { mount } from "enzyme";
import Header from "./Header";
import { AvailabilityProvider } from "./context/AvailabilityContext";
import { CartProvider } from "./context/CartContext";
import { FavoritesProvider } from "./context/FavoritesContext";
import { AccountRoleProvider } from "./context/AccountRoleContext";
import { SearchProvider } from "./components/searchBar";
import { TEXT } from "./constants";
import { collectText, flush, findButton, mockFetch } from "../testUtils";
import {
  resetRouter,
  router,
  setPathname,
} from "../__mocks__/nextNavigationMock";

function renderHeader(pathname = "/") {
  setPathname(pathname);
  return mount(
    <AvailabilityProvider>
      <CartProvider>
        <FavoritesProvider>
          <AccountRoleProvider>
            <SearchProvider>
              <Header />
            </SearchProvider>
          </AccountRoleProvider>
        </FavoritesProvider>
      </CartProvider>
    </AvailabilityProvider>,
  );
}

function baseFetch(extra: Record<string, unknown> = {}) {
  return mockFetch({
    "/api/auth/me": {
      json: {
        user: {
          role: "customer",
          name: "Ada Lovelace",
          email: "ada@example.com",
          phone: "9876543210",
        },
      },
    },
    "/api/special-items": { json: { items: ["dosa", "bonda"] } },
    "/api/availability": { json: { availability: {} } },
    ...extra,
  });
}

describe("Header", () => {
  beforeEach(() => {
    resetRouter();
    window.localStorage.clear();
  });
  afterEach(() => jest.restoreAllMocks());

  it("renders brand, home link, search input, and special items", async () => {
    baseFetch();
    const wrapper = renderHeader("/");
    await flush();
    wrapper.update();

    const search = wrapper.find("input.header-top-search");
    expect(search).toHaveLength(1);
    expect(search.prop("placeholder")).toBe(TEXT.header.searchPlaceholder);
    expect(wrapper.find("a.header-logo-link")).toHaveLength(1);

    const specialLinks = wrapper.find(".header-category-links a");
    expect(specialLinks).toHaveLength(2);
    expect(specialLinks.at(0).prop("href")).toBe("/dosa");
  });

  it("shows LOGIN when signed out and navigates to /login", async () => {
    mockFetch({
      "/api/auth/me": { ok: false, status: 401, json: { error: "log in" } },
      "/api/special-items": { json: { items: ["dosa"] } },
      "/api/availability": { json: { availability: {} } },
    });
    const wrapper = renderHeader("/");
    await flush();
    wrapper.update();

    const login = wrapper
      .find("button")
      .filterWhere((b) => collectText(b) === TEXT.header.login);
    expect(login).toHaveLength(1);
    (login.prop("onClick") as () => void)();
    expect(router.push).toHaveBeenCalledWith("/login");
  });

  it("shows the signed-in name and opens the account menu", async () => {
    baseFetch();
    const wrapper = renderHeader("/");
    await flush();
    wrapper.update();

    expect(collectText(wrapper)).toContain("Ada Lovelace");

    const menuButton = wrapper
      .find("button")
      .filterWhere((b) => b.prop("aria-label") === TEXT.header.accountMenu)
      .at(0);
    act(() => {
      (menuButton.prop("onClick") as (e: unknown) => void)({
        currentTarget: document.body,
      });
    });
    wrapper.update();
    expect(wrapper.find("#account-menu").length).toBeGreaterThan(0);
  });

  it("shows the favorites link with count for customers", async () => {
    baseFetch();
    window.localStorage.setItem(
      "tiffinnest-favorites",
      JSON.stringify(["dosa"]),
    );
    const wrapper = renderHeader("/");
    await flush();
    wrapper.update();

    const favLink = wrapper.find("a.header-favorites-link");
    expect(favLink).toHaveLength(1);
    expect(favLink.prop("aria-label")).toBe(TEXT.header.favoritesAria(1));
  });

  it("shows shopkeeper controls and manage items button", async () => {
    baseFetch({
      "/api/auth/me": {
        json: {
          user: {
            role: "shopkeeper",
            name: "Sam",
            email: "sam@example.com",
            phone: "9876543210",
          },
        },
      },
    });
    const wrapper = renderHeader("/");
    await flush();
    wrapper.update();

    const manage = wrapper
      .find("button")
      .filterWhere((b) => collectText(b) === TEXT.header.manageItems);
    expect(manage).toHaveLength(1);
    expect(wrapper.find("a.header-favorites-link")).toHaveLength(0);
  });

  it("hides the search input on cart and checkout pages", async () => {
    baseFetch();
    const wrapper = renderHeader("/cart");
    await flush();
    wrapper.update();
    expect(wrapper.find("input.header-top-search")).toHaveLength(0);

    const wrapper2 = renderHeader("/checkout");
    await flush();
    wrapper2.update();
    expect(wrapper2.find("input.header-top-search")).toHaveLength(0);
  });

  it("renders the search results modal when searching on a non-home page", async () => {
    baseFetch();
    const wrapper = renderHeader("/about");
    await flush();
    wrapper.update();

    const search = wrapper.find("input.header-top-search");
    act(() => {
      (search.prop("onChange") as (e: unknown) => void)({
        target: { value: "dosa" },
      });
    });
    wrapper.update();
    expect(wrapper.find(".search-products-modal")).toHaveLength(1);
  });

  it("does not open the search modal on the home page", async () => {
    baseFetch();
    const wrapper = renderHeader("/");
    await flush();
    wrapper.update();
    const search = wrapper.find("input.header-top-search");
    act(() => {
      (search.prop("onChange") as (e: unknown) => void)({
        target: { value: "dosa" },
      });
    });
    wrapper.update();
    expect(wrapper.find(".search-products-modal")).toHaveLength(0);
  });

  it("invokes the Find Shop directions handler without errors", async () => {
    baseFetch();
    const wrapper = renderHeader("/");
    await flush();
    wrapper.update();

    const directions = wrapper
      .find("button")
      .filterWhere((b) => b.prop("aria-label") === TEXT.header.directions);
    expect(directions).toHaveLength(1);
    expect(directions.prop("disabled")).toBe(false);
    // jsdom's location.assign is non-configurable and logs "Not implemented:
    // navigation". Guard console.error and simply assert the handler runs.
    const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    expect(() => (directions.prop("onClick") as () => void)()).not.toThrow();
    wrapper.update();
    expect(wrapper.find("button").filterWhere((b) => b.prop("aria-label") === TEXT.header.directions).prop("disabled")).toBe(false);
    errorSpy.mockRestore();
  });

  it("handles special items load errors", async () => {
    const consoleError = jest
      .spyOn(console, "error")
      .mockImplementation(() => {});
    baseFetch({
      "/api/special-items": { ok: false, status: 500, json: { error: "boom" } },
    });
    const wrapper = renderHeader("/");
    await flush();
    wrapper.update();
    expect(consoleError).toHaveBeenCalled();
    // Falls back to the default special items.
    expect(wrapper.find(".header-category-links a").length).toBeGreaterThan(0);
    consoleError.mockRestore();
  });

  it("opens the profile editor and validates before saving", async () => {
    baseFetch();
    const wrapper = renderHeader("/");
    await flush();
    wrapper.update();

    const menuButton = wrapper
      .find("button")
      .filterWhere((b) => b.prop("aria-label") === TEXT.header.accountMenu)
      .at(0);
    act(() => {
      (menuButton.prop("onClick") as (e: unknown) => void)({
        currentTarget: document.body,
      });
    });
    wrapper.update();

    const editProfile = wrapper
      .find("li")
      .filterWhere((li) => collectText(li) === "Edit Profile");
    expect(editProfile).toHaveLength(1);
    act(() => {
      (editProfile.prop("onClick") as () => void)();
    });
    wrapper.update();

    expect(wrapper.find("#edit-profile-title")).toHaveLength(1);

    // Clear the first name to trigger validation.
    const firstName = wrapper.find("#profile-first-name");
    act(() => {
      (firstName.prop("onChange") as (e: unknown) => void)({
        target: { value: "" },
      });
    });
    wrapper.update();
    const form = wrapper.find(".profileForm");
    act(() => {
      (form.prop("onSubmit") as (e: unknown) => void)({
        preventDefault: () => {},
      });
    });
    wrapper.update();
    const alerts = wrapper.find('[role="alert"]').map((n) => collectText(n));
    expect(alerts.join(" ")).toContain("First name and last name are required.");
  });

  it("saves a valid profile update", async () => {
    baseFetch({
      "/api/auth/profile": {
        json: {
          user: {
            firstName: "Ada",
            lastName: "Byron",
            name: "Ada Byron",
            email: "ada@example.com",
            phone: "9876543210",
            role: "customer",
          },
        },
      },
    });
    const wrapper = renderHeader("/");
    await flush();
    wrapper.update();

    const menuButton = wrapper
      .find("button")
      .filterWhere((b) => b.prop("aria-label") === TEXT.header.accountMenu)
      .at(0);
    act(() => {
      (menuButton.prop("onClick") as (e: unknown) => void)({
        currentTarget: document.body,
      });
    });
    wrapper.update();
    const editProfile = wrapper
      .find("li")
      .filterWhere((li) => collectText(li) === "Edit Profile");
    act(() => {
      (editProfile.prop("onClick") as () => void)();
    });
    wrapper.update();

    const lastName = wrapper.find("#profile-last-name");
    act(() => {
      (lastName.prop("onChange") as (e: unknown) => void)({
        target: { value: "Byron" },
      });
    });
    wrapper.update();
    await act(async () => {
      (wrapper.find(".profileForm").prop("onSubmit") as (e: unknown) => void)({
        preventDefault: () => {},
      });
    });
    wrapper.update();
    expect(wrapper.find("#edit-profile-title")).toHaveLength(0);
  });

  it("logs out when the logout menu item is clicked", async () => {
    baseFetch({ "/api/auth/logout": { json: { success: true } } });
    const wrapper = renderHeader("/");
    await flush();
    wrapper.update();

    const menuButton = wrapper
      .find("button")
      .filterWhere((b) => b.prop("aria-label") === TEXT.header.accountMenu)
      .at(0);
    act(() => {
      (menuButton.prop("onClick") as (e: unknown) => void)({
        currentTarget: document.body,
      });
    });
    wrapper.update();
    const logout = wrapper
      .find("li")
      .filterWhere((li) => collectText(li) === TEXT.header.logout);
    expect(logout).toHaveLength(1);
    await act(async () => {
      await (logout.prop("onClick") as () => Promise<void>)();
    });
    expect(router.push).toHaveBeenCalledWith("/login");
  });
});
