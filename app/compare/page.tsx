import type { Metadata } from "next";
import { ComparisonClient } from "@/components/comparison-client";
import { getCatalog } from "@/lib/catalog/server";

export const metadata: Metadata = {
  title: "Сравнение программ",
  description:
    "Сравнение программ: экзамены, места, стоимость и проходные баллы с годом и источником.",
};

export default async function ComparePage() {
  const { programs } = await getCatalog();
  return (
    <div className="shell">
      <header className="page-head">
        <h1>Сравнение программ</h1>
        <p className="page-head__lead">
          Условия рядом, у каждого значения — год и источник. Строки, где
          программы различаются, отмечены жёлтой полосой слева.
        </p>
      </header>
      <ComparisonClient programs={programs} />
    </div>
  );
}
