export const licenses = {
  cc0: {
    name: "CC0 1.0",
    url: "https://creativecommons.org/publicdomain/zero/1.0/",
  },
  cc3: {
    name: "CC BY-SA 3.0",
    url: "https://creativecommons.org/licenses/by-sa/3.0/",
  },
  cc4: {
    name: "CC BY-SA 4.0",
    url: "https://creativecommons.org/licenses/by-sa/4.0/",
  },
  by3: {
    name: "CC BY 3.0",
    url: "https://creativecommons.org/licenses/by/3.0/",
  },
  by4: {
    name: "CC BY 4.0",
    url: "https://creativecommons.org/licenses/by/4.0/",
  },
  fal: {
    name: "Free Art License",
    url: "https://artlibre.org/licence/lal/en/",
  },
};

// Порядок соответствует расположению корпусов на панораме слева направо.
export const campuses = [
  {
    slug: "russia-1771",
    id: "spbu",
    title: "СПбГУ",
    caption: "Здание Двенадцати коллегий",
    credit: "Екатерина Борисова",
    license: licenses.cc3,
    original: "https://commons.wikimedia.org/wiki/File:Университет_СПб.JPG",
  },
  {
    slug: "bmstu",
    id: "bmstu",
    title: "МГТУ им. Баумана",
    caption: "Главный корпус",
    credit: "A.Savin, Wikipedia",
    license: licenses.fal,
    original:
      "https://commons.wikimedia.org/wiki/File:Moscow_MSTU_Bauman_main_building_asv2021-08.jpg",
  },
  {
    slug: "mgu",
    id: "mgu",
    title: "МГУ",
    caption: "Главное здание на Воробьёвых горах",
    credit: "Alexxx1979",
    license: licenses.cc4,
    original:
      "https://commons.wikimedia.org/wiki/File:Moscow._Main_building_of_Moscow_State_University_P4131808_2600.jpg",
  },
  {
    slug: "sechenov",
    id: "sechenov",
    title: "Сеченовский",
    caption: "Университетская клиническая больница № 1",
    credit: "Samovarov S.I.",
    license: licenses.cc4,
    original:
      "https://commons.wikimedia.org/wiki/File:Клиническая_больница_№_1_Сеченовского_университета.jpg",
  },
  {
    slug: "russia-1519",
    id: "kfu",
    title: "КФУ",
    caption: "Главное здание Казанского университета",
    credit: "A.Savin, Wikipedia",
    license: licenses.fal,
    original:
      "https://commons.wikimedia.org/wiki/File:Kazan_Federal_University_building_08-2016.jpg",
  },
] as const;
