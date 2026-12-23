#!/usr/bin/env python3
"""The version of the project, the same in the Faust library, the instruments and the plugin.

Usage: python3 scripts/version.py          print it, or fail if the files differ
       python3 scripts/version.py 0.6.0    write it everywhere (then make web: the page shows it)
       python3 scripts/version.py --notes  print the section of this version in CHANGELOG.md
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
NAMES = ["violin", "viola", "cello", "bass"]
DECLARE = re.compile(r'^(declare version ")([^"]*)(";)', re.M)
FILES = {f"dsp/{f}": DECLARE for f in
         ["bowedstrings.lib", "stage.dsp"] + [f"{n}.{e}" for n in NAMES for e in ("dsp", "lib")]}
FILES["juce/CMakeLists.txt"] = re.compile(r"^(project\(Cremona VERSION )(\S+)( )", re.M)

args = sys.argv[1:]
if args and args[0] != "--notes":
    if not re.fullmatch(r"\d+\.\d+\.\d+", args[0]):
        sys.exit(__doc__)
    for name, pattern in FILES.items():
        text, n = pattern.subn(rf"\g<1>{args[0]}\g<3>", (ROOT / name).read_text())
        if n != 1:
            sys.exit(f"{name}: {n} versions, one expected")
        (ROOT / name).write_text(text)

found = {name: [m[1] for m in pattern.findall((ROOT / name).read_text())] for name, pattern in FILES.items()}
versions = {v for vs in found.values() for v in vs}
if len(versions) != 1 or any(len(vs) != 1 for vs in found.values()):
    sys.exit("The versions differ:\n" + "\n".join(f"  {name}: {', '.join(vs) or 'none'}" for name, vs in found.items()))
version = versions.pop()

# "## 0.5.0" and what follows, up to the next version
notes = re.search(rf"^## {re.escape(version)}\n(.*?)(?=^## |\Z)", (ROOT / "CHANGELOG.md").read_text(), re.M | re.S)
if not notes or not notes[1].strip():
    sys.exit(f"CHANGELOG.md has no section for {version}")
print(notes[1].strip() if args[:1] == ["--notes"] else version)
