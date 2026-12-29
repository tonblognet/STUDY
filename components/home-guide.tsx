import Link from "next/link";
import { Suspense } from "react";
import { Assistant } from "@/components/assistant";
import { Icon } from "@/components/icon";

export function HomeGuide() {
  return (
    <section
      className="guide shell"
      id="assistant"
      aria-labelledby="guide-title"
    >
      <div>
        <h2 className="guide__title" id="guide-title">
          Куда поступить?
        </h2>
        <p className="guide__lead">
          Скаут подберёт программы по твоим интересам, предметам и баллам ЕГЭ.
        </p>
      </div>
      <div className="guide__dialog stack stack--tight">
        <Suspense fallback={<p role="status">Загружаем подбор…</p>}>
          <Assistant compact />
        </Suspense>
        <p className="guide__plan">
          Подбор бесплатный. С{" "}
          <Link href="/pricing#plus">подпиской «Плюс»</Link> Скаут поможет
          составить личный план поступления.
        </p>
      </div>
      <div className="guide__actions">
        <Link href="/admissions/2027">
          Приём 2027 <Icon name="forward" />
        </Link>
        <Link href="/programs#scout">
          Открыть чат в каталоге <Icon name="open" />
        </Link>
        <a href="#finder">
          Искать самому <Icon name="down" />
        </a>
      </div>
    </section>
  );
}
