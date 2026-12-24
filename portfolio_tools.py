#!/usr/bin/env python3
"""
Jaysingh Portfolio — local maintenance utility
-----------------------------------------------
Commands:
  python portfolio_tools.py check   Validate HTML references and basic source health.
  python portfolio_tools.py serve   Start a local preview at http://localhost:8000
  python portfolio_tools.py report  Print file sizes and repeated-line diagnostics.

This utility intentionally does not rewrite your personal content or palette.
"""
from __future__ import annotations
import argparse
import re
from collections import Counter
from html.parser import HTMLParser
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path

ROOT = Path(__file__).resolve().parent

class MarkupAudit(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = []
        self.refs = []
        self.images = []
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if attrs.get("id"):
            self.ids.append(attrs["id"])
        for key in ("href", "src"):
            value = attrs.get(key, "")
            if value and not value.startswith(("http://", "https://", "mailto:", "tel:", "#", "data:")):
                self.refs.append(value.split("#")[0].split("?")[0])
        if tag == "img" and attrs.get("src"):
            self.images.append(attrs["src"])

def audit():
    html_file = ROOT / "index.html"
    if not html_file.exists():
        raise SystemExit("ERROR: index.html not found. Run this script from the portfolio folder.")
    source = html_file.read_text(encoding="utf-8")
    parser = MarkupAudit()
    parser.feed(source)
    duplicates = sorted(k for k, count in Counter(parser.ids).items() if count > 1)
    missing = sorted({ref for ref in parser.refs if ref and not (ROOT / ref).exists()})
    missing_images = sorted(set(missing).intersection(parser.images))
    missing_assets = sorted(set(missing) - set(missing_images))
    print("Portfolio source audit")
    print("----------------------")
    print(f"HTML parsed: {len(source):,} characters")
    print(f"Unique IDs: {len(set(parser.ids))}")
    print(f"Image elements: {len(parser.images)}")
    print(f"Duplicate IDs: {', '.join(duplicates) if duplicates else 'none'}")
    print(f"Missing local references: {', '.join(missing_assets) if missing_assets else 'none'}")
    print(f"Optional image assets to add: {', '.join(missing_images) if missing_images else 'none'}")
    for file in ("css/style.css", "css/premium-effects.css", "js/main.js", "js/premium-effects.js"):
        print(f"{'OK' if (ROOT / file).exists() else 'MISSING'}  {file}")
    return 1 if duplicates or missing_assets else 0

def report():
    for path in sorted(ROOT.rglob("*")):
        if path.is_file() and ".git" not in path.parts:
            print(f"{path.relative_to(ROOT)}  {path.stat().st_size:,} bytes")
    for name in ("css/style.css", "css/premium-effects.css", "js/main.js", "js/premium-effects.js"):
        path = ROOT / name
        if not path.exists():
            continue
        lines = path.read_text(encoding="utf-8").splitlines()
        repeated = [line.strip() for line, count in Counter(x.strip() for x in lines if x.strip()).items() if count > 1]
        print(f"\\n{name}: {len(lines)} lines; repeated non-empty line values: {len(repeated)}")
        for line in repeated[:8]:
            print(f"  × {line[:110]}")

def serve():
    import os
    os.chdir(ROOT)
    server = ThreadingHTTPServer(("127.0.0.1", 8000), SimpleHTTPRequestHandler)
    print("Preview: http://localhost:8000  (Ctrl+C to stop)")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\\nPreview server stopped.")

def main():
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
