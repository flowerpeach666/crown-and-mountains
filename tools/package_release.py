# -*- coding: utf-8 -*-
"""Package a release: python tools/package_release.py 0.6.2
- snapshots 王冠与山河.html -> 王冠与山河_<tag>.html
- 可玩版 zip: index.html, play.bat, README.md, 计划/改动记录, 王冠与山河.html, css, js, battle_demo2/vendor
- 完整包 zip: adds HANDOFF/DECISIONS/CODE_MAP, tools, tests (without edge-* profiles / __pycache__), shots
"""
import os, sys, zipfile, shutil
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
tag = sys.argv[1] if len(sys.argv) > 1 else '0.6.2'
html = '王冠与山河.html'
snap = '王冠与山河_%s.html' % tag
shutil.copyfile(os.path.join(ROOT, html), os.path.join(ROOT, snap))
base_docs = ['0.6完整计划.md', '0.6.0改动记录.md', '0.6.1改动记录.md', '0.6.2改动记录.md', '0.6.3改动记录.md']
play = ['index.html', 'play.bat', 'README.md', 'CURRENT.md', 'BUGS.md', html, snap] + base_docs + ['css', 'js', 'battle_demo2/vendor', 'map_demos']
full_extra = ['HANDOFF.md', 'DECISIONS.md', 'CODE_MAP.md', 'WORKFLOW.md', 'tools', 'tests']  # 截图(shots/)不进完整包，太大

def skip(rel):
    parts = rel.replace('\\', '/').split('/')
    return any(p.startswith('edge-') or p in ('__pycache__', 'shots') for p in parts)

def add(z, rels):
    for rel in rels:
        p = os.path.join(ROOT, rel)
        if os.path.isdir(p):
            for d, _, fs in os.walk(p):
                for f in fs:
                    fp = os.path.join(d, f)
                    r = os.path.relpath(fp, ROOT).replace('\\', '/')
                    if skip(r): continue
                    z.write(fp, r)
        elif os.path.isfile(p):
            z.write(p, rel)

def build(name, rels):
    out = os.path.join(ROOT, name)
    with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as z:
        add(z, rels)
    print(name, round(os.path.getsize(out) / 1e6, 2), 'MB')

build('王冠与山河_%s_可玩版.zip' % tag, play)
build('王冠与山河_%s_完整包.zip' % tag, play + full_extra)
