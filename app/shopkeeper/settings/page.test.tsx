import React, { act } from "react";
import { mount } from "enzyme";
import ShopkeeperSettingsPage from "./page";
import {
  DEFAULT_SPECIAL_ITEMS,
  MAX_SPECIAL_ITEMS,
} from "../../config/specialItems";
import { PRODUCTS } from "../../config/products";
import { collectText, flush, flushTree, mockFetch } from "../../../testUtils";

async function render() {
  const wrapper = mount(<ShopkeeperSettingsPage />);
  await flushTree(wrapper);
  return wrapper;
}

function checkboxFor(wrapper: ReturnType<typeof mount>, slug: string) {
  const product = PRODUCTS.find((item) => item.slug === slug)!;
  return wrapper
    .find("label")
    .filterWhere((label) => {
      const text = collectText(label);
      return text === product.title || text === `${product.title}${product.title}`;
    })
    .find("input");
}

describe("app/shopkeeper/settings page", () => {
  afterEach(() => jest.restoreAllMocks());

  it("shows a loading state then loads settings", async () => {
    mockFetch({
      "/api/special-items": { json: { items: ["dosa", "bonda"] } },
      "/api/festival-animation": { json: { enabled: true } },
    });
    const wrapper = mount(<ShopkeeperSettingsPage />);
    expect(collectText(wrapper)).toContain("Loading shop settings...");
    await flushTree(wrapper);

    expect(collectText(wrapper)).toContain("Shop Settings");
    expect(collectText(wrapper)).toContain("On");
    expect(checkboxFor(wrapper, "dosa").prop("checked")).toBe(true);
    expect(checkboxFor(wrapper, "puri").prop("checked")).toBe(false);
    expect(
      wrapper
        .find("button")
        .filterWhere((b) => collectText(b) === "Save settings")
        .prop("disabled"),
    ).toBe(true);
  });

  it("shows a load error when the API fails", async () => {
    mockFetch({
      "/api/special-items": {
        ok: false,
        status: 500,
        json: { error: "Load failed" },
      },
      "/api/festival-animation": { json: { enabled: false } },
    });
    const wrapper = await render();
    expect(collectText(wrapper.find('[role="alert"]'))).toContain(
      "Load failed",
    );
  });

  it("validates the special items response", async () => {
    mockFetch({
      "/api/special-items": { json: { items: "nope" } },
      "/api/festival-animation": { json: { enabled: false } },
    });
    const wrapper = await render();
    expect(wrapper.find('[role="alert"]').length).toBeGreaterThan(0);
  });

  it("toggles the festival animation and saves settings", async () => {
    const fetchMock = mockFetch({
      "/api/special-items": { json: { items: DEFAULT_SPECIAL_ITEMS } },
      "PUT /api/special-items": { json: { items: ["dosa"] } },
      "/api/festival-animation": { json: { enabled: false } },
      "PATCH /api/festival-animation": { json: { enabled: true } },
    });
    const wrapper = await render();
    fetchMock.mockClear();

    const toggle = wrapper
      .find("button")
      .filterWhere((b) => b.prop("aria-pressed") === false);
    act(() => {
      (toggle.prop("onClick") as () => void)();
    });
    wrapper.update();
    expect(
      wrapper
        .find("button")
        .filterWhere((b) => b.prop("aria-pressed") === true),
    ).toHaveLength(1);

    const save = wrapper
      .find("button")
      .filterWhere((b) => collectText(b) === "Save settings");
    expect(save.prop("disabled")).toBe(false);

    const events: unknown[] = [];
    const listener = (event: Event) =>
      events.push((event as CustomEvent).detail);
    window.addEventListener("festival-animation-change", listener);

    await act(async () => {
      (save.prop("onClick") as () => void)();
    });
    await flush();
    wrapper.update();
    window.removeEventListener("festival-animation-change", listener);

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/special-items",
      expect.objectContaining({ method: "PUT" }),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/festival-animation",
      expect.objectContaining({ method: "PATCH" }),
    );
    expect(events).toEqual([true]);
    expect(collectText(wrapper)).toContain("Shop settings updated.");
  });

  it("toggles special item selection and enforces the limit", async () => {
    const five = ["dosa", "bonda", "bajji", "puri", "idli"];
    mockFetch({
      "/api/special-items": { json: { items: five } },
      "/api/festival-animation": { json: { enabled: false } },
    });
    const wrapper = await render();
    expect(checkboxFor(wrapper, "dosa").prop("checked")).toBe(true);
    expect(checkboxFor(wrapper, "upma").prop("disabled")).toBe(true);

    act(() => {
      (checkboxFor(wrapper, "dosa").prop("onChange") as () => void)();
    });
    wrapper.update();
    expect(checkboxFor(wrapper, "dosa").prop("checked")).toBe(false);
    expect(checkboxFor(wrapper, "upma").prop("disabled")).toBe(false);
    expect(collectText(wrapper)).toContain(
      `${MAX_SPECIAL_ITEMS - 1}/${MAX_SPECIAL_ITEMS} selected`,
    );
  });

  it("resets changes back to the saved baseline", async () => {
    mockFetch({
      "/api/special-items": { json: { items: ["dosa"] } },
      "/api/festival-animation": { json: { enabled: false } },
    });
    const wrapper = await render();
    act(() => {
      (checkboxFor(wrapper, "bonda").prop("onChange") as () => void)();
    });
    wrapper.update();
    expect(checkboxFor(wrapper, "bonda").prop("checked")).toBe(true);

    const reset = wrapper
      .find("button")
      .filterWhere((b) => collectText(b) === "Reset");
    expect(reset.prop("disabled")).toBe(false);
    act(() => {
      (reset.prop("onClick") as () => void)();
    });
    wrapper.update();
    expect(checkboxFor(wrapper, "bonda").prop("checked")).toBe(false);
    expect(
      wrapper
        .find("button")
        .filterWhere((b) => collectText(b) === "Save settings")
        .prop("disabled"),
    ).toBe(true);
  });

  it("shows save errors", async () => {
    mockFetch({
      "/api/special-items": { json: { items: ["dosa"] } },
      "PUT /api/special-items": {
        ok: false,
        status: 400,
        json: { error: "Bad items" },
      },
      "/api/festival-animation": { json: { enabled: false } },
      "PATCH /api/festival-animation": { json: { enabled: false } },
    });
    const wrapper = await render();
    act(() => {
      (checkboxFor(wrapper, "bonda").prop("onChange") as () => void)();
    });
    wrapper.update();
    await act(async () => {
      (
        wrapper
          .find("button")
          .filterWhere((b) => collectText(b) === "Save settings")
          .prop("onClick") as () => void
      )();
    });
    await flush();
    wrapper.update();
    expect(collectText(wrapper.find('[role="alert"]'))).toContain("Bad items");
  });
});
