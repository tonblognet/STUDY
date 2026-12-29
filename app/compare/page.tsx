import type { Metadata } from "next";
import { ComparisonClient } from "@/components/comparison-client";
import { Hint } from "@/components/hint";
import { getCatalog } from "@/lib/catalog/server";

export const metadata: Metadata = {
  title: "Сравнение программ",
  description:
    "Сравнение программ: экзамены, места, стоимость и проходные баллы с годом и источником.",
};

export default async function ComparePage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string | string[] }>;
}) {
  const { programs } = await getCatalog();
  return (
    <div className="shell">
      <header className="page-head">
        <div className="with-hint">
          <h1>Сравнение</h1>
          <Hint label="Как читать таблицу">
            Строки, где программы различаются, отмечены полосой слева. У каждого
            значения — год и источник.
          </Hint>
        </div>
      </header>
      <ComparisonClient
        programs={programs}
        upcoming={(await searchParams).year === "2027"}
      />
    </div>
  );
}
