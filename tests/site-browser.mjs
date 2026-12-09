/**
 * Browser scenario of the public site (runs inside @playwright/cli).
 * Every route is opened at a phone and a desktop width and checked for one
 * main landmark and h1, no horizontal overflow and no runtime errors; the
 * flows a visitor actually uses are then exercised: search with filters on the
 * server, pagination, the mobile filter panel, a university page, a program
 * page and comparison.
 */
export default async function checkSite(page, fixture) {
  const origin = new URL(page.url()).origin;
  if (origin !== "http://127.0.0.1:3100")
    throw new Error("Site checks require the local snapshot preview");
  const reports = [];
  for (const width of [1440, 390]) {
    const context = await page
      .context()
      .browser()
      .newContext({ viewport: { width, height: 900 } });
    const tab = await context.newPage();
    tab.setDefaultTimeout(10_000);
    tab.setDefaultNavigationTimeout(30_000);
    const errors = [];
    tab.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
    tab.on("console", (message) => {
      if (message.type() === "error") errors.push(`console: ${message.text()}`);
    });
    tab.on("response", (response) => {
      if (response.url().startsWith(origin) && response.status() >= 500)
        errors.push(`5xx: ${response.url()}`);
    });
    const confirm = (condition, label) => {
      if (!condition) throw new Error(label);
    };
    const fits = () =>
      tab.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth + 1,
      );
    const open = async (route) => {
      const response = await tab.goto(`${origin}${route}`, {
        waitUntil: "domcontentloaded",
      });
      confirm(response?.status() === 200, `status ${route}`);
      await tab.getByRole("main").waitFor({ state: "visible" });
      await tab.evaluate(() => document.fonts.ready.then(() => undefined));
    };

    for (const route of fixture.routes) {
      const report = { route, width, passed: false, error: null };
      errors.length = 0;
      try {
        await open(route);
        confirm(
          (await tab.getByRole("heading", { level: 1 }).count()) === 1,
          "one h1",
        );
        confirm((await tab.getByRole("main").count()) === 1, "one main");
        confirm(await fits(), "horizontal overflow");
        // The phone gets the bottom tab bar, the desktop the top navigation.
        const tabbar = tab.getByRole("navigation", {
          name: "Основные разделы",
        });
        confirm(
          (await tabbar.isVisible()) === width < 1024,
          "tab bar visibility",
        );
        confirm(
          !/Нет данных|Программы ещё не добавлены/.test(
            await tab.getByRole("main").innerText(),
          ),
          "placeholder for missing data",
        );
        confirm(errors.length === 0, errors.join("; "));
        report.passed = true;
      } catch (error) {
        report.error = String(error?.message ?? error).slice(0, 300);
      }
      reports.push(report);
    }

    const flow = async (name, run) => {
      const report = {
        route: `flow:${name}`,
        width,
        passed: false,
        error: null,
      };
      errors.length = 0;
      try {
        await run();
        confirm(await fits(), "horizontal overflow");
        confirm(errors.length === 0, errors.join("; "));
        report.passed = true;
      } catch (error) {
        report.error = String(error?.message ?? error).slice(0, 300);
      }
      reports.push(report);
    };

    await flow("search-filters", async () => {
      await open("/programs");
      const rows = tab.locator("ol.ledger > li");
      // The list can arrive after the page shell: wait for the last row.
      await rows.nth(19).waitFor();
      confirm((await rows.count()) === 20, "first page has 20 rows");
      const search = tab.getByRole("searchbox", {
        name: "Название программы, код направления или вуз",
      });
      await search.fill("лингвистика");
      await search.press("Enter");
      await tab.waitForURL(/[?&]q=/);
      await tab.getByText(/^Найдено: /).waitFor();
      // A level is a link: the address carries the whole state.
      await tab
        .getByRole("navigation", { name: "Уровень образования" })
        .getByRole("link", { name: /^Бакалавриат/ })
        .click();
      await tab.waitForURL(/level=bachelor/);
      if (width < 1024) {
        const toggle = tab.locator('button[aria-controls="catalog-filters"]');
        confirm(
          (await toggle.getAttribute("aria-expanded")) === "false",
          "filters start closed on a phone",
        );
        await toggle.click();
        confirm(
          (await toggle.getAttribute("aria-expanded")) === "true",
          "filters open",
        );
      }
      await tab.getByLabel("Город").selectOption("Москва");
      await tab.waitForURL(/city=/);
      await tab.getByRole("radio", { name: /^Платное/ }).check();
      await tab.waitForURL(/funding=paid/);
      const first = rows.first();
      await first.waitFor();
      const text = await first.innerText();
      confirm(/лингвистик/i.test(text), "row matches the query");
      confirm(/Бакалавриат/.test(text), "row matches the level");
      confirm(/Москва/.test(text), "row matches the city");
      confirm(
        (await first.locator(".src a").count()) > 0,
        "row names its source",
      );
      // Back returns the previous search.
      await tab.goBack();
      await tab.waitForURL((url) => !url.search.includes("funding=paid"));
    });

    await flow("pagination", async () => {
      await open("/programs?level=master");
      const firstTitle = await tab
        .locator("ol.ledger > li")
        .first()
        .innerText();
      await tab
        .getByRole("navigation", { name: "Страницы результатов" })
        .getByRole("link", { name: "Дальше" })
        .click();
      await tab.waitForURL(/page=2/);
      const secondTitle = await tab
        .locator("ol.ledger > li")
        .first()
        .innerText();
      confirm(firstTitle !== secondTitle, "second page differs");
      confirm(
        (await tab
          .getByRole("link", { name: "Страница 2" })
          .getAttribute("aria-current")) === "page",
        "current page is marked",
      );
    });

    await flow("university", async () => {
      await open(
        "/universities?q=" + encodeURIComponent("Высшая школа экономики"),
      );
      await tab
        .getByRole("link", { name: /Высшая школа экономики/ })
        .first()
        .click();
      await tab.waitForURL(/\/universities\/hse/);
      await tab
        .getByRole("heading", { level: 1, name: /Высшая школа экономики/ })
        .waitFor();
      const explorer = tab.getByRole("searchbox", {
        name: "Найти программу ВШЭ",
      });
      await explorer.fill("экономика");
      await tab
        .getByText(/^Найдено: \d/)
        .first()
        .waitFor();
      await tab.getByRole("link", { name: "Архив баллов" }).click();
      await tab.getByRole("heading", { name: /Архив баллов ВШЭ/ }).waitFor();
    });

    await flow("sparse-university", async () => {
      await open(`/universities/${fixture.sparseUniversity}`);
      await tab.getByRole("heading", { level: 1 }).waitFor();
      confirm(
        (await tab.locator("#directions, #admission-results").count()) === 0,
        "empty sections are not rendered",
      );
    });

    await flow("program-compare", async () => {
      await open("/programs/hse-math");
      await tab.getByRole("heading", { name: "Шансы", exact: true }).waitFor();
      for (const history of [
        fixture.mathHistory.budget,
        fixture.mathHistory.paid,
      ])
        for (const point of history.slice(0, 2))
          await tab
            .locator(".history__row")
            .filter({ hasText: String(point.year) })
            .filter({ hasText: String(point.value) })
            .first()
            .waitFor();
      const compare = tab
        .getByRole("button", { name: /^(Сравнить|В сравнении)/ })
        .first();
      if ((await compare.getAttribute("aria-pressed")) !== "true")
        await compare.click();
      await open("/compare");
      await tab.getByRole("heading", { level: 1, name: "Сравнение" }).waitFor();
      await tab.getByRole("table").waitFor();
      await tab
        .getByRole("button", { name: /^Удалить .* из сравнения$/ })
        .first()
        .click();
      await tab
        .getByRole("heading", { name: "Добавьте программы для сравнения" })
        .waitFor();
    });

    await flow("theme-hint", async () => {
      await open("/universities");
      const root = tab.locator("html");
      const toggle = tab.locator("button.theme-toggle").first();
      const before = await root.getAttribute("data-theme");
      await toggle.click();
      const after = await root.getAttribute("data-theme");
      confirm(
        before !== after && ["light", "dark"].includes(after),
        "the theme switches",
      );
      await tab.reload();
      await tab.getByRole("main").waitFor({ state: "visible" });
      confirm(
        (await root.getAttribute("data-theme")) === after,
        "the theme survives a reload",
      );
      // A hint opens on focus and stays inside the window.
      await tab.getByRole("button", { name: "Откуда список" }).focus();
      const tip = tab.getByRole("tooltip").first();
      await tip.waitFor({ state: "visible" });
      const box = await tip.boundingBox();
      confirm(
        box && box.x >= 0 && box.x + box.width <= width + 1,
        "the hint fits the window",
      );
      await tab.keyboard.press("Escape");
      await tab.locator("button.theme-toggle").first().click();
    });

    await context.close();
  }
  return reports;
}
