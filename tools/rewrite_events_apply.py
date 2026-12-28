# -*- coding: utf-8 -*-
"""把 notes/rewrite_events.json 的白话文案写回 js/core/content.js 的事件库。
- 只替换文案字段：title / text / choices[].label / result / success.text / failure.text
- 保留 id、when、once、crisis、stat、dc、effects 等全部逻辑字段。
- 替换范围只限 EVENTS/LATE_EVENTS/TRAIT_EVENTS 段与 ERA_CRISES 数组，不动 0.6.3 时代系统其余定义。
"""
import io, json, os, shutil, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'js', 'core', 'content.js')
ORIG = os.path.join(ROOT, 'notes', '_events_orig.json')
NEW = os.path.join(ROOT, 'notes', 'rewrite_events.json')
BACKUP = os.path.join(ROOT, 'backups', 'weup_20261222_content.js')

text = io.open(SRC, encoding='utf-8').read()
orig = json.load(io.open(ORIG, encoding='utf-8'))
new = json.load(io.open(NEW, encoding='utf-8'))

crisis_ids = set(e['id'] for e in orig['ERA_CRISES'])
all_events = orig['EVENTS']
missing = [e['id'] for e in all_events if e['id'] not in new]
extra = [k for k in new if k not in set(e['id'] for e in all_events)]
if missing or extra:
    raise SystemExit('missing: %s\nextra: %s' % (missing, extra))

def apply(e):
    n = new[e['id']]
    e['title'] = n.get('title', e['title'])
    e['text'] = n['text']
    chs = n['choices']
    if len(chs) != len(e['choices']):
        raise SystemExit('%s choice count mismatch: %d vs %d' % (e['id'], len(chs), len(e['choices'])))
    for c, nc in zip(e['choices'], chs):
        c['label'] = nc['label']
        if 'stat' in c:
            if 'success' not in nc or 'failure' not in nc:
                raise SystemExit('%s stat choice needs success/failure' % e['id'])
            c['success']['text'] = nc['success']
            c['failure']['text'] = nc['failure']
        else:
            if 'result' not in nc:
                raise SystemExit('%s plain choice needs result' % e['id'])
            c['result'] = nc['result']
    return e

base = [apply(e) for e in all_events if e['id'] not in crisis_ids]
crises = [apply(e) for e in orig['ERA_CRISES']]

def indent_arr(arr):
    s = json.dumps(arr, ensure_ascii=False, indent=2)
    return s.replace('\n', '\n  ')

# ---- 段 1：EVENTS / LATE_EVENTS / TRAIT_EVENTS ----
start1 = '  // 事件库：when 为触发条件'
end1 = '  // ---------- 0.6.3-fix 五时代 · 危机 · 时代评定'
i1 = text.index(start1); j1 = text.index(end1)
region1 = (
    '  // 事件库：when 为触发条件，choices 二选一或三选一；带 stat/dc 的选项按成功率判定\n'
    '  // 文案风格：编年史体（A：天灾/收成/祥瑞/制度）· 统治者视角（B：宫廷/继承/阴谋，用“你”）· 战报与新闻体（C：战争/外交/动员）\n'
    '  var EVENTS = ' + indent_arr(base) + ';\n\n'
    '  // 0.5.1 后期危机事件、0.5.3 词条事件树：已并入上面的 EVENTS，统一维护\n'
    '  var LATE_EVENTS = [];\n'
    '  var TRAIT_EVENTS = [];\n\n'
)

# ---- 段 2：ERA_CRISES ----
start2 = '  var ERA_CRISES = ['
end2 = '  ];\n  EVENTS = EVENTS.concat(LATE_EVENTS)'
i2 = text.index(start2); j2 = text.index(end2)
region2 = '  var ERA_CRISES = ' + indent_arr(crises) + ';\n'

new_text = text[:i1] + region1 + text[j1:i2] + region2 + text[j2 + len('  ];\n'):]

if '--check' not in sys.argv:
    if not os.path.exists(BACKUP):
        os.makedirs(os.path.dirname(BACKUP), exist_ok=True)
        shutil.copyfile(SRC, BACKUP)
    io.open(SRC, 'w', encoding='utf-8', newline='\n').write(new_text)
    print('written', SRC, '| base events', len(base), '+ crises', len(crises))
else:
    print('dry-run ok: base', len(base), '+ crises', len(crises), '| region chars', len(region1) + len(region2))
