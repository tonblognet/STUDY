/**
 * Websites from the 2025 ministry monitoring that no longer belong to the
 * university. When a university's domain expires, it can be re-registered by
 * someone else (often an online casino). The monitoring record still lists it,
 * so the card would send applicants to that site under the label
 * «Официальный сайт». Each entry records what the address showed when checked.
 *
 * An entry withdraws only the link. The monitoring record itself stays as
 * evidence; the official site is to be found and reviewed separately.
 */
export type WithdrawnWebsite = {
  website: string;
  reason: "hijacked_domain" | "unrelated_content";
  /** What the address showed instead of the university. */
  observed: string;
  /** SHA-256 of the response body, first 16 hex characters. */
  bodySha256Prefix: string;
  checkedAt: string;
};

export const withdrawnWebsites: Readonly<Record<string, WithdrawnWebsite>> = {
  "russia-2094": {
    website: "https://www.daok-derbent.ru",
    reason: "hijacked_domain",
    observed: "Онлайн-казино «Плей Фортуна» (заголовок страницы)",
    bodySha256Prefix: "0e8185832537f926",
    checkedAt: "2026-12-08T00:00:00Z",
  },
  "russia-10001212": {
    website: "http://www.udgum.ru",
    reason: "hijacked_domain",
    observed:
      "Онлайн-казино «Bounty Casino» (заголовок страницы; 08.12.2026 сайт не ответил)",
    bodySha256Prefix: "39bfaf36e85c56b7",
    checkedAt: "2026-11-20T01:21:12Z",
  },
  "russia-10006805": {
    website: "http://dfrpa-mu.ru",
    reason: "unrelated_content",
    observed:
      "Обзорная статья «Вузы Хабаровского края: обзор и традиции», не сайт организации",
    bodySha256Prefix: "e2baa2e5dbf9f194",
    checkedAt: "2026-12-08T00:00:00Z",
  },
};

export function withdrawnWebsite(slug: string): WithdrawnWebsite | undefined {
  return withdrawnWebsites[slug];
}

/** The university's website, or null when the listed address is not the university's site. */
export function officialWebsite(university: {
  slug: string;
  website: string;
}): string | null {
  const withdrawn = withdrawnWebsites[university.slug];
  return withdrawn && withdrawn.website === university.website
    ? null
    : university.website;
}
