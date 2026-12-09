import Link from "next/link";
import type { ReactNode } from "react";
import { ClosedDoorArt, EmptyArt } from "@/components/illustrations";

/** Страница-сообщение: не найдено, ошибка, нет доступа. */
export function PageState({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <section className="shell page-head" aria-labelledby="page-state-title">
      <div className="stack">
        <ClosedDoorArt />
        <h1 id="page-state-title">{title}</h1>
        {description && <p className="page-head__lead">{description}</p>}
        <div className="cluster">
          {children}
          <Link href="/programs" className="btn btn--quiet">
            Программы
          </Link>
          <Link href="/universities" className="btn btn--quiet">
            Вузы
          </Link>
        </div>
      </div>
    </section>
  );
}

/** Пусто внутри раздела: что произошло и что сделать. */
export function EmptyState({
  title,
  children,
  actions,
}: {
  title: string;
  children?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="state">
      <EmptyArt />
      <h2 className="state__title">{title}</h2>
      {children && <div className="state__text">{children}</div>}
      {actions && <div className="cluster">{actions}</div>}
    </div>
  );
}

/** Заготовка страницы на время загрузки. */
export function PageLoading({
  label = "Загружаем страницу",
}: {
  label?: string;
}) {
  return (
    <div className="shell page-head" role="status" aria-busy="true">
      <p className="sr">{label}…</p>
      <div className="stack" aria-hidden="true">
        <span className="skel skel--title" />
        <span className="skel skel--line" />
        <span className="skel skel--line" />
        <span className="skel skel--row" />
        <span className="skel skel--row" />
      </div>
    </div>
  );
}

/** Заготовка каталога: строка поиска, фильтры и строки результата. */
export function ListLoading({ label }: { label: string }) {
  return (
    <div className="shell page-head" role="status" aria-busy="true">
      <p className="sr">{label}…</p>
      <div className="stack" aria-hidden="true">
        <span className="skel skel--title" />
        <span className="skel skel--line" />
        <span className="skel skel--field" />
        {Array.from({ length: 6 }, (_, index) => (
          <span className="skel skel--row" key={index} />
        ))}
      </div>
    </div>
  );
}
