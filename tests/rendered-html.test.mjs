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
    const response = await fetch(`${base}${route}`);
    assert.equal(response.status, 200, route);
    const html = await response.text();
    assert.equal((html.match(/<main(?:\s|>)/g) ?? []).length, 1, route);
    assert.match(html, /id="main-content"/);
    assert.match(html, /href="#main-content"/);
  }
});

test("college search and public cards expose historical and official-site sources", async () => {
  const query = new URLSearchParams({
    q: "современного управления",
    region: "г.Москва",
    city: "Москва",
    ownership: "private",
  });
  const listing = await fetch(base + "/colleges?" + query);
  assert.equal(listing.status, 200);
  assert.match(await listing.text(), /href="\/colleges\/college-108819"/);

  const profile = await fetch(base + "/colleges/college-109606");
  assert.equal(profile.status, 200);
  const html = await profile.text();
  assert.match(html, /историческая справка/);
  assert.match(html, /Карточка в мониторинге СПО 2025/);
  assert.match(html, /Контакты с сайта колледжа/);
  assert.match(html, /Форма обучения ·/);

  const parent = await fetch(base + "/colleges/college-111170");
  assert.equal(parent.status, 200);
  assert.match(await parent.text(), /inst\.php\?id=14014352/);
  assert.equal((await fetch(base + "/colleges/unknown")).status, 404);
});

test("shared filters are applied before hydration and invalid URLs recover", async () => {
  for (const [route, filters] of [
    ["/programs", { query: "no-such-program-xyz" }],
    ["/universities", { query: "no-such-university-xyz" }],
  ]) {
    const html = await (
      await fetch(
        `${base}${route}?filters=${encodeURIComponent(JSON.stringify(filters))}`,
      )
    ).text();
    assert.match(
      html,
      route === "/programs"
        ? /Подходящих программ не найдено/
        : /Вуз не найден/,
    );
    assert.match(html, /value="no-such-/);
  }
  const invalid = await (await fetch(`${base}/programs?filters=null`)).text();
  const { programs } = await (await fetch(`${base}/api/programs`)).json();
  assert.ok(programs.length > 0);
  assert.ok(invalid.includes(`Найдено <!-- -->${programs.length}<!-- -->`));
});

test("university profiles render admissions links and distinct commission contacts", async () => {
  const response = await fetch(`${base}/universities/inpsycho`);
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /Телефон приёмной комиссии/);
  assert.match(html, /zayavka@inpsycho\.ru/);
  assert.match(html, /href="https:\/\/inpsycho\.ru\/abitur\/"/);
  assert.match(html, /Открыть раздел для поступающих/);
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
  const filters = encodeURIComponent(JSON.stringify({ city: "Казань" }));
  const html = await (
    await fetch(`${base}/universities?filters=${filters}`)
  ).text();
  assert.match(html, /Вузы России/);
  assert.match(html, /value="Казань" selected=""/);
  assert.match(html, new RegExp(`/universities/${sample.slug}`));
  const profile = await (
    await fetch(`${base}/universities/${sample.slug}`)
  ).text();
  assert.match(profile, /Период источника: <!-- -->2025/);
  assert.match(profile, /Программы ещё не добавлены/);
  assert.match(profile, /Нет подтверждённых данных/);
  assert.match(profile, /monitoring\.miccedu\.ru/);
});

test("MPEI and MEPhI render source-dated overviews with separate intake evidence", async () => {
  for (const [slug, text, url, listingYear] of [
    [
      "mpei",
      "История МЭИ начинается в 1930 году",
      "https://mpei.ru/sveden/common/Pages/default.aspx",
      "Год набора не подтверждён.",
    ],
    [
      "mephi",
      "НИЯУ МИФИ готовит специалистов для атомной отрасли",
      "https://mephi.ru/about",
      "Перечень за 2026 год.",
    ],
  ]) {
    const response = await fetch(`${base}/universities/${slug}`);
    assert.equal(response.status, 200);
    const html = await response.text();
    const overview = html.match(
      /<dt>О вузе<\/dt><dd>([^<]+)<\/dd><dd>(.*?)<\/dd>/s,
    );
    assert.ok(overview, `missing overview on ${slug}`);
    assert.ok(overview[1].startsWith(text));
    assert.ok(overview[2].includes(`href="${url}"`));
    assert.match(overview[2], /снимок источника,/);
    assert.match(overview[2], /проверено.*10\.11\.2026/s);
    assert.ok(html.includes(listingYear));
    assert.match(html, /Эти записи пока не участвуют в подборе по ЕГЭ/);
    assert.match(html, /Условия зависят от программы, категории/);
    const contacts = html.match(
      /<article id="contacts">(.*?)<\/article>/s,
    )?.[1];
    assert.ok(contacts);
    const [phone, email] =
      slug === "mpei"
        ? ["+74953627777", "pk@mpei.ru"]
        : ["+74957855525", "priem@mephi.ru"];
    assert.ok(contacts.includes(`href="tel:${phone}"`));
    assert.ok(contacts.includes(`href="mailto:${email}"`));
    if (slug === "mephi") {
      assert.match(html, /Не указаны в проверенной строке/);
      assert.match(html, /Срок по источнику<\/dt><dd>Требует уточнения/);
    }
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
    const response = await fetch(`${base}/universities/${slug}`);
    assert.equal(response.status, 200);
    const html = await response.text();
    const overview = html.match(
      /<dt>О вузе<\/dt><dd>([^<]+)<\/dd><dd>(.*?)<\/dd>/s,
    );
    assert.ok(overview?.[1].startsWith(overviewText), slug);
    assert.ok(overview[2].includes(`href="${overviewSource}"`), slug);
    const contacts = html.match(
      /<article id="contacts">(.*?)<\/article>/s,
    )?.[1];
    for (const phone of phones)
      assert.ok(contacts?.includes(`href="tel:${phone}"`), `${slug} ${phone}`);
    if (slug === "hse") {
      assert.ok(contacts.includes('href="mailto:abitur@hse.ru"'));
      assert.match(html, /заселении|предоставления места в общежитии/);
    }
    if (slug === "mipt") {
      assert.match(html, /Год набора не подтверждён\./);
      assert.match(html, /Эти записи пока не участвуют в подборе по ЕГЭ/);
      assert.ok(
        html.includes(
          'href="https://mipt.ru/vikon/sveden/education/eduaccred/"',
        ),
      );
    }
  }
});

test("reviewed faculty names expose the exact source without claiming admission", async () => {
  const html = await (await fetch(`${base}/universities/mgu`)).text();
  assert.match(html, /id="faculties"/);
  assert.match(html, /Факультеты и институты/);
  assert.match(html, /Поиск по факультетам и институтам/);
  assert.match(
    html,
    /Показать ещё(?:<!-- -->|\s)+12(?:<!-- -->|\s)+подразделений/,
  );
  assert.match(html, /Механико-математический факультет/);
  assert.match(html, /наличие подразделения не подтверждает набор/);
});

test("matching renders separate eligibility, strict filters and program-specific exams", async () => {
  const response = await fetch(`${base}/match`);
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /Минимумы испытаний выполнены/);
  assert.match(html, /Аккредитация программы/);
  assert.match(html, /Подтверждённые платные/);
  assert.match(html, /Дополнительные испытания/);
  assert.match(html, /aria-label="Сравнить"/);
  const details = await (await fetch(`${base}/programs/hse-economics`)).text();
  assert.match(details, /Требования нужно уточнить/);
  assert.match(details, /Сравнение недоступно/);
  assert.match(details, /шкала проходного балла/);
});

test("server-renders all five education paths and a source-backed home example", async () => {
  const response = await fetch(base);
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.equal((html.match(/<h1\b/g) ?? []).length, 1);
  assert.match(html, /<h1\b[^>]*id="home-title"[^>]*>.*?Дальше —.*?больше\./s);
  assert.match(html, /href="#education-levels"[^>]*>Выбрать свой путь/);
  assert.match(html, /href="\/universities"[^>]*>Каталог вузов/);
  assert.match(html, /официальные источники/i);
  const rail = html.match(
    /<nav\b[^>]*aria-label="Уровни образования на главной"[^>]*>(.*?)<\/nav>/s,
  )?.[1];
  assert.ok(rail, "homepage must expose its five real destination links");
  for (const [label, href] of [
    ["Колледж", "/programs?track=college"],
    ["Бакалавриат и специалитет", "/programs"],
    ["Магистратура", "/programs?track=master"],
    ["Аспирантура", "/programs?track=aspirantura"],
    ["Докторантура", "/programs?track=doctorate"],
  ]) {
    assert.ok(rail.includes(`href="${href}"`), label);
    assert.ok(rail.includes(label), label);
  }
  assert.equal((rail.match(/<a\b/g) ?? []).length, 5);
  assert.match(html, /<legend[^>]*>Выберите уровень образования<\/legend>/);
  assert.equal((html.match(/name="home-education-level"/g) ?? []).length, 5);
  assert.match(
    html,
    /<input\b(?=[^>]*name="home-education-level")(?=[^>]*value="master")(?=[^>]*checked="")[^>]*>/,
  );
  assert.match(html, /id="home-level-panel"[^>]*aria-live="polite"/);
  assert.match(html, /Глубже в профессию/);
  assert.match(html, /480\s+000/);
  assert.match(html, /Год сведений/);
  assert.match(html, /Статус стоимости/);
  assert.match(
    html,
    /href="https:\/\/www\.hse\.ru\/pubs\/share\/direct\/1134850538\.docx"[^>]*>Открыть официальный источник/,
  );
  const header = html.match(/<header\b[^>]*>(.*?)<\/header>/s)?.[1];
  assert.match(header ?? "", /href="\/programs"[^>]*>Выбрать программу/);
  assert.match(html, /Если значение пока не подтверждено/);
  assert.doesNotMatch(html, /codex-preview/);
});

test("server-renders the filterable program catalog", async () => {
  const response = await fetch(`${base}/programs`);
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.ok(
    Buffer.byteLength(html) < 2 * 1024 * 1024,
    "program catalog exceeds SSR smoke limit",
  );
  assert.match(html, /Бакалавриат и специалитет/);
  assert.match(html, /Уровень образования/);
  assert.match(html, /Название программы, направление или вуз/);
  assert.match(html, /Бюджетные места/);
});

for (const [track, title, evidence] of [
  ["master", "Магистратура", "ma.hse.ru"],
  ["aspirantura", "Аспирантура", "aspirantura.hse.ru"],
  ["doctorate", "Докторантура", "Докторские диссертации"],
  ["college", "Колледжи · СПО", "Экономика и бухгалтерский учет"],
]) {
  test(`server-renders the ${track} pathway and its own admission context`, async () => {
    const response = await fetch(`${base}/programs?track=${track}`);
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.ok(html.includes(title));
    assert.ok(html.includes(evidence));
    assert.match(html, /Уровень образования/);
    assert.match(html, /Наличие условий/);
    assert.doesNotMatch(html, /Введите баллы ЕГЭ/);
    if (track === "doctorate") {
      assert.match(
        html,
        /Подтверждённые программы этого уровня ещё не добавлены/,
      );
      assert.doesNotMatch(html, /Doctor in\/of/);
    }
  });
}

test("MGU page exposes sourced contest groups, archive and opt-in map", async () => {
  const response = await fetch(`${base}/universities/mgu`);
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /Найдите своё направление/);
  assert.equal((html.match(/class="mgu-program"/g) ?? []).length, 12);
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
  const catalog = await fetch(`${base}/universities`);
  assert.equal(catalog.status, 200);
  const html = await catalog.text();
  assert.ok(
    Buffer.byteLength(html) < 2 * 1024 * 1024,
    "university directory exceeds SSR smoke limit",
  );
  assert.match(html, /Найти вуз/);
  assert.match(html, /Негосударственные/);
  assert.match(html, /Сведения в карточке/);
  assert.match(html, /Есть общие контакты/);
  assert.match(html, /Текущий статус лицензии не подтверждён/);
  assert.match(html, /Показать ещё/);
  const profile = await fetch(`${base}/universities/rosnou`);
  assert.equal(profile.status, 200);
  const profileHtml = await profile.text();
  assert.match(profileHtml, /Негосударственный вуз/);
  assert.match(profileHtml, /Направления из официального перечня/);
  assert.match(profileHtml, /Эти записи пока не участвуют в подборе по ЕГЭ/);
  assert.match(profileHtml, /monitoring\.miccedu\.ru/);
  assert.match(profileHtml, /Источник символики/);
  assert.doesNotMatch(profileHtml, /Полностью проверено/);
  const unknown = await (await fetch(`${base}/universities/avr`)).text();
  assert.match(unknown, /Программы ещё не добавлены/);
});

test("MGU program retains mixed-scale history without a misleading chart", async () => {
  const response = await fetch(`${base}/programs/mgu-economics`);
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /Шкалы и состав испытаний менялись/);
  assert.match(html, /mgu-point-history/);
  assert.match(html, /Приёмная комиссия факультета/);
  assert.match(html, /Математика.*минимум/s);
  assert.match(html, /minimum.pdf/);
  assert.match(html, /Минимум ДВИ/);
  assert.match(html, /2026BachTuition/);
});

test("university evidence separates license dates and education lists from admissions", async () => {
  const response = await fetch(`${base}/universities/mgusit`);
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /Л035-00115-77\/00096755/);
  assert.match(html, /02\.09\.2025/);
  assert.match(
    html,
    /Актуальный статус в реестре Рособрнадзора не подтверждён/,
  );
  assert.match(html, /Направления из официального перечня/);
  assert.match(html, /Поиск по направлениям/);
  assert.match(html, /пока не участвуют в подборе по ЕГЭ/);
  assert.match(html, /mgusit@mossport.ru/);
  assert.match(
    html,
    /Проверка контактов и адреса не подтверждает текущую лицензию или набор/,
  );
});

test("university listings show a dated source and keep unknown intake years explicit", async () => {
  const [mephi, omsk] = await Promise.all([
    fetch(`${base}/universities/mephi`),
    fetch(`${base}/universities/russia-1638`),
  ]);
  assert.equal(mephi.status, 200);
  assert.equal(omsk.status, 200);
  assert.match(await mephi.text(), /Перечень за 2026 год/);
  const omskHtml = await omsk.text();
  assert.match(omskHtml, /Год набора не подтверждён/);
  assert.match(omskHtml, /omgau\.ru\/sveden\/education\/eduaccred/);
  assert.match(omskHtml, /65-53-44/);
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
  const response = await fetch(`${base}/privacy`);
  assert.equal(response.status, 200);
  const html = await response.text();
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
  const response = await fetch(`${base}/universities/balletacademy`);
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /Условия приёма/);
  assert.match(html, /Места общие для перечисленных профилей/);
  assert.match(html, /260\s*000/);
  assert.match(html, /4 года 9 месяцев/);
  assert.match(html, /3 года/);
  assert.match(html, /не участвуют в автоматическом подборе по ЕГЭ/);
  assert.match(html, /Минимальные баллы и сроки основного приёма/);
  assert.doesNotMatch(html, /Программы ещё не добавлены/);
});

test("persistent user state requires authentication", async () => {
  const response = await fetch(`${base}/api/user-state`);
  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), { error: "authentication_required" });
});

test("shows sourced alternatives and distinguishes the two Moscow contests", async () => {
  for (const [slug, source] of [
    ["mpei-applied-informatics", "https://pk.mpei.ru/docs/rules_bach_2026.pdf"],
    [
      "rudn-applied-math",
      "https://admission.rudn.ru/upload/base64_files/1fa/4bxvpcz0j1zqw392fc0ejk4ey5952iso.pdf",
    ],
  ]) {
    const response = await fetch(`${base}/programs/${slug}`);
    assert.equal(response.status, 200, slug);
    const html = await response.text();
    const exams = html
      .match(/<section [^>]*id="exams"[^>]*>(.*?)<\/section>/s)?.[1]
      .replaceAll("<!-- -->", "");
    assert.ok(exams?.includes(`href="${source}`), slug);
    assert.match(exams, /Физика: минимум 41/);
    assert.match(exams, /Информатика: минимум 46/);
    if (slug === "rudn-applied-math") {
      assert.match(html, /Прикладная математика и программирование/);
      assert.match(html, /285\s000\s₽\/год/);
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
