import { searchIndex } from "@/lib/catalog/search";
import { getCatalogPublication } from "@/lib/catalog/server";
import { catalogSuggestions } from "@/lib/catalog/suggestions";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const q = params.get("q")?.trim() ?? "";
  const scope = params.get("scope") ?? "programs";
  if (
    q.length < 2 ||
    q.length > 120 ||
    !["programs", "universities", "colleges"].includes(scope)
  ) {
    return Response.json([], { status: 400 });
  }
  if (scope === "colleges") {
    const { collegeEntries } = await import("@/lib/colleges/directory");
    return Response.json(catalogSuggestions(q, collegeEntries, "Колледж"));
  }
  const publication = await getCatalogPublication();
  const index =
    scope === "programs" ? await searchIndex(publication) : undefined;
  return Response.json(
    catalogSuggestions(
      q,
      publication.snapshot.universities,
      "Вуз",
      index?.rows,
    ),
  );
}
