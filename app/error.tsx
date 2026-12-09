"use client";

import { PageState } from "@/components/page-state";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <PageState title="Страница не загрузилась">
      <button type="button" onClick={reset} className="btn">
        Повторить
      </button>
    </PageState>
  );
}
