import assert from "node:assert/strict";
import { test } from "node:test";
import {
  accessibilityCases,
  axeVersion,
  validateAccessibilityReports,
} from "./public-accessibility-contract.mjs";

const complete = () =>
  [1440, 390].flatMap(accessibilityCases).map((item) => ({
    ...item,
    error: null,
    keyboardPassed: true,
    engineVersion: axeVersion,
    violations: [],
    incomplete: [],
  }));
test("audit covers public pages and opened panels at both viewport widths", () => {
  const reports = complete();
  // 27 routes at two widths, the opened HSE campus at both and the filter
  // panel of two catalogs on a phone; all of it in the light and dark themes.
  assert.equal(reports.length, (27 * 2 + 2 + 2) * 2);
  validateAccessibilityReports(reports);
  reports[0].incomplete.push({ id: "manual-review-required" });
  validateAccessibilityReports(reports);
});
test("the filter panel is audited open on a phone only", () => {
  for (const width of [1440, 390]) {
    const states = accessibilityCases(width)
      .filter((item) => item.route === "/programs" && item.theme === "dark")
      .map((item) => item.state);
    assert.deepEqual(
      states,
      width === 390 ? ["page", "filters-open"] : ["page"],
    );
    assert.deepEqual(
      accessibilityCases(width)
        .filter((item) => item.route === "/")
        .map((item) => `${item.theme}:${item.state}`),
      ["light:page", "dark:page"],
    );
  }
});
test("partial, duplicated, unexpected and failed browser evidence cannot pass", () => {
  for (const mutate of [
    (rows) => rows.pop(),
    (rows) => {
      rows[1] = { ...rows[0] };
    },
    (rows) => {
      rows[0].route = "/account";
    },
    (rows) => {
      rows[0].error = "script_injection_failed";
    },
    (rows) => {
      rows[0].keyboardPassed = false;
    },
    (rows) => {
      rows[0].engineVersion = "unknown";
    },
    (rows) => {
      rows[0].violations.push({ id: "color-contrast" });
    },
    (rows) => {
      delete rows[0].incomplete;
    },
  ]) {
    const rows = complete();
    mutate(rows);
    assert.throws(() => validateAccessibilityReports(rows));
  }
  assert.throws(() => accessibilityCases(800));
});
