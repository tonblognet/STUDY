"""Offline tests for college navigation and its evidence cache."""

import hashlib
import json
from pathlib import Path
import tempfile
import unittest

from collect_college_sections import discover, official_link, reader, section


class CollegeSectionsTest(unittest.TestCase):
    def test_selects_navigation_labels_without_vacancies(self):
        self.assertEqual(section("  Основные   сведения "), "common")
        self.assertEqual(section("Количество мест для приёма"), "plan")
        self.assertEqual(section("КЦП"), "plan")
        self.assertIsNone(section("Количество мест в общежитии"))
        self.assertIsNone(section("Количество вакантных мест"))

    def test_keeps_the_organization_on_a_shared_host(self):
        site = "https://school.example.org/college/"
        self.assertEqual(official_link(site, "education#heading", site), site + "education")
        for href in ("/other", "../other", "https://other.example.org/college/",
                     "/college/%2e%2e/path", "javascript:void(0)", "https://user@school.example.org/college/"):
            self.assertIsNone(official_link(site, href, site))

    def test_reads_a_nonstandard_section_once_and_rejects_modified_html(self):
        slug = "college-123"
        site = "https://college.example.org/"
        college = {"slug": slug, "website": site}
        with tempfile.TemporaryDirectory() as folder:
            cache = reader.Fetcher(Path(folder), offline=True)
            (cache.cache / slug).mkdir()
            link = '<a href="/info.php">Основные сведения</a>'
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
            self.assertEqual(discover(college, cache), first)
            body.write_bytes(b"modified")
            with self.assertRaisesRegex(ValueError, "SHA-256"):
                discover(college, cache)


if __name__ == "__main__":
    unittest.main()
