import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/assistant/route";
import { answerSchema } from "./contract";

const api = vi.hoisted(() => ({
  getSessionUser: vi.fn(),
  getAccountBilling: vi.fn(),
  checkRateLimit: vi.fn(),
  getCatalogPublication: vi.fn(),
  searchIndex: vi.fn(),
}));
vi.mock("@/lib/auth/session", () => ({ getSessionUser: api.getSessionUser }));
vi.mock("@/lib/payments/service", () => ({
  getAccountBilling: api.getAccountBilling,
}));
vi.mock("@/lib/security/rate-limit", () => ({
  checkRateLimit: api.checkRateLimit,
}));
vi.mock("@/lib/catalog/server", () => ({
  getCatalogPublication: api.getCatalogPublication,
  catalogStorage: () => "database",
}));
vi.mock("@/lib/catalog/search", () => ({ searchIndex: api.searchIndex }));
const origin = "https://test.example";
function post(payload: unknown, account = "one", base = origin) {
  return POST(
    new Request(origin + "/api/assistant", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-account-id": account,
        origin: base,
      },
      body: JSON.stringify(payload),
    }),
  );
}
describe("Доступ к Скауту", () => {
  beforeEach(() => {
    vi.stubEnv("APP_URL", origin);
    vi.stubEnv("ASSISTANT_URL", "https://model.example/v1/chat/completions");
    vi.stubEnv("ASSISTANT_MODEL", "demo");
    vi.stubEnv("ASSISTANT_API_KEY", "test");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        Response.json({
          choices: [
            {
              message: { content: JSON.stringify({ interests: ["Дизайн"] }) },
            },
          ],
        }),
      ),
    );
    api.getSessionUser.mockResolvedValue({ id: "one" });
    api.getAccountBilling.mockResolvedValue({ entitlements: ["ai_level_2"] });
    api.checkRateLimit.mockResolvedValue({ allowed: true });
    api.getCatalogPublication.mockResolvedValue({ snapshot: { programs: [] } });
    api.searchIndex.mockResolvedValue({
      universities: new Map(),
      rows: [],
      cities: [],
      regions: [],
    });
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.resetAllMocks();
  });
  it("отделяет гостевой поиск от доступа к модели", async () => {
    api.getSessionUser.mockResolvedValue(null);
    const response = await post(
      { question: "Программирование", consult: true, useModel: true },
      "",
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const payload = await response.json();
    expect(answerSchema.parse(payload.answer).offerPlus).toBe(true);
    expect(payload.modelAvailable).toBe(false);
    expect(api.getAccountBilling).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });
  it("требует активного права, отдельного согласия и лимита на внешние вызовы", async () => {
    const input = { question: "Хочу рисовать", consult: true, useModel: true };
    api.getAccountBilling.mockResolvedValueOnce({ entitlements: [] });
    expect((await (await post(input)).json()).answer.offerPlus).toBe(true);
    const local = await (await post({ ...input, useModel: false })).json();
    expect(local.modelAvailable).toBe(true);
    expect(local.answer.offerPlus).toBe(false);
    api.checkRateLimit
      .mockResolvedValueOnce({ allowed: true })
      .mockResolvedValueOnce({ allowed: false });
    expect((await post(input)).status).toBe(200);
    expect(fetch).not.toHaveBeenCalled();
    expect((await post(input)).status).toBe(200);
    expect(fetch).toHaveBeenCalledOnce();
  });
  it("сохраняет баллы для местного подбора и удаляет числа из вопроса внешней модели", async () => {
    const response = await post({
      consult: true,
      useModel: true,
      question:
        "Хочу рисовать. Русский 73, история 85, рисунок 100, test@example.invalid",
    });
    expect(response.status).toBe(200);
    expect(fetch).toHaveBeenCalledOnce();
    const body = JSON.parse(String(vi.mocked(fetch).mock.calls[0][1]?.body));
    expect(body.messages[1].content).toContain("рисовать");
    expect(body.messages[1].content).not.toMatch(/[0-9@]/);
  });
  it("отклоняет чужой origin, смену аккаунта, подмену доступа и слишком большой запрос до поиска", async () => {
    const payload = { question: "Дизайн" };
    expect((await post(payload, "one", "https://other.example")).status).toBe(
      403,
    );
    expect((await post(payload, "two")).status).toBe(409);
    expect((await post({ ...payload, plus: true })).status).toBe(400);
    expect((await post({ question: "а".repeat(9000) })).status).toBe(413);
    api.checkRateLimit.mockResolvedValueOnce({ allowed: false });
    expect((await post(payload)).status).toBe(429);
    expect(api.searchIndex).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });
});
