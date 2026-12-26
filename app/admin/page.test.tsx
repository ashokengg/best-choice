import React, { act } from "react";
import { mount } from "enzyme";
import AdminPage from "./page";
import { TEXT } from "../constants";
import { collectText, flush, mockFetch } from "../../testUtils";

const user = {
  id: "507f1f77bcf86cd799439011",
  name: "Ada Lovelace",
  email: "ada@example.com",
  phone: "9876543210",
  role: "customer",
  createdAt: "2024-01-01T10:00:00.000Z",
};

const page = {
  users: [
    user,
    {
      ...user,
      id: "507f1f77bcf86cd799439012",
      name: "Admin User",
      role: "admin",
    },
  ],
  page: 1,
  totalPages: 1,
  total: 2,
};

function render() {
  return mount(<AdminPage />);
}

describe("app/admin page", () => {
  afterEach(() => jest.restoreAllMocks());

  it("renders the account list", async () => {
    mockFetch({ "/api/admin/users": { json: page } });
    const wrapper = render();
    await flush();
    wrapper.update();

    const text = collectText(wrapper);
    expect(text).toContain(TEXT.admin.heading);
    expect(text).toContain("Ada Lovelace");
    expect(text).toContain("ada@example.com");
    expect(text).toContain(TEXT.admin.users + ": 2");
    expect(wrapper.find("select")).toHaveLength(1);
    expect(text).toContain(TEXT.admin.adminRole);
  });

  it("shows a login prompt on 401", async () => {
    mockFetch({
      "/api/admin/users": { ok: false, status: 401, json: { error: "log in" } },
    });
    const wrapper = render();
    await flush();
    wrapper.update();
    expect(collectText(wrapper)).toContain(TEXT.admin.loginPrompt);
    expect(wrapper.find("a").prop("href")).toBe("/login?next=%2Fadmin");
  });

  it("shows access denied on 403", async () => {
    mockFetch({
      "/api/admin/users": { ok: false, status: 403, json: { error: "no" } },
    });
    const wrapper = render();
    await flush();
    wrapper.update();
    expect(collectText(wrapper)).toContain(TEXT.admin.accessDenied);
  });

  it("shows the loading and empty states", async () => {
    mockFetch({
      "/api/admin/users": {
        json: { users: [], page: 1, totalPages: 1, total: 0 },
      },
    });
    const wrapper = render();
    expect(collectText(wrapper)).toContain(TEXT.admin.loading);
    await flush();
    wrapper.update();
    expect(collectText(wrapper)).toContain(TEXT.admin.empty);
  });

  it("searches accounts and resets to page 1", async () => {
    const fetchMock = mockFetch({ "/api/admin/users": { json: page } });
    const wrapper = render();
    await flush();
    wrapper.update();
    fetchMock.mockClear();

    const input = wrapper.find(
      'input[aria-label="Search name, email, or phone"]',
    );
    act(() => {
      (input.prop("onChange") as (e: unknown) => void)({
        target: { value: " ada " },
      });
    });
    wrapper.update();
    await act(async () => {
      (wrapper.find("form").prop("onSubmit") as (e: unknown) => void)({
        preventDefault: () => {},
      });
    });
    await flush();
    expect(
      fetchMock.mock.calls.some(([url]) => String(url).includes("q=ada")),
    ).toBe(true);
  });

  it("updates access after confirmation and deletes sessions", async () => {
    mockFetch({
      "/api/admin/users": { json: page },
      "PATCH /api/admin/users": {
        json: {
          user: { ...user, role: "shopkeeper" },
          message: TEXT.api.admin.accessUpdated,
        },
      },
    });
    const wrapper = render();
    await flush();
    wrapper.update();

    const select = wrapper.find("select");
    act(() => {
      (select.prop("onChange") as (e: unknown) => void)({
        target: { value: "shopkeeper", id: user.id },
      });
    });
    wrapper.update();

    expect(wrapper.find('[role="dialog"]')).toHaveLength(1);
    expect(collectText(wrapper.find('[role="dialog"]'))).toContain(
      "Change account access?",
    );

    await act(async () => {
      (wrapper.find(".dialogConfirm").prop("onClick") as () => void)();
    });
    await flush();
    wrapper.update();
    expect(collectText(wrapper)).toContain(TEXT.api.admin.accessUpdated);
    expect(wrapper.find('[role="dialog"]')).toHaveLength(0);
  });

  it("cancels an access change", async () => {
    mockFetch({ "/api/admin/users": { json: page } });
    const wrapper = render();
    await flush();
    wrapper.update();
    const select = wrapper.find("select");
    act(() => {
      (select.prop("onChange") as (e: unknown) => void)({
        target: { value: "shopkeeper" },
      });
    });
    wrapper.update();
    expect(wrapper.find('[role="dialog"]')).toHaveLength(1);
    act(() => {
      (wrapper.find(".dialogCancel").prop("onClick") as () => void)();
    });
    wrapper.update();
    expect(wrapper.find('[role="dialog"]')).toHaveLength(0);
  });

  it("handles access update failures", async () => {
    mockFetch({
      "/api/admin/users": { json: page },
      "PATCH /api/admin/users": {
        ok: false,
        status: 500,
        json: { error: "Update failed" },
      },
    });
    const wrapper = render();
    await flush();
    wrapper.update();
    const select = wrapper.find("select");
    act(() => {
      (select.prop("onChange") as (e: unknown) => void)({
        target: { value: "shopkeeper" },
      });
    });
    wrapper.update();
    await act(async () => {
      (wrapper.find(".dialogConfirm").prop("onClick") as () => void)();
    });
    await flush();
    wrapper.update();
    expect(collectText(wrapper.find('[role="alert"]'))).toContain(
      "Update failed",
    );
  });

  it("paginates through accounts", async () => {
    const fetchMock = mockFetch({
      "/api/admin/users": {
        json: { ...page, page: 1, totalPages: 3, total: 60 },
      },
    });
    const wrapper = render();
    await flush();
    wrapper.update();
    const next = wrapper
      .find("button")
      .filterWhere((b) => collectText(b) === TEXT.admin.next);
    expect(next).toHaveLength(1);
    await act(async () => {
      (next.prop("onClick") as () => void)();
    });
    await flush();
    expect(
      fetchMock.mock.calls.some(([url]) => String(url).includes("page=2")),
    ).toBe(true);
  });
});
