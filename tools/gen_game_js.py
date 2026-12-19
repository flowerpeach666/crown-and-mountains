# -*- coding: utf-8 -*-
"""把 js/core/game_parts/*.js 按文件名顺序拼装成 js/core/game.js。

用法:
    python tools/gen_game_js.py          # 生成
    python tools/gen_game_js.py --check  # 只校验生成物是否与分片一致

注意：所有分片都在同一个外层 IIFE 里（首片开头 (function (root) {，尾片收尾），
彼此共享闭包内的工具函数与常量；改规则请改 game_parts 下的分片，勿手改 game.js。
"""
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PARTS_DIR = os.path.join(ROOT, 'js', 'core', 'game_parts')
OUT = os.path.join(ROOT, 'js', 'core', 'game.js')
BANNER = '/* 生成物：由 tools/gen_game_js.py 从 js/core/game_parts/*.js 按序拼装。改规则请改分片，勿手改本文件。 */\n'


def build_text():
    names = sorted(n for n in os.listdir(PARTS_DIR) if n.endswith('.js'))
    if not names:
        raise SystemExit('no parts in ' + PARTS_DIR)
    chunks = []
    for n in names:
        with open(os.path.join(PARTS_DIR, n), encoding='utf-8', newline='') as f:
            chunk = f.read()
        if not chunk.endswith('\n'):
            chunk += '\n'
        chunks.append(chunk)
    return BANNER + ''.join(chunks)


def main():
    text = build_text()
    check = '--check' in sys.argv
    old = ''
    if os.path.exists(OUT):
        with open(OUT, encoding='utf-8', newline='') as f:
            old = f.read()
    if check:
        if old != text:
            print('game.js is OUT OF DATE with game_parts; run python tools/gen_game_js.py')
            sys.exit(1)
        print('game.js matches game_parts')
        return
    with open(OUT, 'w', encoding='utf-8', newline='') as f:
        f.write(text)
    print('built:', OUT, '| parts:', len([n for n in os.listdir(PARTS_DIR) if n.endswith('.js')]), '| size KB:', round(len(text.encode('utf-8')) / 1024, 1))


if __name__ == '__main__':
    main()
