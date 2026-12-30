import { createHash } from "node:crypto";
import type { CatalogChange, CatalogSnapshot } from "./types";

export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (value !== null && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return `{${Object.keys(record)
      .filter((key) => record[key] !== undefined)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${canonicalJson(record[key])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value ?? null);
}

export function catalogChecksum(value: unknown): string {
  // Keep the canonical byte stream identical without materialising a second
  // complete UTF-16 copy of a revision. Flush only between JSON tokens.
  const hash = createHash("sha256");
  const keys = new Map<string, string>();
  let chunk = "";
  function write(item: unknown) {
    if (Array.isArray(item)) {
      chunk += "[";
      for (let i = 0; i < item.length; i++) {
        if (i) chunk += ",";
        if (i in item) write(item[i]);
      }
      chunk += "]";
    } else if (item !== null && typeof item === "object") {
      const record = item as Record<string, unknown>;
      chunk += "{";
      let first = true;
      for (const key of Object.keys(record).sort()) {
        const child = record[key];
        if (child === undefined) continue;
        if (!first) chunk += ",";
        first = false;
        let label = keys.get(key);
        if (label === undefined) {
          label = JSON.stringify(key) + ":";
          if (keys.size < 1024) keys.set(key, label);
        }
        chunk += label;
        write(child);
      }
      chunk += "}";
    } else chunk += JSON.stringify(item ?? null);
    if (chunk.length >= 65536) {
      hash.update(chunk);
      chunk = "";
    }
  }
  write(value);
  return hash.update(chunk).digest("hex");
}

const COLLECTIONS = [
  "programs",
  "universities",
  "universityFacts",
  "directoryDetails",
  "admissionCampaigns",
] as const;
type Collection = (typeof COLLECTIONS)[number];

function key(item: unknown) {
  const row = item as Record<string, unknown>;
  return String(row.slug ?? row.universitySlug);
}

function entityPath(path: string): [Collection, string] | null {
  const dot = path.indexOf(".");
  const collection = path.slice(0, dot) as Collection;
  const id = path.slice(dot + 1);
  return dot > 0 && COLLECTIONS.includes(collection) && !id.includes(".")
    ? [collection, id]
    : null;
}

/**
 * A whole new entity is already stored in the revision payload. Copying it into
 * the change list doubled the revision (23 MB of payload plus 23 MB of changes
 * on a first publication) and pushed the locked import transaction past its
 * time limit. Keep a reference instead; edits and removals keep both values.
 */
export function referenceAdditions(changes: CatalogChange[]): CatalogChange[] {
  return changes.map((change) =>
    change.before === null && change.after !== null && entityPath(change.path)
      ? { ...change, after: null, afterInPayload: true }
      : change,
  );
}

/** The value a reviewer sees under «Стало» for a stored change. */
export function changeValue(
  payload: CatalogSnapshot,
  change: CatalogChange,
): unknown {
  if (!change.afterInPayload) return change.after;
  const target = entityPath(change.path);
  if (!target) return null;
  const [collection, id] = target;
  const rows = (payload[collection] ?? []) as unknown[];
  return rows.find((row) => key(row) === id) ?? null;
}

export function catalogDiff(
  before: CatalogSnapshot | null,
  after: CatalogSnapshot,
): CatalogChange[] {
  const changes: CatalogChange[] = [];
  function visit(left: unknown, right: unknown, path: string) {
    if (canonicalJson(left) === canonicalJson(right)) return;
    if (
      left &&
      right &&
      typeof left === "object" &&
      typeof right === "object" &&
      !Array.isArray(left) &&
      !Array.isArray(right)
    ) {
      const a = left as Record<string, unknown>,
        b = right as Record<string, unknown>;
      // Keep provenance attached to the fact being reviewed, even if only its URL changed.
      if (!("value" in a && ("sourceUrl" in a || "source" in a))) {
        for (const key of [
          ...new Set([...Object.keys(a), ...Object.keys(b)]),
        ].sort())
          visit(a[key], b[key], `${path}.${key}`);
        return;
      }
    }
    const numeric = (v: unknown) =>
      typeof v === "number"
        ? v
        : v &&
            typeof v === "object" &&
            "value" in v &&
            typeof v.value === "number"
          ? v.value
          : null;
    const x = numeric(left),
      y = numeric(right);
    changes.push({
      path,
      before: left ?? null,
      after: right ?? null,
      suspicious:
        right === undefined ||
        (x !== null &&
          y !== null &&
          x !== y &&
          (x === 0 || y === 0 || Math.max(x, y) / Math.min(x, y) >= 2)),
    });
  }
  for (const collection of COLLECTIONS) {
    const old = new Map(
      (before?.[collection] ?? []).map((row) => [key(row), row]),
    );
    const next = new Map(after[collection].map((row) => [key(row), row]));
    for (const id of [...new Set([...old.keys(), ...next.keys()])].sort())
      visit(old.get(id), next.get(id), `${collection}.${id}`);
  }
  return changes;
}
