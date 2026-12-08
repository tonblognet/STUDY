# Поступай

Каталог российских вузов, колледжей и программ для абитуриентов и родителей:
поиск по направлениям, проходные баллы, места и цены, расчёт шансов по ЕГЭ,
сравнение программ и личный трекер поступления.

Главный принцип: значение публикуется только с годом, статусом и официальным
источником. Неизвестное остаётся `null` и никогда не превращается в ноль, а на
страницах блок без данных просто не выводится.

**Текущее состояние, цифры, запуск и проверки — в
[docs/STATE.md](docs/STATE.md).** Правила работы для агентов —
[AGENTS.md](AGENTS.md).

## Что есть

- главная с поиском; поиск программ и направлений с фильтрами по уровню,
  форме, городу, направлению, бюджету и платному — фильтрация и страницы на
  сервере;
- каталоги вузов и колледжей, страницы вуза, колледжа и программы;
- расчёт шансов по ЕГЭ, сравнение, избранное;
- вход по почте и паролю, подтверждение адреса, сброс пароля, двухэтапный
  вход, отзыв сессий; роли: пользователь, поддержка, контент-менеджер,
  администратор;
- личный кабинет: трекер поступления, напоминания о сроках, уведомления;
- редакторская публикация каталога с проверкой изменений и откатом;
- тарифы, интеграция с Т‑Банком (выключена до банковской приёмки), обращения в
  поддержку, админка с журналом действий;
- проверки живости и готовности, CI, Docker, руководства по эксплуатации.

Наполнение каталога — самостоятельная непрерывная работа с данными:
[CATALOG_FILL_RUNBOOK.md](docs/CATALOG_FILL_RUNBOOK.md),
[RUSSIA_CATALOG_COVERAGE.md](docs/RUSSIA_CATALOG_COVERAGE.md),
`pnpm data:coverage`. Непроверенные факты не генерируются и не публикуются
ради количества.

## Стек

Next.js 16 App Router, React 19, strict TypeScript, PostgreSQL 16, Prisma, Zod, Vitest. Архитектура — модульный монолит с выносимыми воркерами и адаптерами провайдеров. Интерфейс — собственная дизайн-система в `app/styles/` ([описание](docs/DESIGN_SYSTEM.md)).

Подробнее: [ARCHITECTURE.md](ARCHITECTURE.md), [SECURITY.md](SECURITY.md), [DATA_SOURCES.md](DATA_SOURCES.md), [DEPLOYMENT.md](DEPLOYMENT.md), [ROADMAP.md](ROADMAP.md).

## Локальный запуск

Требования: Node.js 22+, pnpm 11+, Docker.

```bash
cp .env.example .env
docker compose up -d postgres redis mailpit
pnpm install
pnpm db:generate
pnpm db:migrate
pnpm db:seed
pnpm data:import -- --actor=editor@example.ru
pnpm dev
```

Без базы данных достаточно `pnpm install` и `pnpm dev`: каталог, поиск, шансы
и сравнение работают в режиме снимка (`CATALOG_STORAGE=snapshot`).

Приложение: `http://localhost:3000`. Mailpit: `http://localhost:8025`. Seed не создаёт пользователя, если явно не заданы `SEED_ADMIN_EMAIL` и сильный `SEED_ADMIN_PASSWORD`. Укажите email этого редактора в `data:import`, затем подтвердите первоначальную публикацию в `/admin/catalog`. Для просмотра без БД задайте `CATALOG_STORAGE=snapshot`; редактирование в этом режиме отключено.

## Проверки

```bash
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm test:integration
pnpm security:audit
```

Для `test:integration` нужна отдельная PostgreSQL БД с суффиксом `_test`,
UTF8 и UTC. Создание БД и настройка `TEST_DATABASE_URL`:
[интеграционные проверки](docs/INTEGRATION_TESTS.md).

## Данные

Адаптеры находятся в `data-sources/universities`, orchestration — в `scripts/data-pipeline.ts`.

```bash
pnpm data:discover -- --university=hse
pnpm data:fetch -- --university=hse --year=2026
pnpm data:parse -- --university=hse --year=2026
pnpm data:validate -- --university=hse --year=2026
pnpm data:import -- --university=hse --year=2026 --dry-run
pnpm data:report
```

Импорт создаёт идемпотентный черновик с checksum и diff; отдельное подтверждение в `/admin/catalog` атомарно публикует его на сайте. Команды экспорта, редакторские исправления, откат и ограничения: [CATALOG_PUBLICATION.md](docs/CATALOG_PUBLICATION.md).

## Production blockers

Перед боевым запуском нужны внешние ресурсы: managed PostgreSQL, доменная SMTP-конфигурация, T‑Bank merchant credentials и фискализация, monitoring destination, production analytics consent и юридическая проверка обработки персональных данных. Без них соответствующие providers fail closed.

«Поступай» — рабочее название; домен и товарные знаки проверяются отдельно до публичного запуска.

## Как работаем

Одна папка, одна ветка `main`, без worktree и параллельных веток: правила — в
[AGENTS.md](AGENTS.md), текущее состояние и ближайшие шаги — в
[docs/STATE.md](docs/STATE.md), решения по архитектуре — в `docs/adr/`.
