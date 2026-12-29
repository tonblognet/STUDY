import { prisma } from "@/db";
import { PricingClient, type PublicProduct } from "@/components/pricing-client";
import {
  DEFAULT_PRODUCTS,
  isSubscriptionPlan,
  PLUS_PLAN,
} from "@/lib/payments/plans";
import { catalogStorage } from "@/lib/catalog/server";
import Link from "next/link";
import { getSessionUser } from "@/lib/auth/session";
import { getCheckoutSettings } from "@/lib/payments/config";
import { getAccountBilling } from "@/lib/payments/service";
import { Hint } from "@/components/hint";

export const metadata = { title: "Тарифы" };
export const dynamic = "force-dynamic";

async function loadProducts(): Promise<PublicProduct[]> {
  const preview = () =>
    DEFAULT_PRODUCTS.filter((product) => isSubscriptionPlan(product.code)).map(
      (product) => ({
        ...product,
        features: [...product.features],
        durationDays: product.durationMonths * 30,
        purchasable: false,
      }),
    );
  if (catalogStorage() === "snapshot" && !process.env.DATABASE_URL)
    return preview();
  try {
    const products = await prisma.product.findMany({
      where: { active: true },
      include: {
        entitlements: { select: { entitlement: { select: { key: true } } } },
      },
      orderBy: { displayOrder: "asc" },
    });
    return products
      .filter((product) => isSubscriptionPlan(product.code))
      .map((product) => ({
        code: product.code,
        name: product.name,
        description: product.description ?? "",
        amountKopecks: product.price,
        durationMonths: product.durationDays
          ? Math.round(product.durationDays / 30)
          : 0,
        durationDays: product.durationDays,
        features: Array.isArray(product.features)
          ? product.features.filter(
              (item): item is string => typeof item === "string",
            )
          : [],
        purchasable:
          product.purchasable &&
          (product.code !== PLUS_PLAN ||
            product.entitlements.some(
              ({ entitlement }) => entitlement.key === "ai_level_2",
            )),
      }));
  } catch {
    if (process.env.NODE_ENV === "production")
      throw new Error("Product catalog is unavailable");
    return preview();
  }
}

export default async function PricingPage() {
  const user = await getSessionUser();
  let settings: ReturnType<typeof getCheckoutSettings> | null = null;
  try {
    settings = getCheckoutSettings();
  } catch {
    /* Checkout stays unavailable until configured. */
  }
  const hasAccess =
    user && settings?.environment === "live"
      ? (await getAccountBilling(user.id)).entitlements.length > 0
      : false;
  return (
    <div className="shell page">
      <header className="page-head">
        <div className="with-hint">
          <h1>Тарифы</h1>
          <Hint label="Как проходит оплата">
            Оплата проходит на странице банка. Доступ открывается после
            подтверждения оплаты, автопродления нет. Каталог, поиск и расчёт
            шансов бесплатны.
          </Hint>
        </div>
      </header>
      <section
        id="plus"
        className="feature__layout"
        aria-label="Возможности Скаута"
      >
        <div className="stack">
          <h2>Бесплатно</h2>
          <p>
            Пиши Скауту своими словами. Он найдёт программы по интересам,
            предметам ЕГЭ и городу, покажет источники и поможет уточнить поиск.
          </p>
          <p>
            <Link href="/programs#scout">Спросить Скаута</Link>
          </p>
        </div>
        <div className="stack">
          <h2>Плюс</h2>
          <p>
            Расскажи о своих сильных сторонах и о том, что даётся труднее. Скаут
            предложит направления, объяснит выбор и составит личный план
            поступления.
          </p>
        </div>
      </section>
      {hasAccess && (
        <p className="note">
          У тебя уже есть <Link href="/account/billing">активная подписка</Link>
          . Выбрать другой тариф можно после окончания её срока.
        </p>
      )}
      <PricingClient
        hasAccess={hasAccess}
        accountId={user?.id ?? null}
        checkoutEnabled={!!settings}
        environment={settings?.environment ?? "live"}
        products={(await loadProducts())
          .sort(
            (a, b) =>
              Number(b.code === PLUS_PLAN) - Number(a.code === PLUS_PLAN),
          )
          .map((product) => ({
            ...product,
            purchasable:
              product.purchasable &&
              (!settings || settings.enabledProducts.has(product.code)),
          }))}
      />
    </div>
  );
}
