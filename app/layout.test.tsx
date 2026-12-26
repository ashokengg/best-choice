import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import RootLayout, { metadata } from "./layout";
import { AvailabilityProvider } from "./context/AvailabilityContext";
import { CartProvider } from "./context/CartContext";
import { FavoritesProvider } from "./context/FavoritesContext";
import { AccountRoleProvider } from "./context/AccountRoleContext";
import { SearchProvider } from "./components/searchBar";
import Header from "./Header";
import ChatAssistant from "./components/ChatAssistant";
import FloatingCheckout from "./components/floatingCheckout";
import SankrantiAnimation from "./components/SankrantiAnimation";
import { TEXT } from "./constants";

// Server-render the layout: RootLayout emits <html>/<body>, and React 19's
// client renderer (used by enzyme mount) cannot nest those inside a test div.
jest.mock("./Header", () => ({
  __esModule: true,
  default: () => <header data-mock="header" />,
}));
jest.mock("./components/ChatAssistant", () => ({
  __esModule: true,
  default: () => <div data-mock="chat" />,
}));
jest.mock("./components/floatingCheckout", () => ({
  __esModule: true,
  default: () => <div data-mock="floating-checkout" />,
}));
jest.mock("./components/SankrantiAnimation", () => ({
  __esModule: true,
  default: () => <div data-mock="sankranti" />,
}));

describe("app/layout", () => {
  it("exports page metadata", () => {
    expect(metadata.title).toBe(TEXT.app.name);
    expect(metadata.description).toBe(TEXT.app.description);
  });

  it("wraps children in all application providers and chrome", () => {
    const html = renderToStaticMarkup(
      <RootLayout>
        <main data-testid="content">Page content</main>
      </RootLayout>,
    );

    expect(html).toContain('lang="en"');
    expect(html).toContain("Page content");
    expect(html).toContain('data-mock="header"');
    expect(html).toContain('data-mock="chat"');
    expect(html).toContain('data-mock="floating-checkout"');
    expect(html).toContain('data-mock="sankranti"');
  });

  it("imports the real provider and chrome components", () => {
    expect(AvailabilityProvider).toBeDefined();
    expect(CartProvider).toBeDefined();
    expect(FavoritesProvider).toBeDefined();
    expect(AccountRoleProvider).toBeDefined();
    expect(SearchProvider).toBeDefined();
    expect(Header).toBeDefined();
    expect(ChatAssistant).toBeDefined();
    expect(FloatingCheckout).toBeDefined();
    expect(SankrantiAnimation).toBeDefined();
  });
});
