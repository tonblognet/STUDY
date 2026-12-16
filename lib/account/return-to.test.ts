import { expect, it } from "vitest";
import { afterLogin } from "./client";

it("возвращает после входа только на известные страницы сервиса", () => {
  expect(afterLogin("?returnTo=/pricing")).toBe("/pricing");
  expect(afterLogin("?returnTo=%2Faccount%2Fsaved")).toBe("/account/saved");
  for (const search of [
    "",
    "?returnTo=//example.org",
    "?returnTo=https://example.org",
    "?returnTo=/login",
    "?returnTo=/account/saved%3Fredirect=1",
  ]) {
    expect(afterLogin(search)).toBe("/account");
  }
});
