import { createUniversityAdapter } from "../../core/adapter";

export default createUniversityAdapter({
  slug: "moscow-110186",
  name: "Академия управления и производства",
  officialDomains: ["amp1996.ru"],
  markers: ["09.03.02", "Программно-аппаратные комплексы"],
  sources: [
    {
      category: "rules",
      url: "https://amp1996.ru/abitur/files/vix/730_SMK-PV_06.1.730-12_25_Pravila_priema_v_AUP_2026-2027_uch_god_nov_red.pdf",
      title: "Правила 2026/27",
      year: 2026,
      format: "pdf",
    },
    {
      category: "programs",
      url: "https://www.amp1996.ru/abitur/bachelor/",
      title: "Конкурсные группы бакалавриата",
      year: 2026,
      format: "html",
    },
    {
      category: "places",
      url: "https://www.amp1996.ru/abitur/files/aiw/Pr_10_Kolichestvo_platnyx_mest_bak.pdf",
      title: "Платные места бакалавриата",
      year: 2026,
      format: "pdf",
    },
    {
      category: "tuition",
      url: "https://amp1996.ru/sveden/files/zij/Prikaz_No011-01_Ob_ustranovlenii_stoimosti_obucheniya._ot_20.03.2026.pdf",
      title: "Цена за семестр",
      year: 2026,
      format: "pdf",
    },
    {
      category: "results",
      url: "https://amp1996.ru/abitur/files/vij/Prikaz_No07-04-180_ot_25.09.2026_ochnaya_forma.pdf",
      title: "Зачисление очного бакалавриата",
      year: 2026,
      format: "pdf",
    },
  ],
});
