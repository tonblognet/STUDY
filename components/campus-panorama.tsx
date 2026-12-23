"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState, type Touch, type TouchEvent } from "react";
import { Icon } from "@/components/icon";
import { campuses } from "@/lib/campuses";

export function CampusPanorama({ cities }: { cities: Record<string, string> }) {
  const [selected, setSelected] = useState(2);
  const start = useRef<Touch | null>(null);
  function step(delta: number) {
    setSelected((index) => (index + delta + campuses.length) % campuses.length);
  }

  function swipe(event: TouchEvent<HTMLAnchorElement>) {
    const origin = start.current;
    start.current = null;
    if (
      !origin ||
      event.touches.length ||
      !window.matchMedia("(width < 48rem)").matches
    )
      return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - origin.clientX;
    const dy = touch.clientY - origin.clientY;
    if (Math.abs(dx) < Math.max(40, Math.abs(dy) * 1.5)) return;
    event.preventDefault();
    step(dx < 0 ? 1 : -1);
  }

  return (
    <section className="campus" aria-labelledby="home-title">
      <h1 className="campus__title" id="home-title">
        Ведущие вузы страны{" "}
        <span>
          уже <Link href="/universities">ждут</Link> тебя
        </span>
      </h1>
      <nav className="campus__scene" aria-label="Вузы на панораме">
        {campuses.map((campus, index) => (
          <Link
            className={`campus__link campus__link--${campus.id}`}
            key={campus.slug}
            prefetch={false}
            href={`/universities/${campus.slug}`}
            data-active={index === selected || undefined}
            aria-label={[campus.title, cities[campus.slug]]
              .filter(Boolean)
              .join(" ")}
            onTouchStart={(event) => {
              start.current =
                event.touches.length === 1 ? event.touches[0] : null;
            }}
            onTouchEnd={swipe}
          >
            <Image
              className="campus__photo"
              src={`/campus/${campus.id}.jpg`}
              alt=""
              width={960}
              height={
                { mgu: 640, spbu: 717, kfu: 540, bmstu: 540, sechenov: 480 }[
                  campus.id
                ]
              }
              loading={campus.id === "mgu" ? "eager" : "lazy"}
              fetchPriority={campus.id === "mgu" ? "high" : "auto"}
              sizes="(max-width: 767px) 100vw, 50vw"
            />
            <span className="campus__label">
              {campus.title}
              <Icon name="open" />{" "}
              {cities[campus.slug] && (
                <span className="campus__city">{cities[campus.slug]}</span>
              )}
            </span>
          </Link>
        ))}
        <div className="campus__switch">
          <span className="sr" role="status">
            {campuses[selected].title}, {selected + 1} из {campuses.length}
          </span>
          <button
            type="button"
            aria-label="Предыдущий вуз"
            onClick={() => step(-1)}
          >
            <Icon name="forward" />
          </button>
          <span aria-hidden="true">
            {selected + 1} / {campuses.length}
          </span>
          <button
            type="button"
            aria-label="Следующий вуз"
            onClick={() => step(1)}
          >
            <Icon name="forward" />
          </button>
        </div>
      </nav>
      <a className="campus__jump" href="#assistant">
        Помоги мне выбрать <Icon name="down" />
      </a>
    </section>
  );
}
