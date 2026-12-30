import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync, rmSync, rmdirSync } from "node:fs";
import { resolve } from "node:path";
import type { PrismaClient } from "@prisma/client";

const elapsed = (start: number) => Math.round(performance.now() - start);
const memoryMiB = () => ({
  rss: Math.round(process.memoryUsage.rss() / 2 ** 20),
  heap: Math.round(process.memoryUsage().heapUsed / 2 ** 20),
  peakRss: Math.round(process.resourceUsage().maxRSS / 1024),
});

// Measure the interactive transaction including connection acquisition and
// commit, without logging SQL or large JSON parameters. The small array
// transactions that store listing sets count only towards the total time.
async function timedWrite<T>(
  db: PrismaClient,
  run: (client: PrismaClient) => Promise<T>,
) {
  let started = 0;
  let timeoutMs = 0;
  const client = new Proxy(db, {
    get(target, key) {
      if (key !== "$transaction") return Reflect.get(target, key);
      return (...args: Parameters<PrismaClient["$transaction"]>) => {
        if (typeof args[0] === "function") {
          started = performance.now();
          timeoutMs = args[1]?.timeout ?? 0;
        }
        return target.$transaction(...args);
      };
    },
  });
  const start = performance.now();
  const result = await run(client);
  assert.ok(started && timeoutMs, "Expected a timed interactive transaction");
  const transactionMs = elapsed(started);
  return {
    client,
    result,
    timings: {
      totalMs: elapsed(start),
      transactionMs,
      timeoutMs,
      remainingMs: timeoutMs - transactionMs,
    },
  };
}

let phase =
  "TEST_DATABASE_URL must point to a dedicated PostgreSQL database ending in _test";

async function main() {
  const url = new URL(process.env.TEST_DATABASE_URL ?? "");
  if (
    !["postgresql:", "postgres:"].includes(url.protocol) ||
    !/^\/[A-Za-z0-9_]+_test$/.test(url.pathname)
  )
    throw new Error();
  const reader = process.argv[2] === "--cold-reader";
  const schema = reader
    ? url.searchParams.get("schema")
    : `catalog_measure_${randomUUID().replaceAll("-", "")}`;
  assert.ok(schema && /^catalog_measure_[0-9a-f]{32}$/.test(schema));
  url.searchParams.set("schema", schema);
  // The actual search implementation imports the application Prisma singleton.
  // Set its datasource before loading either module.
  process.env.DATABASE_URL = url.href;
  process.env.CATALOG_STORAGE = "database";
  phase = "loading database client";
  const { prisma } = await import("../db/index");
  if (reader) {
    // A real replica has neither the publisher's snapshot nor its index.
    // Load the same directory source summary as the deployed application.
    phase = "reading the published head in a fresh process";
    try {
      const { readPublishedCatalog } = await import("../lib/catalog/service");
      const { searchIndex, parseSearchQuery, filterSearchIndex } = await import(
        "../lib/catalog/search"
      );
      const query = parseSearchQuery({});
      const beforeMiB = memoryMiB();
      const start = performance.now();
      const publication = await readPublishedCatalog(prisma);
      const readMs = elapsed(start);
      assert.equal(publication.revisionId, process.argv[3]);
      const index = await searchIndex(publication);
      const indexMs = elapsed(start) - readMs;
      const { total } = filterSearchIndex(index, query);
      console.log(
        JSON.stringify({
          total,
          totalMs: elapsed(start),
          readMs,
          indexMs,
          beforeMiB,
          afterMiB: memoryMiB(),
        }),
      );
    } finally {
      await prisma.$disconnect();
    }
    return;
  }
  await import("../lib/catalog/repository-sources");
  const { baselineCatalog } = await import("../lib/catalog/baseline");
  const { summarizeDirectorySources } = await import(
    "../lib/catalog/directory-sources"
  );
  const { catalogOfferingCount } = await import("../lib/catalog/offering-sets");
  const { buildSearchRows } = await import("../lib/catalog/search-index");
  const { readPublishedCatalog, reviewCatalog, stageCatalog } = await import(
    "../lib/catalog/service"
  );
  const {
    searchIndex,
    parseSearchQuery,
    filterSearchIndex,
    warmPublishedSearch,
  } = await import("../lib/catalog/search");
  const summaryDir = resolve("tmp", schema);
  const summary = resolve(summaryDir, "directory-sources.json");
  mkdirSync(summaryDir, { recursive: true });
  try {
    phase = "deploying test migrations";
    execFileSync(
      process.execPath,
      ["node_modules/prisma/build/index.js", "migrate", "deploy"],
      { windowsHide: true, stdio: "pipe" },
    );
    const actor = await prisma.user.create({
      data: { email: "editor@example.invalid", role: "ADMIN" },
      select: { id: true, role: true },
    });
    const reason = "Замер публикации полного каталога";
    const input = baselineCatalog();
    // Generate the same source allowlist as the standalone server, from the
    // exact inputs about to be published, independent of other local builds.
    writeFileSync(
      summary,
      JSON.stringify(summarizeDirectorySources(input.directoryDetails)),
    );
    const query = parseSearchQuery({});
    const search = async (client: PrismaClient) => {
      const beforeMiB = memoryMiB();
      const start = performance.now();
      const publication = await readPublishedCatalog(client);
      const readMs = elapsed(start);
      const index = await searchIndex(publication);
      const indexMs = elapsed(start) - readMs;
      const result = filterSearchIndex(index, query);
      return {
        result,
        index,
        publication,
        timings: {
          totalMs: elapsed(start),
          readMs,
          indexMs,
          beforeMiB,
          afterMiB: memoryMiB(),
        },
      };
    };
    let expectedRevisionId: string | null = null;
    for (const scenario of ["initial", "update"]) {
      if (scenario === "update")
        input.programs[0].tuitionValue.note =
          "Изменение только в тестовой схеме";
      phase = `${scenario} draft`;
      const draft = await timedWrite(prisma, (db) =>
        stageCatalog(db, input, { actor, reason, expectedRevisionId }),
      );
      assert.equal(draft.result.status, "REVIEW");
      phase = `${scenario} publication`;
      const published = await timedWrite(prisma, (db) =>
        reviewCatalog(db, draft.result.id, "publish", { actor, reason }),
      );
      expectedRevisionId = draft.result.id;
      phase = `${scenario} cold reader`;
      const coldSearch = JSON.parse(
        execFileSync(
          process.execPath,
          [
            "--import",
            "tsx",
            process.argv[1],
            "--cold-reader",
            expectedRevisionId,
          ],
          {
            encoding: "utf8",
            windowsHide: true,
            stdio: "pipe",
            env: {
              ...process.env,
              TEST_DATABASE_URL: url.href,
              CATALOG_GENERATED_DIR: summaryDir,
            },
          },
        ),
      );
      phase = `${scenario} search warm-up`;
      const warmupStart = performance.now();
      assert.equal(
        await warmPublishedSearch(draft.result.id, published.client),
        true,
      );
      const warmupMs = elapsed(warmupStart);
      phase = `${scenario} first search`;
      // The timer wraps Prisma in a Proxy. Use the same identity as the
      // publisher for both searches, then bypass it for the cold read below.
      const cold = await search(published.client);
      assert.equal(cold.publication.revisionId, expectedRevisionId);
      assert.equal(coldSearch.total, cold.result.total);
      phase = `${scenario} repeated search`;
      const warm = await search(published.client);
      assert.equal(cold.publication, warm.publication);
      assert.ok(Object.isFrozen(warm.publication.snapshot.programs[0]));
      assert.equal(cold.index, warm.index);
      assert.deepEqual(cold.result, warm.result);
      phase = `${scenario} uncached snapshot verification`;
      const freshStart = performance.now();
      const fresh = await readPublishedCatalog(prisma, { refresh: true });
      const uncachedReadMs = elapsed(freshStart);
      assert.equal(fresh.revisionId, expectedRevisionId);
      assert.notEqual(fresh.snapshot, cold.publication.snapshot);
      assert.equal(fresh.publishedAt, cold.publication.publishedAt);
      phase = `${scenario} verification`;
      const snapshot = cold.publication.snapshot;
      const reference = buildSearchRows(input, []);
      assert.deepEqual(
        cold.index.rows.map((row) => row.id).sort(),
        reference.map((row) => row.id).sort(),
      );
      console.log(
        JSON.stringify({
          scenario,
          universities: snapshot.universities.length,
          programs: snapshot.programs.length,
          offerings: catalogOfferingCount(snapshot),
          snapshotBytes: Buffer.byteLength(JSON.stringify(snapshot)),
          searchRows: cold.result.total,
          draft: draft.timings,
          publication: published.timings,
          coldSearch,
          warmupMs,
          firstSearch: cold.timings,
          repeatedSearch: warm.timings,
          uncachedReadMs,
        }),
      );
    }
  } finally {
    try {
      await prisma.$executeRawUnsafe(
        `DROP SCHEMA IF EXISTS "${schema}" CASCADE`,
      );
    } finally {
      await prisma.$disconnect();
      rmSync(summary, { force: true });
      rmdirSync(summaryDir);
    }
  }
}

main().catch(() => {
  // Prisma errors and invalid URLs may contain credentials or catalog data.
  console.error(`Catalog measurement failed: ${phase}`);
  process.exitCode = 1;
});
