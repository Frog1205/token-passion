#!/usr/bin/env python3
"""Cut a heavy display font down to the characters a site really uses.

  pip install fonttools brotli
  python subset_font.py FONT OUT.woff2 FILE_OR_DIR... [--also "extra characters"]

FONT: .ttf, .otf or .woff2. Scans .html .js .ts .jsx .tsx .vue .svelte .css .json .md files.
Prints the @font-face rule to paste. Run it again whenever the copy changes: characters that
are missing fall back to a system font.
"""
import argparse, pathlib, subprocess, sys

EXT = {'.html', '.js', '.ts', '.jsx', '.tsx', '.vue', '.svelte', '.css', '.json', '.md', '.mjs'}
SKIP = {'node_modules', '.git', 'dist', 'build', '.next'}
a = argparse.ArgumentParser(); a.add_argument('font'); a.add_argument('out'); a.add_argument('src', nargs='+'); a.add_argument('--also', default=''); a.add_argument('--family', default='Noto Serif SC'); a.add_argument('--weight', default='900')
o = a.parse_args()
chars = set(o.also) | {chr(c) for c in range(0x20, 0x7f)}
for s in map(pathlib.Path, o.src):
    if not s.exists(): sys.exit(f'not found: {s}')
    for f in ([s] if s.is_file() else s.rglob('*')):
        if f.is_file() and f.suffix in EXT and not SKIP & set(f.parts): chars |= set(f.read_text('utf-8', 'ignore'))
chars = {c for c in chars if c.isprintable()}
text = pathlib.Path(o.out).with_suffix('.chars.txt'); text.write_text(''.join(sorted(chars)), 'utf-8')
try: subprocess.run([sys.executable, '-m', 'fontTools.subset', o.font, f'--text-file={text}', '--flavor=woff2', '--layout-features=*', f'--output-file={o.out}'], check=True)
except subprocess.CalledProcessError: sys.exit('subsetting failed: pip install fonttools brotli')
finally: text.unlink()
print(f"{len(chars)} characters, {pathlib.Path(o.out).stat().st_size // 1024} KB\n@font-face{{font-family:'{o.family}';font-weight:{o.weight};font-display:swap;src:url({pathlib.Path(o.out).name}) format('woff2')}}")
