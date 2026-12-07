import { createUniversityAdapter } from "../../core/adapter";

export default createUniversityAdapter({
  slug: "andriaka",
  name: "Академия Сергея Андрияки",
  officialDomains: ["academy-andriaka.ru"],
  markers: ["54.05.05", "Живопись и изящные искусства"],
  sources: [
    {
      category: "rules",
      url: "https://academy-andriaka.ru/sveden/files/ziu/Pravila_priema_Akademii_akvareli_2026-2027_%28po_Poryadku_priema_821_s_izm._ot_26.11.2025%29.pdf",
      title: "Правила 2026/27",
      year: 2026,
      format: "pdf",
    },
    {
      category: "programs",
      url: "https://academy-andriaka.ru/abitur/spetsialitet/obshhaya-informatsiya-dlya-abiturientov/",
      title: "Конкурс по специальности 54.05.05",
      year: 2026,
      format: "html",
    },
    {
      category: "exams",
      url: "https://academy-andriaka.ru/abitur/spetsialitet/vstupitelnye-ispytaniya-dopolnitelnye-vstupitelnye-ispytaniya/",
      title: "Пять испытаний специалитета",
      year: 2026,
      format: "html",
    },
    {
      category: "tuition",
      url: "https://academy-andriaka.ru/wp-content/uploads/2026/02/Ob-ustanovlenii-stoimosti-obucheniya-po-obrazovatelnoj-programme-vysshego-obrazovaniya-programme-spetsialiteta.pdf",
      title: "Стоимость обучения 2026/27",
      year: 2026,
      format: "pdf",
    },
    {
      category: "results",
      url: "https://academy-andriaka.ru/wp-content/uploads/2026/08/PRIKAZ-BYUDZHET-1.pdf",
      title: "Результаты основного этапа 2026",
      year: 2026,
      format: "pdf",
    },
    {
      category: "results",
      url: "https://academy-andriaka.ru/wp-content/uploads/2026/08/zachislenie-KONTRAKT-1.pdf",
      title: "Зачисление по договору 2026",
      year: 2026,
      format: "pdf",
    },
  ],
});
