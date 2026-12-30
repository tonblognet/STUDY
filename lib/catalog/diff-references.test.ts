import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import {
  canonicalJson,
  catalogChecksum,
  catalogDiff,
  changeValue,
  referenceAdditions,
} from "./diff";
import type { CatalogSnapshot } from "./types";

function snapshot(
  programs: Record<string, unknown>[],
  universities: Record<string, unknown>[] = [],
): CatalogSnapshot {
  return {
    programs,
    universities,
    universityFacts: [],
    directoryDetails: [],
    admissionCampaigns: [],
  } as unknown as CatalogSnapshot;
}

const big = "x".repeat(50_000);
const first = snapshot(
  [
    { slug: "a", title: "Право", note: big },
    { slug: "b", title: "Экономика", note: big },
  ],
  [{ slug: "u", name: "Университет", note: big }],
);

describe("revision change lists", () => {
  it("hashes the original canonical bytes across chunk boundaries", () => {
    for (const data of [
      first,
      null,
      [],
      {},
      [undefined, null, false, 1, -0],
      {
        z: [{ c: undefined, b: null, a: 10 }],
        'a"': "Я𐐷\n".repeat(40000),
        "2": true,
        "10": [1, 2],
      },
    ]) {
      expect(catalogChecksum(data)).toBe(
        createHash("sha256").update(canonicalJson(data)).digest("hex"),
      );
    }
  });
  it("do not copy whole new entities that the revision payload already holds", () => {
    const changes = referenceAdditions(catalogDiff(null, first));
    expect(changes.map((change) => change.path)).toEqual([
      "programs.a",
      "programs.b",
      "universities.u",
    ]);
    expect(JSON.stringify(changes).length).toBeLessThan(1_000);
    for (const change of changes) {
      expect(change.after).toBeNull();
      expect(change.afterInPayload).toBe(true);
    }
  });

  it("show the reviewer the same value from the revision payload", () => {
    const direct = catalogDiff(null, first);
    const stored = referenceAdditions(direct);
    stored.forEach((change, index) =>
      expect(changeValue(first, change)).toEqual(direct[index].after),
    );
  });

  it("keep before and after for edits and removals of existing entities", () => {
    const next = snapshot(
      [
        { slug: "a", title: "Право и экономика", note: big },
        { slug: "c", title: "Новая", note: big },
      ],
      [{ slug: "u", name: "Университет", note: big }],
    );
    const stored = referenceAdditions(catalogDiff(first, next));
    const byPath = new Map(stored.map((change) => [change.path, change]));
    expect(byPath.get("programs.a.title")).toMatchObject({
      before: "Право",
      after: "Право и экономика",
    });
    expect(byPath.get("programs.a.title")?.afterInPayload).toBeUndefined();
    expect(byPath.get("programs.b")).toMatchObject({ after: null });
    expect(byPath.get("programs.b")?.afterInPayload).toBeUndefined();
    expect(byPath.get("programs.b")?.suspicious).toBe(true);
    expect(byPath.get("programs.c")?.afterInPayload).toBe(true);
    expect(changeValue(next, byPath.get("programs.c")!)).toEqual(
      next.programs[1],
    );
  });

  it("resolve a reference to nothing rather than to another entity", () => {
    const [change] = referenceAdditions(catalogDiff(null, first));
    expect(changeValue(snapshot([]), change)).toBeNull();
  });
});
