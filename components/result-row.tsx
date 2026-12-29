import Link from "next/link";
import Image from "next/image";
import { campusBySlug } from "@/lib/more-campuses";
import { DirectionBookmark } from "@/components/bookmarks";
import type { ReactNode } from "react";
import { Hint } from "@/components/hint";
import { Icon } from "@/components/icon";
import {
  listingForms,
  listingLevels,
  type FundingSummary,
} from "@/lib/catalog/search-index";
import type { IndexedRow } from "@/lib/catalog/search";
import {
  formatNumber,
  formatRange,
  formatRoubles,
  plural,
  sourceHost,
} from "@/lib/ui/format";

const levelLabel = Object.fromEntries(
  listingLevels.map((level) => [level.key, level.label]),
);
const formLabel = Object.fromEntries(
  listingForms.map((form) => [form.key, form.label.toLocaleLowerCase("ru")]),
);

function Funding({
  kind,
  summary,
}: {
  kind: "budget" | "paid";
  summary: FundingSummary;
}) {
  const name = kind === "budget" ? "бюджет" : "платное";
  const tone = kind === "budget" ? "mark mark--budget" : "mark mark--paid";
  return (
    <>
      {summary.places && (
        <span
          className={
            kind === "budget"
              ? "ledger__num ledger__num--places"
              : "ledger__num"
          }
        >
          <b>{formatNumber(summary.places.value)}</b>
          {plural(summary.places.value, ["место", "места", "мест"])}, {name}
          {summary.places.year ? `, ${summary.places.year}` : ""}
        </span>
      )}
      {summary.score && (
        <span className="ledger__num">
          <b className={tone}>
            {formatRange(summary.score.min, summary.score.max)}
          </b>
          {name}, {summary.score.year}
        </span>
      )}
      {summary.tuition && (
        <span className="ledger__num ledger__num--tuition">
          <b>
            {summary.tuition.min === summary.tuition.max
              ? formatRoubles(summary.tuition.min)
              : `${formatRange(summary.tuition.min, summary.tuition.max)} ₽`}
          </b>
          в год{summary.tuition.year ? `, ${summary.tuition.year}` : ""}
        </span>
      )}
    </>
  );
}

/** Одна запись поиска: программа с условиями приёма или направление из перечня вуза. */
export function ResultRow({
  row,
  showUniversity = true,
  linked = true,
  actions,
}: {
  row: IndexedRow;
  showUniversity?: boolean;
  /** На странице вуза направление из перечня уже раскрыто: ссылка не нужна. */
  linked?: boolean;
  /** «В избранное» и «Сравнить» для программ с собственной страницей. */
  actions?: ReactNode;
}) {
  const host = sourceHost(row.sourceUrl);
  const campus = campusBySlug.get(row.universitySlug);
  const hasNumbers = Boolean(
    row.budget?.score ||
      row.budget?.places ||
      row.paid?.score ||
      row.paid?.places ||
      row.paid?.tuition,
  );
  return (
    <li className="ledger__row">
      <div className="stack stack--tight">
        <h3 className="ledger__title">
          {linked ? (
            <Link href={row.href} prefetch={false}>
              {row.title}
            </Link>
          ) : (
            row.title
          )}
        </h3>
        {row.profile && <p className="ledger__sub">{row.profile}</p>}
        <p className="ledger__meta">
          {row.code && row.code !== "Код не указан" && <b>{row.code}</b>}
          <span>{levelLabel[row.level]}</span>
          {row.forms.length > 0 && (
            <span>{row.forms.map((form) => formLabel[form]).join(", ")}</span>
          )}
          {row.duration &&
            row.duration !== "Срок уточняется" &&
            row.duration.length <= 24 && (
              <span>
                {/^\d+([.,]\d+)?$/.test(row.duration)
                  ? `срок: ${row.duration}`
                  : row.duration}
              </span>
            )}
        </p>
        {showUniversity && (
          <p className="ledger__campus">
            {campus && (
              <Image
                src={`/campus/${campus.id}.jpg`}
                alt=""
                width={112}
                height={80}
              />
            )}
            <span>
              <Link
                href={`/universities/${row.universitySlug}`}
                prefetch={false}
              >
                {row.universityName}
              </Link>
              , {row.city}
            </span>
          </p>
        )}
        {linked && <DirectionBookmark code={row.code} title={row.title} />}
      </div>
      <div className="stack stack--tight">
        {hasNumbers && (
          <p className="ledger__nums">
            {row.budget && <Funding kind="budget" summary={row.budget} />}
            {row.paid && <Funding kind="paid" summary={row.paid} />}
          </p>
        )}
        <p className="ledger__side">
          {row.nextIntake && row.nextIntake.year === row.sourceYear && (
            <span className="tag tag--main">
              {row.nextIntake.funding === "paid" ? "Платное" : "Бюджет"} · ЕГЭ
            </span>
          )}
          {row.verified && (
            <span className="tag tag--ok">
              <Icon name="verified" />
              Проверено
            </span>
          )}
          {row.kind === "listing" && hasNumbers && !row.section && (
            <Hint label="Откуда числа" align="end">
              Баллы и цены опубликованы вузом по коду направления: группа в
              документе вуза может быть шире одной программы.
            </Hint>
          )}
          {host && (
            <span className="src iconed">
              <Icon name="source" />
              <span>
                {row.sourceYear ? `${row.sourceYear}, ` : ""}
                <a href={row.sourceUrl} target="_blank" rel="noreferrer">
                  {host}
                </a>
              </span>
            </span>
          )}
        </p>
        {actions && <div className="ledger__side">{actions}</div>}
      </div>
    </li>
  );
}
