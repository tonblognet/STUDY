import assert from "node:assert/strict";

export const axeVersion = "4.14.0";
export const publicRoutes = [
  "/",
  "/account/saved",
  "/programs",
  "/admissions/2027",
  "/programs/academy-gps-40-05-03-full-time",
  "/programs?level=master",
  "/programs?level=postgraduate",
  "/programs?level=college",
  "/universities",
  "/colleges",
  "/colleges/college-109606",
  "/programs/mpei-applied-informatics",
  "/programs/rudn-applied-math",
  "/universities/rudn",
  "/universities/hse",
  "/programs/hse-math",
  "/programs/hse-moscow-actor-520501",
  "/match",
  "/compare",
  "/methodology",
  "/faq",
  "/pricing",
  "/support",
  "/privacy",
  "/about",
  "/login",
  "/register",
  "/forgot-password",
  "/verify-email",
  "/reset-password",
];

export const themes = ["light", "dark"];

/** Every route in both colour themes: contrast is a property of the theme. */
export function accessibilityCases(width) {
  assert.ok([1440, 390].includes(width), "Unsupported audit viewport");
  return themes.flatMap((theme) =>
    publicRoutes.flatMap((route) => {
      const states = ["page"];
      if (route === "/universities/hse") states.push("hse-campus-open");
      // On a phone the filters are a panel that opens from a button.
      if (width === 390 && ["/programs", "/universities"].includes(route))
        states.push("filters-open");
      return states.map((state) => ({ route, state, width, theme }));
    }),
  );
}

export function validateAccessibilityReports(reports) {
  assert.ok(Array.isArray(reports), "Audit must return an array");
  const expected = [1440, 390].flatMap(accessibilityCases);
  assert.equal(reports.length, expected.length, "Incomplete audit matrix");
  const key = ({ route, state, width, theme }) =>
    `${width}:${theme}:${route}:${state}`;
  const seen = new Set();
  for (const report of reports) {
    const identity = key(report);
    assert.ok(
      expected.some((item) => key(item) === identity),
      "Unknown audit case",
    );
    assert.ok(!seen.has(identity), "Duplicate audit case");
    seen.add(identity);
    assert.equal(report.error, null, `${identity}: browser execution failed`);
    assert.equal(report.engineVersion, axeVersion, "Unexpected axe engine");
    assert.ok(Array.isArray(report.violations), "Missing violation results");
    assert.ok(
      Array.isArray(report.incomplete),
      "Missing manual-review results",
    );
    assert.equal(
      report.keyboardPassed,
      true,
      `${identity}: keyboard check failed`,
    );
    assert.equal(
      report.violations.length,
      0,
      `${identity}: accessibility violations`,
    );
  }
}
