"""Discover nonstandard college information sections linked from the official site.

Run after sveden_extract.py --colleges. Reuse its robots checks, verified cache
and parser. Keep raw pages and unreviewed candidates in tmp, outside the catalog.
"""

import argparse
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
import re
from urllib.parse import quote, urljoin, urlparse, urlunparse

import sveden_extract as reader


def section(label):
    label = reader.clean(label).strip(" .").casefold().replace("ё", "е")
    if re.fullmatch(r"[сc]ведения об (?:образовательной организации|оо)", label):
        return "info"
    if re.fullmatch(r"основные сведения(?: об образовательной организации)?|общие сведения|основная информация", label):
        return "common"
    if label == "образование":
        return "education"
    if label in ("контакты", "контактная информация", "наши контакты"):
        return "contacts"
    if re.fullmatch(
        r"(?:приемная комиссия|приемная кампания|условия приема|прием|абитуриент(?:у|ам)?|поступающим|поступающему)"
        r"(?: ?(?:[–-]|в|на)? ?20\d\d(?:[/–-](?:20)?\d\d)?(?: г(?:од[ау]?)?)?)?", label
    ):
        return "admission"
    if re.search(r"\bкцп\b|контрольн.{0,6}цифр|план приема|количеств.{0,8}мест", label) and not re.search(
        r"вакант|заселен|общежит|предложени|проект|рейтинг|списки|заявлени|выполнени|зачислени", label
    ):
        return "plan"
    return None


def official_link(current, href, website, *, document=False):
    try:
        dest = urlparse(urljoin(current, href.strip()))
        if dest.scheme not in ("http", "https") or not dest.hostname or dest.port or dest.username or dest.password:
            return None
        prefix = urlparse(website).path.removesuffix("/index.html").rstrip("/") + "/"
        if not dest.path.startswith(prefix) or re.search(r"%(?:25|2e|2f|5c)|\\", dest.path, re.I):
            return None
        url = urlunparse((
            "https", dest.hostname, quote(dest.path, safe="%/@.-_=+"), "",
            quote(dest.query, safe="!$&%/:()@.-_=+"), "",
        ))
        if reader.allowed(url, reader.official_base(website)):
            if document:
                return url if re.search(r"\.(pdf|docx|xlsx)$", dest.path, re.I) else None
            if not reader.FILE_LINK.search(url):
                return url
    except ValueError:
        pass
    return None


def discover(college, fetcher):
    slug, website = college["slug"], college["website"]
    if reader.withdrawn_college_website(slug, website):
        raise ValueError(f"withdrawn college website: {slug}")
    home = urlparse(website)
    entry = home.path if home.path.endswith("/index.html") else home.path.rstrip("/") + "/"
    root = f"https://{home.hostname}{entry}"
    links = {"home": root}
    seen = set()
    pages = []
    documents = {}
    for kind in ("home", "info", "common", "education", "admission", "plan", "contacts"):
        url = links.get(kind)
        if not url or url in seen:
            continue
        seen.add(url)
        record = fetcher.get(slug, url, reader.official_base(website))
        if record.get("error") or record["bytes"] > reader.MAX_BODY_BYTES:
            continue
        if not official_link(root, record["url"], website):
            continue
        if record["url"] != url and record["url"] in seen:
            continue
        seen.add(record["url"])
        doc, _ = reader.document(fetcher, slug, record)
        pages.append({"kind": kind, "url": record["url"], "sha256": record["sourceSha256"],
                      "checkedAt": record["checkedAt"], "requestedUrl": url})
        for node in doc.xpath("//a[@href]"):
            label = reader.node_text(node)
            key = section(label) if len(label) <= 240 else None
            if key == "plan":
                attachment = official_link(record["url"], node.get("href"), website, document=True)
                if attachment:
                    documents.setdefault(attachment, {"url": attachment, "label": label, "page": record["url"]})
                    continue
            if not key or key in links:
                continue
            target = official_link(record["url"], node.get("href"), website)
            if target and target not in seen:
                links[key] = target
    # Links are hints for review. Only the referring page was fetched and hashed.
    return {"slug": slug, "pages": pages, "documents": list(documents.values())}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("slugs", nargs="+")
    parser.add_argument("--cache-dir", type=Path, default=reader.ROOT / "tmp/college-sections")
    parser.add_argument("--offline", action="store_true")
    parser.add_argument("--refresh", action="store_true")
    parser.add_argument("--no-proxy", action="store_true")
    parser.add_argument("--cacert", type=Path)
    parser.add_argument("--workers", type=int, default=5)
    parser.add_argument("--timeout", type=int, default=15)
    args = parser.parse_args()
    catalog = reader.colleges()
    requested = list(dict.fromkeys(args.slugs))
    for slug in requested:
        website = catalog.get(slug, {}).get("website")
        if not reader.official_base(website) or reader.withdrawn_college_website(slug, website):
            parser.error(f"not an eligible head college: {slug}")
    args.cache_dir.mkdir(parents=True, exist_ok=True)
    fetcher = reader.Fetcher(args.cache_dir, refresh=args.refresh, offline=args.offline,
                             timeout=args.timeout, no_proxy=args.no_proxy, cacert=args.cacert)

    def run(slug):
        try:
            return discover(catalog[slug], fetcher)
        except Exception as error:
            return {"slug": slug, "pages": [], "error": str(error)[:200]}

    with ThreadPoolExecutor(max_workers=max(1, args.workers)) as pool:
        reports = list(pool.map(run, requested))
    (args.cache_dir / "sections.json").write_text(json.dumps(reports, indent=2, ensure_ascii=False), encoding="utf8")
    print(len(reports), "colleges,", sum(len(row["pages"]) for row in reports), "pages")


if __name__ == "__main__":
    main()
