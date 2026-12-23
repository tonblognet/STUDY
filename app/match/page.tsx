import type { Metadata } from "next";
import { EgeMatcherWorkspace } from "@/components/ege-matcher-workspace";
import { getCatalog } from "@/lib/catalog/server";
import {
  initialView,
  matchViewSchema,
  type ViewSearch,
} from "@/lib/catalog/view-state";

export const metadata: Metadata = {
  title: "Шансы по ЕГЭ",
  description:
    "Подбор программ вузов по предметам и баллам ЕГЭ с объяснением результата и официальными источниками.",
};

export default async function MatchPage({
  searchParams,
}: {
  searchParams: Promise<ViewSearch & { fromMax?: string | string[] }>;
}) {
  const params = await searchParams;
  const { programs, universities } = await getCatalog();
  return (
    <EgeMatcherWorkspace
      programs={programs}
      universities={universities}
      initialView={initialView(matchViewSchema, params)}
      fromMax={typeof params.fromMax === "string" ? params.fromMax : undefined}
    />
  );
}
