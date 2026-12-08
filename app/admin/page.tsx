import Link from "next/link";
import { Pagination } from "@/components/pagination";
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
      <header className="page-head">
        <div className="section__head">
          <div>
            <h1>Контроль данных</h1>
            <p className="page-head__meta">
              {user.email}, роль {user.role}
            </p>
          </div>
          <Link href="/api/health" className="btn btn--quiet btn--small">
            Проверить систему
          </Link>
        </div>
      </header>
      <AdminNavigation role={user.role} />
      <dl className="facts">
        <div className="fact">
          <dd className="fact__value">{universities.length}</dd>
          <dt className="fact__label">вузов</dt>
          <dd className="fact__note">в текущем снимке</dd>
        </div>
        <div className="fact">
          <dd className="fact__value">{programs.length}</dd>
          <dt className="fact__label">программ</dt>
          <dd className="fact__note">{verified} проверено</dd>
        </div>
        <div className="fact">
          <dd className="fact__value">
            <span className="mark">{needsReview}</span>
          </dd>
          <dt className="fact__label">требуют проверки</dt>
          <dd className="fact__note">не публикуются как полные</dd>
        </div>
        <div className="fact">
          <dd className="fact__value">{conflicts}</dd>
          <dt className="fact__label">конфликтов источников</dt>
          <dd className="fact__note">программ с противоречивыми данными</dd>
        </div>
      </dl>
      <section id="content" className="section" aria-labelledby="queue-title">
        <div className="section__head">
          <div>
            <h2 id="queue-title">Очередь проверки</h2>
            <p className="section__lead">
              Сначала идут записи с самой низкой полнотой. Публикация названия
              не превращает неизвестные места, экзамены или стоимость в
              проверенные значения.
            </p>
          </div>
        </div>
        <form className="tools tools--inline" action="/admin" role="search">
          <div className="search">
            <input
              className="search__input"
              id="admin-query"
              name="q"
              type="search"
              defaultValue={q}
              placeholder="Программа, вуз или код"
              aria-label="Найти программу или вуз"
            />
            <button className="search__go" type="submit">
              Найти
            </button>
          </div>
          <p className="result-bar__count" role="status">
            Найдено {reviewQueue.length}
          </p>
        </form>
        <div className="tbl-wrap">
          <table className="tbl tbl--roomy">
            <thead>
              <tr>
                <th scope="col">Программа</th>
                <th scope="col">Статус</th>
                <th scope="col" className="num">
                  Полнота
                </th>
                <th scope="col">Источник</th>
              </tr>
            </thead>
            <tbody>
              {reviewQueue
                .slice((currentPage - 1) * 40, currentPage * 40)
                .map((program) => (
                  <tr key={program.id}>
                    <th scope="row">
                      <Link href={`/admin/programs/${program.slug}`}>
                        {program.title}
                      </Link>
                      <small>
                        {program.universityShort}, {program.code}
                      </small>
                    </th>
                    <td>{DATA_STATUS_LABELS[program.trust.status]}</td>
                    <td className="num">{program.trust.completeness}%</td>
                    <td>
                      <a
                        className="out"
                        href={program.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Открыть
                      </a>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        <Pagination
          page={currentPage}
          pages={pages}
          href={pageHref}
          label="Страницы очереди"
        />
      </section>
      <section id="imports" className="section">
        <h2>Импорты и качество</h2>
        <p className="section__lead">
          В публикацию попадают только изменения, прошедшие проверку и
          редакторское подтверждение. Публикация выполняется атомарно;
          устаревшие черновики требуют повторного импорта.
        </p>
        <p className="more">
          <Link href="/admin/catalog" className="btn btn--quiet btn--small">
            Импорты и публикации
          </Link>
        </p>
      </section>
    </div>
  );
}
