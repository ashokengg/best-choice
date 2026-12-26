jest.mock("next/navigation", () => ({
  notFound: jest.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));

jest.mock("../components/items/ItemDetails", () => ({
  __esModule: true,
  default: ({ slug }: { slug: string }) => <div data-slug={slug} />,
}));

import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { notFound } from "next/navigation";
import ProductPage from "./page";

describe("app/[slug] page", () => {
  beforeEach(() => jest.clearAllMocks());

  it("renders ItemDetails for a known product slug", async () => {
    const element = await ProductPage({
      params: Promise.resolve({ slug: "dosa" }),
    });
    const html = renderToStaticMarkup(element);
    expect(html).toContain('data-slug="dosa"');
    expect(notFound).not.toHaveBeenCalled();
  });

  it("calls notFound for an unknown slug", async () => {
    await expect(
      ProductPage({ params: Promise.resolve({ slug: "unknown" }) }),
    ).rejects.toThrow("NEXT_NOT_FOUND");
    expect(notFound).toHaveBeenCalledTimes(1);
  });
});
