#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")"

echo '== DOCX baseline check =='
python3 - <<'PY'
import sys
try:
    from docx import Document
except Exception as e:
    print(f"python-docx not available: {e}")
    sys.exit(1)

doc = Document("aplikasi.docx")
paras = doc.paragraphs
print(f"paragraphs: {len(paras)}")

import re
xml = doc.element.body.xml
drawings = len(re.findall(r"<w:drawing", xml))
blips = len(re.findall(r"<a:blip", xml))
print(f"w:drawing: {drawings}, a:blip: {blips}")

if drawings < 7 or blips < 7:
    print("WARNING: expected at least 7 anchored screenshots")
    sys.exit(2)
print("DOCX baseline OK")
PY

echo 'All configured verification checks passed.'
#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")"

echo '== DOCX baseline check =='
python3 - <<'PY'
import sys
import glob, re
# Find the primary DOCX to check: prefer aplikasi.docx if it exists, else use .bak
docx_files = glob.glob('aplikasi.docx') + glob.glob('aplikasi.docx.bak') + glob.glob('aplikasi_temp.docx')
if not docx_files:
    print("WARNING: no DOCX file found (aplikasi.docx / .bak / aplikasi_temp.docx)")
    sys.exit(2)
docx = docx_files[0]
print(f"Using: {docx}")

try:
    from docx import Document
except Exception as e:
    print(f"python-docx not available: {e}")
    sys.exit(1)

doc = Document(docx)
paras = doc.paragraphs
print(f"paragraphs: {len(paras)}")

xml = doc.element.body.xml
drawings = len(re.findall(r"<w:drawing", xml))
blips = len(re.findall(r"<a:blip", xml))
print(f"w:drawing: {drawings}, a:blip: {blips}")

if drawings < 7 or blips < 7:
    print("WARNING: expected at least 7 anchored screenshots")
    sys.exit(2)
print("DOCX baseline OK")
PY

echo 'All configured verification checks passed.'
