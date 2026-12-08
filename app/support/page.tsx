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
        <h1>Поддержка без лишних кругов</h1>
        <p className="page-head__lead">
          Сообщите об ошибке в данных, входе или оплате. Пароль, код
          подтверждения и реквизиты карты никогда не нужны.
        </p>
      </header>
      <div className="cols cols--3">
        <Link href="/faq">
          <span>Сначала быстро</span>
          <strong>Посмотреть частые вопросы</strong>
          <small>Подбор по ЕГЭ, источники, ВУЦ и общежития →</small>
        </Link>
        <Link href="/methodology">
          <span>О данных</span>
          <strong>Проверить методологию</strong>
          <small>Статусы, обновления и официальные источники →</small>
        </Link>
        <Link href="/programs">
          <span>Вернуться к выбору</span>
          <strong>Открыть каталог программ</strong>
          <small>Фильтры и персональный подбор по ЕГЭ →</small>
        </Link>
      </div>
      <div className="stack">
        <section>
          {user ? (
            <SupportInbox showCreate />
          ) : (
            <div className="state">
              <strong>Войдите, чтобы сохранить историю</strong>
              <p>Ответы поддержки будут доступны в истории обращений.</p>
              <Link
                href="/login?returnTo=/support"
                className="btn"
              >
                Войти
              </Link>
            </div>
          )}
        </section>
        <aside>
          <h2>Связаться с нами</h2>
          {supportEmail ? (
            <a className="note" href={`mailto:${supportEmail}`}>
              {supportEmail}
            </a>
          ) : (
            <p>
              Напишите через форму обращения. Ответ будет доступен в истории.
            </p>
          )}
          <div className="note">
            <strong>Поддержка не попросит</strong>
            <ul>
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
