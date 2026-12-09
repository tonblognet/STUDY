import Link from "next/link";
import { SupportInbox } from "@/components/support-inbox";
import { Hint } from "@/components/hint";
import { getSessionUser } from "@/lib/auth/session";

export const metadata = { title: "Поддержка" };
export const dynamic = "force-dynamic";

export default async function SupportPage() {
  const user = await getSessionUser();
  const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim();
  return (
    <div className="shell page">
      <header className="page-head">
        <div className="with-hint">
          <h1>Поддержка</h1>
          <Hint label="Что не нужно сообщать">
            Поддержка не попросит пароль, одноразовый код, данные карты или
            доступ к Госуслугам.
          </Hint>
        </div>
      </header>
      <div className="split">
        <section className="stack" aria-label="Обращения">
          {user ? (
            <SupportInbox showCreate />
          ) : (
            <div className="state">
              <h2 className="state__title">Войдите, чтобы написать</h2>

              <Link href="/login?returnTo=/support" className="btn">
                Войти
              </Link>
            </div>
          )}
        </section>
        <aside className="stack">
          <div className="panel stack stack--tight">
            <h2 className="panel__title">Ответы</h2>
            <ul className="plain-list">
              <li>
                <Link href="/faq">Вопросы и ответы</Link>
              </li>
              <li>
                <Link href="/methodology">Как устроены данные</Link>
              </li>
            </ul>
          </div>
          {supportEmail && (
            <div className="panel panel--line stack stack--tight">
              <h2 className="panel__title">Почта поддержки</h2>
              <a href={`mailto:${supportEmail}`}>{supportEmail}</a>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
