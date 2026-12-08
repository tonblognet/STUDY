# Поступай: правила для агентов

Каталог российских вузов и колледжей на Next.js. Владелец проекта один, код
пишут агенты (Codex, Claude). Эти правила обязательны для каждого из них.

## Одно место работы

- Работа идёт только в папке `D:\STUDY`, на ветке `main`.
- Новые ветки и worktree создаются только по прямой просьбе владельца в
  текущем разговоре. Старое разрешение, документ или привычка основанием не
  считаются.
- Не клонируй репозиторий во вторую папку и не заводи рабочих копий в
  `work\`, `tmp\` или рядом с проектом.
- Перед началом: `git status --short --branch` должно показать `main`. Если
  ты оказался в другой папке или на другой ветке — остановись и скажи об этом
  владельцу, ничего не меняя.
- Коммить законченные шаги в `main` небольшими коммитами с понятным
  сообщением. `git push` — когда владелец просит или шаг завершён и проверки
  зелёные. Историю не переписывай: никаких `push --force`, `reset --hard` по
  чужим коммитам, `rebase` опубликованного.
- Чужие незакоммиченные правки не выбрасывай: покажи их владельцу.

## С чего начать

1. Прочитай [docs/STATE.md](docs/STATE.md): что есть, как запустить, как
   проверить, что дальше. Это единственный документ о текущем состоянии.
2. Перед правкой кода на Next.js прочитай нужное руководство в
   `node_modules/next/dist/docs/` (см. блок в конце файла).
3. Историю решений ищи в `git log` и в `docs/adr/`. Переписка в чате
   источником правды не является.

## Данные

- У каждого значения приёма есть год, статус и официальный источник.
  Неизвестное остаётся неизвестным: не выдумывай проходные баллы, цены,
  места, аккредитацию, сроки и наборы предметов и не превращай `null` в ноль.
- Наполнение каталога («заполни вузы», «продолжай наполнение») идёт по
  [docs/CATALOG_FILL_RUNBOOK.md](docs/CATALOG_FILL_RUNBOOK.md): вуз за вузом
  по `docs/catalog-fill/QUEUE.md`, запись в `docs/catalog-fill/LOG.md`.
- После изменения данных: `pnpm catalog:generate` и `pnpm data:coverage`.
  Сгенерированные файлы (`generated/`, `data-sources/russia/coverage.json`)
  руками не правятся.
- Не копируй в репозиторий личные настройки агентов, учётные данные, сессии,
  кэши и файлы `.env`.

## Интерфейс

- Дизайн-система одна: `app/styles/` (токены, база, компоненты, раскладка,
  страницы). Правила и словарь классов — в
  [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md).
- CSS-модули, инлайновые стили оформления и вторые наборы токенов не
  заводятся. Новый класс сначала появляется в `app/styles/`, потом в разметке;
  `node scripts/check-ui-classes.mjs` это проверяет.
- Блок без данных не выводится. Прочерки, «нет данных», «уточняется» на
  страницах не пишутся: в конце карточки одной строкой сказано, чего в ней
  пока нет.
- Рядом с каждым фактом — год и ссылка на источник.
- Поиск, фильтры и пагинация каталогов работают на сервере и хранят
  состояние в адресе страницы.
- Видимые изменения проверяются в браузере на ширине телефона (375 px) и
  десктопа.

## Перед сдачей

Семь проверок по порядку, все должны быть зелёными:

```powershell
pwsh -File tmp/gates.ps1
```

Это `pnpm format:check`, `lint`, `typecheck`, `test`, `build`,
`test:integration`, `security:audit`. Как устроен запуск на этом компьютере
и что делать, если скрипта нет, — в [docs/STATE.md](docs/STATE.md). Плюс
`node scripts/check-ui-classes.mjs` для правок интерфейса.

- Изменил поведение — добавь или обнови тест.
- Посмотри `git diff --stat` и сам diff перед коммитом.
- Если изменилось то, что описано в `docs/STATE.md`, обнови его в том же
  коммите. Отдельные handoff-файлы и планы не заводятся.

## Навыки проекта

- `$postupai-delivery` — порядок работы над задачей от начала до сдачи.
- `$postupai-data-integrity` — любые правки данных вузов, программ, приёма,
  источников и логотипов.
- `$postupai-ui-verification` — любые правки страниц и компонентов.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
