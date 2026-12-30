"""Offline tests for college navigation and its evidence cache."""

import hashlib
import json
from pathlib import Path
import tempfile
import unittest

from collect_college_sections import discover, official_link, reader, section


class CollegeSectionsTest(unittest.TestCase):
    def test_blocks_reviewed_domains_before_cache_or_network(self):
        for slug, url in (("college-101039", "https://zapkollege.ru"),
                          ("college-14014270", "https://www.taktomsk.ru/875")):
            with self.assertRaisesRegex(ValueError, "withdrawn"):
                discover({"slug": slug, "website": url}, None)

    def test_selects_navigation_labels_without_vacancies(self):
        self.assertEqual(section("  Основные   сведения "), "common")
        self.assertEqual(section("Количество мест для приёма"), "plan")
        self.assertEqual(section("КЦП"), "plan")
        self.assertEqual(section("Приёмная комиссия 2027/2028"), "admission")
        self.assertEqual(section("Условия приёма в 2027 году"), "admission")
        self.assertEqual(section("Поступающему"), "admission")
        self.assertEqual(section("Контакты"), "contacts")
        self.assertIsNone(section("Количество мест в общежитии"))
        self.assertIsNone(section("Количество вакантных мест"))
        self.assertIsNone(section("Список зачисленных в 2026 году"))
        self.assertIsNone(section("Количество заявлений на бюджетные места"))
        self.assertIsNone(section("Выполнение плана приёма"))
        self.assertIsNone(section("Выполнение КЦП на 2026 год"))
        self.assertIsNone(section("План приема и количество поданных заявлений"))
        self.assertIsNone(section("Итоги зачисления на места КЦП"))
        self.assertIsNone(section("Предложения к КЦП на 2027 год"))

    def test_handles_an_index_file_as_a_portal_entry_point(self):
        site = "https://school.example.org/college/index.html"
        self.assertEqual(official_link(site, "education", site), "https://school.example.org/college/education")
        self.assertIsNone(official_link(site, "/other/index.html", site))
        with tempfile.TemporaryDirectory() as folder:
            cache = reader.Fetcher(Path(folder), offline=True)
            slug = "college-123"
            body, meta, _ = cache.paths(slug, site)
            body.parent.mkdir()
            body.write_bytes(b"<p>Home</p>")
            meta.write_text(json.dumps({
                "url": site, "checkedAt": "2026-12-30T00:00:00Z", "bytes": body.stat().st_size,
                "bodyPath": body.name, "encoding": "utf8",
                "sourceSha256": hashlib.sha256(body.read_bytes()).hexdigest(),
            }), encoding="utf8")
            pages = discover({"slug": slug, "website": site}, cache)["pages"]
            self.assertEqual([page["requestedUrl"] for page in pages], [site])

    def test_keeps_the_organization_on_a_shared_host(self):
        site = "https://school.example.org/college/"
        self.assertEqual(official_link(site, "education#heading", site), site + "education")
        for href in ("/other", "../other", "https://other.example.org/college/",
                     "/college/%2e%2e/path", "/college/%252e%252e/path",
                     "/college/..%255cother", "javascript:void(0)", "https://user@school.example.org/college/"):
            self.assertIsNone(official_link(site, href, site))

    def test_reads_a_nonstandard_section_once_and_rejects_modified_html(self):
        slug = "college-123"
        site = "https://college.example.org/"
        college = {"slug": slug, "website": site}
        with tempfile.TemporaryDirectory() as folder:
            cache = reader.Fetcher(Path(folder), offline=True)
            (cache.cache / slug).mkdir()
            link = '<a href="/info.php">Основные сведения</a>'
            link += '<a href="/plan.pdf#page=5">КЦП 2027</a>'
            link += '<a href="https://other.example.org/plan.xlsx">КЦП 2027</a>'
            link += '<a href="/draft.docx">Проект КЦП 2027</a>'
            link += '<a href="/seats.xlsx">Количество вакантных мест</a>'
            link += '<a href="/plan.html">План приёма 2026</a>'
            for url, content in ((site, link * 2), (site + "info.php", "<p>Основные сведения</p>")):
                body, meta, _ = cache.paths(slug, url)
                body.write_bytes(content.encode())
                meta.write_text(json.dumps({
                    "url": url, "checkedAt": "2026-12-29T00:00:00Z", "bytes": body.stat().st_size,
                    "bodyPath": body.name, "encoding": "utf8",
                    "sourceSha256": hashlib.sha256(body.read_bytes()).hexdigest(),
                }), encoding="utf8")
            first = discover(college, cache)
            self.assertEqual([page["kind"] for page in first["pages"]], ["home", "common"])
            self.assertEqual(first["documents"], [
                {"url": site + "plan.pdf", "label": "КЦП 2027", "page": site}
            ])
            self.assertEqual(discover(college, cache), first)
            body.write_bytes(b"modified")
            with self.assertRaisesRegex(ValueError, "SHA-256"):
                discover(college, cache)


if __name__ == "__main__":
    unittest.main()
