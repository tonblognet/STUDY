import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { officialWebsite } from "@/lib/website-health";
import {
  branchesByHead,
  collegeEntries,
  getCollege,
  isOfficialCollegeSource,
  safeWebsite,
} from "./registry";

const text = z.string().trim().min(1).max(500);
const year = z.int().min(2000).max(2100);
export const collegePlanSourceSchema = z.strictObject({
  kind: z.enum(["html", "pdf"]),
  status: z.literal("verified"),
  url: z.url({ protocol: /^https$/ }),
  section: text,
  checkedAt: z.iso.datetime({ offset: true }),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
});

// The regional order is published by Kola Transport College. Its host does
// not generally supply evidence for other colleges in the region.
const murmanskOrder =
  "https://www.ktk51.ru/downloads/zayavlenie_postuplenie/nabor_2026/prikaz_KCP2026_295_27.02.2026.pdf";
const murmanskOrderPages = new Map([
  ["college-105141", "2–3"],
  ["college-110847", "3–4"],
  ["college-105143", "4"],
  ["college-105159", "4–5"],
  ["college-105146", "5–6"],
  ["college-105155", "6–7"],
  ["college-105160", "7"],
  ["college-105147", "7–8"],
  ["college-105148", "8–9"],
  ["college-105149", "10"],
  ["college-105154", "10–11"],
  ["college-110850", "11–12"],
  ["college-105150", "12"],
  ["college-105151", "12–13"],
  ["college-105157", "13"],
  ["college-105158", "13"],
]);

function isMurmanskOrder(
  slug: string,
  year: number,
  source: z.infer<typeof collegePlanSourceSchema>,
) {
  const pages = murmanskOrderPages.get(slug);
  const entry = getCollege(slug);
  return (
    pages !== undefined &&
    entry?.region === "Мурманская область" &&
    year === 2026 &&
    source.kind === "pdf" &&
    source.url === murmanskOrder + "#page=" + pages.split("–")[0] &&
    source.sha256 ===
      "d2681056df07f18e5fbee571f36c53daea3ad5814b702e452a131fe3e33bb8c0" &&
    source.section.includes(`PDF, с. ${pages}. ${entry.name}.`) &&
    isOfficialCollegeSource("college-105144", murmanskOrder)
  );
}

const specialty = {
  code: z.string().regex(/^\d{2}\.0[12]\.\d{2}$/),
  title: text,
  afterGrade: z.union([z.literal(9), z.literal(11)]).nullable(),
};

const planGroup = z
  .strictObject({
    ...specialty,
    form: z.enum(["Очная", "Очно-заочная", "Заочная"]),
    campus: text.nullable(),
    profile: text.optional(),
    qualification: text.nullable(),
    durationMonths: z.int().positive().nullable(),
    selection: text.nullable(),
    note: text.optional(),
    budgetPlaces: z.int().nonnegative().nullable(),
    nonBudgetPlaces: z.int().nonnegative().nullable(),
    tuitionRoubles: z.int().nonnegative().nullable(),
    enrollmentDate: z.iso.date().nullable(),
  })
  .refine(
    (group) =>
      group.budgetPlaces !== null ||
      group.nonBudgetPlaces !== null ||
      group.tuitionRoubles !== null,
    "У группы нет ни плана, ни стоимости",
  );

// Order ПР-206 lists whole institutions. Pin the page references and the
// reviewed rows as well as the raw PDF, including when a college has no website.
const moscowRegionOrder = "https://mo.mosreg.ru/download/document/18347761";
const moscowRegionHash =
  "f1e22d5ba4f77833f9c72d0f5b9e506beb837e8a39e4d0e4b99c6feb5c74e75d";
const sportsOrder = "https://mst.mosreg.ru/download/document/18533197";
const sportsSchools = new Set([
  "college-104948",
  "college-104951",
  "college-104949",
]);
const moscowRegionRows = new Map<string, [string, string]>([
  [
    "college-104899",
    ["4", "e59fda0dd85205b7a67e1581de379e4785e3ae416e371bf46e359e6ac00b55f3"],
  ],
  [
    "college-110674",
    [
      "5, 31",
      "4515bdbb5604e7a72b3625fcbfa0c0d6ef890bc5bd9c99338ccc5b3aa6f353d9",
    ],
  ],
  [
    "college-104891",
    ["5", "425cc261e1664da45379a25f1964e833b73cca48d7845d5590d64dfc9c6238e7"],
  ],
  [
    "college-104958",
    [
      "5–6, 31",
      "e69a3ae4ff5c1ac328a1d3015740a5d2ac710b24c8457717c895034d081f5689",
    ],
  ],
  [
    "college-104798",
    [
      "6, 31–32",
      "af59d12ee88a1c3ee866e7ce529baef0a08314ecc780e52ec514f9b28b04013f",
    ],
  ],
  [
    "college-666666671",
    [
      "6–7, 32",
      "f5d57ad797bca734f284aa22e776dbfd5e76c941a3cd05eb55ee4d4afcb46402",
    ],
  ],
  [
    "college-104897",
    [
      "7–8, 32",
      "adb06df0bf1a0864522d9708d0d180c9d68e98b8d6e2bd9f23a21a6c694eac6f",
    ],
  ],
  [
    "college-113678",
    [
      "8, 32–33",
      "403fbc666ad470dc4b4518b1b98485e9164c2de1d42c326f55353a57fd83b083",
    ],
  ],
  [
    "college-104902",
    ["9", "4bafaf0b5c82e819da9d372d4fa92e9495af1d4bb5055572c156415e1d64a2b0"],
  ],
  [
    "college-104906",
    [
      "9–10, 34",
      "be163f4ab3a58ad6abc951413cf6943862e7012f307e682a1789a0b061a50c37",
    ],
  ],
  [
    "college-104911",
    [
      "10, 34",
      "bcfde61e4b29cd3b97e3d54dc8c1ea444634f7753f226e28c2dcb6827442c9f5",
    ],
  ],
  [
    "college-112421",
    [
      "10–11, 34",
      "10d426adf13cab1b3ed9a85e061e2fb10e060b80c261af39cfe4c6e7e6b9be59",
    ],
  ],
  [
    "college-104882",
    [
      "11, 34–35",
      "086c4c23f6bdede0f87dbb523be074c5fe4106453dcdc2ffc750aab71f61899a",
    ],
  ],
  [
    "college-112381",
    [
      "11, 36",
      "4f1f7e3a87e763834bffd6ed40ba98335fc059d835816bf99a21c5f6700c8f4c",
    ],
  ],
  [
    "college-113606",
    [
      "11–12, 36",
      "99f5612637378d1b5c4c88458254c70631c8fc647f15990bf5f9fffda8f91a65",
    ],
  ],
  [
    "college-104887",
    [
      "12–13, 35–36",
      "a62d77cd82b27c3c462eb37ab62b53b333e85e8884ca4e0cd5d6ac794b471eaa",
    ],
  ],
  [
    "college-111976",
    [
      "13, 36",
      "0626244c08b57dc0b72a5a781c96cd13e0f989fd7e80474f40115ff9678e5333",
    ],
  ],
  [
    "college-104925",
    [
      "13–14, 36",
      "6ff9e134f67ebda220062aa69152a25568083357339e936189ca2e3fc7ad2dc4",
    ],
  ],
  [
    "college-111619",
    [
      "14, 36–37",
      "419b2604c670d6a6ac76d0b02f681e8fa08da1fe498f7b70c11bbc5a1943dd33",
    ],
  ],
  [
    "college-110652",
    [
      "14–15, 37",
      "d29ff691a918cda110b94ebc9d446158f3b3b6baace43b79fba2c9ac2d721333",
    ],
  ],
  [
    "college-104883",
    [
      "15, 37",
      "a3bb982d87870a23e70b9e227e01660f6202bd42b59b0a2f084fdf5af22571eb",
    ],
  ],
  [
    "college-104884",
    [
      "15–16, 37",
      "5b0ccf5085097f099a01b99391ccbc04fc50c054ba5413337f10a181c5717a3f",
    ],
  ],
  [
    "college-112831",
    [
      "16–18, 37–38",
      "6035ff643cb26e252dc1243b9d051d243ac3aeac0c194cb3387de709c4c35fca",
    ],
  ],
  [
    "college-666671182",
    [
      "18–20",
      "5456bb6dce8eac48f5523a3ae1c365cf8b73ef873a1405005858ef76e966d695",
    ],
  ],
  [
    "college-111513",
    [
      "20, 38",
      "c7665b5a42dd97e2c374428147962a57191f80bbf6cd6e8e15d4d400f76c64d4",
    ],
  ],
  [
    "college-104890",
    [
      "20–21, 38",
      "09dd14bd320cf89a02d27f7f368b0450fb62e4c492d84a338dd5ead5caba6689",
    ],
  ],
  [
    "college-110703",
    [
      "21–22, 38",
      "9114a315db2c9dc25d83b42d54f2e033df9cc1e9a15bad3e9d03ac5cdf06efa2",
    ],
  ],
  [
    "college-110697",
    [
      "22, 38",
      "851f99426d4494f6adf232edcda15e67620abd1d4c18d0df8ac7c1af742281f6",
    ],
  ],
  [
    "college-104922",
    [
      "23, 38–39",
      "e2b94e78e30ce96562c7833b7e59019e2a7adc847915db060dc207f9b5efbf7f",
    ],
  ],
  [
    "college-104941",
    [
      "24, 39",
      "3592cc3cfbe58b9682e2027823e5799d5dcce4afb9835e1672b4655617d35640",
    ],
  ],
  [
    "college-113587",
    [
      "24, 39",
      "b2ce084711ff2750a355a6adb1ca761ead084390d5b4d7d5b9ec8b47d2cee325",
    ],
  ],
  [
    "college-105119",
    [
      "24, 39",
      "308e04eb8da6c295f7aba246fca2e961b4416902dbb959041613f64a5218b08c",
    ],
  ],
  [
    "college-104896",
    [
      "24–25, 39",
      "b1aada2318da4c247ab2ca7f0927aa842f0fb953d1b69b37e5e2d12c1c9c25f3",
    ],
  ],
  [
    "college-104954",
    [
      "25–26, 40",
      "4314b112e1f8b2f7434c82aa7df803f2590965308d38a570194eb47556e307c1",
    ],
  ],
  [
    "college-111121",
    [
      "26–28, 40",
      "880caa55605b89edcec890c1c01ffa815ee5b1d3699be0ae53767dbd50260301",
    ],
  ],
  [
    "college-104957",
    [
      "28, 40–41",
      "919ca281f8ae192a24da89b91c01e91ea652e1be4a13d9d6b4de104a677b7fce",
    ],
  ],
  [
    "college-104948",
    ["3", "cb77970effecabf55e28b91bc6863ea9e6c31f659002abd64becc906511fb6b5"],
  ],
  [
    "college-104951",
    ["3", "fedf22e5807b806bbc65d900c2d23cc20ce792054256f83d9c921e9ccf9c10b6"],
  ],
  [
    "college-104949",
    ["4", "3661625686007c1f56c03191cf5182fbdca59b95af8b57337a8177c398a682ef"],
  ],
]);

const medicalOrder = "https://mz.mosreg.ru/download/document/18468013";
const nizhnyEducationOrder = encodeURI(
  "https://minobr.nobl.ru/upload/uf/bf0/rj9pr37l1kxb83vtpxnt2y7awuxitcoq/Приказ _КЦП_2027_основной конкурс_21635497_(файл отображения).pdf",
);
const nizhnyOrders = new Set([
  encodeURI(
    "https://mcx-nnov.ru/deiatelnost_MCX/kadr_ob/Контрольные цифры приема/на 2027/Приказ Об установлении КЦП на 2027 год.pdf",
  ),
  nizhnyEducationOrder,
  "https://sport.nobl.ru/upload/uf/05d/i8nqs7sywl6qgf4ak1ps0p5q1lc878bu/Scan_161126.pdf",
  "https://www.zdrav-nnov.ru/downloads/2026/pr31082026_obr.pdf",
]);
const nizhnyRows = new Map([
  [
    "college-105285",
    "67114b4149c57b650b78cababa1093ac4dabe34c43032a534353fe28f8e0f36e",
  ],
  [
    "college-105280",
    "3e14b2a232a0cbc59e59bf3689acfcf9480e9dbffbc2ac5d7435c97bd22ec573",
  ],
  [
    "college-105210",
    "0d43a645bf42f502187a4153991d69f24797ab97e2b3640b8ed8957f5a75ff45",
  ],
  [
    "college-105268",
    "982ce75c14be3767c08a929aebc161d98ceb32e455b285f1ad19060c58c76fc2",
  ],
  [
    "college-105258",
    "c2531bdd0217cbb5e51e836a3c71bc89de01c50e3c50dec461fedc6d2ff8bdee",
  ],
  [
    "college-105214",
    "21db1a978065a55a447d9a32363a72e0cac0cd884727cef8e3061744a90b7eab",
  ],
  [
    "college-105212",
    "5f10c29c2bb96966b18e600ac883ebe85e8ff81e1c988061f3340c468da72e5d",
  ],
  [
    "college-105217",
    "4a4230ac0148dd2ea2313d2d41c2f2214b5314d20621e194f332ea1cf2082fb7",
  ],
  [
    "college-105215",
    "f9119ca6fab9da1e8017d40cb006bb42e0a115ad8f5f8e1e7665d1c4725cf176",
  ],
  [
    "college-105225",
    "436a70f566a6240ff1e254c287fe262f85e6fdbb877a05d6b1ae26708ccdf283",
  ],
  [
    "college-105221",
    "dad32fa0e0adbffe94137311f65a050d767f7709daab0b4ef248b3b46370840d",
  ],
  [
    "college-111165",
    "7c25d5db79f36ee8ec7466dd12438ad49d24151ce7511b90261ce0c43b5a20dd",
  ],
  [
    "college-105226",
    "bc59ca85b72b686d4a8dde5d94bc8f157662b18841e381f2d01b067b08172ee9",
  ],
  [
    "college-105229",
    "10984bec336573d518ac6aff03ee40e0be044564ab80cf965d66192f3c2d42f2",
  ],
  [
    "college-105232",
    "bb3c8fb3955f6643478f45af0ebfc5e8a73b523f35f1e13e41c3c041c7833544",
  ],
  [
    "college-105231",
    "6bdbc298ee9a757cf3e578192d0e7e2718faaf048b4fe0c204f97dd688b0fcc0",
  ],
  [
    "college-110728",
    "d1f520cb8af5e61d1899b1b1771059452cb4207155ce24355b9c1fb6ea584f50",
  ],
  [
    "college-105238",
    "10c98ea10223e1ebc6c7dd12235014b1c715d7bebd3d0b81a4848f2462e5fd5e",
  ],
  [
    "college-105237",
    "1702cb52c64d6dda786b34ad0b602a0483f7ffde59542b74ab5ca9f2d360ac05",
  ],
  [
    "college-105236",
    "d984b62f6e0a5196ec954e2a06ebf609f14c5fd9428f8f7b2d0e60d60b59094f",
  ],
  [
    "college-105241",
    "280599b810d14672a7db99882902c5197ed904c4843c733fc45f56ffd8c2dc01",
  ],
  [
    "college-105242",
    "36191bc5eb0bf9df1904f8e9836494aff2f84f1e998db57a2556afef75beba7b",
  ],
  [
    "college-105240",
    "4afdd41087e0e23e88645e98c40f5905a9fddbb724e7064c711a49e751414cbc",
  ],
  [
    "college-112627",
    "5c2791f2a86d8042f3280bdbb99222a9cbb8e10fa00874009b71ee7b30368f3b",
  ],
  [
    "college-111065",
    "3174cfce01c746645120e5215812da72887f08a6d9c5f2c0900b97f8670361be",
  ],
  [
    "college-105251",
    "4607dea9b293ae510648a9c2762374a3fa73d3bf5e4f1c356ba9e04e20b6f62f",
  ],
  [
    "college-105250",
    "d64aa656343ccaadca24c18e90e4faf45d653344f962035b1d3dfe5e13820217",
  ],
  [
    "college-105252",
    "72cc1b210179cba8a098b27bf5ccdb81b9149a652ad2beb1d29511437ea40cff",
  ],
  [
    "college-110680",
    "6f3f49dc37e9d718ccd2f4b0c17053d9e20b6c860cc278f941d6ae1cb25211f3",
  ],
  [
    "college-105211",
    "bd1192261dd3105aa471d61e980169ce35d1d7598a6a43fae5b8b3fe9a827141",
  ],
  [
    "college-105261",
    "603a41f2bfe6b65a58b05a2c3f0fe5735d71d35061e298a88a4a263ef5e3e427",
  ],
  [
    "college-105266",
    "6c5ad5ccc1c11e4aaf0675d657b49524079fceebb9f3ff9da960a5046333f84a",
  ],
  [
    "college-105267",
    "bbd60b9119dff507312554817ce8248d6dd8c508bad50c72551209e884c1a291",
  ],
  [
    "college-105264",
    "6c8199cb8dca1057702d9ad519f9d7113403110d2fbbf65e287d49b075c66885",
  ],
  [
    "college-105265",
    "d54859c433e2349de1ae9b0146b2cd8fbf8be7543615b3e11b4c8ca392cce913",
  ],
  [
    "college-105271",
    "ada6e1a85d6588aa0a8dedcccd09e6c0fe4d52ded08f67e97249a35b2e5bad7a",
  ],
  [
    "college-105272",
    "507e27ddd18a25fd66ac947ba9d41d133a559e949a609531ba8543de5b56d0f1",
  ],
  [
    "college-110629",
    "064abb61d8ab0c7a6f800acac348faea60759e932c0ef25b07a322fe4ff16cb4",
  ],
  [
    "college-105275",
    "e05382889beb9f4b0bafc7a35794cef825618112c29eb5c2ea529af8d13e6179",
  ],
  [
    "college-110533",
    "e382caa80cde425cf79d2a19836c844280088777bbf1aa85c9304fd8bd94505c",
  ],
  [
    "college-110485",
    "1bf92c666620122eed076fa25518bae2f99e3e1943a2215fa4922b76524ee15f",
  ],
  [
    "college-110587",
    "79ac2ab67470c09f1e139c8ff08f790defd0a644db4fb783d9bd1d8b8f894fde",
  ],
  [
    "college-110470",
    "9b5560f7e87afe771316c74e3d7585fab80d36372dcc587753d8f225eea501f5",
  ],
]);
const regionalOrders = new Set([
  moscowRegionOrder,
  sportsOrder,
  medicalOrder,
  ...nizhnyOrders,
]);
export function isInstitutionTotal(plan: { source: { url: string } }) {
  return (
    regionalOrders.has(plan.source.url.split("#")[0]) ||
    plan.source.url === "https://mocomk.ru/abituriyentu/spetsialnosti/"
  );
}

function isMoscowRegionOrder(
  slug: string,
  year: number,
  source: z.infer<typeof collegePlanSourceSchema>,
  groups: z.infer<typeof planGroup>[],
) {
  const binding = moscowRegionRows.get(slug);
  if (
    !binding ||
    year !== 2027 ||
    getCollege(slug)?.region !== "Московская область"
  )
    return false;
  const [pages, digest] = binding;
  const sports = sportsSchools.has(slug);
  const documentUrl = sports ? sportsOrder : moscowRegionOrder;
  const hash = sports
    ? "909e4d1effffdbe80681bea76f5cadcbb470f07f1400f59f3f67c63b03868dc4"
    : moscowRegionHash;
  return (
    source.kind === "pdf" &&
    source.url === documentUrl + "#page=" + pages.split(/[–,]/)[0] &&
    source.sha256 === hash &&
    source.section.includes(`PDF, с. ${pages}.`) &&
    groups.every(
      (g) =>
        g.campus === null &&
        g.afterGrade === null &&
        g.nonBudgetPlaces === null &&
        g.tuitionRoubles === null &&
        g.enrollmentDate === null &&
        g.qualification === null &&
        g.durationMonths === null &&
        g.selection === null &&
        !g.profile &&
        !g.note,
    ) &&
    createHash("sha256")
      .update(
        JSON.stringify([
          source.section,
          groups.map((g) => [g.code, g.title, g.form, g.budgetPlaces]),
        ]),
      )
      .digest("hex") === digest
  );
}

// A historical row can omit the entry grade or form. Keep it independent
// of the current admission plan instead of attributing it by code alone.
const historicalGroup = z.strictObject({
  ...specialty,
  scores: z
    .array(
      z.strictObject({
        year,
        value: z.number().min(1).max(5).multipleOf(0.01),
      }),
    )
    .min(1),
});

function unique<T>(items: T[], key: (item: T) => string | number) {
  return new Set(items.map(key)).size === items.length;
}

const college = z
  .strictObject({
    slug: z.string().regex(/^college-\d+$/),
    plan: z.strictObject({
      year,
      source: collegePlanSourceSchema,
      additionalSources: z.array(collegePlanSourceSchema).min(1).optional(),
      note: text.optional(),
      tuitionPeriod: z.enum(["first_year", "year"]).nullable(),
      nonBudgetKind: z.enum(["contract", "nonbudget"]),
      groups: z.array(planGroup).min(1),
    }),
    history: z
      .strictObject({
        funding: z.literal("budget"),
        source: collegePlanSourceSchema,
        groups: z.array(historicalGroup).min(1),
      })
      .nullable(),
  })
  .refine(
    ({ plan }) =>
      plan.groups.some((group) => group.tuitionRoubles !== null) ===
      (plan.tuitionPeriod !== null),
    "Стоимость обучения и период оплаты должны быть указаны вместе",
  )
  .refine(({ slug, plan, history }) => {
    const entry = getCollege(slug);
    if (slug === "college-111197" && plan.year === 2027) {
      // The college splits the same 29 budget rows across five teaching sites.
      const order = plan.additionalSources?.[0];
      return (
        !history &&
        plan.source.url ===
          "https://klincollege.ru/abitur/priemnaya-komissiya/" &&
        plan.source.kind === "html" &&
        isOfficialCollegeSource(slug, plan.source.url) &&
        plan.source.sha256 ===
          "f65c3ffc8813bfa231b2da8356f9fc0b73af5045d7f94714eb89e08c5a80b553" &&
        plan.additionalSources?.length === 1 &&
        order?.kind === "pdf" &&
        order.url === moscowRegionOrder + "#page=8" &&
        order.sha256 === moscowRegionHash &&
        order.section.includes("PDF, с. 8–9, 33–34.") &&
        plan.groups.every(
          (g) =>
            g.form === "Очная" &&
            g.afterGrade === 9 &&
            g.tuitionRoubles === null &&
            g.enrollmentDate === null &&
            !g.qualification &&
            !g.profile &&
            !g.note &&
            !g.selection,
        ) &&
        createHash("sha256")
          .update(
            JSON.stringify(
              plan.groups.map((g) => [
                g.code,
                g.title,
                g.campus,
                g.durationMonths,
                g.budgetPlaces,
                g.nonBudgetPlaces,
              ]),
            ),
          )
          .digest("hex") ===
          "61bccede7567c267e17fe35bfb85c31fef809e24c2cfe099adf16565181ad126"
      );
    }
    if (plan.source.url.split("#")[0] === medicalOrder) {
      // The order covers all 18 branches together with the Moscow head site.
      const [education, identity] = plan.additionalSources ?? [];
      return (
        slug === "college-110820" &&
        plan.year === 2027 &&
        !history &&
        plan.source.kind === "pdf" &&
        plan.source.url === medicalOrder + "#page=3" &&
        plan.source.sha256 ===
          "3626ed4c3e584064b2e90aacf50ba55020a6bd6303d80013e1714f401894358f" &&
        plan.additionalSources?.length === 2 &&
        plan.additionalSources.every(
          (s) => s.kind === "html" && isOfficialCollegeSource(slug, s.url),
        ) &&
        education.url === "https://mocomk.ru/sveden/education/" &&
        education.sha256 ===
          "600f4b5a23fb6a1fe335cf21b4404107a8953bc8663428226006f273ba240a8a" &&
        identity.url === "https://mocomk.ru/sveden/common/" &&
        identity.sha256 ===
          "e68b940b36499376fdc6b7f3e26b65f927e8f4b1a586a40551b6a6ce5c145a23" &&
        plan.groups.every(
          (g) =>
            g.campus === null &&
            g.nonBudgetPlaces === null &&
            g.tuitionRoubles === null &&
            g.enrollmentDate === null &&
            g.durationMonths === null &&
            g.qualification === null &&
            g.selection === null &&
            !g.profile &&
            !g.note,
        ) &&
        createHash("sha256")
          .update(
            JSON.stringify([
              plan.source.section,
              plan.groups.map((g) => [
                g.code,
                g.title,
                g.form,
                g.afterGrade,
                g.budgetPlaces,
              ]),
            ]),
          )
          .digest("hex") ===
          "5eee8c6c926f9735d09d5576137423e4c20a1c7a11717914a91841ffde2d1eac"
      );
    }
    if (nizhnyOrders.has(plan.source.url.split("#")[0])) {
      // Bind each institution to its exact order, page, raw PDF hash and
      // validated groups. A fresh check of the same bytes can change checkedAt.
      const evidence = [plan.source, ...(plan.additionalSources ?? [])].map(
        ({ kind, url, section, sha256 }) => [kind, url, section, sha256],
      );
      return (
        !history &&
        entry?.region === "Нижегородская область" &&
        plan.year === 2027 &&
        plan.nonBudgetKind === "contract" &&
        createHash("sha256")
          .update(JSON.stringify([evidence, plan.note, plan.groups]))
          .digest("hex") === nizhnyRows.get(slug)
      );
    }
    if (regionalOrders.has(plan.source.url.split("#")[0])) {
      const extra = plan.additionalSources;
      const verifiedIdentity =
        slug === "college-666671182"
          ? extra?.length === 1 &&
            extra[0].kind === "html" &&
            extra[0].url === "https://politeh-mo.ru/sveden/common/" &&
            extra[0].sha256 ===
              "0aeb3b5123c2a083fcbcf3dee7f961cbb6ca7bb3f8dd0685d87b7cd038bddb55"
          : !extra;
      return (
        !history &&
        verifiedIdentity &&
        isMoscowRegionOrder(slug, plan.year, plan.source, plan.groups)
      );
    }
    const site = entry && safeWebsite(officialWebsite(entry));
    if (!site) return false;
    const domain = new URL(site).hostname.replace(/^www\./, "");
    const matches = (url: string) =>
      url.split("#")[0] !== murmanskOrder &&
      !regionalOrders.has(url.split("#")[0]) &&
      isOfficialCollegeSource(slug, url);
    // https://spask.ru/ru/priem/priem-god links to this specific scan.
    // Pin the reviewed document, without trusting the file host in general.
    const linkedOrder =
      slug === "college-109725" &&
      domain === "spask.ru" &&
      plan.year === 2027 &&
      plan.source.kind === "pdf" &&
      plan.source.url === "https://cloud.mail.ru/public/CbGN/3Y7KwPedh" &&
      plan.source.sha256 ===
        "f29316bd58e53b5ec8019bf0d0810be32d04298b4f9137776c664c6fb7946c92";
    return (
      (matches(plan.source.url) ||
        linkedOrder ||
        isMurmanskOrder(slug, plan.year, plan.source)) &&
      (plan.additionalSources ?? []).every((entry) => matches(entry.url)) &&
      unique([plan.source, ...(plan.additionalSources ?? [])], (entry) => {
        const url = new URL(entry.url);
        url.hash = "";
        return url.href;
      }) &&
      (!history || matches(history.source.url))
    );
  }, "Нужна ссылка на официальный сайт колледжа")
  .refine(
    ({ plan }) =>
      unique(plan.groups, ({ code, form, afterGrade, campus, profile }) =>
        JSON.stringify([
          code,
          form,
          afterGrade,
          campus,
          profile?.toLocaleLowerCase("ru"),
        ]),
      ),
    "Повтор группы приёма",
  )
  .refine(
    ({ plan }) =>
      plan.groups.every(
        ({ enrollmentDate }) =>
          !enrollmentDate || enrollmentDate.startsWith(`${plan.year}-`),
      ),
    "Дата зачисления не соответствует году приёма",
  )
  .refine(
    ({ history, plan }) =>
      !history ||
      (unique(history.groups, ({ code, afterGrade }) =>
        JSON.stringify([code, afterGrade]),
      ) &&
        history.groups.every(
          ({ scores }) =>
            unique(scores, (score) => score.year) &&
            scores.every((score) => score.year < plan.year),
        )),
    "Дубли или неверный год в истории проходных баллов",
  );

export const collegeAdmissionsSchema = z
  .strictObject({
    schemaVersion: z.literal(1),
    colleges: z.array(college),
  })
  .refine(
    ({ colleges }) =>
      unique(colleges, ({ slug, plan }) => `${slug}:${plan.year}`),
    "Повтор плана колледжа за один год",
  );

export type CollegeAdmissions = z.infer<typeof college>;

const { colleges } = collegeAdmissionsSchema.parse(
  JSON.parse(
    readFileSync(
      join(process.cwd(), "data-sources/colleges/admissions.json"),
      "utf8",
    ),
  ),
);
const bySlug = Map.groupBy(colleges, (entry) => entry.slug);
for (const plans of bySlug.values()) {
  plans.sort((a, b) => b.plan.year - a.plan.year);
}

export const collegeAdmissionYears = [
  ...new Set(colleges.map(({ plan }) => plan.year)),
].sort((a, b) => b - a);

export function getCollegeAdmissionYears(slug: string) {
  return bySlug.get(slug)?.map(({ plan }) => plan.year) ?? [];
}

export function getCollegeAdmissions(slug: string, year?: number) {
  const plans = bySlug.get(slug);
  return year === undefined
    ? plans?.[0]
    : plans?.find(({ plan }) => plan.year === year);
}

export const collegeForms = {
  full: "Очная",
  part: "Очно-заочная",
  distance: "Заочная",
} as const;
export type CollegeFilters = {
  grade?: 9 | 11;
  city?: string;
  code?: string;
  form?: keyof typeof collegeForms;
  funding?: "budget" | "paid";
};

export function collegeFilters({
  grade,
  code,
  form,
  funding,
  city,
}: Record<string, string | string[] | undefined>): CollegeFilters {
  return {
    grade:
      grade === "9" || grade === "11" ? (grade === "9" ? 9 : 11) : undefined,
    city: typeof city === "string" ? resolveCollegeCity(city) : undefined,
    code:
      typeof code === "string" && /^\d{2}\.0[12]\.\d{2}$/.test(code)
        ? code
        : undefined,
    form:
      form === "full" || form === "distance" || form === "part"
        ? form
        : undefined,
    funding: funding === "budget" || funding === "paid" ? funding : undefined,
  };
}

export function collegePlanLink(
  slug: string,
  year: number | undefined,
  filters: CollegeFilters,
) {
  const params = new URLSearchParams();
  if (year) params.set("year", String(year));
  if (filters.grade) params.set("grade", String(filters.grade));
  if (filters.code) params.set("code", filters.code);
  if (filters.form) params.set("form", filters.form);
  if (filters.funding) params.set("funding", filters.funding);
  if (filters.city) params.set("city", filters.city);
  return (
    "/colleges/" + slug + (params.size ? "?" + params + "#admissions" : "")
  );
}

export function matchesCollegeGroup(
  group: CollegeAdmissions["plan"]["groups"][number],
  filters: CollegeFilters,
) {
  return (
    (!filters.grade || filters.grade === group.afterGrade) &&
    (!filters.code || filters.code === group.code) &&
    (!filters.form || collegeForms[filters.form] === group.form) &&
    (!filters.funding ||
      (filters.funding === "paid"
        ? (group.nonBudgetPlaces ?? 0) > 0
        : (group.budgetPlaces ?? 0) > 0))
  );
}

function matchesPlanGroup(
  entry: CollegeAdmissions,
  group: CollegeAdmissions["plan"]["groups"][number],
  filters: CollegeFilters,
) {
  if (!matchesCollegeGroup(group, filters)) return false;
  if (!filters.city) return true;
  const college = getCollege(entry.slug);
  return (
    !!college &&
    sameCollegeCity(
      collegePlanGroupCity(college, entry.plan, group.campus),
      filters.city,
    )
  );
}

export function hasCollegeIntake(
  slug: string,
  year: number | undefined,
  filters: CollegeFilters,
) {
  return (
    bySlug
      .get(slug)
      ?.some(
        (entry) =>
          (year === undefined || entry.plan.year === year) &&
          entry.plan.groups.some((group) =>
            matchesPlanGroup(entry, group, filters),
          ),
      ) ?? false
  );
}

export function filteredCollegeAdmissions(
  entry: CollegeAdmissions,
  filters: CollegeFilters,
) {
  const groups = entry.plan.groups.filter((group) =>
    matchesPlanGroup(entry, group, filters),
  );
  if (!groups.length) return undefined;
  // Historical scores here describe budget intake and carry no study form.
  const history =
    filters.city || filters.form || filters.funding === "paid"
      ? null
      : entry.history;
  const previous = history?.groups.filter(
    (g) =>
      (!filters.grade || g.afterGrade === filters.grade) &&
      (!filters.code || g.code === filters.code),
  );
  return {
    ...entry,
    plan: { ...entry.plan, groups },
    history:
      history && previous?.length ? { ...history, groups: previous } : null,
  };
}

export function collegePlansForYear(year: number) {
  return colleges.flatMap(({ slug, plan }) => {
    if (plan.year !== year) return [];
    const college = getCollege(slug);
    if (!college) return [];
    return [{ college, plan }];
  });
}

// A single plan may cover several towns. A shared seat count cannot be
// assigned to either town, even when one is the college's legal address.
export function collegeGroupCity(
  college: { slug: string; city: string | null },
  campus: string | null,
): string | null {
  if (!campus) return college.city;
  if (college.slug === "college-104887") {
    const locality = campus.match(
      /^СП [1-5] (?:г\. |Пушкинский район, рп )(Королев|Ивантеевка|Пушкино|Правдинский),/u,
    );
    return locality?.[1] ?? null;
  }
  if (college.slug === "college-111121") {
    if (campus.startsWith('ГСП "Долгое Ледово"')) return "Долгое Ледово";
    const locality = campus.match(
      /(?:п\.|г\.о\.) (Фряново|Фрязино|Лосино-Петровский),/u,
    );
    if (locality) return locality[1];
    if (/^СП № [3-6] .*г\.о\. Щелково,/u.test(campus)) return "Щёлково";
    return null;
  }
  if (college.slug === "college-101402" && campus.includes(",")) return null;
  if (college.slug === "college-104957" && campus.includes("корпус (ул."))
    return college.city;
  if (college.slug === "college-104958" && campus.includes(", Воскресенск,"))
    return "Воскресенск";
  if (college.slug === "college-104897" && campus.includes("г.Егорьевск,"))
    return "Егорьевск";
  const town = campus.replace(/^г\.\s*/u, "").split(",")[0];
  return /^[А-ЯЁ][а-яё]+(?:[- ][А-ЯЁ][а-яё]+)*$/u.test(town) ? town : null;
}

// The regional order names these branches on pages 6, 10, 17 and 21.
// The registry supplies their localities only after checking the parent.
const nizhnyBranches = new Map([
  ["Краснобаковский филиал", "college-14013812"],
  ["Гагинский филиал", "college-14013813"],
  ["Вадский филиал", "college-14013815"],
  ["Тонкинский филиал", "college-14013913"],
  ["Шарангский филиал", "college-14013914"],
]);

export function collegePlanGroupCity(
  college: { slug: string; city: string | null },
  plan: CollegeAdmissions["plan"],
  campus: string | null,
): string | null {
  if (!isInstitutionTotal(plan)) return collegeGroupCity(college, campus);
  if (
    !campus ||
    plan.year !== 2027 ||
    plan.source.url.split("#")[0] !== nizhnyEducationOrder
  )
    return null;
  const slug = nizhnyBranches.get(campus);
  const branch = branchesByHead.get(college.slug)?.find((b) => b.slug === slug);
  return branch?.name.startsWith(campus + " ") ? branch.city : null;
}

export function collegeTeachingCities(region: string) {
  return [
    ...new Set(
      colleges
        .flatMap(({ slug, plan }) => {
          const college = getCollege(slug);
          return college && (!region || college.region === region)
            ? plan.groups.map((group) =>
                collegePlanGroupCity(college, plan, group.campus),
              )
            : [];
        })
        .filter((city): city is string => !!city),
    ),
  ];
}
export const collegePlanCities = collegeTeachingCities("");
function collegeCityKey(value: string) {
  // Accept both the registry spelling and the name without its settlement type.
  return value
    .replace(/^д\. Долгое Ледово$/u, "Долгое Ледово")
    .replace(/^пгт\. (Красные Баки|Тонкино|Шаранга)$/u, "$1")
    .replace(/^с\. (Гагино|Вад)$/u, "$1")
    .replaceAll("ё", "е");
}

export function sameCollegeCity(value: string | null, expected: string) {
  return !!value && collegeCityKey(value) === collegeCityKey(expected);
}

const canonicalCities = new Map<string, string>();
for (const name of [
  ...collegeEntries.map((entry) => entry.city),
  ...collegePlanCities,
]) {
  if (name) canonicalCities.set(collegeCityKey(name), name);
}

export function resolveCollegeCity(value: string) {
  return canonicalCities.get(collegeCityKey(value));
}

// Only report totals for groups with an explicit seat count in the source.
export function budgetTotal(groups: CollegeAdmissions["plan"]["groups"]) {
  let total = 0;
  for (const { budgetPlaces } of groups) {
    if (budgetPlaces === null) return null;
    total += budgetPlaces;
  }
  return groups.length ? total : null;
}
