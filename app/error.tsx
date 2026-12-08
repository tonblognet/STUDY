"use client";

import { PageState } from "@/components/page-state";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <PageState
      title="Страница не загрузилась"
      description="Сервер не ответил или в данных ошибка. Повторите попытку; если не помогло, откройте каталог и вернитесь позже."
    >
      <button type="button" onClick={reset} className="btn">
        Повторить
      </button>
    </PageState>
  );
}
