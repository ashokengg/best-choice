import React, { act } from "react";
import { mount } from "enzyme";
import ChatAssistant from "./ChatAssistant";
import { AccountRoleProvider } from "../context/AccountRoleContext";
import { TEXT } from "../constants";
import { collectText, flush, findButton, mockFetch } from "../../testUtils";

function renderChat(role: string = "customer") {
  mockFetch({ "/api/auth/me": { json: { user: { role } } } });
  return mount(
    <AccountRoleProvider>
      <ChatAssistant />
    </AccountRoleProvider>,
  );
}

async function openChat(wrapper: ReturnType<typeof mount>) {
  await flush();
  wrapper.update();
  const launcher = wrapper
    .find("button")
    .filterWhere((b) => b.prop("aria-label") === TEXT.chat.open);
  act(() => {
    (launcher.prop("onClick") as () => void)();
  });
  wrapper.update();
}

describe("ChatAssistant", () => {
  afterEach(() => jest.restoreAllMocks());

  it("renders the launcher and opens the chat panel", async () => {
    const wrapper = renderChat();
    await openChat(wrapper);
    expect(wrapper.find('section[role="dialog"]')).toHaveLength(1);
    expect(collectText(wrapper.find('section[role="dialog"]'))).toContain(
      TEXT.chat.welcome,
    );
    expect(wrapper.find('section[role="dialog"]').prop("aria-label")).toBe(
      TEXT.chat.title,
    );
  });

  it("sends a message and replies about a matching product", async () => {
    const wrapper = renderChat();
    await openChat(wrapper);

    const input = wrapper.find("input#chat-message");
    act(() => {
      (input.prop("onChange") as (e: unknown) => void)({
        target: { value: "tell me about dosa" },
      });
    });
    wrapper.update();
    const form = wrapper.find("form");
    act(() => {
      (form.prop("onSubmit") as (e: unknown) => void)({
        preventDefault: () => {},
      });
    });
    wrapper.update();

    const conversation = collectText(wrapper.find(".conversation"));
    expect(conversation).toContain("Golden crisp, airy bliss");
  });

  it("does not send when the input is only whitespace", async () => {
    const wrapper = renderChat();
    await openChat(wrapper);
    const form = wrapper.find("form");
    act(() => {
      (form.prop("onSubmit") as (e: unknown) => void)({
        preventDefault: () => {},
      });
    });
    wrapper.update();
    expect(wrapper.find("article")).toHaveLength(1);
  });

  it("answers quick questions", async () => {
    const wrapper = renderChat();
    await openChat(wrapper);
    const quick = wrapper
      .find("button")
      .filterWhere((b) => collectText(b) === TEXT.chat.menuQuestion);
    expect(quick).toHaveLength(1);
    act(() => {
      (quick.prop("onClick") as () => void)();
    });
    wrapper.update();
    expect(collectText(wrapper.find(".conversation"))).toContain(
      TEXT.chat.menuReply,
    );
  });

  it("handles greeting, orders, cart, delivery and fallback intents", async () => {
    async function ask(text: string) {
      const wrapper = renderChat();
      await openChat(wrapper);
      const input = wrapper.find("input#chat-message");
      act(() => {
        (input.prop("onChange") as (e: unknown) => void)({
          target: { value: text },
        });
      });
      wrapper.update();
      act(() => {
        (wrapper.find("form").prop("onSubmit") as (e: unknown) => void)({
          preventDefault: () => {},
        });
      });
      wrapper.update();
      return collectText(wrapper.find(".conversation"));
    }

    expect(await ask("hello")).toContain(TEXT.chat.greetingReply);
    expect(await ask("track my order")).toContain(TEXT.chat.ordersReply);
    expect(await ask("open cart")).toContain(TEXT.chat.orderReply);
    expect(await ask("what are your hours")).toContain(
      TEXT.chat.unspecifiedReply,
    );
    expect(await ask("xyzzy")).toContain(TEXT.chat.fallbackReply);
    const favouriteText = await ask("show my favourites");
    expect(favouriteText).toContain(TEXT.chat.favoritesReply);
  });

  it("does not offer favourites links to privileged accounts", async () => {
    const wrapper = renderChat("shopkeeper");
    await openChat(wrapper);
    const input = wrapper.find("input#chat-message");
    act(() => {
      (input.prop("onChange") as (e: unknown) => void)({
        target: { value: "show favourites" },
      });
    });
    wrapper.update();
    act(() => {
      (wrapper.find("form").prop("onSubmit") as (e: unknown) => void)({
        preventDefault: () => {},
      });
    });
    wrapper.update();
    const text = collectText(wrapper.find(".conversation"));
    expect(text).not.toContain(TEXT.chat.favoritesReply);
    expect(text).toContain(TEXT.chat.fallbackReply);
  });

  it("closes the panel when the close button is clicked", async () => {
    const wrapper = renderChat();
    await openChat(wrapper);
    const close = wrapper
      .find("button")
      .filterWhere((b) => b.prop("aria-label") === TEXT.chat.close);
    expect(close.length).toBeGreaterThan(0);
    act(() => {
      (close.at(0).prop("onClick") as () => void)();
    });
    wrapper.update();
    expect(wrapper.find('section[role="dialog"]')).toHaveLength(0);
  });
});
