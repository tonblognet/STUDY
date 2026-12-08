import Link from "next/link";
import { SupportInbox } from "@/components/support-inbox";
import { getSessionUser } from "@/lib/auth/session";

export const metadata = { title: "Поддержка" };
export const dynamic = "force-dynamic";

export default async function SupportPage() {
  const user = await getSessionUser();
  const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim();
  return (
    <div className="shell page">
      <header className="page-head">
        <h1>Поддержка</h1>
        <p className="page-head__lead">
          Сообщите об ошибке в данных, входе или оплате. Пароль, код
          подтверждения и реквизиты карты для этого не нужны.
        </p>
      </header>
      <div className="split">
        <section className="stack" aria-label="Обращения">
          {user ? (
            <SupportInbox showCreate />
          ) : (
            <div className="state">
              <h2 className="state__title">Войдите, чтобы написать</h2>
              <p className="state__text">
                Обращение и ответ сохранятся в истории, вернуться к ним можно с
                любого устройства.
              </p>
              <Link href="/login?returnTo=/support" className="btn">
                Войти
              </Link>
            </div>
          )}
        </section>
        <aside className="stack">
          <div className="panel stack stack--tight">
            <h2 className="panel__title">Возможно, ответ уже есть</h2>
            <ul className="plain-list">
              <li>
                <Link href="/faq">Вопросы и ответы</Link>
                <p className="ledger__note">
                  Подбор по ЕГЭ, источники, ВУЦ и общежития
                </p>
              </li>
              <li>
                <Link href="/methodology">Как устроены данные</Link>
                <p className="ledger__note">
                  Статусы, обновления и официальные источники
                </p>
              </li>
            </ul>
          </div>
          {supportEmail && (
            <div className="panel panel--line stack stack--tight">
              <h2 className="panel__title">Почта поддержки</h2>
              <a href={`mailto:${supportEmail}`}>{supportEmail}</a>
            </div>
          )}
          <div className="note note--caution">
            <strong>Поддержка не попросит</strong>
            <ul className="bullets">
              <li>пароль или одноразовый код;</li>
              <li>CVV/CVC и полный номер карты;</li>
              <li>доступ к Госуслугам;</li>
              <li>отключить защиту браузера.</li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
