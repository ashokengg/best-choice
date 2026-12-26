import React, { act } from "react";
import { mount } from "enzyme";
import { AvailabilityProvider, useAvailability } from "./AvailabilityContext";
import { DEFAULT_AVAILABILITY } from "../config/availability";
import { TEXT } from "../constants";
import { flush, jsonResponse, mockFetch } from "../../testUtils";

type Availability = ReturnType<typeof useAvailability>;

function createProbe() {
  const ref: { current: Availability | null } = { current: null };
  function Probe() {
    ref.current = useAvailability();
    return null;
  }
  return {
    ref,
    render: () =>
      mount(
        <AvailabilityProvider>
          <Probe />
        </AvailabilityProvider>,
      ),
  };
}

describe("AvailabilityContext", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("uses defaults before the API responds and merges fetched availability", async () => {
    mockFetch({
      "/api/availability": {
        json: { availability: { dosa: true, bonda: false } },
      },
    });
    const { ref, render } = createProbe();
    render();
    expect(ref.current!.isAvailable("dosa")).toBe(false);
    await flush();
    expect(ref.current!.isAvailable("dosa")).toBe(true);
    expect(ref.current!.isAvailable("bonda")).toBe(false);
    expect(ref.current!.isAvailable("bajji")).toBe(DEFAULT_AVAILABILITY.bajji);
  });

  it("falls back to defaults when the initial fetch fails", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    (global as unknown as { fetch: jest.Mock }).fetch = jest.fn(() =>
      Promise.reject(new Error("net")),
    );
    const { ref, render } = createProbe();
    render();
    await flush();
    expect(ref.current!.isAvailable("bonda")).toBe(DEFAULT_AVAILABILITY.bonda);
    expect(warn).toHaveBeenCalled();
  });

  it("toggles a valid item through PATCH", async () => {
    const fetchMock = mockFetch({
      "/api/availability": {
        json: { availability: { ...DEFAULT_AVAILABILITY, bonda: false } },
      },
    });
    const { ref, render } = createProbe();
    render();
    await flush();
    fetchMock.mockClear();

    await act(async () => {
      await ref.current!.toggleAvailability("bonda");
    });

    const patchCall = fetchMock.mock.calls.find(
      ([, init]) => init?.method === "PATCH",
    );
    expect(patchCall).toBeTruthy();
    expect(JSON.parse(String(patchCall![1]!.body))).toEqual({
      slug: "bonda",
      isAvailable: true,
    });
    expect(ref.current!.isAvailable("bonda")).toBe(false);
    expect(ref.current!.availabilityError).toBe("");
  });

  it("ignores unknown slugs in toggleAvailability", async () => {
    const fetchMock = mockFetch({
      "/api/availability": { json: { availability: {} } },
    });
    const { ref, render } = createProbe();
    render();
    await flush();
    fetchMock.mockClear();
    await act(async () => {
      await ref.current!.toggleAvailability("does-not-exist");
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("records an error when the PATCH fails", async () => {
    const consoleError = jest
      .spyOn(console, "error")
      .mockImplementation(() => {});
    let call = 0;
    const fetchMock = jest.fn(() => {
      call += 1;
      if (call === 1)
        return Promise.resolve(jsonResponse({ availability: {} }));
      return Promise.resolve(jsonResponse({ error: "Nope" }, { status: 500 }));
    });
    (global as unknown as { fetch: typeof fetch }).fetch =
      fetchMock as unknown as typeof fetch;
    const { ref, render } = createProbe();
    render();
    await flush();
    await act(async () => {
      await ref.current!.toggleAvailability("bonda");
    });
    expect(ref.current!.availabilityError).toBe("Nope");
    consoleError.mockRestore();
  });

  it("enables management mode for shopkeeper accounts", async () => {
    mockFetch({
      "/api/availability": { json: { availability: {} } },
      "/api/auth/me": {
        json: { user: { role: "shopkeeper", email: "s@example.com" } },
      },
    });
    const { ref, render } = createProbe();
    render();
    await flush();
    await act(async () => {
      await ref.current!.toggleAvailabilityManagement();
    });
    expect(ref.current!.isManagingAvailability).toBe(true);
    expect(ref.current!.availabilityError).toBe("");
  });

  it("shows login prompt for 401 when toggling management", async () => {
    mockFetch({
      "/api/availability": { json: { availability: {} } },
      "/api/auth/me": { ok: false, status: 401, json: { error: "login" } },
    });
    const { ref, render } = createProbe();
    render();
    await flush();
    await act(async () => {
      await ref.current!.toggleAvailabilityManagement();
    });
    expect(ref.current!.isManagingAvailability).toBe(false);
    expect(ref.current!.availabilityError).toBe(
      TEXT.availability.loginToManage,
    );
  });

  it("shows access-required error for non-shopkeeper accounts", async () => {
    mockFetch({
      "/api/availability": { json: { availability: {} } },
      "/api/auth/me": { json: { user: { role: "customer" } } },
    });
    const { ref, render } = createProbe();
    render();
    await flush();
    await act(async () => {
      await ref.current!.toggleAvailabilityManagement();
    });
    expect(ref.current!.availabilityError).toBe(
      TEXT.availability.accessRequiredToManage,
    );
  });

  it("turns off management mode when already managing", async () => {
    mockFetch({
      "/api/availability": { json: { availability: {} } },
      "/api/auth/me": { json: { user: { role: "shopkeeper" } } },
    });
    const { ref, render } = createProbe();
    render();
    await flush();
    await act(async () => {
      await ref.current!.toggleAvailabilityManagement();
    });
    await act(async () => {
      await ref.current!.toggleAvailabilityManagement();
    });
    expect(ref.current!.isManagingAvailability).toBe(false);
  });

  it("throws when useAvailability is used outside the provider", () => {
    const consoleError = jest
      .spyOn(console, "error")
      .mockImplementation(() => {});
    function Bad() {
      useAvailability();
      return null;
    }
    expect(() => mount(<Bad />)).toThrow(
      "useAvailability must be used within an AvailabilityProvider",
    );
    consoleError.mockRestore();
  });
});
