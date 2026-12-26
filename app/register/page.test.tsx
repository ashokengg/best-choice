import React, { act } from "react";
import { mount } from "enzyme";
import RegisterPage from "./page";
import { TEXT } from "../constants";
import { collectText, findButton, mockFetch } from "../../testUtils";

function fillField(
  wrapper: ReturnType<typeof mount>,
  id: string,
  value: string,
) {
  const input = wrapper.find(`#${id}`);
  act(() => {
    (input.prop("onChange") as (e: unknown) => void)({ target: { value } });
  });
  wrapper.update();
}

async function submit(wrapper: ReturnType<typeof mount>) {
  await act(async () => {
    (wrapper.find("form").prop("onSubmit") as (e: unknown) => void)({
      preventDefault: () => {},
    });
  });
  wrapper.update();
}

describe("app/register page", () => {
  it("renders the registration form with a progress bar", () => {
    const wrapper = mount(<RegisterPage />);
    expect(wrapper.find('[role="progressbar"]').prop("aria-valuenow")).toBe(0);
    expect(wrapper.find("form")).toHaveLength(1);
    expect(wrapper.find("a").map((a) => a.prop("href"))).toContain("/login");
  });

  it("tracks completed fields in the progress bar", () => {
    const wrapper = mount(<RegisterPage />);
    fillField(wrapper, "register-first-name", "Ada");
    fillField(wrapper, "register-last-name", "Lovelace");
    fillField(wrapper, "register-mobile", "9876543210");
    fillField(wrapper, "register-password", "Password1!");
    const progress = wrapper.find('[role="progressbar"]');
    expect(progress.prop("aria-valuenow")).toBe(4);
    expect(progress.prop("aria-label")).toBe(TEXT.auth.registrationProgress(4));
  });

  it("sanitizes the mobile number input to digits only, max 10", () => {
    const wrapper = mount(<RegisterPage />);
    const input = wrapper.find("#register-mobile");
    act(() => {
      (input.prop("onChange") as (e: unknown) => void)({
        target: { value: "abc98-7654-3210999" },
      });
    });
    wrapper.update();
    expect(wrapper.find("#register-mobile").prop("value")).toBe("9876543210");
  });

  it("validates required fields and shows inline errors on submit", async () => {
    const fetchMock = mockFetch({});
    const wrapper = mount(<RegisterPage />);
    fillField(wrapper, "register-mobile", "12345");
    fillField(wrapper, "register-password", "weak");
    await submit(wrapper);

    const text = collectText(wrapper);
    expect(text).toContain("Please enter your first name.");
    expect(text).toContain("Please enter your last name.");
    expect(text).toContain("Enter a valid 10-digit mobile number.");
    expect(text).toContain(TEXT.auth.passwordStrength);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows a password requirements tooltip when incomplete", async () => {
    const wrapper = mount(<RegisterPage />);
    fillField(wrapper, "register-first-name", "Ada");
    fillField(wrapper, "register-last-name", "Lovelace");
    fillField(wrapper, "register-mobile", "9876543210");
    fillField(wrapper, "register-password", "abc");
    await submit(wrapper);
    expect(wrapper.find('[role="status"]').text()).toBeDefined();
    expect(collectText(wrapper)).toContain(TEXT.auth.passwordRuleLength);
    expect(collectText(wrapper)).toContain(TEXT.auth.passwordRuleCase);
  });

  it("submits a valid registration and shows the success panel", async () => {
    const fetchMock = mockFetch({
      "POST /api/auth/register": { json: { user: { id: "user-1" } } },
    });
    const wrapper = mount(<RegisterPage />);
    fillField(wrapper, "register-first-name", "Ada");
    fillField(wrapper, "register-last-name", "Lovelace");
    fillField(wrapper, "register-mobile", "9876543210");
    fillField(wrapper, "register-email", "ada@example.com");
    fillField(wrapper, "register-password", "Password1!");
    await submit(wrapper);

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/auth/register",
      expect.objectContaining({ method: "POST" }),
    );
    const body = JSON.parse(String(fetchMock.mock.calls[0][1]!.body));
    expect(body).toEqual({
      firstName: "Ada",
      lastName: "Lovelace",
      email: "ada@example.com",
      phone: "9876543210",
      password: "Password1!",
    });
    expect(collectText(wrapper)).toContain(TEXT.auth.accountCreated);
  });

  it("shows the API error when registration fails", async () => {
    mockFetch({
      "POST /api/auth/register": {
        ok: false,
        status: 409,
        json: { error: "Duplicate account" },
      },
    });
    const wrapper = mount(<RegisterPage />);
    fillField(wrapper, "register-first-name", "Ada");
    fillField(wrapper, "register-last-name", "Lovelace");
    fillField(wrapper, "register-mobile", "9876543210");
    fillField(wrapper, "register-password", "Password1!");
    await submit(wrapper);
    expect(collectText(wrapper.find('[role="alert"]'))).toBe(
      "Duplicate account",
    );
  });

  it("shows a server error when the request throws", async () => {
    (global as unknown as { fetch: jest.Mock }).fetch = jest.fn(() =>
      Promise.reject(new Error("net")),
    );
    const wrapper = mount(<RegisterPage />);
    fillField(wrapper, "register-first-name", "Ada");
    fillField(wrapper, "register-last-name", "Lovelace");
    fillField(wrapper, "register-mobile", "9876543210");
    fillField(wrapper, "register-password", "Password1!");
    await submit(wrapper);
    expect(collectText(wrapper.find('[role="alert"]'))).toBe(
      TEXT.auth.serverUnavailable,
    );
  });

  it("keeps the submit button disabled until required fields are filled", () => {
    const wrapper = mount(<RegisterPage />);
    const submitButton = wrapper.find('button[type="submit"]');
    expect(submitButton.prop("disabled")).toBe(true);
    fillField(wrapper, "register-first-name", "Ada");
    fillField(wrapper, "register-last-name", "Lovelace");
    fillField(wrapper, "register-mobile", "9876543210");
    fillField(wrapper, "register-password", "Password1!");
    expect(wrapper.find('button[type="submit"]').prop("disabled")).toBe(false);
  });

  it("provides a findButton helper", () => {
    expect(typeof findButton).toBe("function");
  });
});
