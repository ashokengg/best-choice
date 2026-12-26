import React from "react";
import { mount } from "enzyme";
import { AccountRoleProvider, useAccountRole } from "./AccountRoleContext";
import { flush, mockFetch } from "../../testUtils";

type Account = ReturnType<typeof useAccountRole>;

function createProbe() {
  const ref: { current: Account | null } = { current: null };
  function Probe() {
    ref.current = useAccountRole();
    return null;
  }
  return {
    ref,
    render: () =>
      mount(
        <AccountRoleProvider>
          <Probe />
        </AccountRoleProvider>,
      ),
  };
}

describe("AccountRoleContext", () => {
  afterEach(() => jest.restoreAllMocks());

  it("starts loading and resolves to customer for a customer account", async () => {
    mockFetch({
      "/api/auth/me": {
        json: { user: { role: "customer", email: "c@example.com" } },
      },
    });
    const { ref, render } = createProbe();
    render();
    expect(ref.current!.isLoading).toBe(true);
    await flush();
    expect(ref.current!.isLoading).toBe(false);
    expect(ref.current!.role).toBe("customer");
    expect(ref.current!.isPrivileged).toBe(false);
    expect(ref.current!.canUseFavorites).toBe(true);
  });

  it("resolves to null role and no favorites on 401", async () => {
    mockFetch({
      "/api/auth/me": { ok: false, status: 401, json: { error: "log in" } },
    });
    const { ref, render } = createProbe();
    render();
    await flush();
    expect(ref.current!.role).toBeNull();
    expect(ref.current!.isPrivileged).toBe(false);
    expect(ref.current!.canUseFavorites).toBe(true);
  });

  it("resolves to shopkeeper and disables favorites", async () => {
    mockFetch({
      "/api/auth/me": {
        json: { user: { role: "shopkeeper", email: "s@example.com" } },
      },
    });
    const { ref, render } = createProbe();
    render();
    await flush();
    expect(ref.current!.role).toBe("shopkeeper");
    expect(ref.current!.isPrivileged).toBe(true);
    expect(ref.current!.canUseFavorites).toBe(false);
  });

  it("resolves to admin for admin accounts", async () => {
    mockFetch({
      "/api/auth/me": {
        json: { user: { role: "admin", email: "asokengg98@gmail.com" } },
      },
    });
    const { ref, render } = createProbe();
    render();
    await flush();
    expect(ref.current!.role).toBe("admin");
    expect(ref.current!.isPrivileged).toBe(true);
    expect(ref.current!.canUseFavorites).toBe(false);
  });

  it("falls back to customer when role is missing", async () => {
    mockFetch({ "/api/auth/me": { json: { user: {} } } });
    const { ref, render } = createProbe();
    render();
    await flush();
    expect(ref.current!.role).toBe("customer");
  });

  it("handles network failure by clearing role and stopping loading", async () => {
    const consoleError = jest
      .spyOn(console, "error")
      .mockImplementation(() => {});
    (global as unknown as { fetch: jest.Mock }).fetch = jest.fn(() =>
      Promise.reject(new Error("net")),
    );
    const { ref, render } = createProbe();
    render();
    await flush();
    expect(ref.current!.role).toBeNull();
    expect(ref.current!.isLoading).toBe(false);
    consoleError.mockRestore();
  });

  it("handles non-ok non-401 responses", async () => {
    mockFetch({
      "/api/auth/me": { ok: false, status: 500, json: { error: "boom" } },
    });
    const { ref, render } = createProbe();
    render();
    await flush();
    expect(ref.current!.role).toBeNull();
  });

  it("throws when useAccountRole is used outside the provider", () => {
    const consoleError = jest
      .spyOn(console, "error")
      .mockImplementation(() => {});
    function Bad() {
      useAccountRole();
      return null;
    }
    expect(() => mount(<Bad />)).toThrow(
      "useAccountRole must be used within AccountRoleProvider",
    );
    consoleError.mockRestore();
  });
});
