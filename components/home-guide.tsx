import Link from "next/link";
import { Icon } from "@/components/icon";

const prompts = [
  "Хочу программировать. Куда поступать в Москве?",
  "Люблю биологию и химию. Какие есть направления?",
  "Где изучать экономику на бюджете?",
];

export function HomeGuide() {
  return (
    <section className="feature" id="assistant" aria-labelledby="guide-title">
      <div className="shell feature__layout">
        <div className="stack">
          <p className="feature__intro">
            <Icon name="send" />
            Твой помощник Макс
          </p>
          <h2 className="feature__title" id="guide-title">
            Не знаешь, куда поступить?
          </h2>
          <p className="feature__lead">
            Расскажи Максу, что тебе интересно и какие предметы сдаёшь. Он
            найдёт подходящие направления и вузы.
          </p>
          <div className="cluster">
            <Link href="/programs#max" className="btn feature__action">
              Написать Максу <Icon name="send" />
            </Link>
            <a href="#finder">Искать самому</a>
          </div>
        </div>
        <div className="stack">
          <ul className="feature__examples">
            {prompts.map((prompt) => (
              <li key={prompt}>
                <Link
                  prefetch={false}
                  href={`/programs?ask=${encodeURIComponent(prompt)}#max`}
                >
                  {prompt}
                  <Icon name="open" />
                </Link>
              </li>
            ))}
          </ul>
          <p className="feature__plan">
            Поиск бесплатный. С{" "}
            <Link href="/pricing#plus">подпиской «Плюс»</Link> Макс разберёт
            твои интересы и поможет составить личный план поступления.
          </p>
        </div>
      </div>
    </section>
  );
}
