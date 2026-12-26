import React, { act } from "react";
import { mount } from "enzyme";
import FavoriteButton from "./FavoriteButton";
import { FavoritesProvider } from "../context/FavoritesContext";
import { AccountRoleProvider } from "../context/AccountRoleContext";
import { TEXT } from "../constants";
import { flush, flushTree, mockFetch } from "../../testUtils";

function renderWithAccount(role: string | null, element: React.ReactElement) {
  if (role === null) {
    mockFetch({
      "/api/auth/me": { ok: false, status: 401, json: { error: "log in" } },
    });
  } else {
    mockFetch({
      "/api/auth/me": { json: { user: { role, email: "user@example.com" } } },
    });
  }
  return mount(
    <AccountRoleProvider>
      <FavoritesProvider>{element}</FavoritesProvider>
    </AccountRoleProvider>,
  );
}

describe("FavoriteButton", () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => jest.restoreAllMocks());

  it("renders for customers and toggles favorite state", async () => {
    const wrapper = renderWithAccount(
      "customer",
      <FavoriteButton slug="dosa" title="Dosa" />,
    );
    await flushTree(wrapper);

    const button = wrapper.find("button");
    expect(button).toHaveLength(1);
    expect(button.prop("aria-pressed")).toBe(false);
    expect(button.prop("aria-label")).toBe(
      `${TEXT.favorites.add} Dosa ${TEXT.favorites.to} ${TEXT.favorites.collection}`,
    );

    await act(async () => {
      (button.prop("onClick") as () => void)();
    });
    wrapper.update();
    expect(wrapper.find("button").prop("aria-pressed")).toBe(true);
    expect(wrapper.find("button").prop("aria-label")).toBe(
      `${TEXT.favorites.remove} Dosa ${TEXT.favorites.from} ${TEXT.favorites.collection}`,
    );
  });

  it("renders nothing for shopkeepers", async () => {
    const wrapper = renderWithAccount(
      "shopkeeper",
      <FavoriteButton slug="dosa" title="Dosa" />,
    );
    await flushTree(wrapper);
    expect(wrapper.find("button")).toHaveLength(0);
  });

  it("renders nothing for admins", async () => {
    const wrapper = renderWithAccount(
      "admin",
      <FavoriteButton slug="dosa" title="Dosa" />,
    );
    await flushTree(wrapper);
    expect(wrapper.find("button")).toHaveLength(0);
  });

  it("renders nothing while loading", () => {
    mockFetch({ "/api/auth/me": { json: { user: { role: "customer" } } } });
    const wrapper = mount(
      <AccountRoleProvider>
        <FavoritesProvider>
          <FavoriteButton slug="dosa" title="Dosa" />
        </FavoritesProvider>
      </AccountRoleProvider>,
    );
    expect(wrapper.find("button")).toHaveLength(0);
  });
});
