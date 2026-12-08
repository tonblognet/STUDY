import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { PrismaClient, type Prisma } from "@prisma/client";

const files = [
  "directory-2025.json",
  "branch-heads-2025.json",
  "moscow-profiles.json",
  "region-profiles.json",
] as const;
const contents = await Promise.all(
  files.map(async (file) => [
    file,
    JSON.parse(await readFile(`data-sources/colleges/${file}`, "utf8")),
  ]),
);
const payload = Object.fromEntries(contents) as Prisma.InputJsonObject;
const sourceYear = (payload["directory-2025.json"] as { sourceYear: number })
  .sourceYear;
const sha256 = createHash("sha256")
  .update(JSON.stringify(payload))
  .digest("hex");
const prisma = new PrismaClient();

try {
  await prisma.collegeDirectorySnapshot.upsert({
    where: { sourceYear_sha256: { sourceYear, sha256 } },
    create: { sourceYear, sha256, payload },
    update: {},
    select: { sha256: true },
  });
  console.log(`College directory ${sourceYear}: ${sha256}`);
} finally {
  await prisma.$disconnect();
}
