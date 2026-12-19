# -*- coding: utf-8 -*-
"""Run the 5 real-UI playthrough sessions of a play_0xx_ui.py script in parallel and merge results.
Usage: python tests/run_play_parallel.py <script> <out_name> <part_prefix> <tag1> <tag2> ...
Each session writes its own part JSON (via env) and its own log; after all finish they are merged into tests/<out_name>.
"""
import json, os, subprocess, sys, time
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
script = sys.argv[1]; out_name = sys.argv[2]; prefix = sys.argv[3]; tags = sys.argv[4:]
env_out_name = None
# find env var name used by the script (PLAY_0xx_OUT)
src = open(os.path.join(ROOT, 'tests', script), encoding='utf-8').read()
import re
m = re.search(r'os\.environ\.get\("([A-Z0-9_]+)"\)', src)
env_out_name = m.group(1) if m else 'PLAY_OUT'
procs = []
for i, tag in enumerate(tags):
    env = dict(os.environ); env['PYTHONIOENCODING'] = 'utf-8'
    env[env_out_name] = prefix + '_' + chr(65 + i) + '.json'
    log = open(os.path.join(ROOT, 'tests', prefix + '_' + chr(65 + i) + '.log'), 'w', encoding='utf-8')
    p = subprocess.Popen([sys.executable, os.path.join(ROOT, 'tests', script), tag], cwd=ROOT, env=env, stdout=log, stderr=subprocess.STDOUT)
    procs.append((tag, p, log)); time.sleep(0.8)
fails = []
for tag, p, log in procs:
    rc = p.wait(); log.close()
    print('done', tag, 'rc', rc, flush=True)
    if rc != 0: fails.append(tag)
merged = []
for i, tag in enumerate(tags):
    fp = os.path.join(ROOT, 'tests', prefix + '_' + chr(65 + i) + '.json')
    if os.path.exists(fp):
        try: merged += json.load(open(fp, encoding='utf-8'))
        except Exception as e: print('merge err', fp, e)
out = os.path.join(ROOT, 'tests', out_name)
json.dump(merged, open(out, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('merged', len(merged), '->', out, 'fails:', fails)
sys.exit(1 if fails else 0)
