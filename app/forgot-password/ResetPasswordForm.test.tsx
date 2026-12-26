import React, { act } from "react";
import { mount } from "enzyme";
import ResetPasswordForm from "./ResetPasswordForm";
import { TEXT } from "../constants";
import { collectText, findButton, mockFetch } from "../../testUtils";

function fill(wrapper: ReturnType<typeof mount>, index: number, value: string) {
  const input = wrapper.find("input").at(index);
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

describe("app/forgot-password/ResetPasswordForm", () => {
  it("renders the forgot-password view without a token", () => {
    const wrapper = mount(<ResetPasswordForm token="" />);
    expect(collectText(wrapper)).toContain(TEXT.auth.forgotPasswordTitle);
    expect(wrapper.find("input")).toHaveLength(1);
    expect(collectText(findButton(wrapper, TEXT.auth.sendResetLink))).toBe(
      TEXT.auth.sendResetLink,
    );
  });

  it("renders the reset-password view with a token", () => {
    const wrapper = mount(<ResetPasswordForm token="abc123" />);
    expect(collectText(wrapper)).toContain(TEXT.auth.resetPasswordTitle);
    expect(wrapper.find("input")).toHaveLength(2);
    expect(findButton(wrapper, TEXT.auth.resetPassword)).toHaveLength(1);
  });

  it("requests a password reset email", async () => {
    const fetchMock = mockFetch({
      "POST /api/auth/forgot-password": {
        json: { message: "Check your email" },
      },
    });
    const wrapper = mount(<ResetPasswordForm token="" />);
    fill(wrapper, 0, "ada@example.com");
    await submit(wrapper);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/auth/forgot-password",
      expect.objectContaining({ method: "POST" }),
    );
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]!.body))).toEqual({
      email: "ada@example.com",
    });
    expect(collectText(wrapper)).toContain("Check your email");
  });

  it("uses the default message when the API sends none", async () => {
    mockFetch({ "POST /api/auth/forgot-password": { json: {} } });
    const wrapper = mount(<ResetPasswordForm token="" />);
    fill(wrapper, 0, "ada@example.com");
    await submit(wrapper);
    expect(collectText(wrapper)).toContain(TEXT.auth.resetEmailIfRegistered);
  });

  it("rejects mismatched passwords", async () => {
    const fetchMock = mockFetch({});
    const wrapper = mount(<ResetPasswordForm token="abc123" />);
    fill(wrapper, 0, "Password1!");
    fill(wrapper, 1, "Password2!");
    await submit(wrapper);
    expect(collectText(wrapper.find('[role="alert"]'))).toBe(
      TEXT.auth.passwordsDoNotMatch,
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("submits a new password with the token", async () => {
    const fetchMock = mockFetch({
      "POST /api/auth/reset-password": {
        json: { message: "Password updated" },
      },
    });
    const wrapper = mount(<ResetPasswordForm token="abc123" />);
    fill(wrapper, 0, "Password1!");
    fill(wrapper, 1, "Password1!");
    await submit(wrapper);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/auth/reset-password",
      expect.objectContaining({ method: "POST" }),
    );
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]!.body))).toEqual({
      token: "abc123",
      password: "Password1!",
    });
    expect(collectText(wrapper)).toContain("Password updated");
  });

  it("shows API errors and fallbacks", async () => {
    mockFetch({
      "POST /api/auth/forgot-password": {
        ok: false,
        status: 503,
        json: { error: "Email not configured" },
      },
    });
    const wrapper = mount(<ResetPasswordForm token="" />);
    fill(wrapper, 0, "ada@example.com");
    await submit(wrapper);
    expect(collectText(wrapper.find('[role="alert"]'))).toBe(
      "Email not configured",
    );

    (global as unknown as { fetch: jest.Mock }).fetch = jest.fn(() =>
      Promise.reject(new Error("net")),
    );
    const wrapper2 = mount(<ResetPasswordForm token="" />);
    fill(wrapper2, 0, "ada@example.com");
    await submit(wrapper2);
    expect(collectText(wrapper2.find('[role="alert"]'))).toBe("net");
  });

  it("shows the loading label while submitting", async () => {
    let resolveFetch: (value: unknown) => void = () => {};
    (global as unknown as { fetch: jest.Mock }).fetch = jest.fn(
      () =>
        new Promise((resolve) => {
          resolveFetch = resolve;
        }),
    );
    const wrapper = mount(<ResetPasswordForm token="" />);
    fill(wrapper, 0, "ada@example.com");
    await act(async () => {
      (wrapper.find("form").prop("onSubmit") as (e: unknown) => void)({
        preventDefault: () => {},
      });
    });
    wrapper.update();
    expect(collectText(wrapper.find('button[type="submit"]'))).toBe(
      TEXT.auth.resetLoading,
    );
    await act(async () => {
      resolveFetch({
        ok: true,
        status: 200,
        json: async () => ({ message: "ok" }),
      });
    });
  });

  it("links back to login", () => {
    const wrapper = mount(<ResetPasswordForm token="" />);
    expect(wrapper.find("a").prop("href")).toBe("/login");
  });
});
