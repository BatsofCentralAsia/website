#!/usr/bin/env python3
"""Generate sitemap + social cards in a deployment copy of this static site."""
from __future__ import annotations

import argparse
from dataclasses import dataclass, field
from html import escape
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import quote, unquote, urljoin, urlsplit
import re
import xml.etree.ElementTree as ET

ORIGIN = "https://batsca.org/"
SITEMAP_NS = "http://www.sitemaps.org/schemas/sitemap/0.9"
XHTML_NS = "http://www.w3.org/1999/xhtml"
LOGO = "images/logo-full-night2.png"
# A placeholder stays out of search until it is actually completed; remove
# its noindex directive to publish it when ready (same rule for future drafts).
INTERNAL_DIRS = {".git", ".github", "scripts", "_site", "node_modules", "__pycache__"}
LOCALES = {"ru": "ru_RU", "en": "en_GB", "kk": "kk_KZ", "ky": "ky_KG",
           "tg": "tg_TJ", "tk": "tk_TM", "uz": "uz_UZ"}
SECTION_IMAGES = {
    "help.html": ("images/found-bat.jpg", "Летучая мышь в защитной перчатке"),
    "materials/wind-farms.html": ("images/article-wind-energy.jpg", "Ветроэнергетика"),
}


class Head(HTMLParser):
    def __init__(self, source: str):
        super().__init__(convert_charrefs=True)
        self.in_head = False
        self.in_title = False
        self.title_parts = []
        self.lang = ""
        self.description = ""
        self.canonical = []
        self.alternates = {}
        self.meta = {}
        self.noindex = False
        self.redirect = False
        self.images = []
        self.feed(source)

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "html":
            self.lang = attrs.get("lang") or ""
        if tag == "head":
            self.in_head = True
        if tag == "img":
            self.images.append((attrs.get("src") or "", attrs.get("alt") or ""))
        if not self.in_head:
            return
        if tag == "title":
            self.in_title = True
        elif tag == "link":
            rel = (attrs.get("rel") or "").lower().split()
            href = attrs.get("href") or ""
            if "canonical" in rel:
                self.canonical.append(href)
            if "alternate" in rel and attrs.get("hreflang") and href:
                self.alternates[attrs["hreflang"]] = href
        elif tag == "meta":
            name = (attrs.get("name") or "").lower()
            prop = (attrs.get("property") or "").lower()
            content = attrs.get("content") or ""
            if name == "description":
                self.description = content.strip()
            if name in {"robots", "googlebot", "bingbot", "yandex"}:
                if re.search(r"\b(?:noindex|none)\b", content, flags=re.I):
                    self.noindex = True
            if (attrs.get("http-equiv") or "").lower() == "refresh":
                self.redirect = True
            if prop or name:
                self.meta[prop or name] = content

    def handle_endtag(self, tag):
        if tag == "title":
            self.in_title = False
        elif tag == "head":
            self.in_head = False

    def handle_data(self, data):
        if self.in_title:
            self.title_parts.append(data)

    @property
    def title(self):
        return " ".join("".join(self.title_parts).split())


@dataclass
class Page:
    path: Path
    relative: str
    url: str
    source: str
    head: Head
    alternates: dict[str, str] = field(default_factory=dict)


def canonical_url(relative: str) -> str:
    if relative == "index.html":
        relative = ""
    elif relative.endswith("/index.html"):
        relative = relative[:-len("index.html")]
    return ORIGIN + quote(relative, safe="/")


def discover(root: Path) -> dict[str, Page]:
    pages = {}
    for path in sorted(root.rglob("*.html")):
        if not path.is_file():
            continue
        relative = path.relative_to(root).as_posix()
        if any(part.startswith(".") or part in INTERNAL_DIRS
               for part in Path(relative).parts):
            continue
        if path.name == "404.html" or re.fullmatch(r"(?:google[a-f0-9]+|yandex_[a-f0-9]+)\.html", path.name, re.I):
            continue
        source = path.read_bytes().decode("utf-8")
        head = Head(source)
        if not head.title or head.noindex or head.redirect:
            continue
        url = canonical_url(relative)
        if head.canonical and (
            len(head.canonical) != 1 or urljoin(url, head.canonical[0]) != url
        ):
            print(f"Skipping non-self-canonical page: {relative}")
            continue
        page = Page(path, relative, url, source, head,
                    {lang: urljoin(url, href) for lang, href in head.alternates.items()})
        pages[url] = page
    if ORIGIN not in pages:
        raise ValueError("Home page is missing or non-indexable; refusing to publish")
    return pages


def consistent_alternates(page: Page, pages: dict[str, Page]) -> dict[str, str]:
    group = page.alternates
    if not group:
        return {}
    if group.get(page.head.lang) != page.url or any(
        target not in pages or pages[target].alternates != group
        or (lang != "x-default" and pages[target].head.lang != lang)
        for lang, target in group.items()
    ):
        print(f"Warning: incomplete/nonreciprocal hreflang set for {page.relative}; omitted from sitemap")
        return {}
    return group


def write_sitemap(pages: dict[str, Page], destination: Path):
    ET.register_namespace("", SITEMAP_NS)
    ET.register_namespace("xhtml", XHTML_NS)
    root = ET.Element(f"{{{SITEMAP_NS}}}urlset")
    for url, page in sorted(pages.items()):
        entry = ET.SubElement(root, f"{{{SITEMAP_NS}}}url")
        ET.SubElement(entry, f"{{{SITEMAP_NS}}}loc").text = url
        for language, href in consistent_alternates(page, pages).items():
            ET.SubElement(entry, f"{{{XHTML_NS}}}link",
                          {"rel": "alternate", "hreflang": language, "href": href})
    ET.indent(root, space="  ")
    destination.write_bytes(ET.tostring(root, encoding="utf-8", xml_declaration=True) + b"\n")


def local_image(root: Path, url: str) -> bool:
    parsed = urlsplit(url)
    if parsed.scheme != "https" or parsed.netloc != "batsca.org":
        return False
    path = root / unquote(parsed.path.lstrip("/"))
    return (path.resolve().is_relative_to(root.resolve()) and path.is_file()
            and path.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"})


def choose_image(page: Page, root: Path) -> tuple[str, str]:
    # Respect a future hand-curated image before automatically choosing one.
    existing = page.head.meta.get("og:image")
    if existing and local_image(root, urljoin(page.url, existing)):
        return urljoin(page.url, existing), page.head.meta.get("og:image:alt") or page.head.title
    if page.relative in SECTION_IMAGES:
        path, alt = SECTION_IMAGES[page.relative]
        if local_image(root, ORIGIN + path):
            return ORIGIN + path, alt
    # Actual species photos only, never substitute another species' photograph.
    # Other pages that have their own photos use the first suitable illustration.
    if re.match(r"^(?:[a-z]{2}/)?encyclopedia/\d+-", page.relative) or re.match(
        r"^(?:[a-z]{2}/)?help/(?:indoors|ground|house|demolition)\.html$", page.relative
    ):
        for src, alt in page.head.images:
            image = urljoin(page.url, src)
            if src and local_image(root, image):
                return image, alt or page.head.title
    if not local_image(root, ORIGIN + LOGO):
        raise ValueError(f"Default social image is missing: {LOGO}")
    return ORIGIN + LOGO, "Bats of Central Asia"


def social_tags(page: Page, root: Path) -> str:
    head = page.head
    image, alt = choose_image(page, root)
    values = {"og:type": "website", "og:site_name": "Bats of Central Asia",
              "og:title": head.title, "og:description": head.description or head.title,
              "og:url": page.url, "og:image": image, "og:image:alt": alt}
    locale = LOCALES.get(head.lang)
    if locale:
        values["og:locale"] = locale
    tags = []
    for key, value in values.items():
        if key not in head.meta or not head.meta[key].strip():
            tags.append(f'  <meta property="{key}" content="{escape(value, quote=True)}">')
    for key, value in {
        "twitter:card": "summary_large_image" if image != ORIGIN + LOGO else "summary",
        "twitter:title": head.title, "twitter:description": head.description or head.title,
        "twitter:image": image, "twitter:image:alt": alt,
    }.items():
        if key not in head.meta or not head.meta[key].strip():
            tags.append(f'  <meta name="{key}" content="{escape(value, quote=True)}">')
    if not head.canonical:
        tags.insert(0, f'  <link rel="canonical" href="{escape(page.url, quote=True)}">')
    return "\n".join(tags)


def build(root: Path, sitemap: Path, *, html: bool) -> int:
    pages = discover(root)
    if html:
        for page in pages.values():
            tags = social_tags(page, root)
            if tags:
                # No parser reserialization: preserve the original body, inline
                # CSS, scripts, translations, and other metadata byte-for-byte.
                match = re.search(r"</head\s*>", page.source, flags=re.I)
                if not match:
                    raise ValueError(f"Missing closing head: {page.relative}")
                updated = page.source[:match.start()] + tags + "\n" + page.source[match.start():]
                page.path.write_bytes(updated.encode("utf-8"))
    write_sitemap(pages, sitemap)
    print(f"Generated sitemap for {len(pages)} canonical pages" +
          (" and added social metadata." if html else "."))
    return len(pages)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, required=True,
                        help="Static site root (a disposable deployment copy for --html)")
    parser.add_argument("--sitemap", type=Path,
                        help="Output sitemap path (default: ROOT/sitemap.xml)")
    parser.add_argument("--html", action="store_true", help="Also insert social tags into HTML")
    args = parser.parse_args()
    build(args.root, args.sitemap or args.root / "sitemap.xml", html=args.html)


if __name__ == "__main__":
    main()
