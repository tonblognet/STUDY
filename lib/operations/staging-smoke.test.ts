import { spawnSync } from "node:child_process";
import { expect, it } from "vitest";

function smoke(scenario: "missing" | "split" | "limit" | "staging") {
  const script = `
    const scenario = process.argv[1];
    const staging = scenario === "staging";
    process.env.POSTUPAI_STAGING_ORIGIN = "https://staging.example.test";
    process.argv = [process.execPath, "staging-smoke.mjs", ...(staging
      ? ["--staging", "--confirm-owned-staging"]
      : ["--local", "http://127.0.0.1:3000", "--ready"])];
    globalThis.fetch = async ({ pathname }) => {
      if (pathname === "/api/live") return Response.json({status: "alive"});
      if (pathname === "/api/ready") return Response.json({status: "ready"});
      if (staging) return new Response(null, {
        status: 401, headers: { "www-authenticate": "Basic realm=private" }
      });
      const headers = { "content-type": "text/html; charset=utf-8" };
      if (scenario === "missing") return new Response(
        pathname === "/" ? null : pathname === "/programs" ? "" : "<mainland>private</mainland>",
        { headers }
      );
      const parts = scenario === "limit"
        ? ["<main>", "x".repeat(2 * 1024 * 1024)]
        : ["<ma", "in", pathname === "/" ? ">" : " id='page'>", "private</main>"];
      return new Response(new ReadableStream({
        start(controller) {
          for (const part of parts) controller.enqueue(new TextEncoder().encode(part));
          controller.close();
        }
      }), { headers });
    };
    await import("./scripts/staging-smoke.mjs");
  `;
  const result = spawnSync(
    process.execPath,
    ["--input-type=module", "-e", script, scenario],
    {
      encoding: "utf8",
      windowsHide: true,
    },
  );
  expect(result.stdout + result.stderr).not.toContain("private");
  const report = JSON.parse(result.stdout);
  expect(result.status).toBe(report.ok ? 0 : 1);
  return report;
}

it.each([
  ["missing", "missing_main"],
  ["limit", "response_limit"],
] as const)("rejects local HTML with issue %s", (scenario, issue) => {
  const report = smoke(scenario);
  expect(report.ok).toBe(false);
  expect(report.routes.slice(2)).toEqual(
    ["/", "/programs", "/universities"].map((path) =>
      expect.objectContaining({ path, failed: 1, issues: [issue] }),
    ),
  );
});

it("recognizes the main tag across several chunks", () => {
  expect(smoke("split").ok).toBe(true);
});

it("accepts an empty staging Basic challenge without SSR", () => {
  expect(smoke("staging")).toMatchObject({
    scope: "owned_staging_edge",
    ok: true,
  });
});
