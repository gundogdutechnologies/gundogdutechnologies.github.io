"""Gündoğdu Technologies — Automated Pre-Deploy Safety Gate (Rev 10, Section 3)
Prevents empty HTML files, broken JSON manifests, duplicate covers, >25 MiB Cloudflare
violations, or leaked developer strings from ever reaching production.
"""
import hashlib
import json
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MAX_CF_BYTES = 25 * 1024 * 1024
CRITICAL_HTML = [
    "tr/index.html", "en/index.html",
    "tr/games/index.html", "en/games/index.html",
    "tr/oyna/index.html", "en/oyna/index.html",
    "tr/durum/index.html",
]
FORBIDDEN_STRINGS = [
    "adsense onayı bekleniyor",
    "pending adsense approval",
    "üretim erişimi incelemede",
    "production access review",
]

errors = []
checked_files = 0

# 1. Critical HTML non-empty & valid structure
for rel in CRITICAL_HTML:
    fp = os.path.join(ROOT, rel)
    if not os.path.exists(fp):
        errors.append(f"MISSING_HTML: {rel}")
        continue
    txt = open(fp, encoding="utf-8", errors="ignore").read()
    if len(txt) < 500 or "<html" not in txt.lower() or "</html>" not in txt.lower():
        errors.append(f"EMPTY_OR_BROKEN_HTML: {rel} ({len(txt)} bytes)")
    low = txt.lower()
    for bad in FORBIDDEN_STRINGS:
        if bad in low:
            errors.append(f"LEAKED_INTERNAL_TEXT: '{bad}' in {rel}")

# 2. All files < 25 MiB Cloudflare Pages limit
for dp, dn, fn in os.walk(ROOT):
    if ".git" in dp.split(os.sep) or ".wrangler" in dp.split(os.sep):
        continue
    for f in fn:
        if f.endswith(".bak"):
            continue
        fp = os.path.join(dp, f)
        checked_files += 1
        sz = os.path.getsize(fp)
        if sz >= MAX_CF_BYTES:
            errors.append(f"OVER_25MIB: {os.path.relpath(fp, ROOT)} ({round(sz/1024/1024, 2)} MiB)")

# 3. Manifest & zero duplicate covers
mp = os.path.join(ROOT, "play", "games-manifest.json")
if not os.path.exists(mp):
    errors.append("MISSING_MANIFEST: play/games-manifest.json")
else:
    data = json.load(open(mp, encoding="utf-8"))
    seen = {}
    for g in data.get("games", []):
        game_id = g["game_id"]
        if g["playable"]:
            entry = ROOT / "play" / "games" / game_id / "index.html"
            if not entry.is_file() or not entry.stat().st_size:
                errors.append(f"MISSING_GAME_ENTRY: {game_id}")
            elif '"mainPack":"index.pck"' in entry.read_text(encoding="utf-8"):
                if game_id != "emergency":
                    pack = entry.with_name("index.pck")
                    if not pack.is_file() or not pack.stat().st_size:
                        errors.append(f"MISSING_GAME_PACK: {game_id}")
                runtime = ROOT / "play" / "runtime" / "godot2d.wasm"
                if not runtime.is_file() or not runtime.stat().st_size:
                    errors.append(f"MISSING_GODOT_RUNTIME: {game_id}")
        cpath = os.path.join(ROOT, g["cover"].lstrip("/").replace("/", os.sep))
        if not os.path.exists(cpath):
            errors.append(f"MISSING_COVER: {g['game_id']} -> {g['cover']}")
            continue
        sha = hashlib.sha256(open(cpath, "rb").read()).hexdigest()[:16]
        if g.get("cover_sha256") != sha:
            errors.append(f"COVER_HASH_MISMATCH: {g['game_id']} -> {g['cover']}")
        if sha in seen:
            errors.append(f"DUPLICATE_COVER: {g['game_id']} == {seen[sha]}")
        seen[sha] = g["game_id"]

# 4. Emergency 5 chunks integrity
em_dir = os.path.join(ROOT, "play", "games", "emergency")
ch_json = os.path.join(em_dir, "index.pck.chunks.json")
if not os.path.isfile(ch_json):
    errors.append("MISSING_EMERGENCY_MANIFEST")
else:
    with open(ch_json, encoding="utf-8") as manifest:
        ch = json.load(manifest)
    parts = ch.get("parts", [])
    expected_names = [f"index.pck.part{i}" for i in range(5)]
    if [part["file"] for part in parts] != expected_names:
        errors.append("INVALID_EMERGENCY_CHUNK_ORDER")
    else:
        total_hash = hashlib.sha256()
        total_size = 0
        for part in parts:
            pp = os.path.join(em_dir, part["file"])
            if not os.path.isfile(pp):
                errors.append(f"MISSING_EMERGENCY_CHUNK: {part['file']}")
                continue
            with open(pp, "rb") as stream:
                contents = stream.read()
            if len(contents) != part["size"] or hashlib.sha256(contents).hexdigest() != part["sha256"]:
                errors.append(f"EMERGENCY_CHUNK_MISMATCH: {part['file']}")
            total_hash.update(contents)
            total_size += len(contents)
        if total_size != ch.get("total_size") or total_hash.hexdigest() != ch.get("total_sha256"):
            errors.append("EMERGENCY_PACK_MISMATCH")

if errors:
    print("PRE_DEPLOY_GATE: FAIL")
    for e in errors:
        print("  -", e)
    sys.exit(1)

print(f"PRE_DEPLOY_GATE: PASS | files_checked={checked_files} | critical_html={len(CRITICAL_HTML)} | duplicate_covers=0 | over_25mib=0")
