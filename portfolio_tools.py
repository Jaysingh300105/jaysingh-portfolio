#!/usr/bin/env python3
"""Local maintenance and quality checks for the Jaysingh Thakur portfolio."""
from __future__ import annotations

import argparse
import re
import shutil
import subprocess
from collections import Counter
from html.parser import HTMLParser
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent
CORE_FILES = (
    "css/style.css",
    "css/premium-effects.css",
    "js/main.js",
    "js/premium-effects.js",
)


class MarkupAudit(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.ids: list[str] = []
        self.refs: list[str] = []
        self.images: list[str] = []
        self.anchors: list[str] = []
        self.label_refs: list[str] = []
        self.aria_refs: list[str] = []
        self.external_blank_links: list[str] = []

    def handle_starttag(self, tag: str, attrs) -> None:
        attrs = dict(attrs)
        element_id = attrs.get("id")
        if element_id:
            self.ids.append(element_id)

        href = attrs.get("href", "")
        if href.startswith("#") and len(href) > 1:
            self.anchors.append(href[1:])
        elif href:
            parsed = urlsplit(href)
            if not parsed.scheme and not parsed.netloc and not href.startswith("//"):
                self.refs.append(parsed.path.split("#")[0].split("?")[0])

        src = attrs.get("src", "")
        if src:
            parsed_src = urlsplit(src)
            if not parsed_src.scheme and not parsed_src.netloc and not src.startswith("//"):
                self.refs.append(parsed_src.path.split("#")[0].split("?")[0])
            if tag == "img":
                self.images.append(parsed_src.path)

        if attrs.get("for"):
            self.label_refs.append(attrs["for"])
        for attribute in ("aria-labelledby", "aria-describedby", "aria-controls"):
            self.aria_refs.extend(attrs.get(attribute, "").split())

        if tag == "a" and attrs.get("target") == "_blank":
            rel = set(attrs.get("rel", "").lower().split())
            if not {"noopener", "noreferrer"}.issubset(rel):
                self.external_blank_links.append(href or "(anchor without href)")


def audit() -> int:
    html_file = ROOT / "index.html"
    if not html_file.exists():
        raise SystemExit("ERROR: index.html not found. Run this script from the portfolio folder.")

    source = html_file.read_text(encoding="utf-8")
    markup = MarkupAudit()
    markup.feed(source)
    id_set = set(markup.ids)
    duplicates = sorted(value for value, count in Counter(markup.ids).items() if count > 1)
    missing = sorted({ref for ref in markup.refs if ref and not (ROOT / ref).exists()})
    missing_images = sorted(set(missing).intersection(markup.images))
    missing_assets = sorted(set(missing) - set(missing_images))
    broken_anchors = sorted(set(markup.anchors) - id_set)
    broken_labels = sorted(set(markup.label_refs) - id_set)
    broken_aria = sorted(set(markup.aria_refs) - id_set)

    print("Portfolio source audit")
    print("----------------------")
    print(f"HTML parsed: {len(source):,} characters")
    print(f"Unique IDs: {len(id_set)}")
    print(f"Image elements: {len(markup.images)}")
    print(f"Duplicate IDs: {', '.join(duplicates) if duplicates else 'none'}")
    print(f"Broken section anchors: {', '.join(broken_anchors) if broken_anchors else 'none'}")
    print(f"Broken label references: {', '.join(broken_labels) if broken_labels else 'none'}")
    print(f"Broken ARIA references: {', '.join(broken_aria) if broken_aria else 'none'}")
    print(f"Missing local references: {', '.join(missing_assets) if missing_assets else 'none'}")
    print(f"Optional image assets to add: {', '.join(missing_images) if missing_images else 'none'}")
    print(
        "External links missing noopener/noreferrer: "
        + (", ".join(markup.external_blank_links) if markup.external_blank_links else "none")
    )

    for filename in CORE_FILES:
        print(f"{'OK' if (ROOT / filename).is_file() else 'MISSING'}  {filename}")

    css_file = ROOT / "css/style.css"
    css_import_issue = False
    if css_file.exists():
        css = css_file.read_text(encoding="utf-8")
        imports = list(re.finditer(r"(?m)^\s*@import\b", css))
        css_import_issue = len(imports) > 1 or (
            bool(imports) and bool(css[: imports[0].start()].strip())
        )
    print(f"CSS @import placement: {'CHECK' if css_import_issue else 'OK'}")

    node = shutil.which("node")
    syntax_errors = []
    if node:
        for filename in ("js/main.js", "js/premium-effects.js"):
            result = subprocess.run(
                [node, "--check", str(ROOT / filename)],
                capture_output=True,
                text=True,
                check=False,
            )
            if result.returncode:
                syntax_errors.append(filename)
                print(f"JS syntax: ERROR  {filename} — {result.stderr.strip()}")
            else:
                print(f"JS syntax: OK  {filename}")
    else:
        print("JS syntax: SKIPPED (Node.js not installed)")

    image_warnings = []
    for image_path in markup.images:
        local_image = ROOT / image_path
        if local_image.is_file() and local_image.stat().st_size > 500_000:
            image_warnings.append(f"{image_path} ({local_image.stat().st_size:,} bytes)")
    print("Large images (>500 KB): " + (", ".join(image_warnings) if image_warnings else "none"))

    failed = any((
        duplicates,
        broken_anchors,
        broken_labels,
        broken_aria,
        missing_assets,
        markup.external_blank_links,
        css_import_issue,
        syntax_errors,
    ))
    print(f"\nResult: {'FAIL — fix the issues above.' if failed else 'PASS — no blocking source issues found.'}")
    return 1 if failed else 0


def report() -> None:
    for path in sorted(ROOT.rglob("*")):
        if path.is_file() and ".git" not in path.parts:
            print(f"{path.relative_to(ROOT)}  {path.stat().st_size:,} bytes")
    for filename in CORE_FILES:
        path = ROOT / filename
        if not path.exists():
            continue
        lines = path.read_text(encoding="utf-8").splitlines()
        repeated = [
            line.strip()
            for line, count in Counter(x.strip() for x in lines if x.strip()).items()
            if count > 1
        ]
        print(f"\n{filename}: {len(lines)} lines; repeated non-empty line values: {len(repeated)}")
        for line in repeated[:8]:
            print(f"  × {line[:110]}")


def serve() -> None:
    import os

    os.chdir(ROOT)
    server = ThreadingHTTPServer(("127.0.0.1", 8000), SimpleHTTPRequestHandler)
    print("Preview: http://localhost:8000  (Ctrl+C to stop)")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nPreview server stopped.")


def main() -> None:
    parser = argparse.ArgumentParser(description="Maintain and preview the Jaysingh portfolio.")
    parser.add_argument("command", choices=("check", "serve", "report"), nargs="?", default="check")
    args = parser.parse_args()
    if args.command == "check":
        raise SystemExit(audit())
    if args.command == "report":
        report()
    if args.command == "serve":
        serve()


if __name__ == "__main__":
    main()
