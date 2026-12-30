import { randomUUID } from "node:crypto";
import { Prisma, type PrismaClient, type Role } from "@prisma/client";
import { catalogChecksum, catalogDiff, referenceAdditions } from "./diff";
import { parseCatalog } from "./schema";
import { externalizeOfferings, type OfferingSet } from "./offering-sets";
import { offeringTrack } from "@/lib/education-pathways";
import { CatalogError, type CatalogSnapshot } from "./types";

export type CatalogActor = { id: string; role: Role };
export function assertCatalogEditor(actor: CatalogActor) {
  if (!["CONTENT_MANAGER", "ADMIN", "SUPERADMIN"].includes(actor.role))
    throw new CatalogError("Недостаточно прав для изменения каталога", 403);
}
const json = (value: unknown) =>
  JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
const reasonText = (value: string) => {
  const reason = value.trim();
  if (reason.length < 10 || reason.length > 2000)
    throw new CatalogError("Укажите причину: от 10 до 2000 символов");
  return reason;
};

/** IDs used by saved lists and slugs used by links remain reserved after removal. */
async function assertProgramIdentities(
  tx: Prisma.TransactionClient,
  snapshot: CatalogSnapshot,
) {
  const incoming = JSON.stringify(
    snapshot.programs.map(({ id, slug }) => ({ id, slug })),
  );
  // Published identities are read once. A per-candidate subquery re-expanded
  // every published payload for each program, and the publication stopped
  // fitting into the transaction timeout as the catalog grew.
  const conflicts = await tx.$queryRaw<Array<{ slug: string }>>`
    WITH previous AS MATERIALIZED (
      SELECT DISTINCT program->>'id' AS id, program->>'slug' AS slug
      FROM "CatalogRevision" revision
      CROSS JOIN LATERAL jsonb_array_elements(revision.payload->'programs') program
      WHERE revision.status = 'PUBLISHED'
    )
    SELECT candidate.slug
    FROM jsonb_to_recordset(${incoming}::jsonb) AS candidate(id text, slug text)
    WHERE EXISTS (
      SELECT 1
      FROM previous
      WHERE (previous.id = candidate.id AND previous.slug <> candidate.slug)
        OR (previous.slug = candidate.slug AND previous.id <> candidate.id)
    )
    LIMIT 1
  `;
  if (conflicts.length)
    throw new CatalogError(
      `Нельзя менять опубликованную идентичность программы ${conflicts[0].slug}: сохраните прежние id и slug`,
      409,
    );
}

type PublishedCatalog = {
  revisionId: string;
  publishedAt: string;
  snapshot: CatalogSnapshot;
};
const publishedCache = new WeakMap<
  PrismaClient,
  { revisionId: string; checksum: string; loading: Promise<PublishedCatalog> }
>();

function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}

/**
 * Revisions are immutable (database triggers), so a verified and parsed
 * publication is reused until the head moves; only the head is read per call.
 * The shared snapshot is frozen: a caller can never alter another request.
 */
export async function readPublishedCatalog(
  db: PrismaClient,
  { refresh = false }: { refresh?: boolean } = {},
): Promise<PublishedCatalog> {
  const head = await db.catalogHead.findUnique({
    where: { id: "public" },
    select: {
      revision: {
        select: { id: true, status: true, reviewedAt: true, checksum: true },
      },
    },
  });
  if (!head?.revision || head.revision.status !== "PUBLISHED")
    throw new CatalogError("Каталог ещё не опубликован", 503);
  const { id: revisionId, reviewedAt, checksum } = head.revision;
  const cached = publishedCache.get(db);
  if (
    !refresh &&
    cached?.revisionId === revisionId &&
    cached.checksum === checksum
  )
    return cached.loading;
  // Share the first read too. Concurrent requests must not each download,
  // hash and parse a multi-megabyte snapshot before any one of them finishes.
  const loading = (async () => {
    // Decode the large JSON document once, retaining the checksum and schema
    // checks before making any part of this revision visible to readers.
    const [revision] = await db.$queryRaw<
      { checksum: string; payload: string }[]
    >`
      SELECT checksum, payload::text AS payload FROM "CatalogRevision" WHERE id = ${revisionId}`;
    const payload: unknown = revision ? JSON.parse(revision.payload) : null;
    if (
      !revision ||
      revision.checksum !== checksum ||
      catalogChecksum(payload) !== checksum
    )
      throw new CatalogError("Нарушена целостность публикации каталога", 503);
    return deepFreeze({
      revisionId,
      publishedAt: reviewedAt!.toISOString(),
      snapshot: parseCatalog(payload),
    });
  })();
  publishedCache.set(db, { revisionId, checksum, loading });
  loading.catch(() => {
    if (publishedCache.get(db)?.loading === loading) publishedCache.delete(db);
  });
  return loading;
}

async function validateOfferingSets(
  db: Pick<Prisma.TransactionClient, "catalogOfferingSet">,
  snapshot: CatalogSnapshot,
  sets: OfferingSet[] = [],
) {
  const fresh = new Map(sets.map((set) => [set.digest, set.offerings.length]));
  const referenced = snapshot.directoryDetails.flatMap((row) =>
    row.offeringSet ? [row.offeringSet] : [],
  );
  if (!referenced.length) return new Map<string, number>();
  const existing = new Map(
    (
      await db.catalogOfferingSet.findMany({
        where: { digest: { in: referenced.map((row) => row.digest) } },
        select: { digest: true, count: true },
      })
    ).map((row) => [row.digest, row.count]),
  );
  for (const { digest, count } of referenced) {
    const storedCount = existing.get(digest) ?? fresh.get(digest);
    if (storedCount === undefined)
      throw new CatalogError(
        `Нет сохранённого перечня ${digest}: импортируйте каталог с перечнями`,
        409,
      );
    if (storedCount !== count)
      throw new CatalogError(`Не совпадает размер перечня ${digest}`, 409);
  }
  return existing;
}

/** Write each new listing set atomically; existing digests are reused as is. */
export async function storeOfferingSets(
  db: PrismaClient,
  snapshot: CatalogSnapshot,
  sets: OfferingSet[],
) {
  const existing = await validateOfferingSets(db, snapshot, sets);
  for (const set of sets) {
    if (existing.has(set.digest)) continue;
    try {
      await db.$transaction([
        db.catalogOfferingSet.create({
          data: {
            digest: set.digest,
            universitySlug: set.universitySlug,
            count: set.offerings.length,
          },
        }),
        db.catalogOffering.createMany({
          data: set.offerings.map((offering, position) => ({
            setDigest: set.digest,
            position,
            offeringId: offering.id,
            track: offeringTrack(offering.level, offering.code),
            data: json(offering),
          })),
        }),
      ]);
    } catch (error) {
      // A concurrent import may have stored the identical content first.
      if (
        !(error instanceof Prisma.PrismaClientKnownRequestError) ||
        error.code !== "P2002"
      )
        throw error;
    }
  }
}

export async function stageCatalog(
  db: PrismaClient,
  input: unknown,
  options: {
    actor: CatalogActor;
    reason: string;
    expectedRevisionId: string | null;
  },
) {
  assertCatalogEditor(options.actor);
  // Listings leave the payload as content-addressed sets (ADR 0006). Sets are
  // written before the revision, outside its transaction; an unused set is
  // harmless, while a revision never references a missing one.
  const { snapshot, sets } = externalizeOfferings(parseCatalog(input));
  const reason = reasonText(options.reason);
  const checksum = catalogChecksum(snapshot);
  const base = await db.catalogHead.findUniqueOrThrow({
    where: { id: "public" },
    select: {
      revisionId: true,
      revision: { select: { checksum: true, payload: true } },
    },
  });
  if (base.revisionId !== options.expectedRevisionId)
    throw new CatalogError(
      "Каталог уже изменился. Загрузите опубликованную версию и повторите импорт",
      409,
    );
  await storeOfferingSets(db, snapshot, sets);
  // Published evidence is immutable. Prepare the potentially large diff and JSON
  // before taking the shared lock, then verify its base again inside the transaction.
  const changes =
    base.revision?.checksum === checksum
      ? null
      : catalogDiff(
          base.revision ? parseCatalog(base.revision.payload) : null,
          snapshot,
        );
  const prepared = changes
    ? {
        payload: JSON.stringify(snapshot),
        changes: JSON.stringify(referenceAdditions(changes)),
        changeCount: changes.length,
      }
    : null;
  const fingerprint = catalogChecksum({ checksum, base: base.revisionId });
  return db.$transaction(
    async (tx) => {
      // A transaction-scoped database lock works across CLI imports and web replicas.
      await tx.$queryRaw`SELECT "id" FROM "CatalogHead" WHERE "id" = 'public' FOR UPDATE`;
      const head = await tx.catalogHead.findUniqueOrThrow({
        where: { id: "public" },
        select: {
          revisionId: true,
          revision: { select: { id: true, checksum: true } },
        },
      });
      if (head.revisionId !== options.expectedRevisionId)
        throw new CatalogError(
          "Каталог уже изменился. Загрузите опубликованную версию и повторите импорт",
          409,
        );
      if (head.revision?.checksum === checksum)
        return {
          id: head.revision.id,
          status: "PUBLISHED" as const,
          unchanged: true,
        };
      await assertProgramIdentities(tx, snapshot);
      const existing = await tx.catalogRevision.findUnique({
        where: { fingerprint },
        select: { id: true, status: true },
      });
      if (existing)
        return { id: existing.id, status: existing.status, unchanged: true };
      if (!prepared)
        throw new CatalogError("Нарушена целостность публикации каталога", 503);
      // Bind JSON as text and let PostgreSQL decode it once. Passing a full
      // object through the Prisma serializer walks every property under lock.
      const id = randomUUID();
      await tx.$executeRaw`
        INSERT INTO "CatalogRevision"
          ("id", "fingerprint", "checksum", "baseRevisionId", "payload", "changes", "reason", "createdBy")
        VALUES
          (${id}, ${fingerprint}, ${checksum}, ${head.revisionId},
           ${prepared.payload}::jsonb, ${prepared.changes}::jsonb, ${reason}, ${options.actor.id})
      `;
      await tx.auditLog.create({
        data: {
          actorId: options.actor.id,
          action: "CATALOG_REVIEW_CREATED",
          entityType: "CatalogRevision",
          entityId: id,
          after: { checksum, changes: prepared.changeCount },
        },
      });
      return { id, status: "REVIEW" as const, unchanged: false };
    },
    { timeout: 30_000 },
  );
}

export async function reviewCatalog(
  db: PrismaClient,
  id: string,
  decision: "publish" | "reject",
  options: {
    actor: CatalogActor;
    reason: string;
  },
) {
  assertCatalogEditor(options.actor);
  const reason = reasonText(options.reason);
  let verified: { publication: PublishedCatalog; checksum: string } | undefined;
  const result = await db.$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "CatalogHead" WHERE "id" = 'public' FOR UPDATE`;
      const head = await tx.catalogHead.findUniqueOrThrow({
        where: { id: "public" },
        select: { revisionId: true },
      });
      const revision = await tx.catalogRevision.findUnique({
        where: { id },
        select: {
          id: true,
          status: true,
          baseRevisionId: true,
          checksum: true,
          payload: true,
        },
      });
      if (!revision) throw new CatalogError("Изменение не найдено", 404);
      if (decision === "publish" && head.revisionId === id)
        return { id, status: "PUBLISHED" as const, unchanged: true };
      if (decision === "reject" && revision.status === "REJECTED")
        return { id, status: "REJECTED" as const, unchanged: true };
      if (revision.status !== "REVIEW")
        throw new CatalogError("Изменение уже рассмотрено", 409);
      if (decision === "publish" && revision.baseRevisionId !== head.revisionId)
        throw new CatalogError(
          "Этот черновик основан на старой версии. Повторите импорт относительно текущей публикации",
          409,
        );
      const reviewedAt = new Date();
      if (decision === "publish") {
        const snapshot = parseCatalog(revision.payload);
        if (catalogChecksum(snapshot) !== revision.checksum)
          throw new CatalogError("Контрольная сумма не совпадает", 409);
        // Also protect drafts created before this validation was introduced.
        await assertProgramIdentities(tx, snapshot);
        await validateOfferingSets(tx, snapshot);
        await syncCatalogEntities(tx, snapshot);
        verified = {
          checksum: revision.checksum,
          publication: {
            revisionId: id,
            publishedAt: reviewedAt.toISOString(),
            snapshot,
          },
        };
      }
      const status = decision === "publish" ? "PUBLISHED" : "REJECTED";
      await tx.catalogRevision.update({
        where: { id },
        data: {
          status,
          reviewedBy: options.actor.id,
          reviewNote: reason,
          reviewedAt,
        },
        select: { id: true },
      });
      if (decision === "publish")
        await tx.catalogHead.update({
          where: { id: "public" },
          data: { revisionId: id },
        });
      await tx.auditLog.create({
        data: {
          actorId: options.actor.id,
          action:
            decision === "publish" ? "CATALOG_PUBLISHED" : "CATALOG_REJECTED",
          entityType: "CatalogRevision",
          entityId: id,
          before: { revisionId: head.revisionId },
          after: { revisionId: id, reason },
        },
      });
      return { id, status, unchanged: false };
    },
    { timeout: 60_000 },
  );
  // Only after COMMIT can the publishing process reuse this exact snapshot.
  // Every read still checks the head. Other processes verify their own copy.
  if (verified) {
    const loading = Promise.resolve(deepFreeze(verified.publication));
    publishedCache.set(db, {
      revisionId: id,
      checksum: verified.checksum,
      loading,
    });
  }
  return result;
}

/** Keep FK targets in sync; never delete saved programs or their history. */
async function syncCatalogEntities(
  tx: Prisma.TransactionClient,
  snapshot: CatalogSnapshot,
) {
  // CatalogHead is locked for the whole publication. Compare the projections
  // once so an editorial note doesn't rewrite every university and program.
  const universities = new Map(
    (
      await tx.university.findMany({
        select: {
          id: true,
          slug: true,
          name: true,
          shortName: true,
          description: true,
          city: true,
          websiteUrl: true,
          logoUrl: true,
          address: true,
          hasMilitaryCenter: true,
          dormitoryCount: true,
          status: true,
        },
      })
    ).map((row) => [row.slug, row]),
  );
  const factsBySlug = new Map(
    snapshot.universityFacts.map((row) => [row.universitySlug, row.facts]),
  );
  const ids = new Map<string, string>();
  const newUniversities: Prisma.UniversityCreateManyInput[] = [];
  for (const university of snapshot.universities) {
    const facts = factsBySlug.get(university.slug)!;
    const data = {
      name: university.name,
      shortName: university.shortName,
      description: university.description,
      city: university.city,
      websiteUrl: university.website,
      logoUrl: facts.logoUrl.status === "verified" ? facts.logoUrl.value : null,
      address: facts.address.status === "verified" ? facts.address.value : null,
      hasMilitaryCenter:
        facts.militaryCenter.status === "verified"
          ? facts.militaryCenter.value
          : null,
      dormitoryCount:
        facts.dormitoryCount.status === "verified"
          ? facts.dormitoryCount.value
          : null,
      status: "PUBLISHED" as const,
    };
    const current = universities.get(university.slug);
    if (!current) {
      newUniversities.push({ slug: university.slug, ...data });
      continue;
    }
    ids.set(university.slug, current.id);
    if (projectionChanged(current, data))
      await tx.university.update({ where: { id: current.id }, data });
  }
  if (newUniversities.length) {
    const created = await tx.university.createManyAndReturn({
      data: newUniversities,
      select: { id: true, slug: true },
    });
    for (const row of created) ids.set(row.slug, row.id);
  }
  const { programDurationMonths } = await import(
    "@/data-sources/core/duration"
  );
  const programs = new Map(
    (
      await tx.educationProgram.findMany({
        select: {
          id: true,
          slug: true,
          name: true,
          code: true,
          universityId: true,
          level: true,
          form: true,
          durationMonths: true,
          status: true,
        },
      })
    ).map((row) => [row.slug, row]),
  );
  const newPrograms: Prisma.EducationProgramCreateManyInput[] = [];
  for (const program of snapshot.programs) {
    const data = {
      name: program.title,
      code: program.code,
      universityId: ids.get(program.universitySlug)!,
      level: (
        {
          Бакалавриат: "BACHELOR",
          Специалитет: "SPECIALIST",
          "Базовое высшее образование": "BASIC_HIGHER",
        } as const
      )[program.level],
      form:
        program.form === "Очная"
          ? ("FULL_TIME" as const)
          : program.form === "Очно-заочная"
            ? ("PART_TIME" as const)
            : ("EXTRAMURAL" as const),
      durationMonths: programDurationMonths(program),
      status: "PUBLISHED" as const,
    };
    const current = programs.get(program.slug);
    if (!current)
      newPrograms.push({
        slug: program.slug,
        ...data,
        publishedAt: new Date(),
      });
    else if (projectionChanged(current, data))
      await tx.educationProgram.update({ where: { id: current.id }, data });
  }
  if (newPrograms.length)
    await tx.educationProgram.createMany({ data: newPrograms });
  await tx.educationProgram.updateMany({
    where: {
      slug: { notIn: snapshot.programs.map((row) => row.slug) },
      status: "PUBLISHED",
    },
    data: { status: "DRAFT" },
  });
  await tx.university.updateMany({
    where: {
      slug: { notIn: snapshot.universities.map((row) => row.slug) },
      status: "PUBLISHED",
    },
    data: { status: "DRAFT" },
  });
}

function projectionChanged<T extends object>(current: T, next: Partial<T>) {
  return (Object.keys(next) as (keyof T)[]).some(
    (key) => next[key] !== current[key],
  );
}
