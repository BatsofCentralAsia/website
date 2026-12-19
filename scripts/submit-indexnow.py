#!/usr/bin/env python3
"""Notify IndexNow about public canonical URLs changed since a Git push."""
from __future__ import annotations

import argparse
import json
import os
import subprocess
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
HOST = "batsca.org"
ORIGIN = f"https://{HOST}/"
KEY_FILE = "f7c66b5f1b13aee04947f1b024939a4b.txt"
WORKFLOW = ".github/workflows/indexnow.yml"
ENDPOINT = "https://api.indexnow.org/indexnow"
NS = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}


def git(*args: str, check: bool = True) -> str | None:
    result = subprocess.run(
        ["git", *args], cwd=ROOT, text=True, encoding="utf-8",
        stdout=subprocess.PIPE, stderr=subprocess.PIPE,
    )
    if result.returncode:
        if check:
            raise RuntimeError(f"git {args[0]} failed: {result.stderr.strip()}")
        return None
    return result.stdout


def parse_sitemap(xml: str) -> set[str]:
    root = ET.fromstring(xml)
    if root.tag != f"{{{NS['s']}}}urlset":
        raise ValueError("Expected an XML sitemap urlset")
    urls = set()
    for loc in root.findall("s:url/s:loc", NS):
        url = (loc.text or "").strip()
        parsed = urllib.parse.urlsplit(url)
        if parsed.scheme != "https" or parsed.netloc != HOST or parsed.query or parsed.fragment:
            raise ValueError(f"Invalid or off-site canonical URL: {url!r}")
        urls.add(url)
    if not urls:
        raise ValueError("Sitemap contains no URLs")
    return urls


def local_path(url: str) -> str:
    path = urllib.parse.unquote(urllib.parse.urlsplit(url).path).lstrip("/")
    if not path or path.endswith("/"):
        path += "index.html"
    if ".." in Path(path).parts:
        raise ValueError("Invalid sitemap path")
    return path


def select_urls(before: str, all_urls: bool, current: set[str], previous_sitemap: Path | None = None) -> set[str]:
    # An initial installation, manual submission, or missing historical commit
    # deliberately submits every current canonical URL once.
    if all_urls or not before or not before.strip("0"):
        return current
    old_xml = (previous_sitemap.read_text(encoding="utf-8") if previous_sitemap is not None
               else git("show", f"{before}:sitemap.xml", check=False))
    old_workflow = git("show", f"{before}:{WORKFLOW}", check=False)
    if old_xml is None or old_workflow is None:
        return current
    previous = parse_sitemap(old_xml)
    changed = set((git("diff", "--name-only", "--no-renames", "-z", before, "HEAD") or "").split("\0"))
    # Include additions/removals in the sitemap, and changed public pages.
    # Verification files, internal search pages, duplicate URLs, and draft
    # placeholders excluded from the sitemap are intentionally never sent.
    return (current ^ previous) | {url for url in current | previous if local_path(url) in changed}


def fetch(url: str, headers: dict[str, str] | None = None) -> bytes:
    request = urllib.request.Request(url, headers=headers or {})
    with urllib.request.urlopen(request, timeout=25) as response:
        return response.read()


def wait_for_pages() -> None:
    repository = os.environ["GITHUB_REPOSITORY"]
    sha = os.environ["GITHUB_SHA"]
    token = os.environ["GITHUB_TOKEN"]
    query = urllib.parse.urlencode({"head_sha": sha, "per_page": 30})
    url = f"https://api.github.com/repos/{repository}/actions/runs?{query}"
    headers = {"Authorization": f"Bearer {token}", "Accept": "application/vnd.github+json",
               "X-GitHub-Api-Version": "2022-11-28"}
    deadline = time.monotonic() + 420
    while time.monotonic() < deadline:
        data = json.loads(fetch(url, headers))
        runs = [run for run in data["workflow_runs"] if run["name"] == "pages build and deployment"]
        if any(run["status"] == "completed" and run["conclusion"] == "success" for run in runs):
            print("GitHub Pages deployment completed.")
            return
        print("Waiting for GitHub Pages deployment...", flush=True)
        time.sleep(10)
    raise RuntimeError("No successful Pages deployment for this commit. Re-run after deployment or use manual submission.")


def wait_for_public_files(key: str, current: set[str]) -> None:
    # GitHub Pages and its CDN can take a short time to expose a new deployment.
    deadline = time.monotonic() + 180
    headers = {"Cache-Control": "no-cache", "User-Agent": "BatsCA-IndexNow/1.0"}
    while time.monotonic() < deadline:
        try:
            public_key = fetch(ORIGIN + KEY_FILE, headers).decode("utf-8").strip()
            public_urls = parse_sitemap(fetch(ORIGIN + "sitemap.xml", headers).decode("utf-8"))
            if public_key == key and public_urls == current:
                print("Public key and sitemap verified.")
                return
        except (urllib.error.URLError, UnicodeError, ValueError, ET.ParseError):
            pass
        print("Waiting for public key and current sitemap...", flush=True)
        time.sleep(10)
    raise RuntimeError("The public key or sitemap is not yet available for this revision; no URLs were submitted.")


def submit(urls: set[str], key: str) -> None:
    ordered = sorted(urls)
    for offset in range(0, len(ordered), 10000):
        chunk = ordered[offset:offset+10000]
        payload = {"host": HOST, "key": key, "keyLocation": ORIGIN + KEY_FILE, "urlList": chunk}
        request = urllib.request.Request(
            ENDPOINT, data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json; charset=utf-8", "User-Agent": "BatsCA-IndexNow/1.0"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(request, timeout=60) as response:
                status = response.status
        except urllib.error.HTTPError as exc:
            raise RuntimeError(f"IndexNow returned HTTP {exc.code}; check the key or retry later.") from None
        if status not in (200, 202):
            raise RuntimeError(f"Unexpected IndexNow response HTTP {status}")
        print(f"IndexNow accepted {len(chunk)} URL(s), HTTP {status}" +
              (" (key verification pending)" if status == 202 else "."))


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--before", default="")
    parser.add_argument("--all", action="store_true", help="Submit the entire current sitemap")
    parser.add_argument("--dry-run", action="store_true", help="Print selected URLs without any network requests")
    parser.add_argument("--wait-for-deployment", action="store_true")
    parser.add_argument("--sitemap", type=Path, default=ROOT / "sitemap.xml",
                        help="Generated current sitemap for a custom Pages deployment")
    parser.add_argument("--previous-sitemap", type=Path,
                        help="Generated sitemap from the previous revision")
    args = parser.parse_args()
    current = parse_sitemap(args.sitemap.read_text(encoding="utf-8"))
    urls = select_urls(args.before, args.all, current, args.previous_sitemap)
    print(f"Selected {len(urls)} canonical URL(s).")
    if not urls:
        return
    if args.dry_run:
        print("\n".join(sorted(urls)))
        return
    key = (ROOT / KEY_FILE).read_text(encoding="utf-8").strip()
    if key != KEY_FILE.removesuffix(".txt"):
        raise ValueError("The IndexNow key file does not match its filename.")
    if args.wait_for_deployment:
        wait_for_pages()
    wait_for_public_files(key, current)
    submit(urls, key)


if __name__ == "__main__":
    main()
