import { createUniversityAdapter } from "../../core/adapter";

export default createUniversityAdapter({
  slug: "glazunov",
  name: "РАЖВиЗ Ильи Глазунова",
  officialDomains: ["glazunov-academy.ru"],
  markers: ["50.03.04", "Теория и история искусств"],
  sources: [
    {
      category: "rules",
      url: "https://glazunov-academy.ru/sveden/files/Pravila_priema_2026_070526_c.pdf",
      title: "Правила в редакции от 7 мая",
      year: 2026,
      format: "pdf",
    },
    {
      category: "programs",
      url: "https://glazunov-academy.ru/abitur/bachelor/",
      title: "Конкурсные группы и испытания",
      year: 2026,
      format: "html",
    },
    {
      category: "places",
      url: "https://glazunov-academy.ru/abitur/bachelor/",
      title: "КЦП, квоты и договор",
      year: 2026,
      format: "html",
    },
    {
      category: "results",
      url: "https://glazunov-academy.ru/abitur/files/priem/priem2026/Prikaz_budzhet_Mos_2026.pdf",
      title: "Основной этап, приказ № 196-с",
      year: 2026,
      format: "pdf",
    },
    {
      category: "results",
      url: "https://glazunov-academy.ru/abitur/files/priem/priem2026/Prikaz_kvota_Mos_2026.pdf",
      title: "Приоритетный этап, приказ № 190-с",
      year: 2026,
      format: "pdf",
    },
    {
      category: "results",
      url: "https://glazunov-academy.ru/abitur/files/priem/priem2026/201_.pdf",
      title: "Договор, приказ № 201-с",
      year: 2026,
      format: "pdf",
    },
  ],
});
