import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ForgotPasswordPage from "./page";

describe("app/forgot-password page", () => {
  it("passes the token to ResetPasswordForm", async () => {
    const element = await ForgotPasswordPage({
      searchParams: Promise.resolve({ token: "abc123" }),
    });
    const json = JSON.stringify(element);
    expect(json).toContain("abc123");
  });

  it("defaults the token to an empty string", async () => {
    const element = await ForgotPasswordPage({
      searchParams: Promise.resolve({}),
    });
    expect((element.props as { token?: string }).token).toBe("");
    expect(renderToStaticMarkup(element)).toBeTruthy();
  });
});
