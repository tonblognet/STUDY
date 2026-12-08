import Link from "next/link";

export function Footer() {
  return (
    <footer className="foot">
      <div className="shell">
        <div className="foot__grid">
          <div>
            <p className="foot__brand">Поступай</p>
            <p className="foot__lead">
              Вузы, колледжи и программы России. У каждой цифры указаны год и
              источник.
            </p>
          </div>
          <nav aria-label="Каталог">
            <h2 className="foot__title">Каталог</h2>
            <ul className="foot__list">
              <li>
                <Link href="/programs">Программы и направления</Link>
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
                <Link href="/compare">Сравнение программ</Link>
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
                <Link href="/privacy">Конфиденциальность</Link>
              </li>
            </ul>
          </nav>
        </div>
        <p className="foot__note">
          Сведения справочные. Перед подачей документов сверяйте условия на
          сайте учебного заведения: ссылка на источник стоит рядом с каждым
          значением. © 2026 Поступай
        </p>
      </div>
    </footer>
  );
}
