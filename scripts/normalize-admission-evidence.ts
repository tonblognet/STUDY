import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import {
  admissionFactId,
  admissionFactSchema,
} from "../lib/admissions/facts-schema";
import type { AdmissionFact } from "../lib/admissions/facts";
import { faBranchPackages } from "../data-sources/universities/fa/branch-packages";
import { rgsuBranchPackages } from "../data-sources/universities/rgsu/branch-packages";

/**
 * Normalizes the reviewed admissions evidence packages into admission facts
 * (TASK-2026-11-25, step 4). Each university has its own reader because each
 * package keeps the layout of its official tables. A reader copies published
 * numbers only: no stage, competition or scale is inferred, a value without a
 * year is skipped, and footnotes travel with the fact as notes.
 *   tsx scripts/normalize-admission-evidence.ts
 * writes data-sources/admissions/facts.json.
 */
const EVIDENCE = "data-sources/release/2026-12/evidence";
const OUTPUT = "data-sources/admissions/facts.json";

type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
type Draft = Omit<
  AdmissionFact,
  "id" | "universitySlug" | "source" | "period"
> & {
  period?: AdmissionFact["period"];
  sourceId: string;
  section?: string | null;
};

function number(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value !== "string") return null;
  const clean = value.replace(/\s/g, "").replace(",", ".");
  return /^\d+(\.\d+)?$/.test(clean) ? Number(clean) : null;
}

function sourceOf(pkg: Json, id: string, section: string | null = null) {
  const list: Json[] = Array.isArray(pkg.sources)
    ? pkg.sources
    : Object.entries(pkg.sources ?? {}).map(([key, value]) => ({
        id: key,
        ...(value as Json),
      }));
  const row = list.find((entry) => (entry.id ?? entry.sourceId) === id);
  if (!row)
    throw new Error(`Нет источника ${id} в пакете ${pkg.universitySlug}`);
  // Packages of the common layout (schemaVersion 2) name these fields
  // retrievedAt and sha256.
  const common = pkg.schemaVersion === 2;
  const sha256 = row.sourceSha256 ?? (common ? row.sha256 : undefined);
  return {
    url: row.sourceUrl ?? row.url,
    checkedAt: row.checkedAt ?? (common ? row.retrievedAt : undefined),
    sha256: /^[a-f0-9]{64}$/.test(sha256 ?? "") ? sha256 : null,
    section: section ?? row.locator ?? null,
  };
}

const QUOTA_LABELS: Record<string, string> = {
  special: "особая квота",
  separate: "отдельная квота",
  target: "целевая квота",
  general: "основные места",
};

/**
 * Reader of the common package layout (lib/admissions/package-programs.ts):
 * published passing scores, places and prices of every competition group.
 */
function programsPackage(pkg: Json): Draft[] {
  // GITIS publishes places by course but minimum scores and prices by
  // broader groups. Its source rows cover the cards and additional levels.
  if (pkg.universitySlug === "gitis") return publishedRows(pkg);
  const out: Draft[] = [];
  for (const row of pkg.programs as Json[]) {
    const group = {
      code: row.code,
      label: row.title,
      form: row.form,
      campus: row.campus,
    };
    for (const point of row.passing as Json[])
      if (point.value !== null)
        out.push(
          base({
            ...group,
            kind: "passing_score",
            year: point.year,
            funding: point.funding,
            value: point.value,
            sourceId: point.source,
            section: point.locator,
            note: point.note ?? null,
          }),
        );
    for (const [field, funding] of [
      ["budgetPlaces", "budget"],
      ["paidPlaces", "paid"],
    ] as const)
      if (row[field].value !== null)
        out.push(
          base({
            ...group,
            kind: "places",
            year: pkg.year,
            funding,
            value: row[field].value,
            sourceId: row[field].source,
            section: row[field].locator,
            note: row[field].note ?? null,
          }),
        );
    for (const [key, quota] of Object.entries((row.quotas ?? {}) as Json))
      if (quota.value !== null)
        out.push(
          base({
            ...group,
            kind: "places",
            year: pkg.year,
            funding: "budget",
            competition: QUOTA_LABELS[key],
            value: quota.value,
            sourceId: quota.source,
            section: quota.locator,
            note: quota.note ?? null,
          }),
        );
    if (row.tuition.value !== null)
      out.push(
        base({
          ...group,
          kind: "tuition",
          year: pkg.year,
          funding: "paid",
          value: row.tuition.value,
          period: "year",
          sourceId: row.tuition.source,
          section: row.tuition.locator,
          note: row.tuition.note ?? null,
        }),
      );
  }
  // Keep admissions data outside undergraduate cards (graduate programs,
  // internal exams and historical groups) in the source's own granularity.
  if (pkg.additionalRows !== undefined) {
    for (const row of pkg.additionalRows as Draft[]) out.push(base(row));
  }
  return out;
}

function base(
  partial: Partial<Draft> &
    Pick<Draft, "year" | "kind" | "label" | "value" | "sourceId">,
): Draft {
  return {
    funding: null,
    competition: null,
    stage: null,
    code: null,
    form: null,
    campus: null,
    note: null,
    unit:
      partial.kind === "tuition"
        ? "rub"
        : partial.kind === "places"
          ? "places"
          : "points",
    ...partial,
  };
}

function publishedRows(pkg: Json): Draft[] {
  return (pkg.rows as Draft[]).map((row) => base(row));
}

const readers: Record<string, (pkg: Json) => Draft[]> = {
  mdab: publishedRows,
  vavt(pkg) {
    return (pkg.rows as Draft[]).map((row) =>
      base({
        ...row,
        year: 2026,
        campus: row.code ? "Москва" : null,
        period: row.kind === "tuition" ? "year" : null,
        stage:
          row.kind === "minimum_to_apply" ? "вступительные испытания" : null,
      }),
    );
  },
  atiso(pkg) {
    const out: Draft[] = [];
    for (const [subject, value] of pkg.minimums)
      out.push(
        base({
          year: 2026,
          kind: "minimum_to_apply",
          funding: "paid",
          competition: "договор",
          stage: "вступительные испытания",
          label: subject,
          value,
          sourceId: "rules",
          section: "Приложение 4",
          note: "Минимум по предмету бакалавриата и специалитета. Порядок действует в головном вузе и филиалах.",
        }),
      );
    out.push(
      base({
        year: 2026,
        kind: "minimum_to_apply",
        stage: "вступительные испытания",
        label: "Магистратура",
        value: pkg.masterMinimum,
        sourceId: "rules",
        section: "П. 30",
        note: "Минимум вступительного испытания в магистратуру по 100-балльной шкале.",
      }),
    );
    return out;
  },
  "moscow-110186"(pkg) {
    const scope = { campus: "Москва", year: 2026, funding: "paid" as const };
    const out: Draft[] = [];
    for (const row of pkg.plan)
      out.push(
        base({
          ...scope,
          kind: "places",
          competition: "договор",
          stage: "план приёма",
          code: row.code,
          label: row.label,
          form: row.form,
          value: row.value,
          sourceId: row.source,
          section: `Платные места · ${row.code} · ${row.label}`,
        }),
      );
    for (const row of pkg.prices)
      out.push(
        base({
          ...scope,
          kind: "tuition",
          competition: "договор",
          code: row.code,
          label: row.label,
          form: row.form,
          value: row.value,
          period: "semester",
          note: row.note ?? null,
          sourceId: "prices",
          section: `Приложение ${row.appendix} · стоимость за семестр`,
        }),
      );
    for (const row of pkg.scores)
      out.push(
        base({
          ...scope,
          kind: "passing_score",
          competition: "договор",
          stage: "зачисление 25.09.2026",
          code: row.code,
          label: row.label,
          form: row.form,
          value: row.value,
          sourceId: row.source,
          section: `Сумма баллов · ${row.code} · ${row.label}`,
          note: row.code.includes(".04.")
            ? "Одно вступительное испытание плюс индивидуальные достижения."
            : "Три вступительных испытания плюс индивидуальные достижения. Основания сдачи испытаний в приказе не разделены.",
        }),
      );
    return out;
  },
  andriaka(pkg) {
    const out: Draft[] = [];
    const scope = { campus: "Москва", form: "Очная" };
    const title = "Живопись и изящные искусства";
    for (const row of pkg.plan)
      for (const [field, competition] of [
        ["budget", "контрольные цифры приёма"],
        ["special", "особая квота"],
        ["separate", "отдельная квота"],
        ["target", "целевая квота"],
        ["paid", "договор"],
      ] as const)
        if (row[field] !== null)
          out.push(
            base({
              ...scope,
              year: row.year,
              kind: "places",
              funding: field === "paid" ? "paid" : "budget",
              competition,
              stage: "план приёма",
              code: row.code,
              label: row.label,
              value: row[field],
              sourceId: row.source,
            }),
          );
    for (const { source, ...row } of pkg.prices)
      out.push(
        base({
          ...scope,
          ...row,
          kind: "tuition",
          funding: "paid",
          competition: "договор",
          sourceId: source,
          period: "year",
          note: "Годовой тариф без проживания в общежитии.",
        }),
      );
    for (const row of pkg.scores)
      out.push(
        base({
          ...scope,
          year: row.year,
          kind: "passing_score",
          funding: row.funding,
          competition: row.competition,
          stage: row.stage,
          code: "54.05.05",
          label: title,
          value: Math.min(...row.ratings),
          sourceId: row.source,
          note:
            row.year === 2026
              ? "Сумма за пять испытаний по 100 баллов плюс индивидуальные достижения."
              : "Сумма конкурсных баллов по указанному приказу.",
        }),
      );
    for (const [competition, rows] of [
      ["общеобразовательное испытание", pkg.exams.common],
      ["творческое испытание", pkg.exams.creative],
    ] as const)
      for (const [exam, value] of rows)
        out.push(
          base({
            ...scope,
            year: pkg.exams.year,
            code: "54.05.05",
            label: title,
            kind: "minimum_to_apply",
            stage: "вступительные испытания",
            competition,
            value,
            sourceId: pkg.exams.source,
            section: exam,
            note: "Шкала испытания до 100 баллов.",
          }),
        );
    return out;
  },
  glazunov(pkg) {
    const out: Draft[] = [];
    for (const row of pkg.plan) {
      const group = {
        year: row.year,
        campus: "Москва",
        code: row.code,
        label: row.label,
        form: "Очная",
        sourceId: "plan",
        section: `План ${row.year} года · ${row.code} · ${row.label}`,
      };
      for (const [field, competition] of [
        ["budget", "контрольные цифры приёма"],
        ["special", "особая квота"],
        ["separate", "отдельная квота"],
        ["target", "целевая квота"],
        ["paid", "договор"],
      ] as const)
        if (row[field] !== null)
          out.push(
            base({
              ...group,
              kind: "places",
              funding: field === "paid" ? "paid" : "budget",
              competition,
              stage: "план приёма",
              value: row[field],
            }),
          );
      out.push(
        base({
          ...group,
          kind: "tuition",
          funding: "paid",
          competition: "договор",
          value: row.tuition,
          period: "year",
        }),
      );
    }
    const review = pkg.stageReview;
    const rules = sourceOf(pkg, review.source);
    if (!rules.sha256 || pkg.sources[review.source].year !== review.year)
      throw new Error("Проверь правила приёма Академии Глазунова");
    for (const row of pkg.scores) {
      let note =
        "Минимум баллов зачисленных по этому приказу. Максимум шкалы в приказе не указан.";
      if (row.year === review.year && row.funding === "budget") {
        const main = row.source === review.main.source;
        const order = main ? review.main : review.additional;
        if (
          row.source !== order.source ||
          row.stage !== (main ? "основной этап" : "дополнительный этап") ||
          row.competition !==
            (main ? "общий конкурс" : "незаполненные основные бюджетные места")
        )
          throw new Error(
            `Проверь этап зачисления Академии Глазунова: ${row.source}`,
          );
        note = `Минимум баллов зачисленных по этому приказу. ${order.note}`;
      }
      out.push(
        base({
          year: row.year,
          kind: "passing_score",
          funding: row.funding,
          competition: row.competition,
          stage: row.stage,
          campus: row.campus,
          form: "Очная",
          code: row.code,
          label: row.label,
          value: Math.min(...row.ratings),
          sourceId: row.source,
          section: row.section,
          note,
        }),
      );
    }
    return out;
  },
  "academy-gps"(pkg) {
    const out: Draft[] = [];
    const scope = { campus: "Москва", year: 2026 };
    for (const row of pkg.paidPlan)
      out.push(
        base({
          ...scope,
          kind: "places",
          funding: "paid",
          stage: "план приёма",
          code: row.code,
          label: row.label,
          form: row.form,
          value: row.places,
          sourceId: "paid",
          section: `Количество мест, строка ${row.row}`,
        }),
      );
    for (const row of pkg.pricesRows)
      out.push(
        base({
          ...scope,
          kind: "tuition",
          funding: "paid",
          stage: "первый курс",
          code: row.code,
          label: row.label,
          form: row.form,
          value: row.rub,
          period: "year",
          sourceId: "prices",
          section: `Приложение 1, строка ${row.row}`,
          note: "Для набора 2026 года. Возможна индексация по условиям приказа.",
        }),
      );
    for (const [category, rows] of Object.entries<Array<[string, number]>>(
      pkg.examMinimums,
    ))
      for (const [subject, value] of rows)
        out.push(
          base({
            campus: "Москва",
            year: 2027,
            kind: "minimum_to_apply",
            stage: "вступительные испытания",
            competition: category,
            label: subject,
            value,
            sourceId: "rules",
            section: category === "ЕГЭ" ? "П. 6.21" : "П. 6.22",
            note: "Минимум по предмету для соответствующих конкурсов бакалавриата и специалитета. Шкала 0–100.",
          }),
        );
    return out;
  },
  rea(pkg) {
    const out: Draft[] = [];
    const campus = "Москва";
    for (const row of pkg.prices2026)
      out.push(
        base({
          kind: "tuition",
          year: 2026,
          funding: "paid",
          campus,
          code: row.code,
          form: row.form,
          label: row.profile,
          value: row.rub,
          period: "year",
          sourceId: "prices",
          section: `Строка ${row.row}, ${row.faculty}, price_year`,
          note: "Первый курс, на базе среднего общего образования.",
        }),
      );
    for (const row of pkg.passing2025)
      for (const funding of ["budget", "paid"] as const)
        if (row[funding] !== null)
          out.push(
            base({
              kind: "passing_score",
              year: 2025,
              funding,
              campus,
              form: row.form,
              label: `${row.direction} · ${row.faculty}`,
              value: row[funding],
              sourceId: "results",
              section: `Стр. ${row.page}, ${row.faculty}, ${row.direction}`,
              note: `Итог направления, ${row.faculty}. Этап и шкала не указаны.`,
            }),
          );
    const law = pkg.lawPlan2026;
    for (const [field, competition] of [
      ["budget", "контрольные цифры приёма"],
      ["general", "общий конкурс"],
      ["special", "особая квота"],
      ["separate", "отдельная квота"],
      ["target", "целевая квота"],
      ["paid", null],
    ] as const)
      out.push(
        base({
          kind: "places",
          year: 2026,
          funding: field === "paid" ? "paid" : "budget",
          competition,
          campus,
          code: law.code,
          form: law.form,
          label: `${law.direction} · ${law.faculty}`,
          value: law[field],
          sourceId: "plan",
          note:
            field === "paid"
              ? `Оба очных профиля Высшей школы права. Из них для иностранных граждан: ${law.foreignWithinPaid}.`
              : "Оба очных профиля Высшей школы права.",
        }),
      );
    for (const [subject, value] of Object.entries<number>(
      pkg.lawExams2026.paidMinimums,
    ))
      out.push(
        base({
          kind: "minimum_to_apply",
          year: 2026,
          funding: "paid",
          campus,
          code: law.code,
          form: law.form,
          label: subject,
          value,
          sourceId: "minimum",
          note: "Минимум ЕГЭ для подачи на юриспруденцию в Москве.",
        }),
      );
    return out;
  },
  gubkin(pkg) {
    const campaign = pkg.campaigns.find((row: Json) => row.year === 2026);
    const minimum = campaign.minimumEntranceScores;
    return [
      base({
        kind: "minimum_to_apply",
        year: campaign.year,
        funding: minimum.funding,
        label: "Бакалавриат и специалитет — минимум по каждому предмету",
        competition: "включая квоты",
        campus: minimum.campus,
        value: minimum.pointsPerSubject,
        sourceId: campaign.faqSource,
      }),
    ];
  },
  mpei(pkg) {
    const out: Draft[] = [];
    const s26 = pkg.publishedPassingScores2026;
    for (const g of s26.groups)
      for (const funding of ["budget", "paid"] as const) {
        const side = g[funding];
        if (!side) continue;
        const common = {
          year: s26.year,
          funding,
          code: g.code,
          label: g.group,
          form: g.form,
          sourceId: s26.source,
        };
        if (number(side.score) !== null)
          out.push(
            base({
              ...common,
              kind: "passing_score",
              value: number(side.score)!,
            }),
          );
        if (number(side.places) !== null)
          out.push(
            base({
              ...common,
              kind: "places",
              value: number(side.places)!,
              note: s26.placesMeaning ?? null,
            }),
          );
      }
    const s25 = pkg.publishedPassingScores2025;
    for (const funding of ["budget", "paid"] as const)
      for (const g of s25[funding] ?? [])
        if (number(g.score) !== null)
          out.push(
            base({
              year: s25.year,
              kind: "passing_score",
              funding,
              code: g.code,
              label: g.group,
              form: g.form,
              value: number(g.score)!,
              sourceId: s25.source,
            }),
          );
    const t = pkg.tuition;
    for (const row of t.rows)
      out.push(
        base({
          year: t.year,
          kind: "tuition",
          funding: "paid",
          code: row.code,
          label: `Институт ${row.institute}`,
          form: row.form,
          value: row.annualRub,
          period: "year",
          note: `Первый курс; приказ № ${t.orderNumber} от ${t.orderDate}`,
          sourceId: t.source,
        }),
      );
    return out;
  },
  mai(pkg) {
    const out: Draft[] = [];
    for (const row of pkg.publishedPassingScores) {
      const common = {
        year: row.year,
        code: row.code,
        label: row.title,
        stage: row.stage,
        sourceId: row.source,
      };
      for (const [key, competition] of [
        ["budgetWithHousing", "с общежитием"],
        ["budgetWithoutHousing", "без общежития"],
      ] as const)
        if (number(row[key]) !== null)
          out.push(
            base({
              ...common,
              kind: "passing_score",
              funding: "budget",
              competition,
              value: number(row[key])!,
            }),
          );
      for (const paid of row.paid ?? [])
        if (number(paid.score) !== null)
          out.push(
            base({
              ...common,
              kind: "passing_score",
              funding: "paid",
              code: paid.code,
              form: paid.form,
              value: number(paid.score)!,
            }),
          );
    }
    for (const row of pkg.tuition.rows)
      out.push(
        base({
          year: pkg.tuition.year,
          kind: "tuition",
          funding: "paid",
          code: row.code,
          label: row.title,
          form: row.form,
          value: row.annualRub,
          period: "year",
          note: "Первый курс",
          sourceId: pkg.tuition.source,
        }),
      );
    for (const [funding, block] of [
      ["paid", pkg.places?.paid],
      ["budget", pkg.places?.budget],
    ] as const)
      for (const row of block?.rows ?? [])
        if (number(row.seats) !== null)
          out.push(
            base({
              year: pkg.places.year,
              kind: "places",
              funding,
              code: row.code ?? (row.codes ?? []).join(", "),
              label: row.title,
              form: row.form ?? block.form ?? null,
              value: number(row.seats)!,
              sourceId: block.source,
            }),
          );
    return out;
  },
  mipt(pkg) {
    const out: Draft[] = [];
    for (const row of pkg.publishedPassingScores) {
      const common = {
        year: row.year,
        code: row.code,
        label: `${row.competitionGroup} (${row.school})`,
        stage: row.stage,
        sourceId: row.source,
      };
      if (number(row.budgetGeneralCompetition) !== null)
        out.push(
          base({
            ...common,
            kind: "passing_score",
            funding: "budget",
            competition: "общий конкурс",
            value: number(row.budgetGeneralCompetition)!,
          }),
        );
      if (number(row.paid) !== null)
        out.push(
          base({
            ...common,
            kind: "passing_score",
            funding: "paid",
            value: number(row.paid)!,
          }),
        );
    }
    for (const group of pkg.tuition.groups)
      for (const code of group.codes ?? [null])
        out.push(
          base({
            year: pkg.tuition.year,
            kind: "tuition",
            funding: "paid",
            code,
            // A price published for a whole school keeps that scope as its label.
            label: code
              ? `Обучение на языке: ${group.language}`
              : `${group.scope}, обучение на языке: ${group.language}`,
            value: group.annualRub,
            period: "year",
            note: `${pkg.tuition.schoolYear}; ${pkg.tuition.section}`,
            sourceId: pkg.tuition.source,
          }),
        );
    return out;
  },
  misis(pkg) {
    const out: Draft[] = [];
    for (const funding of ["budget", "paid"] as const) {
      const block = pkg.publishedPassingScores[funding];
      for (const row of block?.rows ?? [])
        for (const [year, value] of Object.entries(row.scores ?? {}))
          if (number(value) !== null)
            out.push(
              base({
                year: Number(year),
                kind: "passing_score",
                funding,
                code: row.code,
                label: `${row.title} (${row.institute})`,
                stage: block.stage ?? null,
                value: number(value)!,
                sourceId: block.source,
              }),
            );
    }
    for (const row of pkg.tuition.rows)
      out.push(
        base({
          year: pkg.tuition.year,
          kind: "tuition",
          funding: "paid",
          code: row.code,
          label: row.title,
          form: pkg.tuition.form ?? null,
          value: row.annualRub,
          period: "year",
          note: `Первый курс, ${pkg.tuition.schoolYear}`,
          sourceId: pkg.tuition.source,
        }),
      );
    const budget = pkg.places.budget;
    for (const row of budget.rows) {
      const common = {
        year: budget.kcpYear,
        kind: "places" as const,
        funding: "budget" as const,
        code: row.code,
        label: `${row.title} (${row.institute})`,
        form: row.form,
      };
      if (number(row.seats) !== null)
        out.push(
          base({
            ...common,
            competition: "контрольные цифры приёма",
            value: number(row.seats)!,
            sourceId: budget.kcpSource,
          }),
        );
      for (const [key, competition] of [
        ["specialQuota", "особая квота"],
        ["separateQuota", "отдельная квота"],
        ["targetQuota", "целевая квота"],
      ] as const)
        if (budget.quotaYear && number(row[key]) !== null)
          out.push(
            base({
              ...common,
              year: budget.quotaYear,
              competition,
              value: number(row[key])!,
              sourceId: budget.quotaSource,
            }),
          );
    }
    const paid = pkg.places.paid;
    for (const row of paid.rows)
      if (paid.sourceYear && number(row.seats) !== null)
        out.push(
          base({
            year: paid.sourceYear,
            kind: "places",
            funding: "paid",
            code: row.code,
            label: `${row.title} (${row.institute})`,
            form: row.form,
            value: number(row.seats)!,
            sourceId: paid.source,
          }),
        );
    return out;
  },
  mospolytech(pkg) {
    const out: Draft[] = [];
    for (const row of pkg.publishedBudgetResults)
      if (number(row.value) !== null)
        out.push(
          base({
            year: row.year,
            kind: "passing_score",
            funding: "budget",
            code: row.competitionCode,
            label: row.label,
            form: row.form,
            campus: row.campus,
            stage: row.stage,
            value: number(row.value)!,
            sourceId: row.source,
            section: `стр. ${row.page}, табл. ${row.table}, строка ${row.row}`,
          }),
        );
    for (const group of pkg.exactExistingDirectionMatches) {
      const common = {
        year: 2026,
        code: group.code,
        label: `${group.direction}: ${group.profiles.join("; ")}`,
        form: group.form,
        campus: group.campus,
      };
      const plan = group.plan2026,
        quotas = group.quotas2026,
        tuition = group.tuition2026;
      for (const [funding, value] of [
        ["budget", plan.budget],
        ["paid", plan.paid],
      ] as const) {
        out.push(
          base({
            ...common,
            kind: "places",
            funding,
            value,
            sourceId: plan.sourceId,
            section: `стр. ${plan.page}`,
          }),
        );
      }
      for (const [key, competition] of [
        ["special", "особая квота"],
        ["separate", "отдельная квота"],
        ["target", "целевая квота"],
      ]) {
        out.push(
          base({
            ...common,
            kind: "places",
            funding: "budget",
            competition,
            value: quotas[key],
            sourceId: quotas.sourceId,
            section: `стр. ${quotas.page}`,
          }),
        );
      }
      out.push(
        base({
          ...common,
          kind: "tuition",
          funding: "paid",
          value: tuition.amountRubles,
          period: "year",
          sourceId: tuition.sourceId,
          section: `стр. ${tuition.page}`,
          note: tuition.period,
        }),
      );
    }
    const paid = pkg.observedPaidResults2026;
    for (const row of paid.rows)
      if (number(row.paidMinimum) !== null)
        out.push(
          base({
            year: paid.year,
            kind: "passing_score",
            funding: "paid",
            code: row.competitionCode,
            label: `${row.direction}: ${row.profile}`,
            form: row.form,
            campus: paid.campus,
            value: number(row.paidMinimum)!,
            stage: `Приказ от ${paid.orderDate}`,
            section: `стр. ${row.pages.join(", ")}`,
            note: paid.method ?? null,
            sourceId: paid.source,
          }),
        );
    return out;
  },
  mephi(pkg) {
    const out: Draft[] = [];
    for (const row of pkg.results2025Budget ?? [])
      if (row.status === "verified" && number(row.value) !== null)
        out.push(
          base({
            year: row.year,
            kind: "passing_score",
            funding: row.funding,
            code: row.code,
            label: row.title,
            form: row.form,
            campus: row.campus,
            value: number(row.value)!,
            sourceId: row.source,
            section: row.sourceSection,
            note: row.note ?? null,
          }),
        );
    for (const row of pkg.results2026Budget ?? [])
      if (row.status === "verified" && number(row.value) !== null)
        out.push(
          base({
            year: row.year,
            kind: "passing_score",
            funding: row.funding,
            code: row.codes.join(", "),
            label: row.titleAsPublished,
            campus: row.campus,
            stage: row.stage,
            value: number(row.value)!,
            sourceId: row.source,
            section: row.sourceSection,
          }),
        );
    return out;
  },
  rsuh(pkg) {
    const out: Draft[] = [];
    for (const archive of pkg.archives)
      for (const row of archive.rows)
        if (
          number(row.score) !== null &&
          ["budget", "paid"].includes(row.funding)
        )
          out.push(
            base({
              year: archive.year,
              kind: "passing_score",
              funding: row.funding,
              label: row.programme,
              form: row.form,
              stage: archive.stage,
              value: number(row.score)!,
              note: row.condition ?? null,
              sourceId: archive.source,
              section: `стр. ${row.page}`,
            }),
          );
    return out;
  },
  rudn(pkg) {
    const out: Draft[] = [];
    for (const [funding, block] of [
      ["budget", pkg.archive.budget],
      ["paid", pkg.archive.paid],
    ] as const) {
      const rows = new Map<number, Json>(
        block.rows.map((row: Json) => [row.row, row]),
      );
      for (const result of block.results) {
        const covered = (result.rows as number[])
          .map((index) => rows.get(index))
          .filter(Boolean) as Json[];
        if (!covered.length || number(result.passingScore) === null) continue;
        const forms = [...new Set(covered.map((row) => row.form))];
        out.push(
          base({
            year: result.year,
            kind: "passing_score",
            funding,
            competition: [
              ...new Set(covered.map((row) => row.fundingLabel)),
            ].join("; "),
            code: [...new Set(covered.map((row) => row.code))].join(", "),
            label: covered
              .map((row) => `${row.faculty}: ${row.direction} — ${row.group}`)
              .join(" + "),
            form: forms.length === 1 ? forms[0] : forms.join("; "),
            stage: block.stage,
            value: number(result.passingScore)!,
            note:
              covered.length > 1
                ? "Один результат опубликован для объединённых строк таблицы."
                : null,
            sourceId: block.source,
            section: `стр. ${block.sourcePage}, строки ${result.rows.join(", ")}`,
          }),
        );
      }
    }
    return out;
  },
  ranepa(pkg) {
    const out: Draft[] = [];
    const scores = pkg.publishedPassingScores;
    for (const funding of ["budget", "paid"] as const)
      for (const row of scores[funding] ?? [])
        for (const [year, value] of Object.entries(row.scores ?? {}))
          if (number(value) !== null)
            out.push(
              base({
                year: Number(year),
                kind: "passing_score",
                funding,
                label: `${row.direction}: ${row.publishedName}`,
                form: row.form,
                stage: scores.stage,
                value: number(value)!,
                sourceId: scores.source,
              }),
            );
    for (const row of pkg.tuition.rows)
      out.push(
        base({
          year: pkg.tuition.year,
          kind: "tuition",
          funding: "paid",
          code: row.code,
          label: `${row.program} (${row.institute})`,
          form: row.form,
          value: row.annualRub,
          period: "year",
          note: "Первый курс",
          sourceId: pkg.tuition.source,
          section: `стр. ${row.page}`,
        }),
      );
    return out;
  },
  bmstu(pkg) {
    const out: Draft[] = [];
    const paid = pkg.paidArchive;
    const minimum = (paid.columns as string[]).indexOf("minimum");
    for (const row of paid.rows)
      for (const [year, cells] of Object.entries(row.results ?? {}))
        if (Array.isArray(cells) && number(cells[minimum]) !== null)
          out.push(
            base({
              year: Number(year),
              kind: "passing_score",
              funding: "paid",
              code: row.code,
              label: row.department
                ? `Кафедра ${row.department}`
                : "Направление в целом",
              stage: paid.stage,
              value: number(cells[minimum])!,
              note: "Минимальный балл среди зачисленных по договору.",
              sourceId: paid.source,
            }),
          );
    const budget = pkg.budgetArchive;
    for (const row of budget.rows) {
      const common = {
        year: budget.year,
        funding: "budget" as const,
        competition: budget.competition === "general" ? "общий конкурс" : null,
        code: row.code,
        label: `Кафедра ${row.department}`,
        stage: budget.stage,
        sourceId: budget.source,
      };
      if (number(row.score) !== null)
        out.push(
          base({ ...common, kind: "passing_score", value: number(row.score)! }),
        );
      if (number(row.places) !== null)
        out.push(
          base({ ...common, kind: "places", value: number(row.places)! }),
        );
    }
    const tuition = pkg.annualTuition;
    for (const row of tuition.rows)
      if (number(row.rublesPerYear) !== null)
        out.push(
          base({
            year: tuition.year,
            kind: "tuition",
            funding: "paid",
            code: row.code,
            label: row.title,
            value: number(row.rublesPerYear)!,
            period: "year",
            note: `Курс ${tuition.course}`,
            sourceId: tuition.source,
          }),
        );
    return out;
  },
  pirogov(pkg) {
    const out: Draft[] = [];
    for (const archive of pkg.archives)
      for (const row of archive.rows)
        for (const [key, funding] of [
          ["budgetPassingScore", "budget"],
          ["paidPassingScore", "paid"],
        ] as const)
          if (number(row[key]) !== null && number(row[key])! > 0)
            out.push(
              base({
                year: archive.year,
                kind: "passing_score",
                funding,
                competition:
                  funding === "budget" && archive.competition === "general"
                    ? "общий конкурс"
                    : null,
                code: row.code,
                label:
                  row.profile && row.profile !== row.name
                    ? `${row.name} (${row.profile})`
                    : row.name,
                form: row.form,
                stage: archive.stage,
                value: number(row[key])!,
                sourceId: archive.source,
                section: row.page ? `стр. ${row.page}` : row.sourceSection,
              }),
            );
    const tuition = pkg.annualTuition;
    const year = Number(String(tuition.academicYear ?? "").slice(0, 4));
    if (year)
      for (const row of tuition.rows)
        if (number(row.rubles) !== null)
          out.push(
            base({
              year,
              kind: "tuition",
              funding: "paid",
              competition: tuition.applicants ?? null,
              code: row.code,
              label: row.name,
              value: number(row.rubles)!,
              period: "year",
              note: tuition.academicYear,
              sourceId: tuition.source,
              section: `стр. ${row.page}`,
            }),
          );
    return out;
  },
  msal(pkg) {
    const out: Draft[] = [];
    const campaign = pkg.campaign2026;
    const scores = campaign.publishedPassingScores;
    for (const row of scores.rows)
      for (const score of row.scores)
        if (number(score.minimum) !== null)
          out.push(
            base({
              year: 2026,
              kind: "passing_score",
              funding: score.funding,
              code: row.code,
              label: row.label,
              form: score.form,
              stage: scores.stage,
              value: number(score.minimum)!,
              note:
                score.funding === "budget" ? (scores.footnote ?? null) : null,
              sourceId: scores.source,
            }),
          );
    const tuition = campaign.tuition;
    for (const row of tuition.rows)
      out.push(
        base({
          year: 2026,
          kind: "tuition",
          funding: "paid",
          code: row.code,
          label: `${row.profile} (${row.institute})`,
          form: row.form,
          value: row.amountRubPerYear,
          period: "year",
          note: `${tuition.academicYear}; первый год`,
          sourceId: tuition.source,
          section: `стр. ${row.pdfPage}`,
        }),
      );
    const seats = campaign.announcedSeats;
    for (const row of seats.rows)
      for (const form of row.forms)
        for (const [key, funding, competition] of [
          ["generalBudget", "budget", "общий конкурс"],
          ["specialQuota", "budget", "особая квота"],
          ["targetQuota", "budget", "целевая квота"],
          ["separateQuota", "budget", "отдельная квота"],
          ["paid", "paid", null],
        ] as const)
          if (number(form[key]) !== null)
            out.push(
              base({
                year: 2026,
                kind: "places",
                funding,
                competition,
                code: row.code,
                label: row.groupLabel,
                form: form.form,
                value: number(form[key])!,
                note: seats.note ?? null,
                sourceId: seats.source,
                section: `стр. ${row.pdfPage}, строка ${row.sourceRow}`,
              }),
            );
    return out;
  },
  sechenov(pkg) {
    const out: Draft[] = [];
    const classify = (label: string) =>
      /договор/i.test(label) ? ("paid" as const) : ("budget" as const);
    const programs = pkg.campaign2026.programs;
    for (const row of programs.rows) {
      const common = {
        year: 2026,
        code: row.code,
        label: `${row.profile} (${row.institute})`,
        form: row.form,
        sourceId: programs.source,
        section: row.sourceSection,
      };
      for (const place of row.places ?? [])
        if (number(place.value) !== null)
          out.push(
            base({
              ...common,
              kind: "places",
              funding: classify(place.label),
              competition: place.label,
              value: number(place.value)!,
            }),
          );
      for (const [category, years] of Object.entries(row.tuitionRub ?? {})) {
        const first = (years as Json[]).find(
          (entry) => entry.label === "Первый год обучения",
        );
        if (first && number(first.value) !== null)
          out.push(
            base({
              ...common,
              kind: "tuition",
              funding: "paid",
              competition: category,
              value: number(first.value)!,
              period: "year",
              note: "Первый год обучения",
            }),
          );
      }
    }
    const history = pkg.historicalPassingScores2025;
    for (const row of history.rows)
      for (const score of row.minimumScoresByFundingLabel ?? [])
        if (number(score.value) !== null)
          out.push(
            base({
              year: history.year,
              kind: "passing_score",
              funding: classify(score.label),
              competition: score.label,
              code: row.code,
              label: `${row.profile} (${row.institute})`,
              form: row.form,
              stage: history.stage,
              value: number(score.value)!,
              sourceId: history.source,
              section: row.sourceSection,
            }),
          );
    return out;
  },
  muctr(pkg) {
    const out: Draft[] = [];
    const places = pkg.campaign2026.places;
    for (const row of places.directions)
      for (const [key, funding, competition] of [
        ["budgetPlaces", "budget", "контрольные цифры приёма"],
        ["generalPlaces", "budget", "общий конкурс"],
        ["specialQuota", "budget", "особая квота"],
        ["separateQuota", "budget", "отдельная квота"],
        ["targetQuota", "budget", "целевая квота"],
        ["paidPlaces", "paid", null],
      ] as const)
        if (number(row[key]) !== null)
          out.push(
            base({
              year: 2026,
              kind: "places",
              funding,
              competition,
              code: row.code,
              label: row.title,
              form: row.form,
              value: number(row[key])!,
              sourceId: places.source,
              note:
                funding === "paid"
                  ? (places.paidFootnotes?.[row.paidFootnote] ?? null)
                  : null,
            }),
          );
    const fees = pkg.campaign2026.feesForNewStudents;
    for (const row of fees.directions)
      out.push(
        base({
          year: Number(fees.academicYear.split("/")[0]),
          kind: "tuition",
          funding: "paid",
          code: row.code,
          form: row.form,
          campus: "Москва",
          label: row.label,
          value: row.amountRub,
          period: "year",
          sourceId: fees.source,
          section: `стр. ${row.pdfPage}, п. ${row.item}`,
          note: "Первый курс",
        }),
      );
    for (const order of pkg.campaign2026.enrollment.orders) {
      for (const row of order.directions) {
        const direction = places.directions.find(
          (entry: Json) => entry.code === row.code && entry.form === order.form,
        );
        if (!direction || number(row.minTotalScoreInOrder) === null) continue;
        out.push(
          base({
            year: Number(order.orderDate.slice(0, 4)),
            kind: "passing_score",
            funding: order.funding,
            code: row.code,
            label: direction.title,
            form: order.form,
            campus: order.campus,
            stage: order.stage,
            competition:
              order.funding === "paid"
                ? "граждане РФ"
                : order.stage.includes("общий конкурс")
                  ? "общий конкурс"
                  : null,
            value: row.minTotalScoreInOrder,
            sourceId: order.source,
            section: `Приказ № ${order.orderNumber} от ${order.orderDate}, стр. ${row.pdfPagesWithMinimum.join(", ")}`,
            note: pkg.campaign2026.enrollment.method,
          }),
        );
      }
    }
    // The archived minimums carry no year in the source: kept in evidence only.
    return out;
  },
  mgu(pkg) {
    const out: Draft[] = [];
    const block = pkg.admissions.postgraduatePlaces;
    for (const group of block.groups)
      for (const [key, funding] of [
        ["budgetPlaces", "budget"],
        ["paidPlaces", "paid"],
      ] as const)
        if (number(group[key]) !== null)
          out.push(
            base({
              year: block.year,
              kind: "places",
              funding,
              competition: "аспирантура, группа научных специальностей",
              code: group.code,
              label: group.title,
              value: number(group[key])!,
              note: block.note ?? null,
              sourceId: block.sourceId,
              section: block.locator ?? null,
            }),
          );
    return out;
  },
};

const PACKAGES: Record<string, string> = {
  mgu: "2026-11-20-mgu-admissions.json",
  gubkin: "2026-11-21-gubkin-admissions.json",
  bmstu: "2026-11-21-bmstu-admissions.json",
  mephi: "2026-11-21-mephi-admissions.json",
  mospolytech: "2026-11-21-mospolytech-admissions.json",
  muctr: "2026-11-21-muctr-admissions.json",
  pirogov: "2026-11-21-pirogov-admissions.json",
  rsuh: "2026-11-21-rsuh-admissions.json",
  mai: "2026-11-22-mai-admissions.json",
  misis: "2026-11-22-misis-admissions.json",
  msal: "2026-11-22-msal-admissions.json",
  sechenov: "2026-11-22-sechenov-admissions.json",
  mipt: "2026-11-23-mipt-admissions.json",
  mpei: "2026-11-23-mpei-admissions.json",
  ranepa: "2026-11-23-ranepa-admissions.json",
  rudn: "2026-11-23-rudn-admissions.json",
  rea: "2026-12-08-rea-admissions.json",
  "academy-gps": "2026-12-08-academy-gps-admissions.json",
  glazunov: "2026-12-08-glazunov-admissions.json",
  andriaka: "2026-12-08-andriaka-admissions.json",
  "moscow-110186": "2026-12-08-moscow-110186-admissions.json",
  atiso: "2026-12-08-atiso-admissions.json",
  vavt: "2026-12-08-vavt-admissions.json",
};

// Additional packages in publication order. A university can also have
// an earlier package above. Append new files to preserve the existing order.
const COMMON_PACKAGES: [string, string][] = [
  ["russia-234", "2026-12-09-itmo-admissions.json"],
  ["russia-1771", "2026-12-09-spbu-admissions.json"],
  ["mipt", "2026-12-09-mipt-admissions.json"],
  ["ranepa", "2026-12-09-ranepa-admissions.json"],
  ["rea", "2026-12-09-rea-admissions.json"],
  ["vgik", "2026-12-16-vgik-admissions.json"],
  ["raikin", "2026-12-16-raikin-admissions.json"],
  ["moscow-2003", "2026-12-16-moscow-2003-admissions.json"],
  ["gitis", "2026-12-16-gitis-admissions.json"],
  ["moscow-110188", "2026-12-16-moscow-110188-admissions.json"],
  ["mdab", "2026-12-16-mdab-admissions.json"],
  ["moscow-120266", "2026-12-17-moscow-120266-admissions.json"],
  ["moscow-1882", "2026-12-17-moscow-1882-admissions.json"],
  ["madi", "2026-12-17-madi-admissions.json"],
  ["surikov", "2026-12-29-surikov-admissions.json"],
  ["stankin", "2026-12-29-stankin-admissions.json"],
  ["bmstu", "2026-12-29-bmstu-admissions.json"],
  ["russia-14014199", "2026-12-29-russia-14014199-admissions.json"],
  ["russia-10000479", "2026-12-29-russia-10000479-admissions.json"],
  ["mgeu", "2026-12-29-mgeu-admissions.json"],
  ["moscow-666669570", "2026-12-29-moscow-666669570-admissions.json"],
  ["moscow-110295", "2026-12-29-moscow-110295-admissions.json"],
  ["fa", "2026-12-29-fa-admissions.json"],
  ...faBranchPackages.map<[string, string]>(({ universitySlug }) => [
    universitySlug,
    `2026-12-29-${universitySlug}-admissions.json`,
  ]),
  ["mma", "2026-12-29-mma-admissions.json"],
  ["rgsu", "2026-12-29-rgsu-admissions.json"],
  ["nid", "2026-12-29-nid-admissions.json"],
  ...rgsuBranchPackages.map<[string, string]>(({ universitySlug }) => [
    universitySlug,
    `2026-12-29-${universitySlug}-admissions.json`,
  ]),
  ["stroganov", "2026-12-29-stroganov-admissions.json"],
  ["miit", "2026-12-29-miit-admissions.json"],
  ["nes", "2026-12-30-nes-admissions.json"],
  ["sretenskaya", "2026-12-30-sretenskaya-admissions.json"],
  ["centraluniversity", "2026-12-30-centraluniversity-admissions.json"],
  ["mhatschool", "2026-12-30-mhatschool-admissions.json"],
  ["mipt", "2026-12-30-mipt-tuition.json"],
  ["russia-1738", "2026-12-30-russia-1738-admissions.json"],
  ["russia-242", "2026-12-30-russia-242-admissions.json"],
  ["russia-2064", "2026-12-30-russia-2064-admissions.json"],
  ["russia-243", "2026-12-30-russia-243-admissions.json"],
  ["russia-21", "2026-12-30-russia-21-admissions.json"],
  ["russia-1714", "2026-12-30-russia-1714-admissions.json"],
  ["russia-1794", "2026-12-30-russia-1794-admissions.json"],
  ["russia-170", "2026-12-31-russia-170-admissions.json"],
  ["russia-1778", "2026-12-31-russia-1778-admissions.json"],
  ["russia-167", "2026-12-31-russia-167-admissions.json"],
  ["russia-232", "2026-12-30-russia-232-admissions.json"],
];

async function main() {
  const facts: AdmissionFact[] = [];
  const packages: Array<{
    universitySlug: string;
    file: string;
    sha256: string;
    facts: number;
  }> = [];
  for (const [slug, file] of [
    ...Object.entries(PACKAGES),
    ...COMMON_PACKAGES,
  ]) {
    const raw = await readFile(path.join(EVIDENCE, file), "utf8");
    const pkg = JSON.parse(raw) as Json;
    if (pkg.universitySlug && pkg.universitySlug !== slug)
      throw new Error(`Пакет ${file} относится к ${pkg.universitySlug}`);
    pkg.universitySlug = slug;
    const seen = new Set<string>();
    let count = 0;
    const read = pkg.schemaVersion === 2 ? programsPackage : readers[slug];
    for (const draft of read(pkg)) {
      const { sourceId, section, ...rest } = draft;
      const fact = {
        ...rest,
        period: rest.period ?? null,
        universitySlug: slug,
        label: String(rest.label).trim(),
        source: sourceOf(pkg, sourceId, section ?? null),
      };
      const withId = { ...fact, id: admissionFactId(fact) };
      if (seen.has(withId.id)) continue;
      seen.add(withId.id);
      facts.push(admissionFactSchema.parse(withId));
      count++;
    }
    packages.push({
      universitySlug: slug,
      file,
      // Git stores these JSON evidence packages with LF line endings.
      sha256: createHash("sha256")
        .update(raw.replace(/\r\n/g, "\n"))
        .digest("hex"),
      facts: count,
    });
  }
  await mkdir(path.dirname(OUTPUT), { recursive: true });
  await writeFile(
    OUTPUT,
    JSON.stringify(
      {
        note: "Опубликованные вузами числа из пакетов доказательств: проходные, места и цены; бюджет и договор раздельно, год и источник у каждого значения. Этап, конкурс и шкала — только если указаны в источнике.",
        packages,
        facts,
      },
      null,
      2,
    ) + "\n",
  );
  const byKind: Record<string, number> = {};
  for (const fact of facts)
    byKind[`${fact.kind}:${fact.funding}`] =
      (byKind[`${fact.kind}:${fact.funding}`] ?? 0) + 1;
  console.log(
    JSON.stringify({
      facts: facts.length,
      byKind,
      packages: packages.map((p) => `${p.universitySlug}:${p.facts}`),
    }),
  );
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
