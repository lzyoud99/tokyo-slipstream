"""Stamp the footer with the test-build number: v109.<changes since v108> (test).

Run just before committing: the number counts commits since the "Version label v108" commit,
plus one for the commit about to be made. At release, run with --release to show plain "v109".
"""
import re, subprocess, sys, pathlib
root = pathlib.Path(__file__).resolve().parents[2]
BASE, NEXT = '1d633fa', 'v109'
html = root / 'dist' / 'index.html'
if '--release' in sys.argv:
    label = NEXT
else:
    n = int(subprocess.check_output(['git', 'rev-list', '--count', f'{BASE}..HEAD'], cwd=root).decode()) + 1
    label = f'{NEXT}.{n} (test)'
s = html.read_text()
s2, k = re.subn(r'(<span class="version-label">)[^<]*(</span>)', r'\g<1>' + label + r'\g<2>', s)
assert k == 1, 'version label not found'
html.write_text(s2)
print(label)
