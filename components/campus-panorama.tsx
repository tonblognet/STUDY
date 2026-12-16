"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/icon";
import { campuses } from "@/lib/campuses";

export function CampusPanorama() {
  const [selected, setSelected] = useState(2);
  function step(delta: number) {
    setSelected((index) => (index + delta + campuses.length) % campuses.length);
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
            aria-current={index === selected ? "true" : undefined}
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
              <Icon name="open" />
            </span>
          </Link>
        ))}
        <div className="campus__switch">
          <span className="sr" role="status">
            {campuses[selected].title}
          </span>
          <button
            type="button"
            aria-label="Предыдущий вуз"
            onClick={() => step(-1)}
          >
            <Icon name="forward" />
          </button>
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
