"""Find catalog websites that no longer belong to the organisation.

Opens only the home page of each listed website and looks at its title and the
start of its text for signs that the domain was re-registered by someone else:
online casinos and betting, drug sales, adult content, payday loans, parked,
expired or for-sale domains, sites switched off by the hosting. It does not
follow links and never decides on its own: every flag is reviewed by hand
before it goes into lib/website-health.ts.

It cannot see an ordinary unrelated page on a re-registered domain (a language
school, a job board, an article). Those are found by reading the titles of the
addresses that redirect to another domain: the result marks them foreignHost.

Usage:
  python -X utf8 scripts/check_site_health.py --out tmp/site-health.json [--cacert PEM] [--workers 12]
      [--source-address 192.168.1.10]

With a VPN on, many Russian sites do not answer through the tunnel. Pass
--source-address with the address of the ordinary network adapter to send the
requests directly.

Reads universities from data-sources/russia/universities.json and colleges and
branches from data-sources/colleges/directory-2025.json.
"""

import argparse
import functools
import http.client
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
import hashlib
import html
import json
from pathlib import Path
import re
import ssl
from http.client import IncompleteRead
from urllib.error import HTTPError
from urllib.parse import urlsplit, urlunsplit
from urllib.request import HTTPHandler, HTTPSHandler, ProxyHandler, Request, build_opener

ROOT = Path(__file__).resolve().parents[1]
# A neutral client name: the check does not announce the project to the sites.
USER_AGENT = "Mozilla/5.0 (compatible; link check)"
MAX_BYTES = 400_000

SIGNS = {
    "gambling": re.compile(
        r"казино|casino|игровые автоматы|слоты|slots?\b|букмекер|ставки на спорт|"
        r"1\s?win|1xbet|vavada|pin-?up|joycasino|джойказино|плей фортуна|play ?fortuna|"
        r"azino|азино|mostbet|мостбет|melbet|мелбет|фриспин|free ?spins|рулетк|покер-?рум|"
        r"togel|toto online|slot gacor|bandar|криптоставк",
        re.I,
    ),
    "drugs": re.compile(r"марихуан|гашиш|кокаин|мефедрон|амфетамин|купить закладк", re.I),
    "adult": re.compile(r"порно|porn|xxx|секс[ -]знакомств|эскорт|интим[ -]услуг", re.I),
    "loans": re.compile(r"займ(?:ы)? онлайн|микрозайм|кредит наличными онлайн|деньги до зарплаты", re.I),
    "parked": re.compile(
        r"домен (?:продаётся|продается|припаркован|не делегирован|свободен)|"
        r"domain (?:is )?for sale|this domain (?:is|may be) for sale|buy this domain|"
        r"parked (?:free|domain)|reg\.ru.{0,40}парковк|сайт не опубликован|"
        r"срок регистрации домена(?: \S+)? ист[её]к|account (?:has been )?suspended|"
        r"домен зарегистрирован (?:через|[—–-] ru-tld\.ru)|домен не привязан к хостингу|не добавлен на хостинг|"
        r"expireddomains|afternic|namebright [—–-] domain expired",
        re.I,
    ),
    # The hosting switched the site off. The address may still belong to the
    # organisation, so this sign alone is not a reason to withdraw the link.
    "suspended": re.compile(
        r"tariff expired|сайт заблокирован|доменное имя временно заблокировано|"
        r"сайт временно недоступен|account disabled|сайта с указанным доменом не существует|"
        r"отсутствует на нашем хостинге|сайт недоступен|resource is blocked",
        re.I,
    ),
}


def visible_head(raw: bytes) -> tuple[str, str]:
    """Return (title, first visible text) of an HTML page."""
    text = raw.decode("utf-8", "replace")
    if text.count("�") > 20:
        text = raw.decode("cp1251", "replace")
    title_match = re.search(r"<title[^>]*>(.*?)</title>", text, re.S | re.I)
    title = re.sub(r"\s+", " ", html.unescape(title_match.group(1))).strip() if title_match else ""
    body = re.sub(r"<script.*?</script>|<style.*?</style>|<!--.*?-->", " ", text, flags=re.S | re.I)
    body = html.unescape(re.sub(r"<[^>]+>", " ", body))
    return title, re.sub(r"\s+", " ", body).strip()[:3000]


def classify(title: str, text: str) -> list[str]:
    """Signs found in the title, or in the visible text when the title is empty or generic."""
    found = [name for name, pattern in SIGNS.items() if pattern.search(title)]
    if not found and len(title) < 12:
        found = [name for name, pattern in SIGNS.items() if pattern.search(text[:1500])]
    return found


def targets():
    universities = json.loads((ROOT / "data-sources/russia/universities.json").read_text(encoding="utf-8"))
    for row in universities["universities"]:
        if row.get("website"):
            yield {"slug": row["slug"], "kind": "university", "name": row.get("shortName") or row["name"], "website": row["website"]}
    colleges = json.loads((ROOT / "data-sources/colleges/directory-2025.json").read_text(encoding="utf-8"))
    for row in colleges["colleges"]:
        if row.get("website"):
            yield {"slug": row["slug"], "kind": row["kind"], "name": row["name"], "website": row["website"]}


def home(url: str) -> str:
    parts = urlsplit(url.strip())
    host = parts.hostname or ""
    try:
        # Cyrillic domains travel in their ASCII form.
        host = host.encode("idna").decode("ascii")
    except UnicodeError:
        pass
    netloc = f"{host}:{parts.port}" if parts.port else host
    return urlunsplit((parts.scheme or "http", netloc, "/", "", ""))


def make_opener(cafile, use_proxy, source=None):
    context = ssl.create_default_context()
    if cafile:
        # Load certificate by certificate: one unreadable entry must not drop the whole bundle.
        pem = Path(cafile).read_text(encoding="ascii", errors="ignore")
        for block in re.findall(r"-----BEGIN CERTIFICATE-----.+?-----END CERTIFICATE-----", pem, re.S):
            try:
                context.load_verify_locations(cadata=block)
            except ssl.SSLError:
                pass
    handlers = [HTTPSHandler(context=context)]
    if source:
        # Bind every connection to one local address, e.g. to bypass a VPN tunnel.
        plain = functools.partial(http.client.HTTPConnection, source_address=(source, 0))
        secure = functools.partial(http.client.HTTPSConnection, source_address=(source, 0), context=context)

        class BoundHTTP(HTTPHandler):
            def http_open(self, request):
                return self.do_open(plain, request)

        class BoundHTTPS(HTTPSHandler):
            def https_open(self, request):
                return self.do_open(secure, request)

        handlers = [BoundHTTP(), BoundHTTPS(context=context)]
    if not use_proxy:
        handlers.append(ProxyHandler({}))
    return build_opener(*handlers)


def check(target, opener, timeout):
    result = {**target, "checkedAt": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")}
    url = home(target["website"])
    try:
        request = Request(url, headers={"User-Agent": USER_AGENT, "Accept": "text/html"})
        with opener.open(request, timeout=timeout) as response:
            result.update(status=response.status, finalUrl=response.geturl())
            try:
                raw = response.read(MAX_BYTES)
            except IncompleteRead as error:
                raw = error.partial
    except HTTPError as error:
        try:
            raw = error.read(MAX_BYTES) if error.fp else b""
        except Exception:
            raw = b""
        result.update(status=error.code, finalUrl=url)
    except Exception as error:  # one broken site must not stop the run
        result.update(status=None, error=str(getattr(error, "reason", error))[:160])
        return result
    title, text = visible_head(raw)
    result.update(
        title=title[:200],
        bodySha256Prefix=hashlib.sha256(raw).hexdigest()[:16],
        signs=classify(title, text),
        foreignHost=urlsplit(result["finalUrl"]).hostname != urlsplit(url).hostname,
    )
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--cacert", type=Path)
    parser.add_argument("--workers", type=int, default=12)
    parser.add_argument("--timeout", type=int, default=10)
    parser.add_argument("--proxy", action="store_true", help="use HTTP(S)_PROXY instead of a direct connection")
    parser.add_argument("--only", type=Path, help="JSON list of slugs to recheck")
    parser.add_argument("--source-address", help="local address to send requests from, e.g. the Wi-Fi adapter when a VPN is on")
    args = parser.parse_args()
    rows = list(targets())
    if args.only:
        wanted = set(json.loads(args.only.read_text(encoding="utf-8")))
        rows = [row for row in rows if row["slug"] in wanted]
    opener = make_opener(args.cacert, args.proxy, args.source_address)
    # Each result is written as it arrives, so a stopped run keeps what it checked.
    progress = args.out.with_suffix(".jsonl")
    done = {}
    if progress.exists():
        for line in progress.read_text(encoding="utf-8").splitlines():
            row = json.loads(line)
            done[row["slug"]] = row
    pending = [row for row in rows if row["slug"] not in done]
    results = list(done.values())
    with ThreadPoolExecutor(args.workers) as pool, progress.open("a", encoding="utf-8") as log:
        futures = [pool.submit(check, row, opener, args.timeout) for row in pending]
        for future in as_completed(futures):
            row = future.result()
            results.append(row)
            log.write(json.dumps(row, ensure_ascii=False) + "\n")
            log.flush()
            if row.get("signs"):
                print("FLAG", row["kind"], row["slug"], row["website"], "|", ",".join(row["signs"]), "|", row.get("title", "")[:100], flush=True)
    flagged = [row for row in results if row.get("signs")]
    summary = {
        "checkedAt": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        "sites": len(results),
        "answered": sum(1 for row in results if row.get("status")),
        "flagged": len(flagged),
    }
    args.out.write_text(json.dumps({"summary": summary, "results": results}, ensure_ascii=False, indent=1), encoding="utf-8")
    print(json.dumps(summary, ensure_ascii=False))
    for row in flagged:
        print(row["kind"], row["slug"], row["website"], "|", ",".join(row["signs"]), "|", row.get("title", "")[:100])


if __name__ == "__main__":
    main()
