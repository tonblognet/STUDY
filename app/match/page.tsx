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
  searchParams: Promise<
    ViewSearch & {
      fromScout?: string | string[];
      fromMax?: string | string[];
      fromIntake?: string | string[];
    }
  >;
}) {
  const params = await searchParams;
  const answer = params.fromScout ?? params.fromMax;
  const { programs, universities } = await getCatalog();
  return (
    <EgeMatcherWorkspace
      programs={programs}
      universities={universities}
      initialView={initialView(matchViewSchema, params)}
      fromScout={typeof answer === "string" ? answer : undefined}
      fromIntake={
        typeof params.fromIntake === "string" && !answer
          ? params.fromIntake
          : undefined
      }
    />
  );
}
