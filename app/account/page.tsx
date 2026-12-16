import Link from "next/link";
import { redirect } from "next/navigation";
import { AccountSavedPrograms } from "@/components/account-saved-programs";
import { AccountBookmarks } from "@/components/account-bookmarks";
import { AdmissionTracker } from "@/components/admission-tracker";
import {
  AccountSecurity,
  AccountNotifications,
} from "@/components/account-settings";
import { ExamMatcher } from "@/components/exam-matcher";
import { LogoutButton } from "@/components/logout-button";
import { UserStateStatus } from "@/components/user-state-provider";
import { getSessionUser } from "@/lib/auth/session";
import { getCatalog } from "@/lib/catalog/server";
import { Hint } from "@/components/hint";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Личный кабинет",
  robots: { index: false, follow: false },
};

export default async function AccountPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?returnTo=/account");
  const { programs } = await getCatalog();
  return (
    <div className="shell page">
      <header className="page-head">
        <div className="section__head">
          <div>
            <h1>Личный кабинет</h1>
            <p className="page-head__meta">{user.name ?? user.email}</p>
          </div>
          <LogoutButton />
        </div>
      </header>
      <nav className="linkbar" aria-label="Разделы кабинета">
        <a href="#saved">Сохранённое</a>
        <a href="#tracker">Трекер</a>
        <a href="#profile">Баллы</a>
        <a href="#notifications">Уведомления</a>
        <a href="#security">Безопасность</a>
        <Link href="/account/billing">Оплаты</Link>
        <Link href="/support#history">Поддержка</Link>
      </nav>
      <UserStateStatus />
      <section id="saved" className="section stack">
        <AccountBookmarks />
        <AccountSavedPrograms programs={programs} />
      </section>
      <section id="tracker" className="section" aria-labelledby="tracker-title">
        <div className="section__head">
          <div>
            <div className="with-hint">
              <h2 id="tracker-title">Трекер</h2>
              <Hint label="О трекере">
                Приоритет, этап, личный срок и история изменений. Отметки не
                отправляют документы в вуз.
              </Hint>
            </div>
          </div>
          <Link href="/programs" className="btn btn--quiet btn--small">
            Найти программу
          </Link>
        </div>
        <AdmissionTracker programs={programs} />
      </section>
      <section id="profile" className="section" aria-labelledby="profile-title">
        <div className="section__head">
          <div>
            <div className="with-hint">
              <h2 id="profile-title">Баллы ЕГЭ</h2>
              <Hint label="О баллах">
                Баллы используются только для подбора и никуда не отправляются.
              </Hint>
            </div>
          </div>
        </div>
        <ExamMatcher programs={programs} compact />
      </section>
      <section id="notifications" className="section">
        <AccountNotifications />
      </section>
      <section id="security" className="section">
        <AccountSecurity enabled={user.emailTwoFactorEnabled} />
      </section>
    </div>
  );
}
