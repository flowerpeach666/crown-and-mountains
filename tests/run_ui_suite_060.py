# -*- coding: utf-8 -*-
"""Run all UI E2E scripts for the 0.6 regression suite; print a one-line summary per test."""
import os, subprocess, sys, time
TESTS = [
    'e2e_ui.py', 'e2e_ui2.py', 'e2e_ui3.py', 'e2e_ui4.py', 'e2e_ui5.py',
    'e2e_ui6.py', 'e2e_ui7.py', 'e2e_ui8.py', 'e2e_ui9.py', 'e2e_ui10.py',
    'e2e_ux_055.py', 'e2e_victory_051.py', 'e2e_trade_052.py', 'e2e_culture_053.py',
    'e2e_great_054.py', 'e2e_resources_060.py', 'e2e_onboard_063.py', 'e2e_era_063.py',
    'e2e_province_071.py', 'e2e_diplomacy_072.py', 'e2e_late_073.py', 'e2e_feel_076.py', 'e2e_chess_077.py', 'e2e_fog_079.py', 'e2e_3dbtn_0710.py', 'e2e_3dctl_0711.py', 'e2e_3dclick_0713.py', 'e2e_mapview_0715.py', 'e2e_wonders_0716.py', 'e2e_garrison_0718.py', 'e2e_civilians_0719.py', 'e2e_prodalloc_0720.py', 'e2e_3dfix_0721.py',
    'e2e_ui_eu_layout_0722.py', 'e2e_mapmodes_0722.py', 'e2e_mapmodes3d_0722.py', 'e2e_story_0722.py', 'e2e_shelf_mobile_0722.py',
]
here = os.path.dirname(os.path.abspath(__file__))
fails = []
for t in TESTS:
    t0 = time.time()
    try:
        p = subprocess.run([sys.executable, os.path.join(here, t)], cwd=os.path.dirname(here), capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=900)
        lines = (p.stdout or '').strip().splitlines()
        tail = lines[-1] if lines else ''
        bad = [l for l in lines if 'FAIL' in l]
        status = 'OK' if p.returncode == 0 else 'FAIL'
        print('%s %s (%.0fs) %s' % (status, t, time.time() - t0, tail), flush=True)
        if p.returncode != 0:
            fails.append(t)
            for l in bad[:12]: print('   ' + l, flush=True)
            err = (p.stderr or '').strip().splitlines()[-4:]
            for l in err: print('   ERR ' + l, flush=True)
    except subprocess.TimeoutExpired:
        print('TIMEOUT ' + t, flush=True); fails.append(t)
print('UI SUITE DONE: %d/%d failed: %s' % (len(fails), len(TESTS), ','.join(fails)), flush=True)
sys.exit(1 if fails else 0)
