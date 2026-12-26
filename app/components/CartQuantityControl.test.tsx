import React, { act } from "react";
import { mount } from "enzyme";
import CartQuantityControl from "./CartQuantityControl";
import { CartProvider, MAX_ITEM_QUANTITY } from "../context/CartContext";
import { AvailabilityProvider } from "../context/AvailabilityContext";
import { TEXT } from "../constants";
import { flush, mockFetch } from "../../testUtils";

const item = {
  slug: "dosa",
  title: "Dosa",
  price: 60,
  img: "/images/dosa-photo.jpg",
};

async function renderControl(
  available = true,
  cartSetup?: (items: Array<{ slug: string; quantity: number }>) => void,
) {
  mockFetch({
    "/api/availability": { json: { availability: { dosa: available } } },
  });
  return mount(
    <AvailabilityProvider>
      <CartProvider>
        <CartQuantityControl item={item} />
      </CartProvider>
    </AvailabilityProvider>,
  );
}

describe("CartQuantityControl", () => {
  afterEach(() => jest.restoreAllMocks());

  it("shows ADD button when not in cart and disabled if unavailable", async () => {
    const wrapper = await renderControl(false);
    await flush();
    wrapper.update();
    const button = wrapper.find("button").at(0);
    expect(button.prop("disabled")).toBe(true);
    expect(button.prop("aria-label")).toBe(
      TEXT.availability.unavailableAria("Dosa"),
    );
    expect(button.prop("children")).toBe(TEXT.quantity.add);
  });

  it("adds to cart when available", async () => {
    const wrapper = await renderControl(true);
    await flush();
    wrapper.update();
    const addButton = wrapper.find("button").at(0);
    expect(addButton.prop("disabled")).toBe(false);
    expect(addButton.prop("aria-label")).toBe(TEXT.quantity.increase("Dosa"));
    await act(async () => {
      (addButton.prop("onClick") as () => void)();
    });
    wrapper.update();
    expect(wrapper.find("input").prop("value")).toBe("1");
  });

  it("increases and decreases quantity via buttons", async () => {
    const wrapper = await renderControl(true);
    await flush();
    wrapper.update();
    await act(async () => {
      (wrapper.find("button").at(0).prop("onClick") as () => void)();
    });
    wrapper.update();
    // After first add, now there are decrease + increase buttons
    const buttons = wrapper.find("button");
    expect(buttons).toHaveLength(2);
    expect(buttons.at(0).prop("aria-label")).toBe(
      TEXT.quantity.decrease("Dosa"),
    );
    expect(buttons.at(1).prop("aria-label")).toBe(
      TEXT.quantity.increase("Dosa"),
    );

    await act(async () => {
      (buttons.at(1).prop("onClick") as () => void)();
    });
    wrapper.update();
    expect(wrapper.find("input").prop("value")).toBe("2");

    await act(async () => {
      (wrapper.find("button").at(0).prop("onClick") as () => void)();
    });
    wrapper.update();
    expect(wrapper.find("input").prop("value")).toBe("1");
  });

  it("removes the item when decreasing from 1", async () => {
    const wrapper = await renderControl(true);
    await flush();
    wrapper.update();
    await act(async () => {
      (wrapper.find("button").at(0).prop("onClick") as () => void)();
    });
    wrapper.update();
    await act(async () => {
      (wrapper.find("button").at(0).prop("onClick") as () => void)();
    });
    wrapper.update();
    expect(wrapper.find("input")).toHaveLength(0);
    expect(wrapper.find("button").at(0).prop("children")).toBe(
      TEXT.quantity.add,
    );
  });

  it("updates quantity through the text input", async () => {
    const wrapper = await renderControl(true);
    await flush();
    wrapper.update();
    await act(async () => {
      (wrapper.find("button").at(0).prop("onClick") as () => void)();
    });
    wrapper.update();
    const input = wrapper.find("input");
    await act(async () => {
      (input.prop("onChange") as (e: unknown) => void)({
        target: { value: "3" },
      });
    });
    wrapper.update();
    expect(wrapper.find("input").prop("value")).toBe("3");
  });

  it("shows an error tooltip for over-limit draft input", async () => {
    const wrapper = await renderControl(true);
    await flush();
    wrapper.update();
    await act(async () => {
      (wrapper.find("button").at(0).prop("onClick") as () => void)();
    });
    wrapper.update();
    const input = wrapper.find("input");
    await act(async () => {
      (input.prop("onChange") as (e: unknown) => void)({
        target: { value: String(MAX_ITEM_QUANTITY + 1) },
      });
    });
    wrapper.update();
    expect(wrapper.find("input").prop("aria-invalid")).toBe(true);
  });

  it("disables the increase button when the item limit is reached", async () => {
    mockFetch({
      "/api/availability": { json: { availability: { dosa: true } } },
    });
    const wrapper = mount(
      <AvailabilityProvider>
        <CartProvider>
          <CartQuantityControl item={{ ...item, price: 1 }} />
        </CartProvider>
      </AvailabilityProvider>,
    );
    await flush();
    wrapper.update();
    await act(async () => {
      (wrapper.find("button").at(0).prop("onClick") as () => void)();
    });
    wrapper.update();
    const input = wrapper.find("input");
    await act(async () => {
      (input.prop("onChange") as (e: unknown) => void)({
        target: { value: String(MAX_ITEM_QUANTITY) },
      });
    });
    wrapper.update();
    const increase = wrapper.find("button").at(1);
    expect(increase.prop("disabled")).toBe(true);
  });
});
