/**
 * Websites from the 2025 ministry monitoring (universities and colleges) that
 * no longer belong to the organisation. When a domain expires, it can be
 * re-registered by someone else (often an online casino). The monitoring record still lists it,
 * so the card would send applicants to that site under the label
 * «Официальный сайт». Each entry records what the address showed when checked.
 *
 * An entry withdraws only the link. The monitoring record itself stays as
 * evidence; the official site is to be found and reviewed separately. Once an
 * official page names the current address, it is recorded as `replacement`
 * and shown instead of the withdrawn one.
 */
export type ConfirmedWebsite = {
  website: string;
  /** Official page that names this address as the organisation's site. */
  sourceUrl: string;
  /** Where on that page the address is given. */
  sourceSection: string;
  /** SHA-256 of that page's body, first 16 hex characters. */
  sourceSha256Prefix: string;
  checkedAt: string;
};

export type WithdrawnWebsite = {
  website: string;
  reason: "hijacked_domain" | "unrelated_content" | "parked_domain";
  /** What the address showed instead of the university. */
  observed: string;
  /** SHA-256 of the response body, first 16 hex characters. */
  bodySha256Prefix: string;
  checkedAt: string;
  /** The current official address, confirmed by an official page. */
  replacement?: ConfirmedWebsite;
};

// Страница структуры ВГУЮ называет сайтом Дальневосточного института (филиала)
// https://khv.rpa-mu.ru; сам сайт открывается и подписан названием института.
const vguyuFarEastWebsite: ConfirmedWebsite = {
  website: "https://khv.rpa-mu.ru",
  sourceUrl: "https://rpa-mu.ru/sveden/struct",
  sourceSection:
    "Филиалы — Дальневосточный институт (филиал), адрес официального сайта",
  sourceSha256Prefix: "334a6407cde5f73d",
  checkedAt: "2026-12-09T16:53:05Z",
};

// В разделе «Основные сведения» совпадают название, московский адрес
// головной организации и названия всех 18 филиалов из мониторинга.
const moscowMedicalCollegeWebsite: ConfirmedWebsite = {
  website: "https://mocomk.ru/",
  sourceUrl: "https://mocomk.ru/sveden/common/",
  sourceSection:
    "Об организации, головной корпус на улице Щепкина, дом 61/2 и раздел «Филиалы»",
  sourceSha256Prefix: "4800b502ed7cf510",
  checkedAt: "2026-12-29T04:47:31.745561Z",
};

export const withdrawnWebsites: Readonly<Record<string, WithdrawnWebsite>> = {
  shaninka: {
    website: "https://bitrix390.timeweb.ru/noactive/?ref=msses.ru",
    reason: "parked_domain",
    observed:
      "Страница хостинга Timeweb «Сайт временно недоступен». Оба адреса msses.ru и www.msses.ru ведут на заглушку.",
    bodySha256Prefix: "7de9079a0b8e432b",
    checkedAt: "2026-12-30T14:26:36.390206Z",
  },
  // Повторная проверка не ответивших 9 декабря адресов. Хеши первых
  // 400 000 байт ответа или всего ответа, если он меньше.
  "college-103497": {
    website: "http://вкуинт.рф",
    reason: "hijacked_domain",
    observed: "Переадресация на oss-it.ru с заголовком казино Dragon Money",
    bodySha256Prefix: "8ff1aef683d48a8c",
    checkedAt: "2026-12-29T04:16:54.375767Z",
  },
  "college-103621": {
    website: "https://votkkir.ru",
    reason: "hijacked_domain",
    observed: "Переадресация на wsesam.ru с рейтингом онлайн-казино",
    bodySha256Prefix: "912bc382edcc1f2c",
    checkedAt: "2026-12-29T04:17:21.315206Z",
  },
  "college-111073": {
    website: "http://бстт.рф",
    reason: "hijacked_domain",
    observed: "Онлайн-казино Yard Casino в заголовке главной страницы",
    bodySha256Prefix: "214f6130d75dac5f",
    checkedAt: "2026-12-29T04:16:50.294179Z",
  },
  "college-111112": {
    website: "http://www.втжтик.рф",
    reason: "parked_domain",
    observed:
      "Страница регистратора сообщает об истечении срока регистрации домена",
    bodySha256Prefix: "61a20de22d7608b1",
    checkedAt: "2026-12-29T04:16:58.606976Z",
  },
  "college-111781": {
    website: "http://пу28речное.рф",
    reason: "hijacked_domain",
    observed: "Онлайн-казино On-X Casino в заголовке главной страницы",
    bodySha256Prefix: "d409f98bce7f8a5f",
    checkedAt: "2026-12-29T04:16:58.489197Z",
  },
  "college-100466": {
    website: "http://catt21.ru",
    reason: "hijacked_domain",
    observed: "В заголовке главной страницы указано онлайн-казино",
    bodySha256Prefix: "6e9255748bae9c66",
    checkedAt: "2026-12-29T04:26:36.000735Z",
  },
  "college-101446": {
    website: "http://киркоми.рф",
    reason: "hijacked_domain",
    observed: "В заголовке главной страницы указано онлайн-казино",
    bodySha256Prefix: "162f32d41c8d30aa",
    checkedAt: "2026-12-29T04:22:53.398833Z",
  },
  "college-101770": {
    website: "http://www.npk-koroleva.ru",
    reason: "hijacked_domain",
    observed: "В заголовке главной страницы указано онлайн-казино",
    bodySha256Prefix: "675dc63801308e03",
    checkedAt: "2026-12-29T04:23:40.792130Z",
  },
  "college-102111": {
    website: "http://pu8-chernogorsk.ru",
    reason: "hijacked_domain",
    observed:
      "В заголовке главной страницы указано онлайн-казино с переадресацией на bur-bar.ru",
    bodySha256Prefix: "2530d0962cb7884f",
    checkedAt: "2026-12-29T04:23:50.001442Z",
  },
  "college-102430": {
    website: "http://катт.рф",
    reason: "hijacked_domain",
    observed: "В заголовке главной страницы указано онлайн-казино",
    bodySha256Prefix: "6ee3e237d7e234fb",
    checkedAt: "2026-12-29T04:19:51.659540Z",
  },
  "college-102434": {
    website: "http://www.novkrp.ru",
    reason: "hijacked_domain",
    observed: "В заголовке главной страницы указано онлайн-казино",
    bodySha256Prefix: "ba9461654bcc3fd4",
    checkedAt: "2026-12-29T04:19:41.913171Z",
  },
  "college-102446": {
    website: "http://anapa-college.info",
    reason: "hijacked_domain",
    observed: "В заголовке главной страницы указано онлайн-казино",
    bodySha256Prefix: "3a056961d9ecc085",
    checkedAt: "2026-12-29T04:19:29.437534Z",
  },
  "college-102795": {
    website: "http://dvtk.info",
    reason: "parked_domain",
    observed:
      "Страница регистратора сообщает об истечении срока регистрации домена",
    bodySha256Prefix: "84295d8f21abaf23",
    checkedAt: "2026-12-29T04:22:10.772961Z",
  },
  "college-104384": {
    website: "http://ovshk.ru",
    reason: "hijacked_domain",
    observed: "В заголовке главной страницы указано онлайн-казино",
    bodySha256Prefix: "bc917e22454dcec1",
    checkedAt: "2026-12-29T04:19:16.204711Z",
  },
  "college-104699": {
    website: "http://задонскийтехникум.рф",
    reason: "hijacked_domain",
    observed: "В заголовке главной страницы указано онлайн-казино",
    bodySha256Prefix: "dc64a9e17a7973c2",
    checkedAt: "2026-12-29T04:20:40.425369Z",
  },
  "college-105275": {
    website: "http://sapteh.ru",
    reason: "hijacked_domain",
    observed: "В заголовке главной страницы указано онлайн-казино",
    bodySha256Prefix: "0088a6bbf10dad8b",
    checkedAt: "2026-12-29T04:21:10.026449Z",
  },
  "college-106539": {
    website: "http://balmk.ru",
    reason: "hijacked_domain",
    observed:
      "Вместо сайта колледжа открыт обзор азартных игр с переадресацией на www-formula.ru",
    bodySha256Prefix: "1a8facf80237e30d",
    checkedAt: "2026-12-29T04:24:42.453967Z",
  },
  "college-107198": {
    website: "https://ktprt.ru",
    reason: "hijacked_domain",
    observed: "В заголовке главной страницы указано онлайн-казино",
    bodySha256Prefix: "79677b15e6a0a531",
    checkedAt: "2026-12-29T04:25:53.743155Z",
  },
  "college-107426": {
    website: "http://ulsc.ru",
    reason: "hijacked_domain",
    observed: "В заголовке главной страницы указано онлайн-казино",
    bodySha256Prefix: "9f76d0c0e5ac6f04",
    checkedAt: "2026-12-29T04:26:08.518598Z",
  },
  "college-107783": {
    website: "http://www.vatyar.ru",
    reason: "hijacked_domain",
    observed:
      "Вместо сайта колледжа открывается зеркало букмекерской конторы 1xBet с переадресацией на xn--80ae9b7b.xn--p1ai",
    bodySha256Prefix: "4950c6c2c8c1c29d",
    checkedAt: "2026-12-29T04:27:12.898993Z",
  },
  "college-110482": {
    website: "https://sar-kki.ru",
    reason: "hijacked_domain",
    observed:
      "В заголовке главной страницы указано онлайн-казино с переадресацией на rovniezubi.ru",
    bodySha256Prefix: "cdbce33a16790573",
    checkedAt: "2026-12-29T04:24:55.918265Z",
  },
  "college-110526": {
    website: "http://www.мгст.рф",
    reason: "hijacked_domain",
    observed: "Вместо сайта колледжа открыт обзор азартных игр",
    bodySha256Prefix: "846cf70071707d17",
    checkedAt: "2026-12-29T04:18:56.361414Z",
  },
  "college-110561": {
    website: "https://lkpt.ru",
    reason: "hijacked_domain",
    observed:
      "Вместо сайта колледжа открывается зеркало букмекерской конторы Mostbet",
    bodySha256Prefix: "102b3953859484fd",
    checkedAt: "2026-12-29T04:18:55.357253Z",
  },
  "college-110691": {
    website: "http://паланскийколледж.рф",
    reason: "parked_domain",
    observed:
      "Страница регистратора сообщает об истечении срока регистрации домена",
    bodySha256Prefix: "8d096960f73e0a89",
    checkedAt: "2026-12-29T04:18:45.243463Z",
  },
  "college-110779": {
    website: "https://ютаис.рф",
    reason: "hijacked_domain",
    observed:
      "В заголовке главной страницы указано онлайн-казино с переадресацией на treid-78.ru",
    bodySha256Prefix: "c0a671bce7fdbc47",
    checkedAt: "2026-12-29T04:19:07.800471Z",
  },
  "college-110820": {
    website: "http://momk.ru",
    replacement: moscowMedicalCollegeWebsite,
    reason: "hijacked_domain",
    observed:
      "Вместо сайта колледжа открывается зеркало букмекерской конторы Melbet",
    bodySha256Prefix: "2b400b1f3d044752",
    checkedAt: "2026-12-29T04:27:19.483636Z",
  },
  "college-110864": {
    website: "https://мпт-ко.рф",
    reason: "hijacked_domain",
    observed: "В заголовке главной страницы указано онлайн-казино",
    bodySha256Prefix: "6a37d7f2945fb7bf",
    checkedAt: "2026-12-29T04:19:26.895259Z",
  },
  "college-111025": {
    website: "http://vga-pt.ru",
    reason: "hijacked_domain",
    observed: "Вместо сайта колледжа открыт обзор азартных игр",
    bodySha256Prefix: "c79d56b08d7ccb61",
    checkedAt: "2026-12-29T04:19:19.910225Z",
  },
  "college-111067": {
    website: "http://иртк.рф",
    reason: "parked_domain",
    observed: "Заглушка регистратора ru-tld.ru вместо сайта колледжа",
    bodySha256Prefix: "dc29085c000d63d5",
    checkedAt: "2026-12-29T04:18:17.538107Z",
  },
  "college-111070": {
    website: "http://www.тнх43.рф",
    reason: "hijacked_domain",
    observed:
      "В заголовке главной страницы указано онлайн-казино с переадресацией на 54doma.ru",
    bodySha256Prefix: "caaf7270c1ee6df0",
    checkedAt: "2026-12-29T04:19:15.247385Z",
  },
  "college-111253": {
    website: "https://ntghipnn.ru",
    reason: "hijacked_domain",
    observed: "Вместо сайта колледжа открыт обзор азартных игр",
    bodySha256Prefix: "aab9795df99fe3b0",
    checkedAt: "2026-12-29T04:21:03.220215Z",
  },
  "college-111267": {
    website: "https://kspk-kolpashevo.ru",
    reason: "hijacked_domain",
    observed:
      "Вместо сайта колледжа открывается зеркало букмекерской конторы Mostbet",
    bodySha256Prefix: "dce3f0e83c3fb357",
    checkedAt: "2026-12-29T04:25:38.258672Z",
  },
  "college-111706": {
    website: "http://spo23tag.ru",
    reason: "hijacked_domain",
    observed:
      "В заголовке главной страницы указано онлайн-казино с переадресацией на snowschoolsochi.ru",
    bodySha256Prefix: "4c7b513ebebb9cd3",
    checkedAt: "2026-12-29T04:24:02.989568Z",
  },
  "college-112116": {
    website: "https://www.гбпоукккат.рф",
    reason: "hijacked_domain",
    observed:
      "В заголовке главной страницы указано онлайн-казино с переадресацией на lyskovo-dk.ru",
    bodySha256Prefix: "1aa9e3d981c39ed3",
    checkedAt: "2026-12-29T04:20:02.990051Z",
  },
  "college-112767": {
    website: "https://пугачевскийлицей.рф",
    reason: "hijacked_domain",
    observed: "В заголовке главной страницы указано онлайн-казино",
    bodySha256Prefix: "a38d12c07eadf427",
    checkedAt: "2026-12-29T04:24:54.900088Z",
  },
  "college-14013892": {
    website: "http://ulsc.ru",
    reason: "hijacked_domain",
    observed: "В заголовке главной страницы указано онлайн-казино",
    bodySha256Prefix: "9f76d0c0e5ac6f04",
    checkedAt: "2026-12-29T04:26:08.518598Z",
  },
  "college-14014008": {
    website: "http://smt58-3dn.ru",
    reason: "hijacked_domain",
    observed: "По общему адресу двух филиалов открывается онлайн-казино Riobet",
    bodySha256Prefix: "b44d75ff6755e740",
    checkedAt: "2026-12-09T14:50:31.843627Z",
  },
  "college-14014155": {
    website: "http://kamselteh.ru",
    reason: "hijacked_domain",
    observed: "В заголовке главной страницы указано онлайн-казино",
    bodySha256Prefix: "1343c8dd2701fabb",
    checkedAt: "2026-12-29T04:18:46.131343Z",
  },
  "college-14014361": {
    website: "http://tst17.ru",
    reason: "unrelated_content",
    observed:
      "Переадресация на flowtrafficpipeline.org без названия или сайта филиала",
    bodySha256Prefix: "8809c3fe926f9767",
    checkedAt: "2026-12-29T04:23:49.203743Z",
  },
  "college-140143748": {
    website: "http://pu8-chernogorsk.ru",
    reason: "hijacked_domain",
    observed:
      "В заголовке главной страницы указано онлайн-казино с переадресацией на bur-bar.ru",
    bodySha256Prefix: "6589711a6c855e7f",
    checkedAt: "2026-12-29T04:23:51.419621Z",
  },
  "college-140143885": {
    website: "http://momk.ru",
    replacement: moscowMedicalCollegeWebsite,
    reason: "hijacked_domain",
    observed:
      "Вместо сайта колледжа открывается зеркало букмекерской конторы Melbet",
    bodySha256Prefix: "2b400b1f3d044752",
    checkedAt: "2026-12-29T04:20:53.504873Z",
  },
  "college-140143888": {
    website: "http://momk.ru",
    replacement: moscowMedicalCollegeWebsite,
    reason: "hijacked_domain",
    observed:
      "Вместо сайта колледжа открывается зеркало букмекерской конторы Melbet",
    bodySha256Prefix: "2b400b1f3d044752",
    checkedAt: "2026-12-29T04:21:01.592761Z",
  },
  "college-140143895": {
    website: "http://momk.ru",
    replacement: moscowMedicalCollegeWebsite,
    reason: "hijacked_domain",
    observed:
      "Вместо сайта колледжа открывается зеркало букмекерской конторы Melbet",
    bodySha256Prefix: "2b400b1f3d044752",
    checkedAt: "2026-12-29T04:21:00.830644Z",
  },
  "college-140143896": {
    website: "http://momk.ru",
    replacement: moscowMedicalCollegeWebsite,
    reason: "hijacked_domain",
    observed:
      "Вместо сайта колледжа открывается зеркало букмекерской конторы Melbet",
    bodySha256Prefix: "2b400b1f3d044752",
    checkedAt: "2026-12-29T04:21:00.830644Z",
  },
  "college-140143897": {
    website: "http://momk.ru",
    replacement: moscowMedicalCollegeWebsite,
    reason: "hijacked_domain",
    observed:
      "Вместо сайта колледжа открывается зеркало букмекерской конторы Melbet",
    bodySha256Prefix: "2b400b1f3d044752",
    checkedAt: "2026-12-29T04:21:01.431428Z",
  },
  "college-666669168": {
    website: "https://склт.рф",
    reason: "hijacked_domain",
    observed: "В заголовке главной страницы указано онлайн-казино",
    bodySha256Prefix: "a16554a070181ffe",
    checkedAt: "2026-12-29T04:23:22.739273Z",
  },
  "college-102716": {
    website: "http://www.pedcolledge.ru",
    reason: "unrelated_content",
    observed:
      "По адресу из мониторинга открыт сайт Старооскольского педагогического колледжа",
    bodySha256Prefix: "b6465a2276938b78",
    checkedAt: "2026-12-17T00:03:52.412296Z",
    replacement: {
      website: "https://www.pedcollege.ru/",
      sourceUrl: "https://www.pedcollege.ru/p/about/",
      sourceSection:
        "Основные сведения. Красноярский педагогический колледж № 2, ул. Академика Киренского, 70",
      sourceSha256Prefix: "8614c63b8d36b902",
      checkedAt: "2026-12-17T00:20:06.093923Z",
    },
  },
  "college-104703": {
    website: "http://kii48.ru",
    reason: "unrelated_content",
    observed:
      "Список сторонних доменов без сведений об образовательной организации",
    bodySha256Prefix: "ab7fc0d5dbfaddde",
    checkedAt: "2026-12-17T00:04:55.969691Z",
  },
  imeii: {
    website: "http://www.anoimei.ru/",
    reason: "parked_domain",
    observed: "Заглушка хостинга Beget, домен не привязан к сайту",
    bodySha256Prefix: "558b25e93f64fdd4",
    checkedAt: "2026-12-17T00:05:08.634981Z",
  },
  "russia-2094": {
    website: "https://www.daok-derbent.ru",
    reason: "hijacked_domain",
    observed: "Онлайн-казино «Плей Фортуна» (заголовок страницы)",
    bodySha256Prefix: "0e8185832537f926",
    checkedAt: "2026-12-08T00:00:00Z",
  },
  "russia-10001212": {
    website: "http://www.udgum.ru",
    reason: "hijacked_domain",
    observed:
      "Онлайн-казино «Bounty Casino» (заголовок страницы; 08.12.2026 сайт не ответил)",
    bodySha256Prefix: "39bfaf36e85c56b7",
    checkedAt: "2026-11-20T01:21:12Z",
  },
  "russia-10006805": {
    website: "http://dfrpa-mu.ru",
    reason: "unrelated_content",
    observed:
      "Обзорная статья «Вузы Хабаровского края: обзор и традиции», не сайт организации",
    bodySha256Prefix: "e2baa2e5dbf9f194",
    checkedAt: "2026-12-08T00:00:00Z",
    replacement: vguyuFarEastWebsite,
  },
  "college-10006805": {
    website: "http://dfrpa-mu.ru",
    reason: "unrelated_content",
    observed:
      "Обзорная статья «Вузы Хабаровского края: обзор и традиции», не сайт организации",
    bodySha256Prefix: "e2baa2e5dbf9f194",
    checkedAt: "2026-12-09T15:15:15Z",
    replacement: vguyuFarEastWebsite,
  },
  // Найдены проверкой scripts/check_site_health.py 9 декабря 2026 и просмотрены
  // вручную по заголовкам страниц: вузы, колледжи и филиалы колледжей.
  "college-100539": {
    website: "https://tuapsegmt.ru",
    reason: "hijacked_domain",
    observed:
      "Сайт азартных игр: «Драгон Мани казино: Dragon Money официальный сайт | Игровые автоматы»",
    bodySha256Prefix: "af2105d54c5db177",
    checkedAt: "2026-12-09T14:48:58.947154Z",
  },
  "college-101033": {
    website: "https://ukiik.ru",
    reason: "hijacked_domain",
    observed:
      "Сайт азартных игр: «Пин Ап казино (Pin Up Casino) - Вход и Регистрация в России, играть онлайн в игровые автоматы»",
    bodySha256Prefix: "cdbce33a16790573",
    checkedAt: "2026-12-09T14:51:02.913621Z",
  },
  "college-101536": {
    website: "http://amcol-rmardatov.ru",
    reason: "hijacked_domain",
    observed: "Сайт азартных игр: «Мотор казино - Официальный сайт»",
    bodySha256Prefix: "925e038e1fb5a17a",
    checkedAt: "2026-12-09T14:51:42.137431Z",
  },
  "college-101824": {
    website: "http://16kck.ru",
    reason: "parked_domain",
    observed:
      "Заглушка регистратора или хостинга: «Срок регистрации домена истёк | Timeweb»; переадресация на timeweb.com",
    bodySha256Prefix: "cff6db534e73c1cd",
    checkedAt: "2026-12-09T15:12:37.617262Z",
  },
  "college-102282": {
    website: "http://www.bbmc.ru",
    reason: "hijacked_domain",
    observed:
      "Сайт азартных игр: «Мостбет зеркало ᗈ Официальное Mostbet зеркало в России»",
    bodySha256Prefix: "0f6121c36211ba92",
    checkedAt: "2026-12-09T14:47:06.869488Z",
  },
  "college-102405": {
    website: "https://a-mtt.ru",
    reason: "hijacked_domain",
    observed:
      "Сайт азартных игр: «Вулкан казино ᐈ Официальный сайт Vulkan casino в России»",
    bodySha256Prefix: "0a7694301008c4b0",
    checkedAt: "2026-12-09T15:09:05.021198Z",
  },
  "college-103822": {
    website: "https://ivmu37.ru",
    reason: "hijacked_domain",
    observed:
      "Сайт азартных игр: «1xBet Официальный Сайт вход - 1хБет актуальное зеркало на сегодня»; переадресация на moefermerstvo.ru",
    bodySha256Prefix: "6d67ae5cd1ba4408",
    checkedAt: "2026-12-09T14:48:05.529756Z",
  },
  "college-104213": {
    website: "http://bpt18.ru",
    reason: "hijacked_domain",
    observed:
      "Сайт азартных игр: «Mellstroy Казино — официальный сайт и Меллстрой бонусы для игроков»",
    bodySha256Prefix: "544ca682843ef4bc",
    checkedAt: "2026-12-09T14:48:28.212462Z",
  },
  "college-104484": {
    website: "http://kokk.org.ru",
    reason: "parked_domain",
    observed: "Заглушка регистратора или хостинга: «Account Suspended»",
    bodySha256Prefix: "4df30198ced00020",
    checkedAt: "2026-12-09T14:48:44.344865Z",
  },
  "college-104490": {
    website: "http://www.spo-ket.ru",
    reason: "hijacked_domain",
    observed:
      "Сайт азартных игр: «Вавада казино (Vavada casino) ᐈ Официальный сайт зеркало»",
    bodySha256Prefix: "e5c0daf490c858ca",
    checkedAt: "2026-12-09T15:08:58.895540Z",
  },
  "college-104644": {
    website: "https://vsevapt.ru",
    reason: "hijacked_domain",
    observed:
      "Сайт азартных игр: «Водка Казино: официальный сайт Vodka Casino, промокоды»; переадресация на nvspecdom.ru",
    bodySha256Prefix: "0d15f9bcf621af3c",
    checkedAt: "2026-12-09T14:49:21.885845Z",
  },
  "college-104705": {
    website: "http://www.usmcollege.ru",
    reason: "parked_domain",
    observed:
      "Заглушка регистратора или хостинга: «Домен припаркован в Timeweb»; переадресация на bitrix394.timeweb.ru",
    bodySha256Prefix: "ad09fff5d5d9e7c3",
    checkedAt: "2026-12-09T15:10:06.978110Z",
  },
  "college-104709": {
    website: "http://www.lebpedcol.ru",
    reason: "hijacked_domain",
    observed:
      "Сайт азартных игр: «Get X (Гет Икс) – официальный сайт Гет Х (GetX) казино | GET-X Зеркало»",
    bodySha256Prefix: "05d7c3b8ac0be817",
    checkedAt: "2026-12-09T14:49:24.681824Z",
  },
  "college-105407": {
    website: "http://www.черпед.рф",
    reason: "parked_domain",
    observed:
      "Заглушка регистратора или хостинга: «Домен припаркован в Timeweb»; переадресация на vh436.timeweb.ru",
    bodySha256Prefix: "ad09fff5d5d9e7c3",
    checkedAt: "2026-12-09T15:10:50.743352Z",
  },
  "college-106272": {
    website: "http://rmuzk.ru",
    reason: "parked_domain",
    observed:
      "Заглушка регистратора или хостинга: «Домен припаркован в Timeweb»; переадресация на vh426.timeweb.ru",
    bodySha256Prefix: "ad09fff5d5d9e7c3",
    checkedAt: "2026-12-09T15:13:08.195451Z",
  },
  "college-106592": {
    website: "https://sposopk.ru",
    reason: "hijacked_domain",
    observed:
      "Сайт азартных игр: «Мостбет зеркало ᗈ Официальное Mostbet зеркало в России»",
    bodySha256Prefix: "e772fcda5852f05c",
    checkedAt: "2026-12-09T15:14:02.700269Z",
  },
  "college-107114": {
    website: "http://collegekashin.ru",
    reason: "hijacked_domain",
    observed:
      "Сайт азартных игр: «Официальный Сайт Гизбо Казино: рабочее зеркало и бонусы Gizbo casino 🎰»",
    bodySha256Prefix: "bab08f2d014792fe",
    checkedAt: "2026-12-09T14:53:36.121542Z",
  },
  "college-107204": {
    website: "http://taktomsk.ru",
    reason: "parked_domain",
    observed:
      "Заглушка регистратора или хостинга: «Домен припаркован в Timeweb»; переадресация на vh404.timeweb.ru",
    bodySha256Prefix: "ad09fff5d5d9e7c3",
    checkedAt: "2026-12-09T15:15:00.420638Z",
  },
  "college-107436": {
    website: "http://www.tehstmaina.ru",
    reason: "hijacked_domain",
    observed:
      "Сайт азартных игр: «Cat Casino (Кэт Казино) - официальный сайт, вход на зеркало онлайн казино»; переадресация на vegatur.ru",
    bodySha256Prefix: "271bbb111ac59628",
    checkedAt: "2026-12-09T15:15:14.369444Z",
  },
  "college-107442": {
    website: "http://упк4.рф",
    reason: "parked_domain",
    observed:
      "Заглушка регистратора или хостинга: «Домен припаркован в Timeweb»; переадресация на vh390.timeweb.ru",
    bodySha256Prefix: "ad09fff5d5d9e7c3",
    checkedAt: "2026-12-09T15:15:13.842089Z",
  },
  "college-107791": {
    website: "http://www.rpcollege.ru",
    reason: "hijacked_domain",
    observed:
      "Сайт азартных игр: «Вавада казино (Vavada casino) ᐈ Официальный сайт зеркало»",
    bodySha256Prefix: "d40743426e26209a",
    checkedAt: "2026-12-09T15:15:48.819966Z",
  },
  "college-109703": {
    website: "http://pl-110.ru",
    reason: "parked_domain",
    observed:
      "Заглушка регистратора или хостинга: «Домен припаркован в Timeweb»; переадресация на vh402.timeweb.ru",
    bodySha256Prefix: "ad09fff5d5d9e7c3",
    checkedAt: "2026-12-09T15:16:15.132495Z",
  },
  "college-110576": {
    website: "https://yagtt.com",
    reason: "hijacked_domain",
    observed:
      "Сайт азартных игр: «бонусы казино lilbet | бонус на депозит и фриспины»",
    bodySha256Prefix: "aaffbc1a0563a8c6",
    checkedAt: "2026-12-09T14:48:42.472012Z",
  },
  "college-110645": {
    website: "http://tosnopt.ru",
    reason: "hijacked_domain",
    observed:
      "Сайт азартных игр: «Кент Казино зеркало | Официальный сайт Kent Casino»; переадресация на saratov-olimp.ru",
    bodySha256Prefix: "01493e6ce43caf6f",
    checkedAt: "2026-12-09T14:49:23.528689Z",
  },
  "college-110669": {
    website: "http://tgtk-tula.ru",
    reason: "hijacked_domain",
    observed:
      "Сайт азартных игр: «Пин ап казино официальный сайт Пинап | Рабочее зеркало»",
    bodySha256Prefix: "b236ebc2e58e8aa8",
    checkedAt: "2026-12-09T14:53:46.772094Z",
  },
  "college-110743": {
    website: "http://spokatt.kalach.obr55.ru",
    reason: "parked_domain",
    observed:
      "Заглушка регистратора или хостинга: «Домен припаркован в Timeweb»; переадресация на vh258.timeweb.ru",
    bodySha256Prefix: "ad09fff5d5d9e7c3",
    checkedAt: "2026-12-09T15:10:52.433289Z",
  },
  "college-111142": {
    website: "http://gpouopt.ru",
    reason: "hijacked_domain",
    observed:
      "Сайт азартных игр: «Топ казино онлайн - Рейтинг лучших 10 казино для игры деньги»",
    bodySha256Prefix: "ad7a3cd518ce6654",
    checkedAt: "2026-12-09T14:48:34.218168Z",
  },
  "college-111181": {
    website: "https://kltt-krasnoborsk.ru",
    reason: "hijacked_domain",
    observed:
      "Сайт азартных игр: «Официальный сайт Драгон Мани Казино (Dragon Money Casino)»",
    bodySha256Prefix: "f88c6552676f5a14",
    checkedAt: "2026-12-09T14:47:22.255136Z",
  },
  "college-111402": {
    website: "http://tst.tomsk.ru",
    reason: "parked_domain",
    observed:
      "Заглушка регистратора или хостинга: «Домен свободен — регистрация доменов *.tomsk.ru»",
    bodySha256Prefix: "ee9790ed1072814b",
    checkedAt: "2026-12-09T15:15:02.592841Z",
  },
  "college-112022": {
    website: "http://omt-pu46.ru",
    reason: "hijacked_domain",
    observed:
      "Сайт азартных игр: «7K Casino - loading...»; переадресация на fast-offer-match.com",
    bodySha256Prefix: "fe85e9121b26958f",
    checkedAt: "2026-12-09T15:10:54.900247Z",
  },
  "college-112782": {
    website: "https://spasskprof.ru",
    reason: "hijacked_domain",
    observed:
      "Сайт азартных игр: «Норм казино · Norm casino – официальный сайт | рабочее зеркало, онлайн 2026»",
    bodySha256Prefix: "3b6d9e22798575d6",
    checkedAt: "2026-12-09T14:50:46.117414Z",
  },
  "college-14013226": {
    website: "http://www.zapkollege.ru",
    reason: "hijacked_domain",
    observed:
      "Сайт азартных игр: «Риобет Казино (Riobet) — официальный сайт, вход и рабочее зеркало»",
    bodySha256Prefix: "9aedb8b286fa5bc2",
    checkedAt: "2026-12-09T14:51:08.824027Z",
  },
  "college-14013544": {
    website: "http://www.zapkollege.ru",
    reason: "hijacked_domain",
    observed:
      "Сайт азартных игр: «Риобет Казино (Riobet) — официальный сайт, вход и рабочее зеркало»",
    bodySha256Prefix: "9aedb8b286fa5bc2",
    checkedAt: "2026-12-09T14:51:03.625272Z",
  },
  "college-14013545": {
    website: "https://www.zapkollege.ru",
    reason: "hijacked_domain",
    observed:
      "Сайт азартных игр: «Риобет Казино (Riobet) — официальный сайт, вход и рабочее зеркало»",
    bodySha256Prefix: "9aedb8b286fa5bc2",
    checkedAt: "2026-12-09T14:51:08.620687Z",
  },
  "college-14013830": {
    website: "https://foatk.ru",
    reason: "hijacked_domain",
    observed:
      "Сайт азартных игр: «Комета Казино — официальный сайт с регистрацией и входом, Casino Kometa»",
    bodySha256Prefix: "2a1b7a8cb8358af3",
    checkedAt: "2026-12-09T14:54:08.851373Z",
  },
  "college-14013942": {
    website: "http://vga-pt.ru",
    reason: "hijacked_domain",
    observed:
      "Сайт азартных игр: «Как устроен веб-сервис 1Win: обзор интерфейса и разделов»",
    bodySha256Prefix: "bfdc87b04fd228f0",
    checkedAt: "2026-12-09T14:48:42.704480Z",
  },
  "college-14014009": {
    website: "http://smt58-3dn.ru",
    reason: "hijacked_domain",
    observed:
      "Сайт азартных игр: «Риобет Казино Официальный Сайт - Актуальное Зеркало Riobet Casino»",
    bodySha256Prefix: "b44d75ff6755e740",
    checkedAt: "2026-12-09T14:50:31.843627Z",
  },
  "college-14014027": {
    website: "http://momk.ru",
    replacement: moscowMedicalCollegeWebsite,
    reason: "hijacked_domain",
    observed:
      "Сайт азартных игр: «Зеркало Melbet на сегодня | Мелбет вход и регистрация»",
    bodySha256Prefix: "2b400b1f3d044752",
    checkedAt: "2026-12-09T14:49:34.282403Z",
  },
  "college-14014028": {
    website: "http://momk.ru",
    replacement: moscowMedicalCollegeWebsite,
    reason: "hijacked_domain",
    observed:
      "Сайт азартных игр: «Зеркало Melbet на сегодня | Мелбет вход и регистрация»",
    bodySha256Prefix: "2b400b1f3d044752",
    checkedAt: "2026-12-09T14:49:31.866473Z",
  },
  "college-14014029": {
    website: "http://momk.ru",
    replacement: moscowMedicalCollegeWebsite,
    reason: "hijacked_domain",
    observed:
      "Сайт азартных игр: «Зеркало Melbet на сегодня | Мелбет вход и регистрация»",
    bodySha256Prefix: "2b400b1f3d044752",
    checkedAt: "2026-12-09T14:49:34.184848Z",
  },
  "college-14014030": {
    website: "http://momk.ru",
    replacement: moscowMedicalCollegeWebsite,
    reason: "hijacked_domain",
    observed:
      "Сайт азартных игр: «Зеркало Melbet на сегодня | Мелбет вход и регистрация»",
    bodySha256Prefix: "2b400b1f3d044752",
    checkedAt: "2026-12-09T14:49:37.730395Z",
  },
  "college-140143884": {
    website: "http://momk.ru",
    replacement: moscowMedicalCollegeWebsite,
    reason: "hijacked_domain",
    observed:
      "Сайт азартных игр: «Зеркало Melbet на сегодня | Мелбет вход и регистрация»",
    bodySha256Prefix: "2b400b1f3d044752",
    checkedAt: "2026-12-09T14:49:29.300006Z",
  },
  "college-140143886": {
    website: "http://momk.ru",
    replacement: moscowMedicalCollegeWebsite,
    reason: "hijacked_domain",
    observed:
      "Сайт азартных игр: «Зеркало Melbet на сегодня | Мелбет вход и регистрация»",
    bodySha256Prefix: "2b400b1f3d044752",
    checkedAt: "2026-12-09T14:49:31.666765Z",
  },
  "college-140143887": {
    website: "http://momk.ru",
    replacement: moscowMedicalCollegeWebsite,
    reason: "hijacked_domain",
    observed:
      "Сайт азартных игр: «Зеркало Melbet на сегодня | Мелбет вход и регистрация»",
    bodySha256Prefix: "2b400b1f3d044752",
    checkedAt: "2026-12-09T14:49:33.328269Z",
  },
  "college-140143889": {
    website: "http://momk.ru",
    replacement: moscowMedicalCollegeWebsite,
    reason: "hijacked_domain",
    observed:
      "Сайт азартных игр: «Зеркало Melbet на сегодня | Мелбет вход и регистрация»",
    bodySha256Prefix: "2b400b1f3d044752",
    checkedAt: "2026-12-09T14:49:34.549735Z",
  },
  "college-140143890": {
    website: "http://momk.ru",
    replacement: moscowMedicalCollegeWebsite,
    reason: "hijacked_domain",
    observed:
      "Сайт азартных игр: «Зеркало Melbet на сегодня | Мелбет вход и регистрация»",
    bodySha256Prefix: "2b400b1f3d044752",
    checkedAt: "2026-12-09T14:49:35.365573Z",
  },
  "college-140143891": {
    website: "http://momk.ru",
    replacement: moscowMedicalCollegeWebsite,
    reason: "hijacked_domain",
    observed:
      "Сайт азартных игр: «Зеркало Melbet на сегодня | Мелбет вход и регистрация»",
    bodySha256Prefix: "2b400b1f3d044752",
    checkedAt: "2026-12-09T14:49:36.014084Z",
  },
  "college-140143892": {
    website: "http://momk.ru",
    replacement: moscowMedicalCollegeWebsite,
    reason: "hijacked_domain",
    observed:
      "Сайт азартных игр: «Зеркало Melbet на сегодня | Мелбет вход и регистрация»",
    bodySha256Prefix: "2b400b1f3d044752",
    checkedAt: "2026-12-09T14:49:36.824473Z",
  },
  "college-140143893": {
    website: "http://momk.ru",
    replacement: moscowMedicalCollegeWebsite,
    reason: "hijacked_domain",
    observed:
      "Сайт азартных игр: «Зеркало Melbet на сегодня | Мелбет вход и регистрация»",
    bodySha256Prefix: "2b400b1f3d044752",
    checkedAt: "2026-12-09T14:49:36.910647Z",
  },
  "college-140143894": {
    website: "http://momk.ru",
    replacement: moscowMedicalCollegeWebsite,
    reason: "hijacked_domain",
    observed:
      "Сайт азартных игр: «Зеркало Melbet на сегодня | Мелбет вход и регистрация»",
    bodySha256Prefix: "2b400b1f3d044752",
    checkedAt: "2026-12-09T14:49:37.862324Z",
  },
  "college-14014508": {
    website: "http://spokatt.kalach.obr55.ru",
    reason: "parked_domain",
    observed:
      "Заглушка регистратора или хостинга: «Домен припаркован в Timeweb»; переадресация на vh258.timeweb.ru",
    bodySha256Prefix: "ad09fff5d5d9e7c3",
    checkedAt: "2026-12-09T15:10:59.823657Z",
  },
  "college-14014509": {
    website: "http://spokatt.kalach.obr55.ru",
    reason: "parked_domain",
    observed:
      "Заглушка регистратора или хостинга: «Домен припаркован в Timeweb»; переадресация на vh258.timeweb.ru",
    bodySha256Prefix: "ad09fff5d5d9e7c3",
    checkedAt: "2026-12-09T15:10:57.460913Z",
  },
  "college-7003": {
    website: "https://salavat-smsk.ru",
    reason: "hijacked_domain",
    observed:
      "Сайт азартных игр: «Stake Casino зеркало – промокод 2026 Стейк Казино»",
    bodySha256Prefix: "0b66c70cc65f03b4",
    checkedAt: "2026-12-09T14:50:59.090876Z",
  },
  "russia-10006595": {
    website: "http://tshi.tomsk.ru",
    reason: "parked_domain",
    observed:
      "Заглушка регистратора или хостинга: «Домен свободен — регистрация доменов *.tomsk.ru»",
    bodySha256Prefix: "ee9790ed1072814b",
    checkedAt: "2026-12-09T15:03:46.818227Z",
  },
  // Найдены 9 декабря 2026 повторным просмотром заголовков: признаки, которых
  // скрипт тогда не знал, и переадресации на чужие домены.
  "college-100412": {
    website: "http://college-service.org",
    reason: "hijacked_domain",
    observed:
      "Посторонний игровой сайт на индонезийском языке: «EMON77 Tren Game Digital Adaptif dan Sistem Modern»; переадресация на dirttanbikeclub.com",
    bodySha256Prefix: "20095775ef08af7f",
    checkedAt: "2026-12-09T14:52:02.982798Z",
  },
  "college-100503": {
    website: "http://bak93.ru",
    reason: "parked_domain",
    observed:
      "Заглушка регистратора или хостинга: «Срок регистрации домена истек»",
    bodySha256Prefix: "c4633187a7bb30f8",
    checkedAt: "2026-12-09T15:09:33.848080Z",
  },
  "college-100524": {
    website: "http://spokist.ru",
    reason: "parked_domain",
    observed: "Заглушка регистратора или хостинга: «Не добавлен на хостинг»",
    bodySha256Prefix: "3ba0df6fcda86029",
    checkedAt: "2026-12-09T15:09:20.354245Z",
  },
  "college-101551": {
    website: "https://stppp13.ru",
    reason: "hijacked_domain",
    observed:
      "Посторонняя страница о ставках на криптовалюту: «Криптоставки: полный разбор того, как это устроено на самом деле»",
    bodySha256Prefix: "74aa2b04720fc156",
    checkedAt: "2026-12-09T14:51:43.311121Z",
  },
  "college-101553": {
    website: "http://tcxk-rm.ru",
    reason: "hijacked_domain",
    observed:
      "Страница с продажей наркотиков: «Салоу - купить марихуану, бошки, гашиш, кокаин»",
    bodySha256Prefix: "ac6f939fc3affa55",
    checkedAt: "2026-12-09T14:51:45.172925Z",
  },
  "college-101620": {
    website: "http://yamuscol.ru",
    reason: "parked_domain",
    observed:
      "Заглушка регистратора или хостинга: «Срок регистрации домена истек»",
    bodySha256Prefix: "408ecafb34950069",
    checkedAt: "2026-12-09T15:12:30.201586Z",
  },
  "college-102289": {
    website: "http://blt.su",
    reason: "parked_domain",
    observed:
      "Заглушка регистратора или хостинга: «Срок регистрации домена истек»",
    bodySha256Prefix: "afd1e75054bf8ff4",
    checkedAt: "2026-12-09T15:04:06.473279Z",
  },
  "college-102423": {
    website: "http://kmsk.net",
    reason: "hijacked_domain",
    observed:
      "Сайт азартных игр: «PEJUANGJITU: Kumpulan Situs Toto Online dan Bandar Togel Resmi Terpercaya Hari Ini»; переадресация на pejuangjitu40.com",
    bodySha256Prefix: "550b78c6af1117a7",
    checkedAt: "2026-12-09T14:48:52.059388Z",
  },
  "college-102439": {
    website: "http://ссхт.рф",
    reason: "parked_domain",
    observed:
      "Заглушка регистратора или хостинга: «Срок регистрации домена истек»",
    bodySha256Prefix: "c1f28616843d7461",
    checkedAt: "2026-12-09T15:09:24.622632Z",
  },
  "college-102527": {
    website: "http://finuk.tuapse.ru",
    reason: "parked_domain",
    observed:
      "Вместо сайта организации открывается страница регистратора reg.ru с продажей домена tuapse.ru; переадресация на www.reg.ru",
    bodySha256Prefix: "d0db68a344d1ad23",
    checkedAt: "2026-12-09T14:48:58.979173Z",
  },
  "college-104602": {
    website: "http://kpk46.ru",
    reason: "parked_domain",
    observed:
      "Заглушка регистратора или хостинга: «Срок регистрации домена истек»",
    bodySha256Prefix: "9c4adfdf19669707",
    checkedAt: "2026-12-09T15:10:00.003026Z",
  },
  "college-104702": {
    website: "https://lksaiot.site",
    reason: "parked_domain",
    observed:
      "Заглушка регистратора или хостинга: «Get lksaiot.site — Afternic / GoDaddy | ExpiredDomains.com»; переадресация на expireddomains.com",
    bodySha256Prefix: "6bc85437778573c3",
    checkedAt: "2026-12-09T14:49:25.687911Z",
  },
  "college-104704": {
    website: "http://www.lmk-lipetsk.ru",
    reason: "parked_domain",
    observed:
      "Заглушка регистратора или хостинга: «Срок регистрации домена истек»",
    bodySha256Prefix: "b0a1b5397d663d76",
    checkedAt: "2026-12-09T15:10:06.360089Z",
  },
  "college-105678": {
    website: "http://отт56.рф",
    reason: "parked_domain",
    observed: "Заглушка регистратора или хостинга: «Не добавлен на хостинг»",
    bodySha256Prefix: "3ba0df6fcda86029",
    checkedAt: "2026-12-09T15:11:04.873880Z",
  },
  "college-106320": {
    website: "http://spo-rsk.ru",
    reason: "parked_domain",
    observed:
      "Заглушка регистратора или хостинга: «Домен не привязан к хостингу»",
    bodySha256Prefix: "abc76972c05c920e",
    checkedAt: "2026-12-09T15:13:08.331597Z",
  },
  "college-106819": {
    website: "http://tlt.talica.ru",
    reason: "parked_domain",
    observed:
      "Вместо сайта организации открывается сайт регистратора reg.ru; переадресация на www.reg.ru",
    bodySha256Prefix: "d0db68a344d1ad23",
    checkedAt: "2026-12-09T15:14:36.769338Z",
  },
  "college-107256": {
    website: "http://aleksin-amt.ru",
    reason: "parked_domain",
    observed:
      "Заглушка регистратора или хостинга: «Срок регистрации домена истек»",
    bodySha256Prefix: "d291a33afcd53380",
    checkedAt: "2026-12-09T15:15:03.506046Z",
  },
  "college-107422": {
    website: "http://www.dim-spo.ru",
    reason: "parked_domain",
    observed: "Заглушка регистратора или хостинга: «Не добавлен на хостинг»",
    bodySha256Prefix: "3ba0df6fcda86029",
    checkedAt: "2026-12-09T15:15:13.069080Z",
  },
  "college-107430": {
    website: "http://inza-technikum.ru",
    reason: "parked_domain",
    observed:
      "Заглушка регистратора или хостинга: «Домен зарегистрирован через «Джино»»",
    bodySha256Prefix: "f3fa584386ada9a6",
    checkedAt: "2026-12-09T14:54:00.632652Z",
  },
  "college-110481": {
    website: "http://www.nmt-gres.ru",
    reason: "parked_domain",
    observed:
      "Заглушка регистратора или хостинга: «Домен не привязан к хостингу»",
    bodySha256Prefix: "9a05625909433a7d",
    checkedAt: "2026-12-09T14:52:33.308476Z",
  },
  "college-111079": {
    website: "http://xtt-saj.hostedu.ru",
    reason: "parked_domain",
    observed:
      "Заглушка регистратора или хостинга: «Домен не привязан к хостингу»",
    bodySha256Prefix: "30ec0d6f104d076c",
    checkedAt: "2026-12-09T14:48:12.809659Z",
  },
  "college-111173": {
    website: "http://stsuipt.ru",
    reason: "parked_domain",
    observed:
      "Заглушка регистратора или хостинга: «Срок регистрации домена stsuipt.ru истёк»",
    bodySha256Prefix: "9da59b8dcd359a83",
    checkedAt: "2026-12-09T15:12:28.559380Z",
  },
  "college-112244": {
    website: "http://www.nptech.ru",
    reason: "parked_domain",
    observed:
      "Заглушка регистратора или хостинга: «Домен зарегистрирован через «Джино»»",
    bodySha256Prefix: "f3fa584386ada9a6",
    checkedAt: "2026-12-09T15:09:23.179298Z",
  },
  "college-112328": {
    website: "http://pu82.ru",
    reason: "unrelated_content",
    observed:
      "Вместо сайта организации открывается сайт школы иностранных языков в Санкт-Петербурге: «Курсы иностранных языков в Санкт-Петербурге - школа иностранных языков в учебном центре «М»; переадресация на megalingva.ru",
    bodySha256Prefix: "071c2ae1c9404736",
    checkedAt: "2026-12-09T14:48:49.922121Z",
  },
  "college-112359": {
    website: "http://www.чтприс38.рф",
    reason: "parked_domain",
    observed:
      "Заглушка регистратора или хостинга: «Срок регистрации домена истек»",
    bodySha256Prefix: "8390227cc3820e0c",
    checkedAt: "2026-12-09T15:07:08.778422Z",
  },
  "college-112482": {
    website: "http://www.itk37.ru",
    reason: "parked_domain",
    observed:
      "Заглушка регистратора или хостинга: «Домен зарегистрирован через «Джино»»",
    bodySha256Prefix: "f3fa584386ada9a6",
    checkedAt: "2026-12-09T14:48:04.363348Z",
  },
  "college-14013600": {
    website: "http://navlyakmtt.ru",
    reason: "parked_domain",
    observed:
      "Заглушка регистратора или хостинга: «Срок регистрации домена истек»",
    bodySha256Prefix: "dfc8cbe27cd840c0",
    checkedAt: "2026-12-09T15:04:27.225914Z",
  },
  "college-14013653": {
    website: "http://bak93.ru",
    reason: "parked_domain",
    observed:
      "Заглушка регистратора или хостинга: «Срок регистрации домена истек»",
    bodySha256Prefix: "c4633187a7bb30f8",
    checkedAt: "2026-12-09T15:09:20.022007Z",
  },
  "college-14013832": {
    website: "http://отт56.рф",
    reason: "parked_domain",
    observed: "Заглушка регистратора или хостинга: «Не добавлен на хостинг»",
    bodySha256Prefix: "3ba0df6fcda86029",
    checkedAt: "2026-12-09T15:11:05.996579Z",
  },
  "college-14013833": {
    website: "http://отт56.рф",
    reason: "parked_domain",
    observed: "Заглушка регистратора или хостинга: «Не добавлен на хостинг»",
    bodySha256Prefix: "3ba0df6fcda86029",
    checkedAt: "2026-12-09T15:11:06.506606Z",
  },
  "college-14013953": {
    website: "http://vtppp.ru",
    reason: "unrelated_content",
    observed:
      "Вместо сайта организации открывается сайт вакансий Воронежа: «Работа для выпускников колледжей и техникумов в Воронеже — 1 765 вакансий на декабрь 2026»; переадресация на rabotavoronezh.ru",
    bodySha256Prefix: "d24d8d2c96922c5f",
    checkedAt: "2026-12-09T15:05:49.468718Z",
  },
  "college-140143777": {
    website: "http://kk-tehnikum.ru",
    reason: "parked_domain",
    observed:
      "Заглушка регистратора или хостинга: «Срок регистрации домена истек»",
    bodySha256Prefix: "349d55b46024268c",
    checkedAt: "2026-12-09T15:10:07.422149Z",
  },
  "college-14014510": {
    website: "http://xtt-saj.hostedu.ru",
    reason: "parked_domain",
    observed:
      "Заглушка регистратора или хостинга: «Домен не привязан к хостингу»",
    bodySha256Prefix: "30ec0d6f104d076c",
    checkedAt: "2026-12-09T14:48:15.683750Z",
  },
  "college-14014516": {
    website: "http://ссхт.рф",
    reason: "parked_domain",
    observed:
      "Заглушка регистратора или хостинга: «Срок регистрации домена истек»",
    bodySha256Prefix: "c1f28616843d7461",
    checkedAt: "2026-12-09T15:09:31.956414Z",
  },
  "college-666669008": {
    website: "http://kmit16.ru",
    reason: "parked_domain",
    observed:
      "Заглушка регистратора или хостинга: «Срок регистрации домена kmit16.ru истёк»",
    bodySha256Prefix: "f85f27a37fda2c69",
    checkedAt: "2026-12-09T15:12:36.902824Z",
  },
  "college-666669201": {
    website: "http://pkep.ru",
    reason: "parked_domain",
    observed:
      "Заглушка регистратора или хостинга: «Срок регистрации домена истек»",
    bodySha256Prefix: "d0cfe615dcb379d8",
    checkedAt: "2026-12-09T15:12:01.340376Z",
  },
};

export function withdrawnWebsite(slug: string): WithdrawnWebsite | undefined {
  return withdrawnWebsites[slug];
}

function domain(website: string) {
  return URL.parse(website)
    ?.hostname.replace(/^www\./, "")
    .replace(/\.$/, "");
}

// A head college and its branches can list the same lost domain with
// different schemes, www prefixes and paths. A valid site incorrectly
// attributed to another college is only withdrawn for that specific card.
const unsafeCollegeDomains = new Set(
  Object.entries(withdrawnWebsites).flatMap(([slug, entry]) => {
    if (!slug.startsWith("college-") || entry.reason === "unrelated_content")
      return [];
    const host = domain(entry.website);
    return host ? [host] : [];
  }),
);

/**
 * The organisation's website, or null when none is listed or the listed
 * address no longer belongs to it and no current one is confirmed. A withdrawn
 * address is replaced by the confirmed one when there is one. Used for
 * universities and colleges alike. Candidates are found by
 * scripts/check_site_health.py and reviewed by hand.
 */
export function officialWebsite(organisation: {
  slug: string;
  website: string | null;
}): string | null {
  const withdrawn = withdrawnWebsites[organisation.slug];
  if (withdrawn && withdrawn.website === organisation.website)
    return withdrawn.replacement?.website ?? null;
  if (organisation.website && organisation.slug.startsWith("college-")) {
    const host = domain(organisation.website);
    if (host && unsafeCollegeDomains.has(host)) return null;
  }
  return organisation.website;
}
