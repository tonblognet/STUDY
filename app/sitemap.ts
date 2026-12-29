import type { MetadataRoute } from "next";
import { getCatalog } from "@/lib/catalog/server";
import { getSiteBaseUrl } from "@/lib/site-url";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { programs, universities } = await getCatalog();
  const base = (await getSiteBaseUrl()).toString().replace(/\/$/, "");
  const pages: MetadataRoute.Sitemap = [
    "",
    "/programs",
    "/admissions/2027",
    "/universities",
    "/pricing",
    "/methodology",
    "/faq",
    "/support",
    "/privacy",
    "/about",
  ].map((path) => ({
    url: base + path,
    lastModified: new Date(),
    changeFrequency: path === "" ? "daily" : "weekly",
    priority: path === "" ? 1 : 0.8,
  }));
  const programPages: MetadataRoute.Sitemap = programs.map((program) => ({
    url: `${base}/programs/${program.slug}`,
    lastModified: new Date(),
    changeFrequency: "weekly",
    priority: 0.7,
  }));
  const universityPages: MetadataRoute.Sitemap = universities.map(
    (university) => ({
      url: `${base}/universities/${university.slug}`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.7,
    }),
  );
  return [...pages, ...programPages, ...universityPages];
}
