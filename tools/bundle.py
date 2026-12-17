"""Fingerprint the offline bundle; keep the worker URL stable for installed PWAs."""
import hashlib
from pathlib import Path
import re
import sys

root = Path(__file__).resolve().parents[1] / 'prototype'
markers = {'index.html': r'data-bundle="([0-9a-f]{16})"', 'sw.js': r"const version='([0-9a-f]{16})'"}
worker = (root / 'sw.js').read_text()
paths = re.findall(r"'([^']+)'", worker.split('const paths=[')[1].split('...self.LearningWords')[0])
paths.extend('../reading-images/' + p.name for p in (root.parent / 'reading-images').glob('*.png'))
digest = hashlib.sha256()
originals = {}
for name in sorted(set(paths) - {'./'} | {'sw.js'}):
    path = root / name
    data = path.read_bytes()
    if name in markers:
        text = data.decode()
        marker = re.search(markers[name], text)
        start, end = marker.span(1)
        originals[path] = (text, start, end)
        data = (text[:start] + text[end:]).encode()
    digest.update(name.encode() + b'\0' + hashlib.sha256(data).digest())
version = digest.hexdigest()[:16]
for path, (text, start, end) in originals.items():
    if text[start:end] != version:
        if sys.argv[1:] != ['--write']:
            sys.exit('Paquete 3D desactualizado: ejecuta make bundle')
        path.write_text(text[:start] + version + text[end:])
print('Apex 3D:', version)
