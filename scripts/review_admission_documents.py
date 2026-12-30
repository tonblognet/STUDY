"""Offline admission evidence review. No network, publication or raw document output."""

import argparse
import asyncio
from collections import defaultdict
from datetime import datetime
import hashlib
from io import BytesIO
import json
from pathlib import Path
import re
from urllib.parse import urlparse
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
CODE = re.compile(r"(?<![\d.])\d{2}\.\d{2}\.\d{2}(?!\d)")
YEAR = re.compile(r"(?<!\d)(20\d{2})(?:\s*[/–-]\s*(?:20)?\d\d)?(?!\d)")
FORMS = {"очная", "очно-заочная", "заочная"}
MAX_BYTES = 64 * 1024 * 1024
MAX_ROWS = 30000
MAX_FIELDS = 128
METRICS = {"budgetPlaces", "paidPlaces", "annualTuition", "budgetPassing", "paidPassing"}


def clean(value):
    return " ".join(str(value if value is not None else "").split()).lower().replace("ё", "е")


def digest(raw):
    return hashlib.sha256(raw).hexdigest()


def html_rows(table, hidden_class=None):
    # A vertically merged code describes several forms. A merged number
    # cannot be apportioned between them: leave it unresolved on every row.
    spans = {}
    for number, row in enumerate(table.xpath("./tr|./thead/tr|./tbody/tr|./tfoot/tr"), 1):
        cells = {}
        for col, (until, value) in list(spans.items()):
            if until >= number:
                cells[col] = value
            else:
                del spans[col]
        col = 0
        for cell in row.xpath("./td|./th"):
            if (cell.get("hidden") is not None or hidden_class in cell.get("class", "").split()
                    or re.search(r"display\s*:\s*none\b", cell.get("style", ""), re.I)):
                continue
            while col in cells:
                col += 1
            width = int(cell.get("colspan", 1))
            height = int(cell.get("rowspan", 1))
            if not (1 <= width <= MAX_FIELDS - col and 1 <= height <= MAX_ROWS):
                raise ValueError("Invalid merged cells")
            value = clean(" ".join(cell.itertext()))
            if (width > 1 or height > 1) and re.fullmatch(r"[\d ,.*]+", value) and not CODE.search(value):
                value = ""
            for i in range(col, col + width):
                if i in cells:
                    raise ValueError("Overlapping merged cells")
                cells[i] = value
                if height > 1:
                    spans[i] = (number + height - 1, value)
            col += width
        yield [cells.get(i, "") for i in range(max(cells, default=-1) + 1)]


async def windows_ocr(page):
    from winrt.windows.globalization import Language
    from winrt.windows.graphics.imaging import BitmapPixelFormat, SoftwareBitmap
    from winrt.windows.media.ocr import OcrEngine

    engine = OcrEngine.try_create_from_language(Language("ru"))
    if not engine:
        raise ValueError("Russian OCR is not installed")
    scale = min(2, 3000 / max(page.get_size()))
    raster = page.render(scale=scale, grayscale=True)
    try:
        if raster.stride != raster.width or raster.mode != "L":
            raise ValueError("Unsupported OCR pixel format")
        bitmap = SoftwareBitmap.create_copy_from_buffer(
            bytes(raster.buffer), BitmapPixelFormat.GRAY8, raster.width, raster.height)
    finally:
        raster.close()
    try:
        result = await engine.recognize_async(bitmap)
        return "\n".join(line.text for line in result.lines)
    finally:
        bitmap.close()


def plan_rows(sheet, plan, raw, year, issues):
    """Match two named header levels. Only actual Excel merges establish a common parent."""
    from openpyxl.utils import get_column_letter, range_boundaries
    from xml.etree import ElementTree

    top, bottom = plan["headerRows"]
    grades = plan["budgetPlaces"]
    if (not all(type(n) is int for n in (top, bottom)) or not 1 <= top < bottom <= 100 or
            not grades or set(grades) - {"9", "11"} or
            len(set(map(clean, grades.values()))) != len(grades)):
        raise ValueError("Invalid plan header or grades")
    title = sheet.title
    header = list(sheet.iter_rows(min_row=1, max_row=bottom, values_only=True))
    if len(header) < bottom:
        issues.append([title, "missing_header"])
        return
    upper, lower = [list(map(clean, header[n - 1])) for n in (top, bottom)]
    heading = clean(plan["heading"])
    if (YEAR.findall(heading) != [str(year)] or
            not re.search(r"кцп|контрольные цифры|план приема", heading) or
            any(re.search(r"заявлен|зачислен|итог", clean(h)) for h in [heading, *grades.values()])):
        issues.append([title, "ambiguous_plan"])
        return
    def unique(fields, key):
        return fields.index(key) if key and fields.count(key) == 1 else None
    group = unique(upper, clean(plan["group"]))
    form = unique(upper, clean(plan["form"]))
    parent = unique(upper, heading)
    columns = {grade: unique(lower, clean(label)) for grade, label in grades.items()}
    if None in [group, form, parent, *columns.values()] or group == form:
        issues.append([title, "missing_header"])
        return
    # Read-only worksheets don't expose merge ranges. Inspect their XML without
    # expanding the worksheet or evaluating cached formulas and external links.
    spans = []
    with ZipFile(BytesIO(raw)) as archive, archive.open(sheet._worksheet_path) as xml:
        for _, element in ElementTree.iterparse(xml):
            if element.tag.endswith("}mergeCell"):
                spans.append(range_boundaries(element.attrib["ref"]))
                if len(spans) > MAX_ROWS:
                    raise ValueError("Too many merged ranges")
            element.clear()
    right = next((x2 for x1, y1, x2, y2 in spans
                  if x1 == parent + 1 and y1 == top and y2 < bottom), parent + 1)
    for grade, col in columns.items():
        if (not parent <= col < right or col in (group, form) or
                not re.search(rf"(?<!\d){grade}\s*класс", lower[col]) or "бюджет" not in lower[col] or
                "внебюджет" in lower[col]):
            issues.append([title, "ambiguous_grade"])
            return
    # Reject every part of a merged seat count, including its top-left cell.
    merged = set()
    for x1, y1, x2, y2 in sorted(spans, key=lambda span: span[1]):
        if y2 > MAX_ROWS or x2 > MAX_FIELDS:
            raise ValueError("Merged range exceeds limits")
        for col in columns.values():
            if x1 <= col + 1 <= x2 and y2 >= bottom:
                if y1 <= bottom:
                    issues.append([title, "ambiguous_header"])
                    return
                for row in range(y1, y2 + 1):
                    if (row, col) in merged:
                        raise ValueError("Overlapping merged ranges")
                    merged.add((row, col))
    for number, row in enumerate(sheet.iter_rows(min_row=bottom + 1, values_only=True), bottom + 1):
        if number > MAX_ROWS or len(row) > MAX_FIELDS:
            raise ValueError("Sheet exceeds size limit")
        if not CODE.search(clean(row[group])):
            continue
        for grade, col in sorted(columns.items(), key=lambda item: int(item[0])):
            count = None if (number, col) in merged else row[col]
            yield (f"{title}, row {number}", f"{get_column_letter(col + 1)}{number}",
                   [row[group], row[form], grade, count])


def sections(src, raw, report):
    kind = src["format"]
    if kind == "html":
        from lxml import html
        doc = html.fromstring(raw.decode(src.get("encoding", "utf-8")))
        for index, table in enumerate(doc.xpath("//table[not(.//table)]"), 1):
            yield f"table {index}", html_rows(table, src.get("hiddenCellClass")), False
    elif kind in {"docx", "xlsx"}:
        with ZipFile(BytesIO(raw)) as archive:
            if len(archive.infolist()) > 3000 or sum(f.file_size for f in archive.infolist()) > 64 * 1024 * 1024:
                raise ValueError("Office file exceeds size limit")
        if kind == "docx":
            from docx import Document
            doc = Document(BytesIO(raw))
            yield "paragraph", ([p.text] for p in doc.paragraphs), False
            for index, table in enumerate(doc.tables, 1):
                # DOCX repeats merged values. Emit only independent cells.
                seen = set()
                def rows(table=table, seen=seen):
                    for row in table.rows:
                        values = []
                        for cell in row.cells:
                            node = cell._tc
                            merged = node.grid_span > 1 or node.vMerge is not None or node in seen
                            seen.add(node)
                            values.append("" if merged and not CODE.search(cell.text) else cell.text)
                        yield values
                yield f"table {index}", rows(), False
        else:
            from openpyxl import load_workbook
            book = load_workbook(BytesIO(raw), read_only=True, data_only=False, keep_links=False)
            try:
                plan = src.get("xlsxPlan")
                if plan:
                    references = plan.get("referenceSheets", [])
                    if (plan["sheet"] in references or not set(references) <= set(book.sheetnames)
                            or plan["sheet"] not in book.sheetnames or book[plan["sheet"]].sheet_state != "visible"):
                        raise ValueError("Invalid plan sheet selection")
                    report["referenceSheets"] = references
                for index, sheet in enumerate(book, 1):
                    if sheet.sheet_state != "visible":
                        continue
                    if plan and sheet.title != plan["sheet"]:
                        if sheet.title not in references:
                            report["issues"].append([f"sheet {index}", "unreviewed_sheet"])
                        continue
                    if (sheet.max_column or 0) > MAX_FIELDS or (sheet.max_row or 0) > MAX_ROWS:
                        raise ValueError("Sheet exceeds size limit")
                    if plan:
                        yield sheet.title, plan_rows(sheet, plan, raw, src["year"], report["issues"]), False
                    else:
                        yield f"sheet {index}", sheet.values, False
            finally:
                book.close()
    elif kind == "pdf":
        import pypdfium2 as pdf
        document = pdf.PdfDocument(raw)
        try:
            pages = src.get("pages", list(range(1, len(document) + 1)))
            if len(pages) > 500:
                raise ValueError("Select up to 500 pages")
            for number in dict.fromkeys(pages):
                if not 1 <= number <= len(document):
                    raise ValueError("Page outside document")
                page = document[number - 1]
                try:
                    text = page.get_textpage().get_text_bounded()
                    scanned = not clean(text) or src.get("forceOcr", False)
                    if scanned and src.get("ocr", False):
                        text = asyncio.run(windows_ocr(page))
                    yield f"page {number}", ([line] for line in text.splitlines()), scanned
                finally:
                    page.close()
        finally:
            document.close()
    else:
        raise ValueError("Unknown format")


def extract(src, raw):
    """Only explicit, uniquely named columns qualify. All rows await review."""
    year = src["year"]
    url = urlparse(src["url"])
    if (url.scheme not in {"https", "http"} or not url.hostname or url.username or url.password or
            url.hostname != src["officialHost"] or url.query or url.fragment or
            not re.fullmatch(r"[a-z0-9-]+", src["slug"]) or type(year) is not int or
            not 2000 <= year <= 2100 or not datetime.fromisoformat(src["checkedAt"]).tzinfo):
        raise ValueError("Invalid source identity, year or timestamp")
    if len(raw) > MAX_BYTES or not raw:
        raise ValueError("Invalid document size")
    sha = digest(raw)
    expected = src.get("sha256")
    if expected and sha != expected:
        raise ValueError("Source checksum differs from the supplied capture")
    report = {key: src[key] for key in ("slug", "year", "format", "url", "checkedAt")}
    report.update(sha256=sha, sha256Basis="response-body", status="pending_review")
    candidates, locations, issues = [], [], []
    selected = src.get("columns", {})
    if selected and (not {"form", "code", "group"} <= selected.keys() or
                     selected.keys() - METRICS - {"code", "group", "form", "year", "campus", "grade"} or
                     not METRICS.intersection(selected) or len(set(map(clean, selected.values()))) != len(selected)):
        raise ValueError("Invalid or ambiguous column mapping")
    plan = src.get("xlsxPlan")
    if plan and (src["format"] != "xlsx" or selected or src.get("sections")):
        raise ValueError("Use xlsxPlan only with a dedicated workbook selection")
    report["issues"] = issues
    total = 0
    for section, rows, scanned in sections(src, raw, report):
        if src.get("sections") and section not in src["sections"]:
            continue
        header = None
        found = False
        has_text = False
        if scanned:
            issues.append([section, "check_ocr" if src.get("ocr") else "needs_ocr"])
        for number, values in enumerate(rows, 1):
            total += 1
            if total > MAX_ROWS or len(values) > MAX_FIELDS:
                raise ValueError("Document exceeds review limits")
            locator = f"{section}, row {number}"
            if plan:
                locator, cell, values = values
                header = {"code": 0, "group": 0, "form": 1, "grade": 2, "budgetPlaces": 3}
            fields = list(map(clean, values))
            has_text |= any(fields)
            if selected and all(clean(v) in fields for v in selected.values()):
                header = None
                if any(fields.count(clean(v)) != 1 for v in selected.values()):
                    issues.append([locator, "ambiguous_header"])
                else:
                    header = {k: fields.index(clean(v)) for k, v in selected.items()}
                    found = True
                continue
            text = " ".join(fields)
            codes = sorted(set(CODE.findall(text)))
            if not codes:
                continue
            years = sorted(set(int(y) for y in YEAR.findall(text)))
            if not plan or not locations or locations[-1]["locator"] != locator:
                locations.append({"locator": locator, "codes": codes, "years": years, "ocr": scanned})
            if plan:
                locator += f", {cell}"
            if not header or scanned:
                continue
            if max(header.values()) >= len(fields):
                issues.append([locator, "short_row"])
                continue
            data = {k: fields[i] for k, i in header.items()}
            code = CODE.findall(data["code"])
            form = data["form"].removesuffix(" форма обучения")
            if len(code) != 1 or len(codes) != 1 or form not in FORMS or not data["group"]:
                issues.append([locator, "ambiguous_group"])
                continue
            if ("year" in data and YEAR.findall(data["year"]) != [str(year)]) or (
                    "year" not in data and years and years != [year]):
                issues.append([locator, "different_year"])
                continue
            if "grade" in data and data["grade"] not in ("9", "11"):
                issues.append([locator, "ambiguous_grade"])
                continue
            for metric in sorted(METRICS.intersection(header)):
                value = data[metric].replace(" ", "")
                if not re.fullmatch(r"[0-9]{1,8}", value) or (
                        metric.endswith("Passing") and not 1 <= int(value) <= 1010):
                    issues.append([locator, "unresolved_" + metric])
                    continue
                # Never store free-form cell contents (potential personal data).
                identity = [data["group"], data.get("campus"), data.get("grade")]
                candidates.append({"locator": locator, "code": code[0], "form": form,
                                   **({"grade": int(data["grade"])} if "grade" in data else {}),
                                   "groupSha256": digest(json.dumps(identity).encode()),
                                   "metric": metric, "value": int(value)})
        if scanned and src.get("ocr") and not has_text:
            issues.append([section, "empty_ocr"])
        if selected and not found and section.startswith(("sheet ", "table ")):
            issues.append([section, "missing_header"])
    if not locations:
        issues.append(["document", "no_direction_codes"])
    report.update(candidates=candidates, locations=locations, issues=issues)
    return report


def review(sources, previous=()):
    reports = {}
    values = defaultdict(list)
    prior = {(r["slug"], r["year"], r["url"]): r["sha256"] for r in previous}
    for report in sources:
        key = (report["slug"], report["year"], report["url"])
        if key in reports and reports[key]["sha256"] != report["sha256"]:
            raise ValueError("Multiple versions of source: use --previous")
        if key in reports:
            if any(report[k] != reports[key][k] for k in ("format", "candidates", "locations")):
                raise ValueError("Combine selections of the same source in one manifest entry")
            continue
        report = {**report, "issues": list(report["issues"]),
                  "candidates": [dict(row) for row in report["candidates"]]}
        reports[key] = report
        if key in prior and prior[key] != report["sha256"]:
            report["issues"].append(["document", "source_changed"])
        for row in report["candidates"]:
            identity = (*key[:2], row["code"], row["form"], row["groupSha256"], row["metric"])
            values[identity].append(row)
    for group in values.values():
        conflict = len({r["value"] for r in group}) > 1
        for row in group:
            row["status"] = "conflicting_sources" if conflict else "pending_review"
    return {"sources": list(reports.values()),
            "missingSources": [list(k) for k in sorted(prior.keys() - reports.keys())]}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("manifest", type=Path)
    parser.add_argument("--previous", type=Path)
    args = parser.parse_args()
    def load(src):
        path = (args.manifest.parent / src["file"]).resolve()
        if not path.is_relative_to((ROOT / "tmp").resolve()) or path.stat().st_size > MAX_BYTES:
            raise ValueError("Only bounded captures under tmp are accepted")
        return extract(src, path.read_bytes())
    previous = json.loads(args.previous.read_text("utf-8-sig"))["sources"] if args.previous else []
    sources = json.loads(args.manifest.read_text("utf-8-sig"))
    print(json.dumps(review(map(load, sources), previous), ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
