import Link from "next/link";
import { BrandMark } from "@/components/brand";

export function Footer() {
  return (
    <footer className="foot">
      <div className="shell">
        <div className="foot__grid">
          <div>
            <p className="foot__brand">
              <BrandMark />
              Поступай
            </p>
            <p className="foot__lead">Вузы, колледжи и программы России</p>
          </div>
          <nav aria-label="Каталог">
            <h2 className="foot__title">Каталог</h2>
            <ul className="foot__list">
              <li>
                <Link href="/programs#scout">Спросить Скаута</Link>
              </li>
              <li>
                <Link href="/admissions/2027">Приём 2027</Link>
              </li>
              <li>
                <Link href="/account/saved">Сохранённое</Link>
              </li>
              <li>
                <Link href="/programs">Программы</Link>
              </li>
              <li>
                <Link href="/universities">Вузы</Link>
              </li>
              <li>
                <Link href="/colleges">Колледжи</Link>
              </li>
              <li>
                <Link href="/match">Шансы по ЕГЭ</Link>
              </li>
              <li>
                <Link href="/compare">Сравнение</Link>
              </li>
            </ul>
          </nav>
          <nav aria-label="О сервисе">
            <h2 className="foot__title">О сервисе</h2>
            <ul className="foot__list">
              <li>
                <Link href="/methodology">Как устроены данные</Link>
              </li>
              <li>
                <Link href="/faq">Вопросы и ответы</Link>
              </li>
              <li>
                <Link href="/pricing">Тарифы</Link>
              </li>
              <li>
                <Link href="/support">Поддержка</Link>
              </li>
              <li>
                <Link href="/about">О проекте</Link>
              </li>
              <li>
                <Link href="/about#photos">Авторы фотографий</Link>
              </li>
              <li>
                <Link href="/privacy">Конфиденциальность</Link>
              </li>
            </ul>
          </nav>
        </div>
        <p className="foot__note">© 2026 Поступай</p>
      </div>
    </footer>
  );
}
