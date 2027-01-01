"""Offline consistency checks for the static portfolio. Run with python _checks/audit.py."""

import base64
import hashlib
import json
import re
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parents[1]
html = (ROOT / "index.html").read_text(encoding="utf-8")
js = (ROOT / "assets/js/script.js").read_text(encoding="utf-8")
css = (ROOT / "assets/css/style.css").read_text(encoding="utf-8")
home = "https://" + (ROOT / "CNAME").read_text().strip() + "/"


def check_file(url, folder=ROOT):
    path = urlsplit(url)
    if not path.scheme and not path.netloc and path.path:
        file = folder / path.path
        assert file.is_file() and file.stat().st_size, file


class Portfolio(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = set()
        self.references = set()
        self.projects = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if "id" in attrs:
            assert attrs["id"] not in self.ids, attrs["id"]
            self.ids.add(attrs["id"])
        for key in ("for", "aria-labelledby", "aria-controls", "aria-describedby"):
            self.references.update(attrs.get(key, "").split())
        if tag == "img":
            assert "alt" in attrs, attrs["src"]
        if "data-project" in attrs:
            self.projects.append(attrs["data-project"])
        for key in ("src", "href"):
            url = attrs.get(key, "")
            if url.startswith("#") and len(url) > 1:
                self.references.add(url[1:])
            check_file(url)
        if attrs.get("rel") == "canonical" or attrs.get("property") == "og:url":
            assert attrs.get("href", attrs.get("content")) == home


page = Portfolio()
page.feed(html)
page.close()
assert not page.references - page.ids, page.references - page.ids
assert page.projects and len(page.projects) == len(set(page.projects))
for project in page.projects:
    assert re.search(r"^\s*" + re.escape(project) + r":\s*\{", js, re.M), project
for image in re.findall(r'image:\s*"([^"]+)"', js):
    check_file(image, ROOT / "assets/images")
for url in re.findall(r"url\(([^)]+)\)", css):
    check_file(url.strip("\"' "), ROOT / "assets/css")
for svg in ROOT.glob("assets/**/*.svg"):
    ElementTree.parse(svg)

assert ElementTree.parse(ROOT / "sitemap.xml").findtext(".//{*}loc") == home
assert "Sitemap: " + home + "sitemap.xml" in (ROOT / "robots.txt").read_text()
json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>', html, re.S)[1])
for script in re.findall(r"<script>(.*?)</script>", html, re.S):
    digest = base64.b64encode(hashlib.sha256(script.encode()).digest()).decode()
    assert f"'sha256-{digest}'" in html, f"Update the inline script CSP hash to sha256-{digest}"
print(f"Passed: {len(page.ids)} IDs, {len(page.projects)} projects, assets, metadata and CSP.")
