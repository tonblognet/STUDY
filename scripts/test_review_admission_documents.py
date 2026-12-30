"""Synthetic fixtures. No network, candidate data or published scores."""

from io import BytesIO
from unittest import TestCase
from unittest.mock import patch
from openpyxl import Workbook
from docx import Document
from review_admission_documents import extract, review, digest


def source(**overrides):
    data = dict(format="html", slug="test", url="https://test.example/plan",
                officialHost="test.example", year=2027, checkedAt="2026-12-29T04:05:00Z",
                columns={"code": "Код", "group": "Группа", "form": "Форма",
                         "paidPlaces": "Платно", "year": "Год"})
    return {**data, **overrides}


HEADER = ["Код", "Группа", "Форма", "Платно", "Год"]
ROW = ["09.03.01", "Тест", "Очная", "50", "2027/28"]


def html(*rows):
    return ("<table>" + "".join("<tr>" + "".join(f"<td>{value}</td>" for value in row)
                                + "</tr>" for row in rows) + "</table>").encode()


class DocumentTest(TestCase):
    def split_plan(self, reverse=False, year=2027, merged=False):
        book = Workbook()
        sheet = book.active
        sheet.title = "Форма"
        sheet.append(["Специальность", "Форма", f"КЦП на {year} год", None, "Заявления"])
        sheet.merge_cells("C1:D1")
        labels = ["Бюджет 9 класс", "Бюджет 11 класс"]
        counts = [35, 15]
        if reverse:
            labels.reverse()
            counts.reverse()
        sheet.append([None, None, *labels, "Подано на бюджет"])
        sheet.append(["31.02.01 Лечебное дело", "Очная", *counts, 234])
        sheet.append(["31.02.01 Лечебное дело", "Заочная", "=5+1", 0, 58])
        if merged:
            sheet.merge_cells("C3:C4")
        book.create_sheet("Данные").append(["31.02.01 Тест", "Очная", 999, 999])
        stream = BytesIO()
        book.save(stream)
        config = source(format="xlsx", columns={}, xlsxPlan={
            "sheet": "Форма", "referenceSheets": ["Данные"], "headerRows": [1, 2],
            "group": "Специальность", "form": "Форма", "heading": "КЦП на 2027 год",
            "budgetPlaces": {"9": "Бюджет 9 класс", "11": "Бюджет 11 класс"},
        })
        return config, stream.getvalue()

    def test_split_plan_tracks_grade_and_form_and_excludes_reference_rows(self):
        for reverse in (False, True):
            report = extract(*self.split_plan(reverse))
            self.assertEqual(len(report["locations"]), 2)
            self.assertEqual(report["referenceSheets"], ["Данные"])
            self.assertEqual([(r["grade"], r["form"], r["value"]) for r in report["candidates"]],
                             [(9, "очная", 35), (11, "очная", 15),
                              (9 if reverse else 11, "заочная", 0)])
            self.assertTrue(all(r["locator"].startswith("Форма, row ") for r in report["candidates"]))
            self.assertEqual(len(review([report, report])["sources"]), 1)

    def test_plan_rejects_mismatched_year_merged_seats_and_application_counts(self):
        self.assertFalse(extract(*self.split_plan(year=2026))["candidates"])
        self.assertEqual([r["value"] for r in extract(*self.split_plan(merged=True))["candidates"]], [15, 0])
        src, raw = self.split_plan()
        src["xlsxPlan"]["budgetPlaces"]["9"] = "Подано на бюджет"
        self.assertFalse(extract(src, raw)["candidates"])

    def test_scanned_rows_never_produce_automatic_values(self):
        with patch("review_admission_documents.sections", return_value=[
            ("page 5", [HEADER, ROW], True), ("page 6", [], True)
        ]):
            report = extract(source(format="pdf", ocr=True), b"fixture")
        self.assertFalse(report["candidates"])
        self.assertTrue(report["locations"][0]["ocr"])
        self.assertIn(["page 6", "empty_ocr"], report["issues"])

    def test_exact_column_mapping_survives_reordering(self):
        raw = html(HEADER, ROW, [*ROW[:2], "Заочная", "0", "2027"],
                   [*ROW[:3], "40", "2026/27"], [*ROW[:3], "-", "2027"])
        report = extract(source(), raw)
        self.assertEqual([r["value"] for r in report["candidates"]], [50, 0])
        self.assertEqual(report["sha256"], digest(raw))
        self.assertEqual(report["issues"], [["table 1, row 4", "different_year"],
                                           ["table 1, row 5", "unresolved_paidPlaces"]])
        reordered = extract(source(), html(HEADER[::-1], ROW[::-1]))
        self.assertEqual(reordered["candidates"][0], report["candidates"][0])
        self.assertFalse(extract(source(), html(HEADER + ["Платно"], ROW + ["12"]))["candidates"])

    def test_conflicts_and_missing_sources_do_not_publish(self):
        a = extract(source(), html(HEADER, ROW))
        b = extract(source(url="https://test.example/other"), html(HEADER, [*ROW[:3], "49", "2027"]))
        result = review([a, b, a])
        self.assertEqual(result, review([a, b]))
        self.assertEqual(len(result["sources"]), 2)
        for doc in result["sources"]:
            self.assertEqual(doc["candidates"][0]["status"], "conflicting_sources")
        updated = extract(source(), html(HEADER, [*ROW[:3], "51", "2027"]))
        diff = review([updated, updated], result["sources"])
        self.assertEqual(diff["missingSources"], [["test", 2027, b["url"]]])
        self.assertEqual(diff["sources"][0]["issues"], [["document", "source_changed"]])
        self.assertEqual(diff["sources"][0]["candidates"][0]["status"], "pending_review")
        with self.assertRaises(ValueError):
            review([a, updated])

    def test_merged_numbers_never_split_between_programs(self):
        raw = html(HEADER).decode().replace("</table>", """
          <tr><td rowspan="2">09.03.01</td><td rowspan="2">Тест</td>
          <td>Очная</td><td rowspan="2">40</td><td>2027</td></tr>
          <tr><td class="hide">09.03.01</td><td>Заочная</td><td>2027</td></tr></table>""").encode()
        result = extract(source(hiddenCellClass="hide"), raw)
        self.assertEqual(len(result["locations"]), 2)
        self.assertEqual(result["candidates"], [])
        self.assertEqual(len(result["issues"]), 2)

    def test_office_tables_and_formulas(self):
        book, doc = Workbook(), Document()
        table = doc.add_table(rows=0, cols=5)
        for values in (HEADER, ROW, [*ROW[:3], "=25+25", "2027"]):
            book.active.append(values)
            for cell, value in zip(table.add_row().cells, values):
                cell.text = value
        for kind, file in (("xlsx", book), ("docx", doc)):
            with self.subTest(kind=kind):
                buf = BytesIO()
                file.save(buf)
                result = extract(source(format=kind), buf.getvalue())
                self.assertEqual([r["value"] for r in result["candidates"]], [50])
                self.assertEqual(result["issues"][0][1], "unresolved_paidPlaces")

    def test_provenance(self):
        for config in (source(officialHost="other.example"), source(year=1234),
                       source(checkedAt="2026-12-29"), source(sha256="0" * 64),
                       source(url="https://test.example/plan?private=1")):
            with self.assertRaises(ValueError):
                extract(config, html(HEADER, ROW))

    def test_same_document_with_different_selections_is_not_silently_discarded(self):
        raw = html(HEADER, ROW) + html(HEADER, [*ROW[:2], "Заочная", "49", "2027"])
        with self.assertRaises(ValueError):
            review(extract(source(sections=[section]), raw) for section in ["table 1", "table 2"])
        result = review([extract(source(sections=["table 1", "table 2"]), raw)])
        self.assertEqual(len(result["sources"][0]["candidates"]), 2)
