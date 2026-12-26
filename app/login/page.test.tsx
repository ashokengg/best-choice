import React, { act } from "react";
import { mount } from "enzyme";
import LoginPage from "./page";
import { TEXT } from "../constants";
import { collectText, findButton, mockFetch } from "../../testUtils";
import {
  resetRouter,
  router,
  setSearchParams,
  setPathname,
} from "../../__mocks__/nextNavigationMock";

function renderLogin() {
  return mount(<LoginPage />);
}

function fill(
  wrapper: ReturnType<typeof mount>,
  identifier: string,
  password: string,
) {
  const inputs = wrapper.find("input");
  act(() => {
    (inputs.at(0).prop("onChange") as (e: unknown) => void)({
      target: { value: identifier },
    });
    (inputs.at(1).prop("onChange") as (e: unknown) => void)({
      target: { value: password },
    });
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

describe("app/login page", () => {
  beforeEach(() => {
    resetRouter();
    setPathname("/login");
    setSearchParams("");
  });

  it("renders the login form and links", () => {
    const wrapper = renderLogin();
    expect(wrapper.find("input")).toHaveLength(2);
    expect(wrapper.find("a").map((a) => a.prop("href"))).toEqual([
      "/register",
      "/forgot-password",
    ]);
    expect(collectText(wrapper)).toContain(TEXT.auth.loginSubtitle);
  });

  it("disables submit until both fields are filled", () => {
    const wrapper = renderLogin();
    const submitButton = wrapper.find('button[type="submit"]');
    expect(submitButton.prop("disabled")).toBe(true);
    fill(wrapper, "user@example.com", "pw");
    expect(wrapper.find('button[type="submit"]').prop("disabled")).toBe(false);
  });

  it("rejects invalid identifiers before calling the API", async () => {
    const fetchMock = mockFetch({});
    const wrapper = renderLogin();
    fill(wrapper, "invalid", "pw");
    await submit(wrapper);
    expect(collectText(wrapper.find('[role="alert"]'))).toBe(
      TEXT.auth.invalidLoginInput,
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("logs in with an email identifier and redirects home", async () => {
    const fetchMock = mockFetch({
      "POST /api/auth/login": { json: { user: { id: "user-1" } } },
    });
    const wrapper = renderLogin();
    fill(wrapper, "user@example.com", "Password1!");
    await submit(wrapper);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/auth/login",
      expect.objectContaining({ method: "POST" }),
    );
    const body = JSON.parse(String(fetchMock.mock.calls[0][1]!.body));
    expect(body).toEqual({
      identifier: "user@example.com",
      password: "Password1!",
    });
    expect(router.push).toHaveBeenCalledWith("/");
  });

  it("accepts a 10-digit mobile identifier", async () => {
    mockFetch({ "POST /api/auth/login": { json: { user: {} } } });
    const wrapper = renderLogin();
    fill(wrapper, "9876543210", "pw");
    await submit(wrapper);
    expect(router.push).toHaveBeenCalledWith("/");
  });

  it.each(["/shopkeeper/orders", "/admin"])(
    "honours the safe next redirect %s",
    async (next) => {
      setSearchParams({ next });
      mockFetch({ "POST /api/auth/login": { json: { user: {} } } });
      const wrapper = renderLogin();
      fill(wrapper, "user@example.com", "pw");
      await submit(wrapper);
      expect(router.push).toHaveBeenCalledWith(next);
    },
  );

  it("ignores unsafe next redirects", async () => {
    setSearchParams({ next: "https://evil.example.com" });
    mockFetch({ "POST /api/auth/login": { json: { user: {} } } });
    const wrapper = renderLogin();
    fill(wrapper, "user@example.com", "pw");
    await submit(wrapper);
    expect(router.push).toHaveBeenCalledWith("/");
  });

  it("shows the API error message when login fails", async () => {
    mockFetch({
      "POST /api/auth/login": {
        ok: false,
        status: 401,
        json: { error: "Bad credentials" },
      },
    });
    const wrapper = renderLogin();
    fill(wrapper, "user@example.com", "wrong");
    await submit(wrapper);
    expect(collectText(wrapper.find('[role="alert"]'))).toBe("Bad credentials");
    expect(router.push).not.toHaveBeenCalled();
  });

  it("falls back to the generic error when the API error is empty", async () => {
    mockFetch({ "POST /api/auth/login": { ok: false, status: 500, json: {} } });
    const wrapper = renderLogin();
    fill(wrapper, "user@example.com", "pw");
    await submit(wrapper);
    expect(collectText(wrapper.find('[role="alert"]'))).toBe(
      TEXT.auth.unableToLogin,
    );
  });

  it("shows a server error when the request throws", async () => {
    (global as unknown as { fetch: jest.Mock }).fetch = jest.fn(() =>
      Promise.reject(new Error("net")),
    );
    const wrapper = renderLogin();
    fill(wrapper, "user@example.com", "pw");
    await submit(wrapper);
    expect(collectText(wrapper.find('[role="alert"]'))).toBe(
      TEXT.auth.serverUnavailable,
    );
  });

  it("shows the loading label while submitting", async () => {
    let resolveFetch: (value: unknown) => void = () => {};
    (global as unknown as { fetch: jest.Mock }).fetch = jest.fn(
      () =>
        new Promise((resolve) => {
          resolveFetch = resolve;
        }),
    );
    const wrapper = renderLogin();
    fill(wrapper, "user@example.com", "pw");
    act(() => {
      (wrapper.find("form").prop("onSubmit") as (e: unknown) => void)({
        preventDefault: () => {},
      });
    });
    wrapper.update();
    expect(collectText(wrapper.find('button[type="submit"]'))).toBe(
      TEXT.auth.loggingIn,
    );
    await act(async () => {
      resolveFetch({ ok: true, status: 200, json: async () => ({ user: {} }) });
    });
  });

  // keep helper referenced
  it("provides a findButton helper usable elsewhere", () => {
    expect(typeof findButton).toBe("function");
  });
});
