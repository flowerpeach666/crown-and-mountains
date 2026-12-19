# -*- coding: utf-8 -*-
"""
军团牌动态渲染器（2026-12-18 方向 B）

输入一份军团数据，按规则自动排版并输出 768x1100 的军团牌 PNG；供 gen_army_counter.py
（3D 样张）与 gen_army_variants.py（多军团验证）共用，之后也可移植到 JS 端。

数据契约（与游戏 army 结构对齐）：
    army = {
        "name": "第一军团",
        "faction": "#c8553d",                      # 可选，国色；缺省用赭红
        "divisions": [{"tpl": "mix"}, {"tpl": "mix"}, {"tpl": "cav"}, {"tpl": "heavy"}],
        "templates": {
            "mix":   {"name": "步弓队", "comp": {"infantry": 2, "archer": 1}},
            "cav":   {"name": "骑战队", "comp": {"cavalry": 2, "infantry": 1}},
            "heavy": {"name": "重甲队", "comp": {"heavy": 2, "archer": 1}},
        },
        "stats": {"org": 82, "org_max": 100, "hp": 92, "hp_max": 100,
                  "exp": 12, "exp_max": 100},       # 缺省/None 显示 “—”
    }

排版规则（固定牌面 768x1100，与 3D 卡牌 1.36x1.95 同比例）：
  1) 编制行按模板 tpl 归并：同一模板的多个编制合成一行，名字后加「×N」，
     右侧配比 = 单模板配比 × N（该组总兵种队数）。
  2) 行数分三档密度：1–4 行标准（行高 96）、5–6 行紧凑（70）、7–8 行高密（52）；
     最多显示 8 行。超过 8 类模板时显示前 7 行 + 末行「…另有 N 类编制」，行数仍按 8 行档。
  3) 模板名自适应：在固定名字栏内从该档字号起逐级缩小；缩到下限仍放不下就截断加「…」。
  4) 兵种配比：≤2 种用「徽记圆章 + ×数量」；≥3 种或徽记排不下时，改用文字「步2 弓1 骑1 甲1」，
     字号自适应（放不下先缩字号，仍不行再截断）。配比顺序固定为 步/弓/骑/甲。
  5) 空军团（0 个编制）：画一行「（空编）」，其余区域正常显示状态条。
  6) 状态条固定放牌面下方：组织度（org/org_max）、血量（hp/hp_max 的百分比）、经验（exp/exp_max）；
     缺数据标「—」且条为空；数值 clamp 到 0..1。
  7) 标题：军团名在 660px 内从 94px 逐级缩到 60px，仍放不下截断加「…」。
  8) 底部「合计」行 = 所有显示组的配比之和（含溢出未显示组），格式 步x 弓x 骑x 甲x · 共 N 队。
"""
import math
import pathlib

import numpy as np
from PIL import Image, ImageDraw, ImageFont

import gen_infantry_heraldry as H

TEX = H.TEX
FACTION = H.FACTION
INK = H.INK
CREAM = (243, 232, 205)
FONT_KAI = H.FONT_KAI
FONT_NUM = r"C:\Windows\Fonts\georgiab.ttf"
import os
if not os.path.exists(FONT_NUM):
    FONT_NUM = r"C:\Windows\Fonts\georgia.ttf"

CARD_W, CARD_H = 768, 1100
UNIT_ORDER = [("infantry", "步"), ("archer", "弓"), ("cavalry", "骑"), ("heavy", "甲")]
UNIT_GLYPH = dict(UNIT_ORDER)
UNIT_ALIAS = {
    "infantry": "infantry", "inf": "infantry", "步": "infantry", "步兵": "infantry",
    "archer": "archer", "arc": "archer", "弓": "archer", "弓手": "archer",
    "cavalry": "cavalry", "cav": "cavalry", "骑": "cavalry", "骑兵": "cavalry",
    "heavy": "heavy", "甲": "heavy", "重甲": "heavy", "重甲步卒": "heavy",
}

# 密度档：(最大行数, 行高, 行距, 名字字号, 徽记半径, 数量字号, 序号字号)
TIERS = [
    (4, 96, 10, 56, 27, 44, 30),
    (6, 70, 6, 46, 21, 36, 26),
    (8, 52, 5, 36, 16, 28, 22),
]
ROWS_TOP = 246
NAME_X = 126
COMP_RIGHT = 708
NAME_MAX_W = 312
COMP_MAX_W = 258


# ============================================================ helpers
def hex_to_rgb(hx):
    if isinstance(hx, (tuple, list)):
        return tuple(int(c) for c in hx[:3])
    hx = str(hx or "#c8553d").lstrip("#")
    if len(hx) == 3:
        hx = "".join(c * 2 for c in hx)
    try:
        return tuple(int(hx[i:i + 2], 16) for i in (0, 2, 4))
    except Exception:  # noqa: BLE001
        return FACTION


def norm_comp(comp):
    out = {}
    for k, v in (comp or {}).items():
        kk = UNIT_ALIAS.get(str(k), str(k))
        if kk in UNIT_GLYPH:
            try:
                n = int(round(float(v)))
            except Exception:  # noqa: BLE001
                continue
            if n > 0:
                out[kk] = out.get(kk, 0) + n
    return out


def comp_items(comp):
    """按固定顺序返回 [(glyph, count)]。"""
    return [(g, comp[k]) for k, g in UNIT_ORDER if comp.get(k, 0) > 0]


def group_divisions(army):
    """把 divisions 按 tpl 归并成组，保持首次出现顺序。"""
    templates = army.get("templates") or {}
    order, groups = [], {}
    for d in army.get("divisions") or []:
        if isinstance(d, str):
            d = {"tpl": d}
        tpl = d.get("tpl") or d.get("template") or d.get("id") or d.get("name") or "?"
        try:
            count = max(1, int(d.get("count", 1)))
        except Exception:  # noqa: BLE001
            count = 1
        t = templates.get(tpl, {}) if isinstance(templates, dict) else {}
        name = d.get("name") or t.get("name") or str(tpl)
        comp = d.get("comp") if d.get("comp") is not None else t.get("comp")
        per = norm_comp(comp)
        if tpl in groups:
            g = groups[tpl]
            g["count"] += count
            for k, v in per.items():
                g["comp"][k] = g["comp"].get(k, 0) + v * count
        else:
            g = {"key": tpl, "name": str(name), "count": count,
                 "comp": {k: v * count for k, v in per.items()}}
            groups[tpl] = g
            order.append(g)
    return order


def fit_text(draw, txt, max_w, max_size, min_size, font_path=FONT_KAI, step=2):
    """先缩字号，仍放不下再从尾部截断加省略号。返回 (文字, 字体, 是否截断, 字号)。"""
    s = max_size
    while s > min_size:
        f = ImageFont.truetype(font_path, s)
        if draw.textlength(txt, font=f) <= max_w:
            return txt, f, False, s
        s = max(min_size, s - step)
    f = ImageFont.truetype(font_path, min_size)
    if draw.textlength(txt, font=f) <= max_w:
        return txt, f, False, min_size
    t = txt
    while len(t) > 1 and draw.textlength(t + "…", font=f) > max_w:
        t = t[:-1]
    return t + "…", f, True, min_size


def glyph(dr, ch, cx, cy, size, fill=INK, alpha=255, stroke=0, stroke_fill=INK):
    font = ImageFont.truetype(FONT_KAI, size)
    dr.text((cx, cy), ch, font=font, fill=fill + (alpha,), anchor="mm",
            stroke_width=stroke, stroke_fill=stroke_fill + (255,))


def numtext(dr, txt, x, y, font, fill=INK, alpha=255, anchor="mm"):
    dr.text((x, y), txt, font=font, fill=fill + (alpha,), anchor=anchor)


def kai(dr, txt, x, y, size, fill=INK, alpha=255, anchor="lm"):
    font = ImageFont.truetype(FONT_KAI, size)
    dr.text((x, y), txt, font=font, fill=fill + (alpha,), anchor=anchor)


def border(dr, w, h, inset=12, width=10, seed=1):
    pts = [(inset, inset), (w - inset, inset), (w - inset, h - inset), (inset, h - inset)]
    H.draw_jitter(dr, pts, width, alpha=240, jitter=1.2, passes=2, seed=seed)
    pts2 = [(inset + 15, inset + 15), (w - inset - 15, inset + 15),
            (w - inset - 15, h - inset - 15), (inset + 15, h - inset - 15)]
    H.draw_jitter(dr, pts2, 2, alpha=120, jitter=1.0, passes=1, seed=seed + 1)


def fmt_num(v):
    f = float(v)
    return str(int(f)) if abs(f - round(f)) < 1e-9 else ("%.1f" % f)


# ============================================================ main render
def render_army_card(army, out_png=None, faction=None):
    army = army or {}
    W, Hh = CARD_W, CARD_H
    color = hex_to_rgb(faction if faction is not None else army.get("faction") or "#c8553d")

    # ---------- paper + 国色条
    rgb = H.paper_rgb(W, Hh, 821)
    mask = Image.new("L", (W, Hh), 0)
    ImageDraw.Draw(mask).rectangle([0, 0, W, 168], fill=255)
    rgb = H.apply_wash(rgb, mask, color, 822, strength=0.92)
    img = Image.fromarray((np.clip(rgb, 0, 1) * 255).astype(np.uint8), "RGB").convert("RGBA")
    ink = Image.new("RGBA", (W, Hh), (0, 0, 0, 0))
    dr = ImageDraw.Draw(ink)
    info = {"rows": 0, "groups": 0, "density": "", "truncated": []}

    border(dr, W, Hh, inset=12, width=10, seed=51)
    H.draw_jitter(dr, [(10, 172), (W - 10, 172)], 8, alpha=236, jitter=1.4, passes=2, seed=52, closed=False)
    H.draw_jitter(dr, [(26, 186), (W - 26, 186)], 2, alpha=120, jitter=1.0, passes=1, seed=53, closed=False)

    # ---------- 标题（自适应）
    title_raw = str(army.get("name") or "未命名军团")
    fitted, font, trunc, size = fit_text(dr, title_raw, 660, 94, 60, FONT_KAI, step=2)
    if trunc:
        info["truncated"].append(("title", title_raw, fitted))
    dr.text((W // 2, 84), fitted, font=font, fill=CREAM + (255,), anchor="mm",
            stroke_width=6, stroke_fill=INK + (255,))

    # ---------- 归并编制
    groups = group_divisions(army)
    total_div = sum(g["count"] for g in groups)
    total_comp = {}
    for g in groups:
        for k, v in g["comp"].items():
            total_comp[k] = total_comp.get(k, 0) + v
    total_teams = sum(total_comp.values())
    info["groups"] = len(groups)

    overflow = 0
    if len(groups) > 8:
        shown = groups[:7]
        overflow = len(groups) - 7
    else:
        shown = groups
    n_rows = max(1, len(shown) + (1 if overflow else 0))
    info["rows"] = n_rows

    if total_div <= 0:
        kai(dr, "尚无编制", W // 2, 214, 44, fill=INK, alpha=225, anchor="mm")
    else:
        kai(dr, "下辖 %d 编制 · %d 队" % (total_div, total_teams), W // 2, 214, 44,
            fill=INK, alpha=225, anchor="mm")

    # ---------- 密度档
    tier = TIERS[-1]
    for t in TIERS:
        if n_rows <= t[0]:
            tier = t
            break
    _, row_h, row_gap, size_name, r_badge, size_count, size_idx = tier
    info["density"] = {4: "standard", 6: "compact", 8: "dense"}[tier[0]]

    # ---------- 编制行
    if not shown:
        y = ROWS_TOP
        dr.rounded_rectangle([46, y, 722, y + row_h], radius=12, fill=(240, 229, 203, 145),
                             outline=INK + (190,), width=3)
        kai(dr, "（空编）", W // 2, y + row_h // 2, size_name, fill=INK, alpha=170, anchor="mm")
    for i, g in enumerate(shown):
        y = ROWS_TOP + i * (row_h + row_gap)
        yc = y + row_h // 2
        dr.rounded_rectangle([46, y, 722, y + row_h], radius=12, fill=(240, 229, 203, 145),
                             outline=INK + (190,), width=3)
        numtext(dr, "%02d" % (i + 1), 78, yc + (2 if n_rows <= 4 else 1),
                ImageFont.truetype(FONT_NUM, size_idx), fill=INK, alpha=140)

        # 名字（带组内数量）
        label = g["name"] + (" ×%d" % g["count"] if g["count"] > 1 else "")
        fitted, nfont, trunc, nsize = fit_text(dr, label, NAME_MAX_W, size_name,
                                               max(18, size_name - 18), FONT_KAI, step=2)
        if trunc:
            info["truncated"].append((g["key"], label, fitted))
        dr.text((NAME_X, yc - (2 if n_rows <= 4 else 1)), fitted, font=nfont,
                fill=INK + (242,), anchor="lm")

        # 兵种配比
        items = comp_items(g["comp"])
        if not items:
            kai(dr, "—", COMP_RIGHT, yc, size_count, fill=INK, alpha=160, anchor="rm")
            continue
        mode = "badge" if len(items) <= 2 else "text"
        count_font = ImageFont.truetype(FONT_NUM, size_count)
        if mode == "badge":
            egap = 18
            widths = [2 * r_badge + 6 + dr.textlength("×%d" % n, font=count_font) for _, n in items]
            total_w = sum(widths) + egap * (len(widths) - 1)
            if total_w > COMP_MAX_W:
                mode = "text"
        if mode == "badge":
            x = COMP_RIGHT - total_w
            for (ch, n), wd in zip(items, widths):
                dr.ellipse([x, yc - r_badge, x + 2 * r_badge, yc + r_badge],
                           fill=CREAM + (240,), outline=INK + (238,),
                           width=5 if r_badge >= 24 else 3)
                glyph(dr, ch, x + r_badge, yc - (2 if r_badge >= 24 else 1),
                      int(r_badge * 1.36), fill=INK, alpha=248)
                dr.text((x + 2 * r_badge + 6, yc + 1), "×%d" % n, font=count_font,
                        fill=INK + (240,), anchor="lm")
                x += wd + egap
        else:
            txt = " ".join("%s%d" % (ch, n) for ch, n in items)
            fsize = {4: 40, 6: 34, 8: 28}[tier[0]]
            fmin = {4: 22, 6: 20, 8: 17}[tier[0]]
            fitted_c, cfont, trunc_c, _ = fit_text(dr, txt, COMP_MAX_W, fsize, fmin, FONT_KAI, step=1)
            if trunc_c:
                info["truncated"].append((g["key"] + "/comp", txt, fitted_c))
            dr.text((COMP_RIGHT, yc), fitted_c, font=cfont, fill=INK + (240,), anchor="rm")

    # 溢出提示行
    if overflow:
        y = ROWS_TOP + len(shown) * (row_h + row_gap)
        yc = y + row_h // 2
        dr.rounded_rectangle([46, y, 722, y + row_h], radius=12, fill=(240, 229, 203, 110),
                             outline=INK + (150,), width=3)
        kai(dr, "…另有 %d 类编制" % overflow, W // 2, yc, size_name - 6,
            fill=INK, alpha=190, anchor="mm")

    rows_end = ROWS_TOP + n_rows * row_h + (n_rows - 1) * row_gap

    # ---------- 合计行
    summary_y = max(712, rows_end + 40)
    if total_div > 0:
        parts = []
        for k, g in UNIT_ORDER:
            if total_comp.get(k, 0) > 0:
                parts.append("%s%d" % (g, total_comp[k]))
        summary = "合计：" + " ".join(parts) + " · 共 %d 队" % total_teams
        fitted_s, sfont, trunc_s, _ = fit_text(dr, summary, 660, 40, 26, FONT_KAI, step=1)
        if trunc_s:
            info["truncated"].append(("summary", summary, fitted_s))
        dr.text((W // 2, summary_y), fitted_s, font=sfont, fill=INK + (222,), anchor="mm")
    else:
        kai(dr, "合计：无编制", W // 2, summary_y, 40, fill=INK, alpha=200, anchor="mm")
    H.draw_jitter(dr, [(56, summary_y + 40), (W - 56, summary_y + 40)], 3, alpha=150,
                  jitter=1.0, passes=1, seed=54, closed=False)

    # ---------- 状态条
    stats = army.get("stats") or {}

    def bar_spec(label, key, max_key, mode):
        v = stats.get(key)
        vm = stats.get(max_key, 100)
        if v is None or vm in (None, 0):
            return label, "—", 0.0, None
        try:
            v = float(v)
            vm = float(vm)
        except Exception:  # noqa: BLE001
            return label, "—", 0.0, None
        frac = max(0.0, min(1.0, v / vm if vm else 0.0))
        if mode == "percent":
            return label, "%d%%" % int(round(frac * 100)), frac, None
        return label, "%s / %s" % (fmt_num(v), fmt_num(vm)), frac, None

    bars = [
        bar_spec("组织度", "org", "org_max", "frac") + ((121, 146, 88, 238),),
        bar_spec("血量", "hp", "hp_max", "percent") + ((190, 88, 64, 238),),
        bar_spec("经验", "exp", "exp_max", "frac") + ((198, 156, 84, 238),),
    ]
    spacing = 88 if n_rows <= 4 else 78
    ytop0 = max(782, rows_end + 94)
    for i, (label, val, frac, _, color4) in enumerate(bars):
        yt = ytop0 + i * spacing
        kai(dr, label, 62, yt + 18, 42, fill=INK, alpha=235, anchor="lm")
        numtext(dr, val, 706, yt + 18, ImageFont.truetype(FONT_NUM, 36), fill=INK, alpha=232, anchor="rm")
        dr.rounded_rectangle([62, yt + 42, 706, yt + 74], radius=8, fill=(238, 226, 196, 150),
                             outline=INK + (232,), width=4)
        fx1 = 67 + int(634 * frac) - 5
        if fx1 > 72 and frac > 0:
            dr.rounded_rectangle([67, yt + 47, fx1, yt + 69], radius=5, fill=color4)
        for gx in (0.25, 0.5, 0.75):
            x = 62 + int(644 * gx)
            dr.line([(x, yt + 44), (x, yt + 72)], fill=INK + (55,), width=2)

    # 页脚
    f3 = ImageFont.truetype(FONT_KAI, 26)
    dr.text((W // 2, Hh - 34), "王冠与山河 · 军团牌", font=f3, fill=INK + (150,), anchor="mm")

    img = Image.alpha_composite(img, ink).convert("RGB")
    arr = np.asarray(img, dtype=np.float32) / 255.0
    yy, xx = np.mgrid[0:Hh, 0:W].astype(np.float32)
    r = np.sqrt(((xx - W / 2) / (W * 0.60)) ** 2 + ((yy - Hh / 2) / (Hh * 0.60)) ** 2)
    arr *= (1.0 - 0.14 * np.clip(r - 0.64, 0, 1))[..., None]
    out = Image.fromarray((np.clip(arr, 0, 1) * 255).astype(np.uint8), "RGB")

    if out_png is None:
        out_png = TEX / "army_card.png"
    out_png = pathlib.Path(out_png)
    out_png.parent.mkdir(parents=True, exist_ok=True)
    out.save(out_png, optimize=True)
    info["path"] = str(out_png)
    return info


if __name__ == "__main__":
    sample = {
        "name": "第一军团",
        "faction": "#c8553d",
        "divisions": [{"tpl": "mix"}, {"tpl": "mix"}, {"tpl": "cav"}, {"tpl": "heavy"}],
        "templates": {
            "mix": {"name": "步弓队", "comp": {"infantry": 2, "archer": 1}},
            "cav": {"name": "骑战队", "comp": {"cavalry": 2, "infantry": 1}},
            "heavy": {"name": "重甲队", "comp": {"heavy": 2, "archer": 1}},
        },
        "stats": {"org": 82, "org_max": 100, "hp": 92, "hp_max": 100, "exp": 12, "exp_max": 100},
    }
    print(render_army_card(sample, TEX / "army_card.png"))
