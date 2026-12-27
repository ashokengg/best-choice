import React, { act } from "react";
import { mount } from "enzyme";
import CheckoutPage from "./page";
import { CartProvider, useCart } from "../context/CartContext";
import { DELIVERY_FEE, SHOP_BANK_ACCOUNT_NUMBER, SHOP_BANK_IFSC_CODE, SHOP_CREDIT_LIMIT, SHOP_PAYMENT_ACCOUNT_NAME, SHOP_UPI_ID } from "../config/shop";
import { TEXT } from "../constants";
import { collectText, flush, findButton, mockFetch } from "../../testUtils";

type Cart = ReturnType<typeof useCart>;

const item = {
  slug: "dosa",
  title: "Dosa",
  price: 60,
  img: "/images/dosa-photo.jpg",
};

function renderCheckout(items: Array<typeof item> = [item]) {
  let api: Cart | null = null;
  function Probe() {
    api = useCart();
    return null;
  }
  const wrapper = mount(
    <CartProvider>
      <Probe />
      <CheckoutPage />
    </CartProvider>,
  );
  if (items.length) {
    act(() => {
      items.forEach((cartItem) => api!.addToCart(cartItem));
    });
    wrapper.update();
  }
  return { wrapper, getApi: () => api! };
}

function fillInput(
  wrapper: ReturnType<typeof mount>,
  label: string,
  value: string,
) {
  const input = wrapper
    .find("input")
    .filterWhere((i) => i.prop("type") !== "file")
    .filterWhere((i) => {
      const parentLabel = i.parent().filterWhere((p) => p.type() === "label");
      return collectText(parentLabel).includes(label);
    });
  act(() => {
    (input.at(0).prop("onChange") as (e: unknown) => void)({
      target: { value },
    });
  });
  wrapper.update();
}

async function chooseFile(
  wrapper: ReturnType<typeof mount>,
  file: File | undefined,
) {
  const input = wrapper.find('input[type="file"]');
  await act(async () => {
    (input.prop("onChange") as (e: unknown) => void)({
      target: { files: file ? [file] : [] },
    });
  });
  wrapper.update();
}

describe("app/checkout page", () => {
  beforeEach(() => {
    mockFetch({
      "/api/auth/me": {
        json: { user: { name: "Ada Lovelace", phone: "9876543210" } },
      },
    });
    (global.URL as unknown as { createObjectURL: jest.Mock }).createObjectURL =
      jest.fn(() => "blob:preview");
    (global.URL as unknown as { revokeObjectURL: jest.Mock }).revokeObjectURL =
      jest.fn();
  });

  afterEach(() => jest.restoreAllMocks());

  it("shows the empty cart state", async () => {
    const { wrapper } = renderCheckout([]);
    await flush();
    wrapper.update();
    expect(collectText(wrapper)).toContain(TEXT.checkout.emptyCart);
    expect(wrapper.find("a").prop("href")).toBe("/");
  });

  it("renders the order summary, total and UPI payment details", async () => {
    const { wrapper } = renderCheckout([item, item]);
    await flush();
    wrapper.update();

    const text = collectText(wrapper);
    expect(text).toContain(TEXT.checkout.demoBanner);
    expect(text).not.toContain("DEMO CHECKOUT");
    expect(text).toContain(SHOP_PAYMENT_ACCOUNT_NAME);
    expect(text).toContain(SHOP_UPI_ID);
    expect(text).toContain(TEXT.checkout.creditLimit);
    expect(text).toContain(`${TEXT.money.symbol}${SHOP_CREDIT_LIMIT}`);
    expect(text).toContain(`${TEXT.money.symbol}${120 + DELIVERY_FEE}`);
    expect(wrapper.find("svg").length).toBeGreaterThan(0);
    expect(
      wrapper
        .find("a")
        .filterWhere((a) => String(a.prop("href")).startsWith("upi://pay?"))
        .length,
    ).toBeGreaterThan(0);
  });

  it("switches between UPI and bank account payment details", async () => {
    const { wrapper } = renderCheckout();
    await flush();
    wrapper.update();

    expect(collectText(wrapper)).toContain(SHOP_UPI_ID);
    expect(collectText(wrapper)).not.toContain(SHOP_BANK_ACCOUNT_NUMBER);

    act(() => {
      findButton(wrapper, TEXT.checkout.payUsingBank).prop("onClick")();
    });
    wrapper.update();

    const text = collectText(wrapper);
    expect(text).not.toContain(SHOP_UPI_ID);
    expect(text).toContain(SHOP_PAYMENT_ACCOUNT_NAME);
    expect(text).toContain(SHOP_BANK_ACCOUNT_NUMBER);
    expect(text).toContain(SHOP_BANK_IFSC_CODE);
    expect(text).toContain(`${TEXT.money.symbol}${SHOP_CREDIT_LIMIT}`);
    expect(wrapper.find("svg").length).toBe(0);

    act(() => {
      findButton(wrapper, TEXT.checkout.paymentMethod).prop("onClick")();
    });
    wrapper.update();

    expect(collectText(wrapper)).toContain(SHOP_UPI_ID);
    expect(collectText(wrapper)).not.toContain(SHOP_BANK_ACCOUNT_NUMBER);
  });

  it("prefills customer details from the signed-in account", async () => {
    const { wrapper } = renderCheckout();
    await flush();
    wrapper.update();
    const inputs = wrapper
      .find("input")
      .filterWhere((i) => i.prop("autoComplete") === "name");
    expect(inputs.prop("value")).toBe("Ada Lovelace");
    const tel = wrapper
      .find("input")
      .filterWhere((i) => i.prop("autoComplete") === "tel");
    expect(tel.prop("value")).toBe("9876543210");
  });

  it("prompts to log in when the user is not authenticated", async () => {
    mockFetch({ "/api/auth/me": { ok: false, status: 401, json: {} } });
    const { wrapper } = renderCheckout();
    await flush();
    wrapper.update();
    expect(collectText(wrapper)).toContain(TEXT.checkout.loginBeforeOrder);
    expect(
      findButton(wrapper, TEXT.checkout.submitOrder).prop("disabled"),
    ).toBe(true);
  });

  it("shows an account error when /api/auth/me fails", async () => {
    mockFetch({
      "/api/auth/me": {
        ok: false,
        status: 500,
        json: { error: "Account failure" },
      },
    });
    const { wrapper } = renderCheckout();
    await flush();
    wrapper.update();
    expect(collectText(wrapper.find('[role="alert"]'))).toContain(
      "Account failure",
    );
  });

  it("copies the UPI ID to the clipboard", async () => {
    const writeText = jest.fn(async () => undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    const { wrapper } = renderCheckout();
    await flush();
    wrapper.update();
    await act(async () => {
      await (
        findButton(wrapper, TEXT.checkout.copyUpiId).prop(
          "onClick",
        ) as () => Promise<void>
      )();
    });
    wrapper.update();
    expect(writeText).toHaveBeenCalledWith(SHOP_UPI_ID);
    expect(collectText(wrapper)).toContain(TEXT.checkout.copied);
  });

  it("shows a copy failure message when clipboard access fails", async () => {
    const consoleError = jest
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const writeText = jest.fn(async () => {
      throw new Error("denied");
    });
    Object.assign(navigator, { clipboard: { writeText } });
    const { wrapper } = renderCheckout();
    await flush();
    wrapper.update();
    await act(async () => {
      await (
        findButton(wrapper, TEXT.checkout.copyUpiId).prop(
          "onClick",
        ) as () => Promise<void>
      )();
    });
    wrapper.update();
    expect(collectText(wrapper)).toContain(TEXT.checkout.copyManuallyFailed);
    consoleError.mockRestore();
  });

  it("validates the uploaded screenshot file type and size", async () => {
    const { wrapper } = renderCheckout();
    await flush();
    wrapper.update();

    const badType = new File(["x"], "file.txt", { type: "text/plain" });
    await chooseFile(wrapper, badType);
    expect(collectText(wrapper)).toContain(TEXT.checkout.invalidImage);

    const huge = new File([new Uint8Array(5 * 1024 * 1024 + 1)], "huge.png", {
      type: "image/png",
    });
    await chooseFile(wrapper, huge);
    expect(collectText(wrapper)).toContain(TEXT.checkout.imageTooLarge);

    const good = new File(["png"], "receipt.png", { type: "image/png" });
    await chooseFile(wrapper, good);
    expect(collectText(wrapper)).toContain(
      TEXT.checkout.screenshotUploaded("receipt.png"),
    );
    expect(wrapper.find("img").prop("src")).toBe("blob:preview");
    expect(
      findButton(wrapper, TEXT.checkout.submitOrder).prop("disabled"),
    ).toBe(false);
  });

  it("submits the order and clears the cart on success", async () => {
    const fetchMock = mockFetch({
      "/api/auth/me": {
        json: { user: { name: "Ada Lovelace", phone: "9876543210" } },
      },
      "POST /api/orders": { json: { orderId: "order-1", total: 80 } },
    });
    const { wrapper, getApi } = renderCheckout();
    await flush();
    wrapper.update();

    fillInput(wrapper, TEXT.checkout.transactionId, "TX999");
    await chooseFile(
      wrapper,
      new File(["png"], "receipt.png", { type: "image/png" }),
    );

    await act(async () => {
      (wrapper.find("form").prop("onSubmit") as (e: unknown) => void)({
        preventDefault: () => {},
      });
    });
    await flush();
    wrapper.update();

    const postCall = fetchMock.mock.calls.find(
      ([, init]) => init?.method === "POST",
    );
    expect(postCall).toBeTruthy();
    const formData = postCall![1]!.body as FormData;
    expect(formData.get("customerName")).toBe("Ada Lovelace");
    expect(formData.get("mobile")).toBe("9876543210");
    expect(formData.get("transactionId")).toBe("TX999");
    expect(formData.get("paymentMethod")).toBe("upi");
    expect(JSON.parse(String(formData.get("items")))).toEqual([
      { slug: "dosa", quantity: 1 },
    ]);
    expect(getApi().cartItems).toEqual([]);
    expect(collectText(wrapper)).toContain(TEXT.checkout.successHeading);
    expect(collectText(wrapper)).toContain(TEXT.checkout.orderId("order-1"));
  });

  it("shows the API error when submitting the order fails", async () => {
    mockFetch({
      "/api/auth/me": {
        json: { user: { name: "Ada Lovelace", phone: "9876543210" } },
      },
      "POST /api/orders": {
        ok: false,
        status: 409,
        json: { error: "Dosa is not available." },
      },
    });
    const { wrapper } = renderCheckout();
    await flush();
    wrapper.update();
    fillInput(wrapper, TEXT.checkout.transactionId, "TX999");
    await chooseFile(
      wrapper,
      new File(["png"], "receipt.png", { type: "image/png" }),
    );
    await act(async () => {
      (wrapper.find("form").prop("onSubmit") as (e: unknown) => void)({
        preventDefault: () => {},
      });
    });
    await flush();
    wrapper.update();
    expect(collectText(wrapper.find('[role="alert"]'))).toContain(
      "Dosa is not available.",
    );
  });

  it("shows a server error when the submission request throws", async () => {
    const baseFetch = mockFetch({
      "/api/auth/me": {
        json: { user: { name: "Ada Lovelace", phone: "9876543210" } },
      },
    });
    baseFetch.mockImplementation(
      (input: RequestInfo | URL, init?: RequestInit) => {
        if (String(input) === "/api/orders" && init?.method === "POST") {
          return Promise.reject(new Error("net"));
        }
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ user: { name: "Ada", phone: "9876543210" } }),
        });
      },
    );
    const { wrapper } = renderCheckout();
    await flush();
    wrapper.update();
    fillInput(wrapper, TEXT.checkout.transactionId, "TX999");
    await chooseFile(
      wrapper,
      new File(["png"], "receipt.png", { type: "image/png" }),
    );
    await act(async () => {
      (wrapper.find("form").prop("onSubmit") as (e: unknown) => void)({
        preventDefault: () => {},
      });
    });
    await flush();
    wrapper.update();
    expect(collectText(wrapper.find('[role="alert"]'))).toContain(
      TEXT.checkout.serverError,
    );
  });
});
