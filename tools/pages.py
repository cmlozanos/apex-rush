"""Stage only the verified 3D precache at the Pages root, never the repository."""
from hashlib import sha256
from pathlib import Path
import json
import re

root = Path(__file__).resolve().parents[1]
source = root / 'prototype'
site = root / '.qa' / 'apex-rush'
if site.parent.is_symlink():
    raise SystemExit('Refusing symlinked staging directory')
worker = (source / 'sw.js').read_text()
paths = re.findall(r"'([^']+)'", worker.split('const paths=[')[1].split('...self.LearningWords')[0])
paths.extend('../reading-images/' + p.name for p in (root / 'reading-images').glob('*.png'))
shared = {'learning-gate.js', 'learning-profile.js', 'reading-words.js', 'READING_ASSETS.md',
          'READING_WORDS.md', 'icon-192.png', 'icon-512.png', 'family-v2/family.js',
          'family-v2/family.css', 'family-v2/playwrite-es.ttf', 'family-v2/OFL.txt'}
files = {}
for name in sorted(set(paths) - {'./'} | {'sw.js'}):
    target = name.removeprefix('../')
    if not re.fullmatch(r'[\w.-]+(?:/[\w.-]+)?', target) or '..' in target or target in files:
        raise SystemExit('Invalid asset: ' + name)
    if name != target and target not in shared and not re.fullmatch(r'reading-images/\d+\.png', target):
        raise SystemExit('Unexpected shared asset: ' + name)
    path = source / name
    if path.resolve() != (root if name != target else source) / target:
        raise SystemExit('Unexpected asset path: ' + name)
    data = path.read_bytes()
    if target in ('index.html', 'sw.js', 'manifest.webmanifest'):
        data = data.replace(b'../', b'./')
    files[target] = data
if b'prototype/' in files['index.html'] or b'cl\xc3\xa1sica</a>' in files['index.html']:
    raise SystemExit('Unexpected fallback in public entry')
manifest = json.loads(files['manifest.webmanifest'])
if manifest['scope'] != './' or manifest['start_url'] != './':
    raise SystemExit('PWA must start at the site root')
# Derive an independent version from the final layout, not the local worker.
version = re.search(r"const version='([0-9a-f]{16})'", worker)[1].encode()
digest = sha256()
for name, data in sorted(files.items()):
    digest.update(name.encode() + b'\0' + sha256(data).digest())
revision = digest.hexdigest()[:16].encode()
for name in ('index.html', 'sw.js'):
    if files[name].count(version) != 1:
        raise SystemExit('Version mismatch: ' + name)
    files[name] = files[name].replace(version, revision)
site.mkdir(parents=True, exist_ok=False)
for name, data in sorted(files.items()):
    path = site / name
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)
    print(sha256(data).hexdigest(), '', name)
