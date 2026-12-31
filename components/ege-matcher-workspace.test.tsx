import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_ADMISSION_FILTERS,
  type AdmissionFilters,
} from "@/lib/admissions/filters";
import type { NextIntake } from "@/lib/admissions/next-intake";
import type { Program } from "@/lib/data";
import {
  EgeMatcherWorkspace,
  intakeAchievementField,
} from "./ege-matcher-workspace";
import { UserStateProvider } from "./user-state-provider";

const source = {
  url: "https://example.org/rules.pdf",
  section: "Пункт 47",
  checkedAt: "2026-12-30T09:00:00Z",
  sha256: "a".repeat(64),
};
const achievements = {
  year: 2027,
  status: "verified",
  maximum: 8,
  source,
} as const;
const intake: NextIntake = {
  year: 2027,
  status: "verified",
  funding: "paid",
  path: "ege",
  applicationsOpen: "2027-06-20",
  applicationsClose: "2027-08-20",
  requirements: [[{ subject: "Русский язык", minimum: 40 }]],
  source,
  achievements,
};
const filters: AdmissionFilters = {
  ...DEFAULT_ADMISSION_FILTERS,
  year: 2027,
  university: "sample",
  referenceFunding: "paid",
};
const program = {
  slug: "philology",
  universitySlug: "sample",
  universityShort: "Вуз",
  trust: { dataYear: 2026 },
  nextIntake: intake,
} as Program;

function render(view: AdmissionFilters, programs: Program[]) {
  return renderToStaticMarkup(
    <UserStateProvider>
      <EgeMatcherWorkspace
        programs={programs}
        universities={[]}
        initialView={JSON.stringify(view)}
      />
    </UserStateProvider>,
  );
}

describe("Общие достижения в подборе на 2027 год", () => {
  it("показывает предел и источник только при явном выборе вуза и нужной основы", () => {
    const field = 'id="match-intake-achievements"';
    const html = render(filters, [program]);
    expect(html).toContain(field);
    expect(html).toContain("Максимум 8 баллов");
    expect(html).toContain('2027 год, <a href="https://example.org/rules.pdf"');
    expect(render({ ...filters, university: "all" }, [program])).not.toContain(
      field,
    );
    expect(
      render({ ...filters, referenceFunding: "budget" }, [program]),
    ).not.toContain(field);
  });

  it("требует единый лимит и документ у всех выбранных групп", () => {
    const common = (rule: NextIntake["achievements"]) =>
      intakeAchievementField(
        [
          program,
          { ...program, nextIntake: { ...intake, achievements: rule } },
        ],
        filters,
        "A",
        null,
      );
    expect(
      common({ ...achievements, source: { ...source, section: "Пункт 48" } })
        ?.maximum,
    ).toBe(8);
    expect(common(undefined)).toBeNull();
    expect(common({ ...achievements, maximum: 9 })).toBeNull();
    expect(common({ ...achievements, year: 2026 })).toBeNull();
    expect(
      common({
        ...achievements,
        source: { ...source, url: "https://example.org/other" },
      }),
    ).toBeNull();
    expect(
      common({
        ...achievements,
        source: { ...source, sha256: "b".repeat(64) },
      }),
    ).toBeNull();
  });

  it("сбрасывает баллы при смене профиля в том же вузе и при смене экзаменов", () => {
    const history = { ...program, slug: "history" };
    const subjects = ["Русский язык", "Иностранный язык"];
    const field = (
      rows: Program[],
      exams = subjects,
      language = "Английский",
    ) => intakeAchievementField(rows, filters, "A", entry, exams, language);
    const entry = {
      key: intakeAchievementField(
        [program],
        filters,
        "A",
        null,
        subjects,
        "Английский",
      )!.key,
      input: "7",
    };
    expect(field([program], [...subjects].reverse())?.points).toBe(7);
    expect(field([history])?.points).toBe(0);
    expect(field([program, history])?.points).toBe(0);
    expect(field([program], ["История"])?.points).toBe(0);
    expect(field([program], subjects, "Немецкий")?.points).toBe(0);
  });

  it("не переносит ввод между вузами, основами, кампаниями и наборами баллов", () => {
    const key = intakeAchievementField([program], filters, "A", null)!.key;
    const entry = { key, input: "7" };
    expect(intakeAchievementField([program], filters, "A", entry)?.points).toBe(
      7,
    );
    for (const input of ["9", "2.5", "-1"]) {
      expect(
        intakeAchievementField([program], filters, "A", { key, input })?.points,
      ).toBeNull();
    }
    const empty = { points: 0, input: "" };
    expect(
      intakeAchievementField([program], filters, "B", entry),
    ).toMatchObject(empty);
    expect(
      intakeAchievementField([program], { ...filters, year: 2026 }, "A", entry),
    ).toBeNull();
    expect(
      intakeAchievementField(
        [{ ...program, universitySlug: "other" }],
        { ...filters, university: "other" },
        "A",
        entry,
      ),
    ).toMatchObject(empty);
    expect(
      intakeAchievementField(
        [{ ...program, nextIntake: { ...intake, funding: "budget" } }],
        { ...filters, referenceFunding: "budget" },
        "A",
        entry,
      ),
    ).toMatchObject(empty);
  });
});
