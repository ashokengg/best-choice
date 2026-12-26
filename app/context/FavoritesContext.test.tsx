import React, { act } from "react";
import { mount } from "enzyme";
import { FavoritesProvider, useFavorites } from "./FavoritesContext";
import { flush } from "../../testUtils";

type Favorites = ReturnType<typeof useFavorites>;

const STORAGE_KEY = "tiffinnest-favorites";

function createProbe() {
  const ref: { current: Favorites | null } = { current: null };
  function Probe() {
    ref.current = useFavorites();
    return null;
  }
  return {
    ref,
    render: () =>
      mount(
        <FavoritesProvider>
          <Probe />
        </FavoritesProvider>,
      ),
  };
}

describe("FavoritesContext", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("loads saved favorites from localStorage", async () => {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(["dosa", "bonda", "unknown", "dosa"]),
    );
    const { ref, render } = createProbe();
    render();
    await flush();
    expect(ref.current!.favoriteSlugs).toEqual(["dosa", "bonda"]);
    expect(ref.current!.favoriteCount).toBe(2);
  });

  it("toggles favorites and persists to localStorage", async () => {
    const { ref, render } = createProbe();
    render();
    await flush();
    act(() => ref.current!.toggleFavorite("dosa"));
    expect(ref.current!.isFavorite("dosa")).toBe(true);
    expect(ref.current!.favoriteSlugs).toEqual(["dosa"]);
    expect(
      JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "[]"),
    ).toEqual(["dosa"]);

    act(() => ref.current!.toggleFavorite("dosa"));
    expect(ref.current!.isFavorite("dosa")).toBe(false);
    expect(
      JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "[]"),
    ).toEqual([]);
  });

  it("throws for unknown item slugs", async () => {
    const { ref, render } = createProbe();
    render();
    await flush();
    expect(() =>
      act(() => ref.current!.toggleFavorite("not-a-product")),
    ).toThrow("Unknown favorite item: not-a-product");
  });

  it("handles corrupted localStorage gracefully", async () => {
    const consoleError = jest
      .spyOn(console, "error")
      .mockImplementation(() => {});
    window.localStorage.setItem(STORAGE_KEY, "not-json");
    const { ref, render } = createProbe();
    render();
    await flush();
    expect(ref.current!.favoriteSlugs).toEqual([]);
    expect(consoleError).toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it("syncs favorites from storage events", async () => {
    const { ref, render } = createProbe();
    render();
    await flush();
    act(() => {
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: STORAGE_KEY,
          newValue: JSON.stringify(["bajji"]),
        }),
      );
    });
    expect(ref.current!.favoriteSlugs).toEqual(["bajji"]);
  });

  it("ignores storage events for other keys", async () => {
    const { ref, render } = createProbe();
    render();
    await flush();
    act(() => {
      window.dispatchEvent(
        new StorageEvent("storage", { key: "other", newValue: '["dosa"]' }),
      );
    });
    expect(ref.current!.favoriteSlugs).toEqual([]);
  });

  it("throws when useFavorites is used outside the provider", () => {
    const consoleError = jest
      .spyOn(console, "error")
      .mockImplementation(() => {});
    function Bad() {
      useFavorites();
      return null;
    }
    expect(() => mount(<Bad />)).toThrow(
      "useFavorites must be used within a FavoritesProvider",
    );
    consoleError.mockRestore();
  });
});
