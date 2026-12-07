import { createUniversityAdapter } from "../../core/adapter";

export default createUniversityAdapter({
  slug: "academy-gps",
  name: "Академия ГПС МЧС России",
  officialDomains: ["academygps.ru"],
  markers: ["20.05.01", "Пожарная безопасность"],
  sources: [
    {
      category: "programs",
      url: "https://academygps.ru/admission-committee/platnaya-osnova/",
      title: "Платные места и вступительные испытания",
      year: 2026,
      format: "html",
    },
    {
      category: "rules",
      url: "https://academygps.ru/upload/files/%D0%9F%D1%80%D0%B8%D0%B5%D0%BC%D0%BD%D0%B0%D1%8F%20%D0%BA%D0%BE%D0%BC%D0%B8%D1%81%D1%81%D0%B8%D1%8F/%D0%9F%D1%80%D0%B0%D0%B2%D0%B8%D0%BB%D0%B0%20%D0%BF%D1%80%D0%B8%D1%91%D0%BC%D0%B0%20%D0%BD%D0%B0%20%D0%BE%D0%B1%D1%83%D1%87%D0%B5%D0%BD%D0%B8%D0%B5%20%D0%B2%20%D0%90%D0%BA%D0%B0%D0%B4%D0%B5%D0%BC%D0%B8%D1%8E%202027.pdf",
      title: "Правила приёма 2027",
      year: 2027,
      format: "pdf",
    },
    {
      category: "tuition",
      url: "https://academygps.ru/upload/files/IUIKB/%D0%A1%D1%82%D0%BE%D0%B8%D0%BC%D0%BE%D1%81%D1%82%D1%8C%20%D0%BE%D0%B1%D1%83%D1%87%D0%B5%D0%BD%D0%B8%D1%8F%20%D0%B2%20%D0%B8%D0%BD%D1%81%D1%82%D0%B8%D1%82%D1%83%D1%82%D0%B5%20%D1%83%D0%BF%D1%80%D0%B0%D0%B2%D0%BB%D0%B5%D0%BD%D0%B8%D1%8F%20%D0%B8%20%D0%BA%D0%BE%D0%BC%D0%BF%D0%BB%D0%B5%D0%BA%D1%81%D0%BD%D0%BE%D0%B9%20%D0%B1%D0%B5%D0%B7%D0%BE%D0%BF%D0%B0%D1%81%D0%BD%D0%BE%D1%81%D1%82%D0%B8%20%D0%BD%D0%B0%202026-2027%20%D1%83%D1%87%D0%B5%D0%B1%D0%BD%D1%8B%D0%B9%20%D0%B3%D0%BE%D0%B4.pdf",
      title: "Стоимость обучения на 2026/27 учебный год",
      year: 2026,
      format: "pdf",
    },
    {
      category: "results",
      url: "https://academygps.ru/admission-committee/rezultaty-vstupitelnykh-ispytaniy/",
      title: "Списки рекомендованных к зачислению",
      year: 2026,
      format: "html",
    },
  ],
});
