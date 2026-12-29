import Link from "next/link";
import { AccountBookmarks } from "@/components/account-bookmarks";
import { AccountSavedPrograms } from "@/components/account-saved-programs";
import { UserStateStatus } from "@/components/user-state-provider";
import { getSessionUser } from "@/lib/auth/session";
import { getCatalog } from "@/lib/catalog/server";

export const metadata = {
  title: "Сохранённое",
  robots: { index: false, follow: false },
};

/** Guests can review their device's selections without opening a personal account. */
export default async function SavedPage() {
  const [{ programs }, user] = await Promise.all([
    getCatalog(),
    getSessionUser(),
  ]);
  return (
    <div className="shell page">
      <header className="page-head">
        <div className="section__head">
          <h1>Сохранённое</h1>
          <Link
            className="btn btn--quiet btn--small"
            href={user ? "/account" : "/login?returnTo=/account/saved"}
          >
            {user ? "Личный кабинет" : "Войти"}
          </Link>
        </div>
      </header>
      <UserStateStatus />
      <div className="section stack">
        <AccountBookmarks />
        <AccountSavedPrograms
          programs={programs.map(
            ({ id, slug, title, universityShort, code, nextIntake }) => ({
              nextYear: nextIntake?.year,
              id,
              slug,
              title,
              universityShort,
              code,
            }),
          )}
        />
      </div>
    </div>
  );
}
