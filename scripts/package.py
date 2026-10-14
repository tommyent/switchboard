from pathlib import Path
import json
import zipfile

root = Path(__file__).resolve().parent.parent
manifest = json.loads((root / 'manifest.json').read_text())
output = root / 'dist' / f"switchboard-{manifest['version']}.zip"
output.parent.mkdir(exist_ok=True)
files = [root / name for name in ('manifest.json', 'index.html', 'options.html', 'profiles.html', 'LICENSE.md')]
for folder in ('js', 'styles', 'images'):
    files.extend(p for p in (root / folder).rglob('*') if p.is_file() and p.suffix in {'.js', '.css', '.svg', '.png'})
with zipfile.ZipFile(output, 'w', zipfile.ZIP_DEFLATED) as archive:
    for file in sorted(files):
        archive.write(file, file.relative_to(root))
with zipfile.ZipFile(output) as archive:
    assert archive.testzip() is None
    assert 'manifest.json' in archive.namelist()
print(output)
