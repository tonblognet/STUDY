import { describe, expect, it } from "vitest";
import { questionSchema } from "./contract";
import { parseIntent, type Index } from "./intent";

const index: Index = {
  rows: [],
  cities: [["Санкт-Петербург", 1]],
  regions: [],
  universities: new Map([
    ["mipt", { name: "МФТИ", shortName: "МФТИ", city: "Долгопрудный" }],
  ]),
};
const intent = (question: string, previous: string[] = []) =>
  parseIntent(questionSchema.parse({ question, previous }), index);

describe("Переход между СПО и высшим образованием", () => {
  const first = "Колледжи 2027 в СПб после 9 класса";
  it.each([
    "Сколько стоит 01.03.02 в МФТИ в 2027 году?",
    "40.05.03 в 2027 на платное, сдаю русский 73, обществознание 75, историю 55",
    "Бакалавриат в МФТИ",
    "Магистратура",
  ])("начинает отдельный поиск для запроса «%s»", (question) => {
    expect(intent(question, [first, "Только бюджет"])).toEqual(
      intent(question),
    );
  });
  it("убирает прежний вуз, баллы и предметы при переходе к коду СПО", () => {
    const query = "А 09.02.07 в 2026 году?";
    expect(intent(query, ["01.03.02 в МФТИ на бюджет, математика 80"])).toEqual(
      intent(query),
    );
  });
  it("сохраняет класс, город и код при уточнении года", () => {
    expect(
      intent("А в 2026 году?", [first, "А 08.02.01 платно?"]),
    ).toMatchObject({
      city: "Санкт-Петербург",
      code: "08.02.01",
      grade: 9,
      year: 2026,
      funding: "paid",
      level: "college",
    });
  });
  it.each([
    ["Колледжи 2026 в Камышлове", "Камышлов"],
    ["Колледжи в Бутурлиновке", "Бутурлиновка"],
    ["СПО 2026 в Кандалакше", "Кандалакша"],
    ["СПО 2026 в Озёрске", "Озерск"],
    ["СПО 2026 в Щелкове", "Щёлково"],
    ["СПО 2026 в Селижарове", "Селижарово"],
  ])("учитывает географию СПО для «%s»", (question, city) => {
    expect(intent(question).city).toBe(city);
  });
  it("распознаёт уточнение города и области, отсутствующих в индексе вузов", () => {
    expect(intent("А в Камышлове?", [first]).city).toBe("Камышлов");
    expect(intent("А в Мурманской области?", [first])).toMatchObject({
      region: "Мурманская область",
      city: "",
    });
    expect(intent("Вузы в Камышлове").city).toBe("");
  });
});
