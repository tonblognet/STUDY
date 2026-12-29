import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import checkSite from "../tests/site-browser.mjs";

const cli = process.env.BROWSER_CLI;
assert.ok(
  cli && existsSync(cli),
  "BROWSER_CLI must name an installed Playwright CLI",
);
const origin = "http://127.0.0.1:3100";
let live = false;
for (let attempt = 0; attempt < 90; attempt++) {
  try {
    const response = await fetch(`${origin}/api/live`, {
      signal: AbortSignal.timeout(2000),
    });
    live = response.ok && (await response.json()).status === "alive";
    if (live) break;
  } catch {}
  await new Promise((done) => setTimeout(done, 500));
}
assert.ok(live, "snapshot preview must be live before browser checks");
mkdirSync("tmp", { recursive: true });
mkdirSync("output/playwright", { recursive: true });
const codeFile = resolve("tmp/catalog-browser-code.js");
const catalog = JSON.parse(
  readFileSync("generated/catalog/catalog.json", "utf8"),
);
const math = catalog.programs.find((program) => program.slug === "hse-math");
const verifiedScores = (points) =>
  points
    .filter((point) => point.status === "verified" && point.value !== null)
    .map(({ year, value, sourceUrl }) => ({ year, value, sourceUrl }))
    .sort((a, b) => b.year - a.year);
const mathHistory = {
  budget: verifiedScores(math.passingHistory),
  paid: verifiedScores(math.paidPassingHistory),
};
assert.ok(
  [mathHistory.budget, mathHistory.paid].every(
    (history) => history.length >= 2,
  ),
  "HSE math fixture needs budget and paid results from multiple years",
);
// A university that has neither listings nor admission programs: its page
// must say what is missing instead of rendering empty sections.
const coverage = JSON.parse(
  readFileSync("data-sources/russia/coverage.json", "utf8"),
);
const sparseUniversity = coverage.universities.find(
  (row) => row.educationalListings === 0 && row.admissionPrograms === 0,
)?.slug;
assert.ok(sparseUniversity, "fixture needs a university without listings");
const routes = [
  "/",
  "/admissions/2027",
  "/programs/academy-gps-40-05-03-full-time",
  "/account/saved",
  "/programs",
  "/programs?level=master",
  "/programs?level=postgraduate",
  "/programs?level=college",
  "/universities",
  "/universities/hse",
  "/universities/mgu",
  "/universities/rudn",
  `/universities/${sparseUniversity}`,
  "/programs/hse-math",
  "/programs/mpei-applied-informatics",
  "/programs/rudn-applied-math",
  "/colleges",
  "/colleges/college-109606",
  "/match",
  "/compare",
];
const flows = [
  "campaign",
  "panorama",
  "home-assistant",
  "assistant",
  "bookmarks",
  "search-filters",
  "suggestions",
  "pagination",
  "university",
  "sparse-university",
  "program-compare",
  "theme-hint",
];
writeFileSync(
  codeFile,
  `(page) => (${checkSite.toString()})(page, ${JSON.stringify({ routes, sparseUniversity, mathHistory })})\n`,
);
const session = `catalog-ci-${process.pid}`;
const call = (args) =>
  execFileSync(process.execPath, [cli, `-s=${session}`, ...args], {
    encoding: "utf8",
    windowsHide: true,
    timeout: 120_000,
    maxBuffer: 1024 * 1024,
  });
try {
  call([
    "open",
    origin,
    process.env.BROWSER_CONFIG
      ? `--config=${process.env.BROWSER_CONFIG}`
      : "--browser=chrome",
  ]);
  const result = call(["run-code", `--filename=${codeFile}`]);
  writeFileSync("output/playwright/catalog-browser.log", result);
  const match = result.match(/### Result\r?\n\s*(\[.*?\])(?=\s*###|\s*$)/s);
  assert.ok(match, "Playwright must return a structured result");
  const reports = JSON.parse(match[1]);
  assert.equal(reports.length, 2 * (routes.length + flows.length));
  for (const width of [375, 1440])
    for (const route of [...routes, ...flows.map((name) => `flow:${name}`)]) {
      const report = reports.find(
        (item) => item.width === width && item.route === route,
      );
      assert.ok(report, `${route} at ${width}: no report`);
      assert.ok(report.passed, `${route} at ${width}: ${report.error}`);
    }
  const report = {
    revision: process.env.GITHUB_SHA ?? null,
    buildId: readFileSync(".next/BUILD_ID", "utf8").trim(),
    reports,
  };
  writeFileSync(
    "output/playwright/catalog-browser.json",
    `${JSON.stringify(report, null, 2)}\n`,
  );
  console.log(JSON.stringify(report));
} finally {
  try {
    call(["close"]);
  } catch {}
}
