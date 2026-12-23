export default async function checkAccessibility(page, config) {
  const origin = new URL(page.url()).origin;
  if (origin !== "http://127.0.0.1:3100")
    throw new Error("Accessibility checks require the snapshot preview");
  const context = await page
    .context()
    .browser()
    .newContext({
      viewport: { width: config.width, height: 1000 },
      reducedMotion: "reduce",
    });
  const tab = await context.newPage();
  tab.setDefaultTimeout(10_000);
  tab.setDefaultNavigationTimeout(20_000);
  const errors = [];
  const reports = [];
  tab.on("pageerror", () => errors.push("pageerror"));
  tab.on("response", (response) => {
    if (response.url().startsWith(origin) && response.status() >= 500)
      errors.push("same-origin 5xx");
  });
  const confirm = (condition) => {
    if (!condition) throw new Error("Accessibility interaction failed");
  };
  try {
    for (const item of config.cases) {
      const report = {
        ...item,
        error: null,
        keyboardPassed: false,
        engineVersion: null,
        browserVersion: context.browser().version(),
        violations: [],
        incomplete: [],
      };
      errors.length = 0;
      let phase = "navigation";
      try {
        // No saved choice in a fresh context: the theme follows the system.
        await tab.emulateMedia({ colorScheme: item.theme });
        const response = await tab.goto(`${origin}${item.route}`, {
          waitUntil: "domcontentloaded",
        });
        confirm(response?.status() === 200);
        await tab.getByRole("main").waitFor({ state: "visible" });
        confirm(
          (await tab.locator("html").getAttribute("data-theme")) === item.theme,
        );
        await tab
          .getByRole("heading", { level: 1 })
          .first()
          .waitFor({ state: "visible" });
        phase = "font_loading";
        await tab.evaluate(() => document.fonts.ready.then(() => undefined));
        let opener = null,
          panel = null;
        if (item.route === "/" && item.state === "page") {
          phase = "skip_link";
          await tab.keyboard.press("Tab");
          const skip = tab.getByRole("link", { name: "Перейти к содержимому" });
          confirm(
            await skip.evaluate(
              (element) => element === document.activeElement,
            ),
          );
          await tab.keyboard.press("Enter");
          confirm(
            await tab
              .getByRole("main")
              .evaluate((element) => element === document.activeElement),
          );
        }
        if (item.state === "hse-campus-open") {
          phase = "hse_campus";
          const summary = tab.locator("summary").filter({ hasText: /^Пермь$/ });
          await summary.click();
          await summary
            .locator("..")
            .getByRole("heading", { name: "Приёмная кампания 2026" })
            .waitFor({ state: "visible" });
        } else if (item.state === "filters-open") {
          phase = "filters_panel";
          opener = tab.locator('button[aria-controls="catalog-filters"]');
          panel = tab.locator("#catalog-filters");
          confirm((await opener.getAttribute("aria-expanded")) === "false");
          confirm(await panel.isHidden());
          await opener.press("Enter");
          await panel.waitFor({ state: "visible" });
          confirm((await opener.getAttribute("aria-expanded")) === "true");
          confirm(
            (await opener.getAttribute("aria-controls")) === "catalog-filters",
          );
          phase = "filters_keyboard";
          // The first control of the panel is the next tab stop.
          await tab.keyboard.press("Tab");
          confirm(
            await panel.evaluate((element) =>
              element.contains(document.activeElement),
            ),
          );
        }
        if (item.route === "/match") {
          phase = "match_scores";
          const subjects = tab.getByRole("group", { name: "Предметы" });
          await subjects.waitFor();
          confirm(
            (await subjects
              .getByRole("checkbox", { checked: true })
              .count()) === 0,
          );
          for (const [subject, score] of [
            ["Русский язык", "82"],
            ["Математика", "84"],
            ["Информатика", "88"],
          ]) {
            await subjects.getByText(subject, { exact: true }).click();
            await tab.locator(`[id="match-${subject}"]`).fill(score);
          }
          await tab.locator("ol.ledger > li").first().waitFor();
        }
        phase = "axe_injection";
        await tab.addScriptTag({ path: config.axePath });
        phase = "axe_scan";
        const result = await tab.evaluate(async () => {
          window.axe.configure({ noHtml: true });
          const results = await window.axe.run(document, {
            runOnly: {
              type: "tag",
              values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
            },
            resultTypes: ["violations", "incomplete"],
            iframes: false,
          });
          const compact = (rules) =>
            rules.map((rule) => ({
              id: rule.id,
              impact: rule.impact,
              help: rule.help,
              helpUrl: rule.helpUrl,
              affectedNodes: rule.nodes.length,
              selectorsTruncated: rule.nodes.length > 20,
              nodes: rule.nodes.slice(0, 20).map((node) => ({
                target: node.target,
                failureSummary: node.failureSummary,
              })),
            }));
          return {
            engineVersion: window.axe.version,
            violations: compact(results.violations),
            incomplete: compact(results.incomplete),
          };
        });
        Object.assign(report, result);
        if (
          item.route === "/" ||
          item.route === "/match" ||
          item.state === "filters-open"
        ) {
          phase = "layout_evidence";
          confirm(
            await tab.evaluate(
              () =>
                document.documentElement.scrollWidth <= window.innerWidth + 1,
            ),
          );
          if (item.route === "/match")
            await tab
              .locator("ol.ledger > li")
              .first()
              .scrollIntoViewIfNeeded();
          if (item.route !== "/")
            await tab.screenshot({
              path: `output/playwright/accessibility-${item.route === "/match" ? "match" : `filters${item.route.replaceAll("/", "-")}`}-${item.width}-${item.theme}.png`,
            });
        }
        if (opener) {
          phase = "panel_close";
          await opener.press("Enter");
          await panel.waitFor({ state: "hidden" });
          confirm((await opener.getAttribute("aria-expanded")) === "false");
        }
        phase = "runtime_errors";
        confirm(errors.length === 0);
        report.keyboardPassed = true;
      } catch {
        report.error = phase;
      }
      reports.push(report);
    }
  } finally {
    await context.close();
  }
  return reports;
}
