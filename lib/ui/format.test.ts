import { describe, expect, it } from "vitest";
import {
  counted,
  countedPrograms,
  formatDate,
  formatRange,
  plural,
  sourceHost,
} from "./format";

describe("interface formatting", () => {
  it("chooses Russian plural forms", () => {
    const forms = ["вуз", "вуза", "вузов"] as const;
    expect(
      [1, 2, 5, 11, 21, 22, 25, 111, 1225].map((n) => plural(n, forms)),
    ).toEqual([
      "вуз",
      "вуза",
      "вузов",
      "вузов",
      "вуз",
      "вуза",
      "вузов",
      "вузов",
      "вузов",
    ]);
    expect(counted(4155, ["колледж", "колледжа", "колледжей"])).toMatch(
      /^4\s155 колледжей$/,
    );
  });

  it("agrees both nouns of the programs counter with the number", () => {
    expect(countedPrograms(59034)).toMatch(/программы и направления$/);
    expect(countedPrograms(59197)).toMatch(/программ и направлений$/);
    expect(countedPrograms(1)).toMatch(/^1 программа и направление$/);
  });

  it("prints a single value instead of an equal range", () => {
    expect(formatRange(271, 271)).toBe("271");
    expect(formatRange(254, 305)).toBe("254–305");
  });

  it("names a source by its host and rejects unsafe addresses", () => {
    expect(sourceHost("https://www.hse.ru/pubs/doc.pdf")).toBe("hse.ru");
    expect(sourceHost("javascript:alert(1)")).toBeNull();
    expect(sourceHost("not a url")).toBeNull();
    expect(sourceHost(null)).toBeNull();
  });

  it("formats dates in Moscow time and tolerates bad input", () => {
    expect(formatDate("2026-11-10T22:30:00Z")).toBe("11.11.2026");
    expect(formatDate("nonsense")).toBeNull();
  });
});
