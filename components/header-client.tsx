"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Brand } from "@/components/brand";
import { Icon, type IconName } from "@/components/icon";
import { ThemeToggle } from "@/components/theme-toggle";
import { useUserState } from "@/components/user-state-provider";

const sections: Array<{
  href: string;
  label: string;
  short: string;
  icon: IconName;
}> = [
  { href: "/programs", label: "Программы", short: "Программы", icon: "search" },
  { href: "/universities", label: "Вузы", short: "Вузы", icon: "university" },
  { href: "/colleges", label: "Колледжи", short: "Колледжи", icon: "college" },
  { href: "/match", label: "Шансы по ЕГЭ", short: "Шансы", icon: "chances" },
];

export function HeaderClient({
  signedIn,
  displayName,
}: {
  signedIn: boolean;
  displayName?: string | null;
}) {
  const pathname = usePathname();
  const { comparisonIds } = useUserState();
  const current = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`) ? "page" : undefined;
  const accountHref = signedIn ? "/account" : "/login";
  const accountActive = ["/account", "/login", "/register"].some(
    (href) => pathname === href || pathname.startsWith(`${href}/`),
  );
  const compareLabel = comparisonIds.length
    ? `Сравнение, программ: ${comparisonIds.length}`
    : "Сравнение";

  return (
    <>
      <header className="top">
        <div className="shell top__in">
          <Brand />
          <nav className="top__nav" aria-label="Разделы сайта">
            {sections.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="top__link"
                aria-current={current(item.href)}
              >
                {item.label}
              </Link>
            ))}
            <Link
              href="/compare"
              className="top__link"
              aria-current={current("/compare")}
            >
              Сравнение
              {comparisonIds.length > 0 && (
                <span className="top__badge">{comparisonIds.length}</span>
              )}
            </Link>
          </nav>
          <div className="top__tools">
            <form
              className="search search--compact top__search"
              action="/programs"
              role="search"
            >
              <input
                className="search__input"
                type="search"
                name="q"
                maxLength={120}
                placeholder="Программа, код или вуз"
                aria-label="Поиск по программам и вузам"
              />
              <button className="search__go" type="submit" aria-label="Найти">
                <Icon name="search" />
              </button>
            </form>
            <Link
              href="/compare"
              className="btn btn--icon only-narrow top__compare"
              aria-label={compareLabel}
            >
              <Icon name="compare" />
              {comparisonIds.length > 0 && (
                <span className="top__badge" aria-hidden="true">
                  {comparisonIds.length}
                </span>
              )}
            </Link>
            <ThemeToggle />
            <Link
              href={accountHref}
              className="btn btn--quiet btn--small only-wide"
              title={displayName ?? undefined}
            >
              {signedIn ? "Кабинет" : "Войти"}
            </Link>
          </div>
        </div>
      </header>
      <nav className="tabbar" aria-label="Основные разделы">
        {sections.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="tabbar__item"
            aria-current={current(item.href)}
          >
            <span className="tabbar__icon">
              <Icon name={item.icon} />
            </span>
            {item.short}
          </Link>
        ))}
        <Link
          href={accountHref}
          className="tabbar__item"
          aria-current={accountActive ? "page" : undefined}
        >
          <span className="tabbar__icon">
            <Icon name="user" />
          </span>
          {signedIn ? "Кабинет" : "Войти"}
        </Link>
      </nav>
    </>
  );
}
