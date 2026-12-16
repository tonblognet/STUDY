import { campuses, licenses } from "./campuses";

// Миниатюры Wikimedia Commons. В каталоге и на страницах вузов, вне панорамы.
const moreCampuses = [
  {
    slug: "hse",
    id: "hse",
    title: "ВШЭ",
    caption: "Кампус на Покровском бульваре в Москве",
    credit: "ANTON B",
    license: licenses.cc4,
    original:
      "https://commons.wikimedia.org/wiki/File:Комплекс_зданий_НИУ_ВШЭ_на_Покровском_бульваре.jpg",
  },
  {
    slug: "russia-234",
    id: "itmo",
    title: "ИТМО",
    caption: "Главное здание",
    credit: "ITMO University",
    license: licenses.cc4,
    original:
      "https://commons.wikimedia.org/wiki/File:ITMO_main_building_2.jpg",
  },
  {
    slug: "mipt",
    id: "mipt",
    title: "МФТИ",
    caption: "Главный корпус",
    credit: "Andrey Gusev",
    license: licenses.fal,
    original: "https://commons.wikimedia.org/wiki/File:Mipt_phystech.jpg",
  },
  {
    slug: "ranepa",
    id: "ranepa",
    title: "РАНХиГС",
    caption: "Кампус РАГС в Москве в 2009 году",
    credit: "Foma",
    license: licenses.cc4,
    original: "https://commons.wikimedia.org/wiki/File:RAGS-Moscow2.jpg",
  },
  {
    slug: "rea",
    id: "rea",
    title: "РЭУ",
    caption: "Третий учебный корпус",
    credit: "Brateevsky",
    license: licenses.cc4,
    original:
      "https://commons.wikimedia.org/wiki/File:Third_housing_of_Plekhanov_University_of_Economics_in_Moscow,_front_view.JPG",
  },
  {
    slug: "mai",
    id: "mai",
    title: "МАИ",
    caption: "Московский авиационный институт",
    credit: "Tassadar",
    license: licenses.cc3,
    original: "https://commons.wikimedia.org/wiki/File:MAI-moscow.jpg",
  },
  {
    slug: "misis",
    id: "misis",
    title: "МИСИС",
    caption: "Двор главного корпуса",
    credit: "Sgnuskov (Sergey Gnuskov)",
    license: licenses.cc4,
    original:
      "https://commons.wikimedia.org/wiki/File:Главный_корпус_НИТУ_%22МИСиС%22.jpg",
  },
  {
    slug: "mpei",
    id: "mpei",
    title: "МЭИ",
    caption: "Главный корпус",
    credit: "qweasdqwe",
    license: licenses.cc0,
    original:
      "https://commons.wikimedia.org/wiki/File:Moscow_Power_Engineering_Institute_main_Building_1.jpg",
  },
  {
    slug: "mephi",
    id: "mephi",
    title: "МИФИ",
    caption: "Главный корпус и центральная проходная",
    credit: "Brateevsky",
    license: licenses.cc3,
    original:
      "https://commons.wikimedia.org/wiki/File:Главный_корпус_МИФИ_11_апреля_2015_года.JPG",
  },
  {
    slug: "rudn",
    id: "rudn",
    title: "РУДН",
    caption: "Главный корпус",
    credit: "РУДН",
    license: licenses.cc4,
    original: "https://commons.wikimedia.org/wiki/File:Главный_корпус_РУДН.jpg",
  },
  {
    slug: "mgimo",
    id: "mgimo",
    title: "МГИМО",
    caption: "Главный вход в 2003 году",
    credit: "Foma at Polish Wikipedia",
    license: licenses.cc3,
    original:
      "https://commons.wikimedia.org/wiki/File:MGIMO-University-main_building.jpg",
  },
  {
    slug: "pirogov",
    id: "pirogov",
    title: "РНИМУ",
    caption: "Университет имени Пирогова в Москве",
    credit: "Pirogov Russian National Research Medical University",
    license: licenses.cc4,
    original:
      "https://commons.wikimedia.org/wiki/File:Pirogov_Russian_National_Research_Medical_University_Frontal_View.jpg",
  },
  {
    slug: "gubkin",
    id: "gubkin",
    title: "РГУ нефти и газа",
    caption: "Вход в Университет имени Губкина",
    credit: "HarrySmitch",
    license: licenses.by3,
    original:
      "https://commons.wikimedia.org/wiki/File:Университет_нефти_и_газа_им.Губкина_-_panoramio.jpg",
  },
  {
    slug: "muctr",
    id: "muctr",
    title: "РХТУ",
    caption: "Проходная и главный корпус Миусского комплекса",
    credit: "Lesio",
    license: licenses.by3,
    original:
      "https://commons.wikimedia.org/wiki/File:RChTU_Miusskiy_kompleks.jpg",
  },
  {
    slug: "rsuh",
    id: "rsuh",
    title: "РГГУ",
    caption: "Здание на Миусской площади",
    credit: "Guldfisken",
    license: licenses.cc3,
    original:
      "https://commons.wikimedia.org/wiki/File:Главный_корпус_РГГУ_(ун-т_Шанявского).JPG",
  },
  {
    slug: "fa",
    id: "fa",
    title: "Финуниверситет",
    caption: "Главный корпус",
    credit: "Kukusru",
    license: licenses.cc4,
    original:
      "https://commons.wikimedia.org/wiki/File:Finuniver_mainbuilding.jpg",
  },
  {
    slug: "mospolytech",
    id: "mospolytech",
    title: "Московский Политех",
    caption: "Главный корпус на Большой Семёновской",
    credit: "Пресс-служба Московского политехнического университета",
    license: licenses.cc4,
    original:
      "https://commons.wikimedia.org/wiki/File:Главный_корпус_Московского_политехнического_университета.jpg",
  },
  {
    slug: "mosconsv",
    id: "mosconsv",
    title: "Московская консерватория",
    caption: "Зал Московской консерватории на Большой Никитской",
    credit: "Olga Kuzh",
    license: licenses.cc3,
    original:
      "https://commons.wikimedia.org/wiki/File:Здание_Московской_консерватории.JPG",
  },
  {
    slug: "russia-178",
    id: "nsu",
    title: "НГУ",
    caption: "Новый корпус",
    credit: "Nsu marketing (Umarov Zakir)",
    license: licenses.cc4,
    original: "https://commons.wikimedia.org/wiki/File:NSU_new_building.jpg",
  },
  {
    slug: "russia-294",
    id: "tgu",
    title: "ТГУ",
    caption: "Главный корпус Томского университета",
    credit: "Baritva",
    license: licenses.cc3,
    original:
      "https://commons.wikimedia.org/wiki/File:Главный_корпус_Томского_университета.jpg",
  },
  {
    slug: "russia-337",
    id: "sfedu",
    title: "ЮФУ",
    caption: "Административный корпус в Ростове-на-Дону",
    credit: "© Vyacheslav Argenberg",
    license: licenses.by4,
    original:
      "https://commons.wikimedia.org/wiki/File:Rostov-on-Don,_Southern_Federal_University,_Russia.jpg",
  },
  {
    slug: "russia-1520",
    id: "dvfu",
    title: "ДВФУ",
    caption: "Пресс-центр во Владивостоке",
    credit: "DaBler",
    license: licenses.cc3,
    original:
      "https://commons.wikimedia.org/wiki/File:Far_Eastern_Federal_University,_Vladivostok,_Russia.jpeg",
  },
  {
    slug: "russia-240",
    id: "spbpu",
    title: "СПбПУ",
    caption: "Главное здание на Политехнической улице",
    credit: "Красный",
    license: licenses.cc4,
    original:
      "https://commons.wikimedia.org/wiki/File:Санкт-Петербург,_Политехнический_институт,_главный_корпус_сверху.jpg",
  },
  {
    slug: "russia-313",
    id: "urfu",
    title: "УрФУ",
    caption: "Главный корпус в Екатеринбурге",
    credit: "Vyacheslav Bukharov",
    license: licenses.cc4,
    original:
      "https://commons.wikimedia.org/wiki/File:Ural_State_Technical_University_(August_2022)_-_1.jpg",
  },
  {
    slug: "russia-1572",
    id: "pavlov",
    title: "ПСПбГМУ им. Павлова",
    caption: "Главное здание на улице Льва Толстого",
    credit: "GAlexandrova",
    license: licenses.cc4,
    original:
      "https://commons.wikimedia.org/wiki/File:St._Petersburg._Leo_Tolstoy_street,_6.JPG",
  },
] as const;

export const campusPhotos = [...campuses, ...moreCampuses];
export const campusBySlug = new Map<string, (typeof campusPhotos)[number]>(
  campusPhotos.map((photo) => [photo.slug, photo]),
);
