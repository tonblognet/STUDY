import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BillingHistory } from "./billing-history";

describe("Действующая подписка", () => {
  it.each([
    [["ai_level_2"], "Плюс активен."],
    [["admission_full_data"], "Стандарт активен."],
    [[], "Подтверждённого платного доступа сейчас нет."],
  ] as const)("показывает статус по правам %j", (keys, status) => {
    const html = renderToStaticMarkup(
      <BillingHistory
        accountId="example"
        initial={{ items: [], nextCursor: null, entitlements: [...keys] }}
      />,
    );
    expect(html).toContain(status);
  });
});
