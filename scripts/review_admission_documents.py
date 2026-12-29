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


def sections(src, raw):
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
                for index, sheet in enumerate(book, 1):
                    if sheet.sheet_state != "visible":
                        continue
                    if (sheet.max_column or 0) > MAX_FIELDS or (sheet.max_row or 0) > MAX_ROWS:
                        raise ValueError("Sheet exceeds size limit")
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
    total = 0
    for section, rows, scanned in sections(src, raw):
        if src.get("sections") and section not in src["sections"]:
            continue
        header = None
        found = False
        if scanned:
            issues.append([section, "check_ocr" if src.get("ocr") else "needs_ocr"])
        for number, values in enumerate(rows, 1):
            total += 1
            if total > MAX_ROWS or len(values) > MAX_FIELDS:
                raise ValueError("Document exceeds review limits")
            fields = list(map(clean, values))
            locator = f"{section}, row {number}"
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
            locations.append({"locator": locator, "codes": codes, "years": years, "ocr": scanned})
            if not selected or not header or scanned:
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
            for metric in sorted(METRICS.intersection(selected)):
                value = data[metric].replace(" ", "")
                if not re.fullmatch(r"[0-9]{1,8}", value) or (
                        metric.endswith("Passing") and not 1 <= int(value) <= 1010):
                    issues.append([locator, "unresolved_" + metric])
                    continue
                # Never store free-form cell contents (potential personal data).
                identity = [data["group"], data.get("campus"), data.get("grade")]
                candidates.append({"locator": locator, "code": code[0], "form": form,
                                   "groupSha256": digest(json.dumps(identity).encode()),
                                   "metric": metric, "value": int(value)})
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
