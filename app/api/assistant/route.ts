import { getSessionUser } from "@/lib/auth/session";
import { getAccountBilling } from "@/lib/payments/service";
import { catalogStorage, getCatalogPublication } from "@/lib/catalog/server";
import { searchIndex } from "@/lib/catalog/search";
import { PayloadTooLarge, readBoundedJson } from "@/lib/security/body";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { hasValidOrigin, requestFingerprint } from "@/lib/security/request";
import { questionSchema } from "@/lib/assistant/contract";
import { inferTopics, modelSettings } from "@/lib/assistant/model";
import { recommend } from "@/lib/assistant/recommend";

function reply(body: object, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(request: Request) {
  if (!hasValidOrigin(request))
    return reply({ error: "Обнови страницу и попробуй снова." }, 403);
  if (
    request.headers.get("content-type")?.split(";")[0].trim() !==
    "application/json"
  )
    return reply({ error: "Нужен запрос в формате JSON." }, 415);

  try {
    const parsed = questionSchema.safeParse(
      await readBoundedJson(request, 16384),
    );
    if (!parsed.success) return reply({ error: "Проверь текст вопроса." }, 400);
    const input = parsed.data;
    const user = await getSessionUser();
    if ((request.headers.get("x-account-id") || "") !== (user?.id ?? ""))
      return reply({ error: "Аккаунт изменился. Обнови страницу." }, 409);

    // Offline preview uses a read-only snapshot and no database. Model
    // calls always require a separate, database-backed account budget.
    if (catalogStorage() === "database") {
      const limit = await checkRateLimit(
        "assistant:" + (user?.id ?? requestFingerprint(request)),
        60,
        60_000,
      );
      if (!limit.allowed)
        return reply(
          { error: "Слишком много вопросов. Попробуй через минуту." },
          429,
        );
    }
    const plus =
      !!user &&
      (await getAccountBilling(user.id)).entitlements.includes("ai_level_2");
    const model = plus ? modelSettings() : null;
    const publication = await getCatalogPublication();
    const index = await searchIndex(publication);
    let suggestions;
    let note = "";
    if (user && input.useModel && model) {
      const quota = await checkRateLimit(
        "assistant-model:" + user.id,
        30,
        3600_000,
      );
      if (quota.allowed) {
        suggestions = await inferTopics(input.question, model);
        note =
          suggestions === null
            ? "ИИ не ответил. Продолжаем локальный подбор."
            : "ИИ помог разобрать вопрос.";
      } else {
        note = "Лимит ИИ на час исчерпан. Продолжаем локальный подбор.";
      }
    }
    const answer = recommend(
      input,
      index,
      publication.snapshot.programs,
      plus,
      suggestions ?? undefined,
      publication.snapshot.directoryDetails,
    );
    if (note) answer.paragraphs.unshift(note);
    return reply({ answer, modelAvailable: !!model });
  } catch (error) {
    if (error instanceof PayloadTooLarge)
      return reply({ error: "Сократи вопрос." }, 413);
    return reply(
      { error: "Пока не удалось открыть каталог. Попробуй ещё раз." },
      503,
    );
  }
}
