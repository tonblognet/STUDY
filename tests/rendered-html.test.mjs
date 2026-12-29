import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { join } from "node:path";
import { readFileSync } from "node:fs";
import test, { after, before } from "node:test";

const port = 3217;
const base = `http://127.0.0.1:${port}`;
let server;

before(async () => {
  server = spawn(
    process.execPath,
    [
      join(process.cwd(), "node_modules/next/dist/bin/next"),
      "start",
      "-p",
      String(port),
    ],
    {
      cwd: process.cwd(),
      env: {
        ...process.env,
        NODE_ENV: "production",
        CATALOG_STORAGE: "snapshot",
      },
      windowsHide: true,
      stdio: "ignore",
    },
  );
  const readyDeadline = Date.now() + 60_000;
  let lastReadiness = "No response";
  while (Date.now() < readyDeadline) {
    if (server.exitCode !== null)
      throw new Error(
        `Production server exited before readiness: ${server.exitCode}`,
      );
    try {
      const response = await fetch(base, {
        signal: AbortSignal.timeout(
          Math.max(1, Math.min(30_000, readyDeadline - Date.now())),
        ),
      });
      lastReadiness = `HTTP ${response.status}`;
      await response.body?.cancel();
      if (response.ok) return;
    } catch (error) {
      lastReadiness = error instanceof Error ? error.message : String(error);
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(
    `Production server did not become ready within 60s: ${lastReadiness}`,
  );
});

after(() => {
  server?.kill();
});

const page = async (path) => {
  const response = await fetch(`${base}${path}`);
  return { response, html: (await response.text()).replaceAll("<!-- -->", "") };
};
/** Text of one page section by its id. */
const section = (html, id) =>
  html.match(
    new RegExp(`<section[^>]*id="${id}"[^>]*>(.*?)</section>`, "s"),
  )?.[1];
/** The sourced «О вузе» row: its text and its source line. */
const overviewOf = (html) =>
  html.match(
    /<dt[^>]*>О вузе<\/dt><dd[^>]*><span[^>]*>([^<]+)<\/span><span[^>]*>(.*?)<\/span><\/dd>/s,
  );
/** Placeholders the pages must not print for missing data. */
const placeholders =
  /Нет данных|Не указан[аоы]?\b|Требует уточнения|Условия уточняются|>—<|Программы ещё не добавлены/;

test("public journeys have one main landmark and a keyboard skip link", async () => {
  for (const route of [
    "/",
    "/programs",
    "/universities",
    "/universities/mgu",
    "/colleges",
    "/colleges/college-109606",
    "/programs/hse-economics",
    "/match",
    "/compare",
  ]) {
    const { response, html } = await page(route);
    assert.equal(response.status, 200, route);
    assert.equal((html.match(/<main(?:\s|>)/g) ?? []).length, 1, route);
    assert.match(html, /id="main-content"/);
    assert.match(html, /href="#main-content"/);
    assert.equal((html.match(/<h1\b/g) ?? []).length, 1, `${route}: one h1`);
    assert.match(html, /<nav[^>]*class="tabbar"/, `${route}: mobile tab bar`);
  }
});

test("college search and public cards expose historical and official-site sources", async () => {
  const query = new URLSearchParams({
    q: "современного управления",
    region: "г.Москва",
    city: "Москва",
    ownership: "private",
  });
  const listing = await page("/colleges?" + query);
  assert.equal(listing.response.status, 200);
  assert.match(listing.html, /href="\/colleges\/college-108819"/);

  const { response, html } = await page("/colleges/college-109606");
  assert.equal(response.status, 200);
  assert.match(html, /историческая справка/);
  assert.match(html, /Карточка в мониторинге СПО 2025/);
  assert.match(html, /Сайт колледжа/);
  assert.match(html, /проверено (?:<!-- -->)?\d\d\.\d\d\.\d{4}/);
  assert.match(html, /Форма обучения: /);
  assert.doesNotMatch(html, /Чего в карточке пока нет/);
  assert.doesNotMatch(html, placeholders);

  const parent = await page("/colleges/college-111170");
  assert.equal(parent.response.status, 200);
  assert.match(parent.html, /inst\.php\?id=14014352/);
  assert.equal((await fetch(base + "/colleges/unknown")).status, 404);
});

test("college intake links to the plan and keeps budget cutoffs in a separate history", async () => {
  const { response, html } = await page("/colleges/college-103410");
  assert.equal(response.status, 200);
  assert.match(html, /href="#admissions"/);
  const section = html.match(
    /<section id="admissions"[^>]*>(.*?)<\/section>/s,
  )?.[1];
  assert.ok(section);
  const [history, plan] = section.split("</details>");
  assert.match(history, /4,89/);
  assert.match(
    history,
    /vbmk33\.ru\/index\/statistika_prijomnykh_kampanij\/0-132/,
  );
  assert.equal((plan.match(/class="ledger__row"/g) ?? []).length, 12);
  assert.match(plan, /за 1-й год/);
  assert.match(plan, /vbmk33\.ru\/index\/abiturientu\/0-48/);
  assert.doesNotMatch(plan, /4,89/);
});

test("filters are applied on the server from the address and invalid values recover", async () => {
  for (const [route, text] of [
    ["/programs?q=no-such-program-xyz", /Подходящих программ не найдено/],
    ["/universities?q=no-such-university-xyz", /Вуз не найден/],
    ["/colleges?q=no-such-college-xyz", /Колледжи не найдены/],
  ]) {
    const { html } = await page(route);
    assert.match(html, text, route);
    assert.match(html, /value="no-such-/, route);
  }
  const total = JSON.parse(
    readFileSync("generated/catalog/search.json", "utf8"),
  ).rows.length;
  // Unknown values, an old saved-filter link and a page far past the end all
  // fall back to the full first page instead of an error.
  for (const query of [
    "level=evil&form=%00&funding=free&group=4x&page=-5",
    "filters=null",
    `filters=${encodeURIComponent(JSON.stringify({ query: "x" }))}`,
  ]) {
    const { response, html } = await page(`/programs?${query}`);
    assert.equal(response.status, 200, query);
    const found = html.match(/Найдено: ([\d\s  ]+)/)?.[1];
    assert.equal(Number(found?.replace(/\D/g, "")), total, query);
  }
  const past = await page("/programs?level=master&page=999999");
  assert.equal(past.response.status, 200);
  assert.match(past.html, /aria-current="page"[^>]*aria-label="Страница \d+"/);
});

test("program search filters by level, form, city, direction and funding and paginates on the server", async () => {
  const all = await page("/programs");
  assert.ok(
    Buffer.byteLength(all.html) < 2 * 1024 * 1024,
    "program search exceeds SSR smoke limit",
  );
  assert.match(all.html, /<h1[^>]*>Программы<\/h1>/);
  assert.match(all.html, /aria-label="Уровень образования"/);
  assert.match(
    all.html,
    /<input(?=[^>]*role="combobox")(?=[^>]*name="q")(?=[^>]*placeholder="Направление, код или вуз")[^>]*>/,
  );
  for (const label of [
    "Форма обучения",
    "Город",
    "Направление",
    "Бюджет или платное",
    "С условиями приёма",
  ])
    assert.ok(all.html.includes(label), label);
  assert.equal((all.html.match(/class="ledger__row"/g) ?? []).length, 20);
  assert.match(all.html, /rel="next"/);
  assert.match(all.html, /href="\/programs\?page=2"/);

  const second = await page("/programs?page=2");
  assert.match(second.html, /rel="prev"/);
  const firstTitles = all.html.match(/class="ledger__title"><a href="[^"]+"/g);
  const secondTitles = second.html.match(
    /class="ledger__title"><a href="[^"]+"/g,
  );
  assert.notDeepEqual(firstTitles, secondTitles);

  const narrowed = await page(
    "/programs?" +
      new URLSearchParams({
        q: "лингвистика",
        level: "bachelor",
        form: "full",
        city: "Москва",
        group: "45",
        funding: "paid",
      }),
  );
  assert.equal(narrowed.response.status, 200);
  const rows = narrowed.html.match(/<li class="ledger__row">.*?<\/li>/gs) ?? [];
  assert.ok(rows.length > 0, "narrowed search has results");
  for (const row of rows) {
    assert.match(row, /Лингвистика|лингвистик/i);
    assert.match(row, /45\.03\.\d\d/);
    assert.match(row, /Бакалавриат/);
    assert.match(row, /очная/);
    assert.match(row, /Москва/);
    assert.match(row, /mark mark--paid|в год|мест[оа]?, платное/);
    // Every row names its source.
    assert.match(row, /class="src iconed">.*?<a href="https?:\/\//s);
  }
  assert.match(
    narrowed.html,
    /<input(?=[^>]*role="combobox")(?=[^>]*name="city")(?=[^>]*value="Москва")[^>]*>/,
  );
  assert.match(narrowed.html, /value="45" selected=""/);

  const grouped = await page("/programs?q=09.03.04&view=universities");
  assert.equal(grouped.response.status, 200);
  assert.match(grouped.html, /class="university-view"[^>]*><img/);
  assert.match(grouped.html, /placeholder="Хочу стать программистом"/);
});

for (const [query, label, evidence] of [
  ["level=master", "Магистратура", /href="https:\/\/www\.hse\.ru\/[^"]*"/],
  ["track=master", "Магистратура", /href="https:\/\/www\.hse\.ru\/[^"]*"/],
  ["level=postgraduate", "Аспирантура", /aspirantura\.hse\.ru/],
  ["track=aspirantura", "Аспирантура", /aspirantura\.hse\.ru/],
  [
    "level=college&q=" + encodeURIComponent("бухгалтерский"),
    "СПО в вузах",
    /Экономика и бухгалтерский учет/,
  ],
]) {
  test(`server-renders the ${query} level with its own records`, async () => {
    const { response, html } = await page(`/programs?${query}`);
    assert.equal(response.status, 200);
    assert.match(
      html,
      new RegExp(`aria-current="true"[^>]*>${label}<span class="chip__count">`),
    );
    // The same level inside one university keeps that university's sources.
    const scoped = query.includes("college")
      ? html
      : (await page(`/programs?${query}&university=hse`)).html;
    assert.match(scoped, evidence);
    if (query.includes("master")) {
      // HSE master's programs carry their published price and places.
      assert.match(scoped, /в год, \d{4}/);
      assert.match(scoped, /мест, (бюджет|платное)/);
      assert.match(scoped, /Убрать фильтр по вузу: ВШЭ/);
    }
    assert.doesNotMatch(html, /Doctor in\/of/);
  });
}

test("university profiles render admissions links and distinct commission contacts", async () => {
  const { response, html } = await page("/universities/inpsycho");
  assert.equal(response.status, 200);
  assert.match(html, /Телефон приёмной комиссии/);
  assert.match(html, /zayavka@inpsycho\.ru/);
  assert.match(html, /href="https:\/\/inpsycho\.ru\/abitur\/"/);
  assert.match(html, /Раздел для поступающих/);
  assert.match(html, /STEM|Московский институт психоанализа/);
});

test("nationwide directory filters a city and keeps historical records separate from intake", async () => {
  const { universities } = JSON.parse(
    readFileSync("data-sources/russia/universities.json", "utf8"),
  );
  // A Kazan entry that still has no listings or contests: catalog filling
  // keeps adding programmes, so the sample is chosen from current coverage.
  const empty = new Set(
    JSON.parse(readFileSync("data-sources/russia/coverage.json", "utf8"))
      .universities.filter(
        (row) => row.educationalListings === 0 && row.admissionPrograms === 0,
      )
      .map((row) => row.slug),
  );
  const sample = universities.find(
    (row) => row.city === "Казань" && empty.has(row.slug),
  );
  assert.ok(sample, "reviewed Kazan directory entry without listings");
  const { html } = await page(
    "/universities?" +
      new URLSearchParams({ city: "Казань", q: sample.name.slice(0, 60) }),
  );
  assert.match(html, /<h1[^>]*>Вузы<\/h1>/);
  assert.match(
    html,
    /<input(?=[^>]*role="combobox")(?=[^>]*name="city")(?=[^>]*value="Казань")[^>]*>/,
  );
  assert.match(html, new RegExp(`/universities/${sample.slug}`));
  const profile = (await page(`/universities/${sample.slug}`)).html;
  // The source of the record and its year stand in the header.
  assert.match(
    profile,
    /monitoring\.miccedu\.ru<\/a>(?:<!-- -->)?, (?:<!-- -->)?2025/,
  );
  // An almost empty card prints neither placeholders nor a list of gaps.
  assert.doesNotMatch(profile, /Чего в карточке пока нет/);
  assert.doesNotMatch(profile, placeholders);
  assert.doesNotMatch(profile, /id="directions"|id="admission-results"/);
});

test("MPEI and MEPhI render source-dated overviews with separate intake evidence", async () => {
  for (const [slug, text, url] of [
    [
      "mpei",
      "История МЭИ начинается в 1930 году",
      "https://mpei.ru/sveden/common/Pages/default.aspx",
    ],
    [
      "mephi",
      "НИЯУ МИФИ готовит специалистов для атомной отрасли",
      "https://mephi.ru/about",
    ],
  ]) {
    const { response, html } = await page(`/universities/${slug}`);
    assert.equal(response.status, 200);
    const overview = overviewOf(html);
    assert.ok(overview, `missing overview on ${slug}`);
    assert.ok(overview[1].startsWith(text));
    assert.ok(overview[2].includes(`href="${url}"`));
    assert.match(overview[2], /снимок источника,/);
    assert.match(overview[2], /проверено.*10\.11\.2026/s);
    assert.match(html, /В подборе по ЕГЭ не\s+участвуют/);
    const contacts = section(html, "contacts");
    assert.ok(contacts);
    const [phone, email] =
      slug === "mpei"
        ? ["+74953627777", "pk@mpei.ru"]
        : ["+74957855525", "priem@mephi.ru"];
    assert.ok(contacts.includes(`href="tel:${phone}"`));
    assert.ok(contacts.includes(`href="mailto:${email}"`));
    assert.doesNotMatch(html, placeholders);
  }
});

test("renders new HSE, MIPT and MISIS evidence with scoped directory data", async () => {
  for (const [slug, overviewText, overviewSource, phones] of [
    [
      "hse",
      "Высшая школа экономики создана 27 ноября 1992 года",
      "https://www.hse.ru/info/ustav",
      ["+74957713242", "+74959168844"],
    ],
    [
      "mipt",
      "МФТИ был образован в 1951 году",
      "https://mipt.ru/sveden/common/",
      ["+74954084800"],
    ],
    [
      "misis",
      "Университет ведёт свою историю от Московской горной академии",
      "https://misis.ru/university/",
      ["+74996494480"],
    ],
  ]) {
    const { response, html } = await page(`/universities/${slug}`);
    assert.equal(response.status, 200);
    const overview = overviewOf(html);
    assert.ok(overview?.[1].startsWith(overviewText), slug);
    assert.ok(overview[2].includes(`href="${overviewSource}"`), slug);
    const contacts = section(html, "contacts");
    for (const phone of phones)
      assert.ok(contacts?.includes(`href="tel:${phone}"`), `${slug} ${phone}`);
    if (slug === "hse") {
      assert.ok(contacts.includes('href="mailto:abitur@hse.ru"'));
      assert.match(html, /заселении|предоставления места/i);
      assert.match(html, /Программы ВШЭ/);
      // General rules of each level with their own official sources.
      const levels = section(html, "levels");
      assert.ok(levels, "level conditions");
      assert.match(levels, /Магистратура/);
      assert.match(levels, /ma\.hse\.ru/);
      assert.match(levels, /aspirantura\.hse\.ru/);
      assert.match(levels, /Докторские диссертации|Докторантура/);
      assert.match(levels, /проверено \d\d\.\d\d\.\d{4}/);
      assert.match(html, /Архив баллов ВШЭ/);
    }
    if (slug === "mipt") {
      assert.match(html, /В подборе по ЕГЭ не\s+участвуют/);
      assert.ok(
        html.includes(
          'href="https://mipt.ru/vikon/sveden/education/eduaccred/"',
        ),
      );
    }
  }
});

test("a direction code from the search opens the university listing already filtered", async () => {
  const { response, html } = await page("/universities/mipt?code=03.03.01");
  assert.equal(response.status, 200);
  const directions = section(html, "directions");
  assert.ok(directions, "directions section");
  assert.match(directions, /value="03\.03\.01"/);
  const rows = directions.match(/<li class="ledger__row">.*?<\/li>/gs) ?? [];
  assert.ok(rows.length > 0);
  for (const row of rows) assert.match(row, /03\.03\.01/);
  assert.match(html, /Найдено: \d+ из \d/);
});

test("reviewed faculty names expose the exact source without claiming admission", async () => {
  const { html } = await page("/universities/mgu");
  assert.match(html, /id="faculties"/);
  assert.match(html, /Факультеты и институты/);
  assert.match(html, /Поиск по факультетам и институтам/);
  assert.match(html, /Показать ещё\s+12\s+подразделений/);
  assert.match(html, /Механико-математический факультет/);
  assert.match(html, /Список может быть неполным/);
});

test("matching renders separate eligibility, strict filters and program-specific exams", async () => {
  const { response, html } = await page("/match");
  assert.equal(response.status, 200);
  assert.match(html, /Минимумы выполнены/);
  assert.match(html, /Аккредитация программы/);
  assert.match(html, /Подтверждённые платные/);
  assert.match(html, /Дополнительные испытания/);
  assert.match(html, /Выбери предметы и введи баллы ЕГЭ/);
  assert.doesNotMatch(html, /class="ledger__num"|id="match-Математика"/);
  const details = (await page("/programs/hse-economics")).html;
  // The verdict appears only after the visitor enters scores.
  assert.doesNotMatch(details, /fit__verdict/);
  assert.match(details, /<h3>Проходной балл, бюджет<\/h3>/);
});

test("server-renders the home search, education levels and source-backed example records", async () => {
  const { response, html } = await page("/");
  assert.equal(response.status, 200);
  assert.match(html, /<h1\b[^>]*id="home-title"[^>]*>Ведущие вузы страны/);
  assert.match(html, /href="\/universities">ждут<\/a>/);
  assert.match(html, /href="\/programs#scout"/);
  assert.match(html, /href="\/account\/saved"/);
  assert.match(html, /href="\/pricing#plus"/);
  assert.match(html, /Поступить!/);
  for (const slug of [
    "russia-1771",
    "bmstu",
    "mgu",
    "sechenov",
    "russia-1519",
  ]) {
    assert.ok(html.includes('href="/universities/' + slug + '"'));
  }
  assert.match(
    html,
    /<form(?=[^>]*action="\/programs")(?=[^>]*role="search")[^>]*>/,
  );
  // No slogan or lead paragraph under the title.
  assert.doesNotMatch(html, /page-head__lead|section__lead/);
  for (const level of [
    "bachelor",
    "specialist",
    "master",
    "postgraduate",
    "college",
  ])
    assert.ok(html.includes(`href="/programs?level=${level}"`), level);
  assert.match(html, /href="\/colleges"/);
  assert.match(html, /href="\/match"/);
  const example = html.match(
    /С проходными баллами.*?<ol class="ledger">(.*?)<\/ol>/s,
  )?.[1];
  assert.ok(example, "home shows real catalog records");
  const rows = example.match(/<li class="ledger__row">.*?<\/li>/gs) ?? [];
  assert.equal(rows.length, 3);
  for (const row of rows) {
    assert.match(row, /mark mark--budget/);
    assert.match(row, /\d{4}/);
    assert.match(row, /class="src iconed">.*?<a href="https?:\/\//s);
  }
  assert.match(html, /В каталоге/);
  // Both themes are decided before the first paint.
  assert.match(html, /postupai:theme/);
  assert.match(html, /class="[^"]*theme-toggle/);
  const header = html.match(
    /<header\b[^>]*class="top"[^>]*>(.*?)<\/header>/s,
  )?.[1];
  assert.match(header ?? "", /href="\/programs"[^>]*>Программы/);
  assert.match(header ?? "", /href="\/universities"[^>]*>Вузы/);
  assert.doesNotMatch(html, /codex-preview/);
  assert.doesNotMatch(html, placeholders);
});

test("MGU page exposes sourced contest groups, archive and opt-in map", async () => {
  const { response, html } = await page("/universities/mgu");
  assert.equal(response.status, 200);
  assert.match(html, /Найди своё направление/);
  assert.equal((html.match(/class="fold mgu-program"/g) ?? []).length, 12);
  assert.match(html, /Показать ещё программы/);
  assert.match(html, /2011–2025/);
  assert.match(html, /kcp_bak.pdf/);
  assert.match(html, /Год поступления/);
  assert.match(html, /Загрузить карту/);
  assert.match(html, /Ленинские горы/);
  assert.match(
    response.headers.get("content-security-policy"),
    /frame-src https:\/\/yandex.ru/,
  );
  assert.doesNotMatch(html, /<iframe/);
});

test("university directory exposes search, ownership and university-only profiles", async () => {
  const catalog = await page("/universities");
  assert.equal(catalog.response.status, 200);
  const html = catalog.html;
  assert.ok(
    Buffer.byteLength(html) < 2 * 1024 * 1024,
    "university directory exceeds SSR smoke limit",
  );
  assert.match(html, /Найти вуз/);
  assert.match(html, /Негосударственные/);
  assert.match(html, /В карточке есть/);
  assert.match(html, /Контакты/);
  assert.match(html, /Первыми идут вузы, о которых известно больше/);
  assert.equal(
    (html.match(/class="ledger__row ledger__row--logo"/g) ?? []).length,
    24,
  );
  assert.match(html, /rel="next"/);
  const profileHtml = (await page("/universities/rosnou")).html;
  assert.match(profileHtml, /Негосударственный вуз/);
  assert.match(profileHtml, /Направления из официального перечня вуза/);
  assert.match(profileHtml, /В подборе по ЕГЭ не\s+участвуют/);
  assert.match(profileHtml, /monitoring\.miccedu\.ru/);
  assert.match(profileHtml, /Источник символики/);
  assert.doesNotMatch(profileHtml, /полностью проверено/i);
  const unknown = (await page("/universities/avr")).html;
  assert.match(unknown, /<h1\b/);
  assert.doesNotMatch(unknown, /Чего в карточке пока нет/);
  assert.doesNotMatch(unknown, placeholders);
});

test("MGU program retains mixed-scale history without a misleading chart", async () => {
  const { response, html } = await page("/programs/mgu-economics");
  assert.equal(response.status, 200);
  assert.match(html, /Шкалы и состав испытаний менялись/);
  assert.match(html, /mgu-point-history/);
  // Scores of different scales are listed, never drawn as comparable bars.
  const scores = html.match(
    /<ol class="history__rows mgu-point-history">.*?<\/ol>/s,
  )?.[0];
  assert.ok(scores, "mixed-scale score list");
  assert.doesNotMatch(scores, /history__fill/);
  assert.match(html, /Приёмная комиссия факультета/);
  assert.match(html, /Математика.*минимум/s);
  assert.match(html, /minimum.pdf/);
  assert.match(html, /Минимум ДВИ/);
  assert.match(html, /2026BachTuition/);
});

test("university evidence separates license dates and education lists from admissions", async () => {
  const { response, html } = await page("/universities/mgusit");
  assert.equal(response.status, 200);
  assert.match(html, /Л035-00115-77\/00096755/);
  assert.match(html, /02\.09\.2025/);
  assert.match(
    html,
    /Актуальный статус в реестре Рособрнадзора не подтверждён/,
  );
  assert.match(html, /Направления из официального перечня/);
  assert.match(html, /Поиск по направлениям/);
  assert.match(html, /В подборе по ЕГЭ не\s+участвуют/);
  assert.match(html, /mgusit@mossport.ru/);
  assert.match(html, /Сведения с сайта вуза и из реестров/);
});

test("university listings show a dated source and never invent an intake year", async () => {
  const [mephi, omsk] = await Promise.all([
    page("/universities/mephi"),
    page("/universities/russia-1638"),
  ]);
  assert.equal(mephi.response.status, 200);
  assert.equal(omsk.response.status, 200);
  assert.match(section(mephi.html, "directions"), /2026, <a href="https?:/);
  const listing = section(omsk.html, "directions");
  assert.match(listing, /omgau\.ru\/sveden\/education\/eduaccred/);
  // The source gives no year for these rows: only the address is shown.
  assert.doesNotMatch(listing, /\d{4}, <a href="https:\/\/omgau/);
  assert.match(omsk.html, /65-53-44/);
});

test("auth mutations reject cross-origin requests before touching persistence", async () => {
  const response = await fetch(`${base}/api/auth/login`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "https://evil.example",
    },
    body: JSON.stringify({
      email: "user@example.ru",
      password: "ReliablePass2027",
    }),
  });
  assert.equal(response.status, 403);
  assert.equal(response.headers.get("set-cookie"), null);
});

test("privacy describes guest storage, server accounts and current delivery limits", async () => {
  const { response, html } = await page("/privacy");
  assert.equal(response.status, 200);
  assert.match(html, /Без входа избранные программы, сравнение и наборы ЕГЭ/);
  assert.match(html, /локально в браузере/);
  assert.match(html, /После входа избранное, сравнение и наборы ЕГЭ/);
  assert.match(html, /базе данных PostgreSQL/);
  assert.match(html, /хеш bcrypt/);
  assert.match(html, /cookie с токеном сессии/);
  assert.match(html, /в базе хранится только хеш этого токена/);
  assert.match(html, /передаются почтовому провайдеру/);
  assert.match(html, /её можно отдельно включить для подтверждённого адреса/);
  assert.match(
    html,
    /Самостоятельное удаление аккаунта и выгрузка всех его данных пока/,
  );
  assert.match(html, /До публичного запуска нужны юридическая проверка/);
  assert.doesNotMatch(html, /не принимает и не хранит пользовательские пароли/);
  assert.doesNotMatch(html, /получает от платформы идентификатор/);
});

test("creative admission campaign preserves shared places and separate exams", async () => {
  const { response, html } = await page("/universities/balletacademy");
  assert.equal(response.status, 200);
  assert.match(html, /Условия приёма/);
  assert.match(html, /Места общие для перечисленных профилей/);
  assert.match(html, /260\s*000/);
  assert.match(html, /4 года 9 месяцев/);
  assert.match(html, /3 года/);
  assert.match(html, /не участвуют в\s+автоматическом подборе по ЕГЭ/);
  assert.match(html, /Минимальные баллы и сроки основного приёма/);
  assert.doesNotMatch(html, /условия приёма по программам/);
});

test("persistent user state requires authentication", async () => {
  const response = await fetch(`${base}/api/user-state`);
  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), { error: "authentication_required" });
});

test("account pages send a guest to sign in and the admin area stays closed", async () => {
  for (const route of ["/account", "/account/billing"]) {
    const response = await fetch(`${base}${route}`, { redirect: "manual" });
    assert.ok([302, 303, 307, 308].includes(response.status), route);
    assert.match(response.headers.get("location") ?? "", /\/login/);
  }
  for (const route of ["/admin", "/admin/users", "/admin/billing"]) {
    const { html } = await page(route);
    assert.match(html, /Доступ ограничен|Вход/, route);
    assert.doesNotMatch(html, /Очередь проверки|Роли сотрудников<\/h1>/, route);
  }
});

test("shows sourced alternatives and distinguishes the two Moscow contests", async () => {
  for (const [slug, source] of [
    ["mpei-applied-informatics", "https://pk.mpei.ru/docs/rules_bach_2026.pdf"],
    [
      "rudn-applied-math",
      "https://admission.rudn.ru/upload/base64_files/1fa/4bxvpcz0j1zqw392fc0ejk4ey5952iso.pdf",
    ],
  ]) {
    const { response, html } = await page(`/programs/${slug}`);
    assert.equal(response.status, 200, slug);
    const exams = section(html, "exams");
    assert.ok(exams?.includes(`href="${source}`), slug);
    assert.match(exams, /Физика: минимум 41/);
    assert.match(exams, /Информатика: минимум 46/);
    if (slug === "rudn-applied-math") {
      assert.match(html, /Прикладная математика и программирование/);
      assert.match(html, /285\s000\s₽/);
      assert.match(html, /Источники расходятся/);
    }
  }
});

test("snapshot preview is live but cannot claim deployment readiness", async () => {
  const live = await fetch(`${base}/api/live`);
  assert.equal(live.status, 200);
  assert.deepEqual(await live.json(), { status: "alive" });
  assert.match(live.headers.get("cache-control"), /no-store/);
  const ready = await fetch(`${base}/api/ready`);
  assert.equal(ready.status, 503);
  assert.deepEqual(await ready.json(), { status: "not_ready" });
});
