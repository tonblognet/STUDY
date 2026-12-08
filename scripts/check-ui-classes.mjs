// Проверка единой дизайн-системы: каждый класс, написанный в разметке,
// должен быть определён в app/styles/*.css. Запуск: node scripts/check-ui-classes.mjs
// Помогает заметить страницу, оставшуюся в старом стиле, или опечатку в классе.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const defined = new Set();
for (const file of readdirSync(join(root, "app/styles")))
  if (file.endsWith(".css"))
    for (const match of readFileSync(
      join(root, "app/styles", file),
      "utf8",
    ).matchAll(/\.(-?[_a-zA-Z][\w-]*)/g))
      defined.add(match[1]);

// Имена для тестов и адресации, а не для оформления.
const semantic = [/^data-status-/, /^sourced-metric-/, /^mgu-/];

function* sources(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) yield* sources(path);
    else if (/\.tsx$/.test(name) && !/\.test\.tsx$/.test(name)) yield path;
  }
}

/** className="a b" — литерал; className={x} — выражение без строк. */
function literalOnly(body, text) {
  return text.includes(`className="${body}"`);
}

const unknown = new Map();
for (const dir of ["app", "components"])
  for (const file of sources(join(root, dir))) {
    const text = readFileSync(file, "utf8");
    if (/\.module\.css["']/.test(text))
      unknown.set(`${file}: CSS-модуль`, ["импорт модульных стилей"]);
    const literals = [
      ...text.matchAll(/className="([^"]*)"/g),
      ...text.matchAll(/className=\{([^}]*)\}/gs),
    ];
    for (const [, raw] of literals) {
      // Строки, с которыми сравнивают значение, классами не являются.
      const body = raw.replace(/[=!]==\s*["'`][^"'`]*["'`]/g, "");
      const quoted = /["'`]/.test(body);
      // className={variable}: значение приходит из кода, а не из разметки.
      if (!quoted && raw.startsWith("{") === false && /[^\w\s-]/.test(body))
        continue;
      const strings = quoted
        ? [...body.matchAll(/["'`]([^"'`]*)["'`]/g)].map((m) => m[1])
        : literalOnly(raw, text)
          ? [body]
          : [];
      for (const value of strings)
        for (const token of value.split(/\s+/)) {
          if (!token || token.includes("$") || !/^[a-z][\w-]*$/i.test(token))
            continue;
          if (defined.has(token) || semantic.some((rule) => rule.test(token)))
            continue;
          const key = file.slice(root.length + 1).replaceAll("\\", "/");
          unknown.set(key, [...(unknown.get(key) ?? []), token]);
        }
    }
  }

if (unknown.size) {
  for (const [file, tokens] of unknown)
    console.error(`${file}: ${[...new Set(tokens)].join(", ")}`);
  console.error(
    `\nВ разметке есть классы, которых нет в app/styles: ${unknown.size} файл(ов).`,
  );
  process.exit(1);
}
console.log(`Все классы разметки определены в app/styles (${defined.size}).`);
