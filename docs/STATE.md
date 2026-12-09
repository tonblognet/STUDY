# Текущее состояние проекта

Единственный документ о том, что сейчас есть в проекте. Обновляется в том же
коммите, что и изменение, которое он описывает. Последнее обновление:
9 декабря 2026.

## Где работать

Одна папка `D:\STUDY`, одна ветка `main`, один удалённый репозиторий
`origin` (github.com/tonblognet/STUDY). Других веток и worktree нет; заводить
их можно только по прямой просьбе владельца. 9 декабря 2026 все прежние ветки
(слои 00–07, проходы наполнения, три попытки редизайна) собраны в `main` и
удалены. Страховочная копия того состояния лежит вне репозитория:
`D:\STUDY-backup-2026-12-09`.

В названиях и тексте части документов осталось «слой 04», «слой 07» — это
историческая нумерация этапов. Веток слоёв больше нет, и работать «по слоям»
не нужно.

## Что есть

Каталог (цифры на 9 декабря 2026, пересчитываются командами ниже):

| Что                                           | Сколько | Откуда цифра                                      |
| --------------------------------------------- | ------- | ------------------------------------------------- |
| Вузы и филиалы                                | 1 225   | `pnpm data:coverage`                              |
| Вузы со сведениями и контактами               | 868     | там же                                            |
| Вузы с перечнем направлений                   | 648     | там же                                            |
| Строки перечней направлений                   | 75 782  | там же                                            |
| Записи поиска (строки, склеенные по формам)   | 59 034  | `pnpm catalog:generate`, поле `searchRows`        |
| Программы с проверенными условиями приёма     | 325     | `pnpm data:coverage`                              |
| Результаты приёма (баллы, места, цены)        | 5 357   | `data-sources/admissions/facts.json`, 23 вуза     |
| Привязки результатов к программам             | 56      | `data-sources/admissions/program-fact-links.json` |
| Колледжи и филиалы                            | 4 155   | `data-sources/colleges/directory-2025.json`       |
| Колледжи с профилем (контакты, специальности) | 26      | `moscow-profiles.json`, `region-profiles.json`    |

Карточки заполнены неравномерно: полные данные есть у ВШЭ и МГУ, у
большинства вузов — сведения и перечень направлений, у части — только запись
из мониторинга.

Сайт: главная с поиском; поиск программ и направлений; вузы; колледжи;
страница вуза; страница программы; расчёт шансов по ЕГЭ; сравнение; личный
кабинет с трекером; поддержка; тарифы и оплата; вход и регистрация; админка
(очередь проверки, публикации каталога, обращения, платежи, роли).

## Как устроено

- Next.js 16 (App Router), React 19, TypeScript, PostgreSQL + Prisma, Zod,
  Vitest. Обзор — [ARCHITECTURE.md](../ARCHITECTURE.md), решения — `docs/adr/`.
- Данные лежат в репозитории (`data-sources/`, `lib/data.ts`).
  `pnpm catalog:generate` готовит из них `generated/catalog/`: лёгкий снимок
  каталога, перечни вузов по файлу на вуз и индекс поиска `search.json`
  (ADR 0006). Папка `generated/` в git не хранится.
- Два режима хранения: `CATALOG_STORAGE=snapshot` (чтение из `generated/`, так
  работает локальный просмотр) и `database` (опубликованная редакция в
  PostgreSQL).
- Поиск: [lib/catalog/search-index.ts](../lib/catalog/search-index.ts) строит
  записи, [lib/catalog/search.ts](../lib/catalog/search.ts) фильтрует и листает
  их на сервере. Список вузов —
  [lib/university-catalog-filters.ts](../lib/university-catalog-filters.ts),
  колледжи — [lib/colleges/directory.ts](../lib/colleges/directory.ts).
  Состояние фильтров хранится в адресе страницы.
- Интерфейс: одна дизайн-система в `app/styles/`, описание —
  [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md). Две темы по правилу 60/30/10
  (светлая с синим акцентом, тёмная с оранжевым), переключатель в шапке,
  минимум текста, пояснения — в подсказках.

## Как запустить

Нужны Node.js 22.13+ и pnpm через corepack. На этом компьютере pnpm вызывается
так (кэш corepack лежит в `tmp/corepack`, вне git):

```powershell
$env:COREPACK_HOME = 'D:/STUDY/tmp/corepack'; $env:COREPACK_ENABLE_AUTO_PIN = '0'
corepack pnpm@11.25.0 install --frozen-lockfile
corepack pnpm@11.25.0 db:generate
corepack pnpm@11.25.0 dev
```

`db:generate` пересоздаёт клиент Prisma. Без него после смены схемы падает
`typecheck`: `install` сам клиент не обновляет.

`pnpm dev` сам выполняет `catalog:generate` и поднимает сайт на
`http://localhost:3000` в режиме snapshot (то же делает запись `postupai` в
`.claude/launch.json` для панели предпросмотра): каталог, поиск, шансы и сравнение
работают без базы данных. Кабинет, поддержка, оплата и админка требуют
PostgreSQL — см. [README.md](../README.md) и
[INTEGRATION_TESTS.md](INTEGRATION_TESTS.md).

## Как проверить

Семь проверок, все должны быть зелёными:

```powershell
pwsh -File tmp/gates.ps1            # все семь по порядку
pwsh -File tmp/gates.ps1 lint test  # только названные
```

Скрипт выполняет `format:check`, `lint`, `typecheck`, `test`, `build`,
`test:integration`, `security:audit`, пишет логи в `tmp/gates/` и сам поднимает
тестовый PostgreSQL из `tmp/layer01-runtime` для интеграционных тестов. Папка
`tmp/` не хранится в git: если скрипта нет, выполните те же семь команд
`pnpm` по порядку, задав `TEST_DATABASE_URL` по
[INTEGRATION_TESTS.md](INTEGRATION_TESTS.md).

- Останавливайте dev-сервер на время проверок: `vitest` при работающем
  сервере падает по таймауту, а `next build` и `next dev` делят папку `.next`.
- Для правок интерфейса дополнительно: `node scripts/check-ui-classes.mjs` и
  браузерные сценарии. Они требуют собранного сайта на `127.0.0.1:3100` в
  режиме snapshot и установленного вне репозитория `@playwright/cli` (на этом
  компьютере — `tmp/catalog-browser-cli`):

  ```powershell
  $env:BROWSER_CLI = 'D:/STUDY/tmp/catalog-browser-cli/node_modules/@playwright/cli/playwright-cli.js'
  $env:AXE_CORE_PATH = 'D:/STUDY/tmp/catalog-browser-cli/node_modules/axe-core/axe.min.js'
  $env:CATALOG_STORAGE = 'snapshot'
  node scripts/test-catalog-browser.mjs
  node scripts/test-public-accessibility.mjs
  ```

- После правок данных: `pnpm catalog:generate`, `pnpm data:coverage`,
  `pnpm data:validate`.

## Что не работает и не проверено

- Браузерные сценарии CI (`scripts/test-catalog-browser.mjs`,
  `scripts/test-public-accessibility.mjs`) переписаны под новый интерфейс и
  9 декабря 2026 прошли локально: 46 проверок маршрутов и сценариев на 1440 и
  390 px (в том числе переключение темы и подсказки), аудит axe по 116
  случаям — каждая страница в светлой и тёмной теме — без нарушений. Первый
  прогон GitHub Actions на `main` после объединения (коммит `bbf92a4`) в тот
  же день прошёл: задания `quality` и `container` зелёные.
- Поиск в режиме `database` собирает индекс одним запросом ко всем перечням
  при первом обращении после публикации. Работа проверена интеграционным
  тестом на PostgreSQL; время сборки индекса на полном объёме не замерялось.
- Оплата выключена до банковской приёмки
  ([issue #10](https://github.com/tonblognet/STUDY/issues/10)).
- Продакшен не развёрнут: нет домена, сервера, боевой базы, SMTP и получателя
  алертов. Список действий владельца —
  [OWNER_SETUP_CHECKLIST.md](OWNER_SETUP_CHECKLIST.md), чек-лист выпуска —
  [LAYER_07_PRODUCTION.md](LAYER_07_PRODUCTION.md).

## Что дальше

1. Наполнение: проход Б по очереди `docs/catalog-fill/QUEUE.md` (баллы, места и
   цены из документов вузов); 126 вузов, чьи сайты не открылись, —
   `docs/catalog-fill/UNCOLLECTED-2026-12-08.md`.
2. Колледжи: профили по `docs/catalog-fill/COLLEGES-QUEUE.md`; незаконченная
   защита от угнанных сайтов колледжей лежит патчем в страховочной копии
   (`patches/worktree-claude-coverage.patch`).
3. Заполнять поля программ (проходные по годам, цена) из результатов приёма
   там, где группа вуза совпадает с конкурсной программой.
4. Выпуск: внешние ресурсы и приёмка по
   [LAYER_07_PRODUCTION.md](LAYER_07_PRODUCTION.md).
