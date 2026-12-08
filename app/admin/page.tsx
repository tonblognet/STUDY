import Link from "next/link";
import { DATA_STATUS_LABELS } from "@/lib/admissions/constants";
import { requireRole } from "@/lib/auth/session";
import { getCatalog, catalogStorage } from "@/lib/catalog/server";
import { prisma } from "@/db";
import { AdminNavigation } from "@/components/admin-navigation";

export const metadata = { title: "Администрирование" };
export const dynamic = "force-dynamic";

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const user = await requireRole([
    "SUPPORT",
    "CONTENT_MANAGER",
    "ADMIN",
    "SUPERADMIN",
  ]);
  if (!user)
    return (
      <div className="shell page">
        <div className="state">
          <strong>Доступ ограничен</strong>
          <p>Редакторские команды проверяются на сервере.</p>
          <Link href="/" className="btn">
            На главную
          </Link>
        </div>
      </div>
    );
  if (user.role === "SUPPORT")
    return (
      <div className="shell page">
        <h1>Рабочая область поддержки</h1>
        <AdminNavigation role={user.role} />
        <Link href="/admin/support" className="btn">
          Открыть обращения
        </Link>
      </div>
    );
  if (
    catalogStorage() === "database" &&
    !(await prisma.catalogHead.findUnique({ where: { id: "public" } }))
      ?.revisionId
  )
    return (
      <div className="shell page">
        <h1>Каталог ещё не опубликован</h1>
        <AdminNavigation role={user.role} />
        <Link className="btn" href="/admin/catalog">
          Открыть очередь публикаций
        </Link>
      </div>
    );
  const { programs, universities } = await getCatalog();
  const verified = programs.filter(
    (program) => program.trust.status === "verified",
  ).length;
  const needsReview = programs.length - verified;
  const { q = "", page = "1" } = await searchParams;
  const query = q.trim().toLocaleLowerCase("ru");
  const reviewQueue = programs
    .filter(
      (program) =>
        !query ||
        `${program.title} ${program.universityShort} ${program.code} ${program.slug}`
          .toLocaleLowerCase("ru")
          .includes(query),
    )
    .sort((left, right) => left.trust.completeness - right.trust.completeness);
  const pages = Math.max(1, Math.ceil(reviewQueue.length / 40));
  const currentPage = Math.min(
    pages,
    Math.max(1, Number.parseInt(page, 10) || 1),
  );
  const pageHref = (number: number) =>
    `/admin?${new URLSearchParams({ q, page: String(number) })}`;
  const conflicts = programs.filter((program) =>
    Object.values(program).some(
      (value) =>
        value &&
        typeof value === "object" &&
        "status" in value &&
        value.status === "conflicting_sources",
    ),
  ).length;
  return (
    <div className="shell page">
      <div className="section__head">
        <div>
          <h1>Контроль данных</h1>
          <p>
            {user.email} · роль {user.role}
          </p>
        </div>
        <Link href="/api/health" className="btn btn--quiet">
          Проверить систему
        </Link>
      </div>
      <AdminNavigation role={user.role} />
      <div className="facts">
        <article>
          <span>Вузов</span>
          <strong>{universities.length}</strong>
          <small>в текущем снимке</small>
        </article>
        <article>
          <span>Программ</span>
          <strong>{programs.length}</strong>
          <small>{verified} проверено</small>
        </article>
        <article>
          <span>Требуют review</span>
          <strong>{needsReview}</strong>
          <small>не публикуются как полные</small>
        </article>
        <article>
          <span>Конфликты источников</span>
          <strong>{conflicts}</strong>
          <small>программ с противоречивыми данными</small>
        </article>
      </div>
      <section id="content" className="panel stack">
        <form className="form" action="/admin">
          <label htmlFor="admin-query">Найти программу или вуз</label>
          <input id="admin-query" name="q" type="search" defaultValue={q} />
          <button className="btn btn--quiet" type="submit">
            Найти
          </button>
        </form>
        <div className="panel panel--line stack cluster">
          <span>Программа</span>
          <span>Статус</span>
          <span>Полнота</span>
          <span>Источник</span>
        </div>
        {reviewQueue
          .slice((currentPage - 1) * 40, currentPage * 40)
          .map((program) => (
            <div className="panel panel--line stack" key={program.id}>
              <div>
                <Link href={`/admin/programs/${program.slug}`}>
                  {program.title}
                </Link>
                <small>
                  {program.universityShort} · {program.code}
                </small>
              </div>
              <span>{DATA_STATUS_LABELS[program.trust.status]}</span>
              <span>{program.trust.completeness}%</span>
              <a href={program.sourceUrl} target="_blank" rel="noreferrer">
                Открыть ↗
              </a>
            </div>
          ))}
      </section>
      <div className="note">
        <strong>
          Найдено {reviewQueue.length} программ. Страница {currentPage} из{" "}
          {pages}.
        </strong>
        {currentPage > 1 && (
          <Link
            className="btn btn--quiet"
            href={pageHref(currentPage - 1)}
          >
            Назад
          </Link>
        )}
        {currentPage < pages && (
          <Link
            className="btn btn--quiet"
            href={pageHref(currentPage + 1)}
          >
            Далее
          </Link>
        )}
        <p>
          Сначала идут записи с самой низкой полнотой. Публикация названия не
          превращает неизвестные места, экзамены или стоимость в проверенные
          значения.
        </p>
      </div>
      <section id="imports" className="section">
        <h2>Импорты и качество</h2>
        <p>
          Pipeline публикует только прошедшие validation и review изменения.
          Публикация выполняется атомарно; устаревшие черновики требуют
          повторного импорта.
        </p>
        <Link href="/methodology" className="link-btn">
          Политика публикации →
        </Link>
      </section>
    </div>
  );
}
