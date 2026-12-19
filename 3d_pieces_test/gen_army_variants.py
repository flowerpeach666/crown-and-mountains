# -*- coding: utf-8 -*-
"""
军团牌动态渲染验证：7 个不同军团/极端情况的牌面 + 一张总览联系表。

用例：
  v1 单一编制（1 行、标准档）
  v2 标准四编制（3 行归并）
  v3 12 编制 / 4 类模板（多队数、4 行）
  v4 8 类满编（高密档，含 3–4 兵种文字配比）
  v5 超长军团名 + 9 字模板名（标题/行名截断测试）
  v6 空编（尚无编制 + 状态条缺数据 → “—”）
  v7 10 类模板（超过显示上限 → 前 7 行 + “另有 3 类编制”）

输出：textures/variants/v*.png、shots/army_cards_variants.png
运行：python gen_army_variants.py
"""
import math
import pathlib

from PIL import Image, ImageDraw, ImageFont

from army_card_render import render_army_card, FONT_KAI

ROOT = pathlib.Path(__file__).resolve().parent
VAR = ROOT / "textures" / "variants"
SHOTS = ROOT / "shots"
VAR.mkdir(parents=True, exist_ok=True)

TEMPLATES = {
    "mix":   {"name": "步弓队", "comp": {"infantry": 2, "archer": 1}},
    "inf":   {"name": "步卒队", "comp": {"infantry": 3}},
    "cav":   {"name": "骑战队", "comp": {"cavalry": 2, "infantry": 1}},
    "heavy": {"name": "重甲队", "comp": {"heavy": 2, "archer": 1}},
    "long1": {"name": "长枪重甲队", "comp": {"infantry": 3, "heavy": 2}},
    "long2": {"name": "游骑弓手队", "comp": {"archer": 2, "cavalry": 2}},
    "quad":  {"name": "四兵种混编队", "comp": {"infantry": 2, "archer": 2, "cavalry": 1, "heavy": 1}},
    "tri":   {"name": "北境远征重装队", "comp": {"heavy": 3, "infantry": 1, "archer": 1}},
    "royal": {"name": "皇家近卫重甲步兵队", "comp": {"heavy": 2, "infantry": 1, "archer": 1}},
    "extra": {"name": "弩炮队", "comp": {"archer": 3}},
}


def divs(pairs):
    """pairs: [("mix", 6), ...] → divisions 列表"""
    out = []
    for tpl, n in pairs:
        for _ in range(n):
            out.append({"tpl": tpl})
    return out


def army(name, pairs, stats):
    return {
        "name": name,
        "faction": "#c8553d",
        "divisions": divs(pairs),
        "templates": TEMPLATES,
        "stats": stats,
    }


CASES = [
    ("v1_single", "1 单一编制", army(
        "北境守军", [("inf", 1)],
        {"org": 70, "org_max": 100, "hp": 100, "hp_max": 100, "exp": 0, "exp_max": 100})),
    ("v2_standard", "2 标准四编制", army(
        "第一军团", [("mix", 2), ("cav", 1), ("heavy", 1)],
        {"org": 82, "org_max": 100, "hp": 92, "hp_max": 100, "exp": 12, "exp_max": 100})),
    ("v3_many12", "3 12 编制 / 4 类模板", army(
        "山阳大军团", [("mix", 6), ("heavy", 3), ("cav", 2), ("inf", 1)],
        {"org": 64, "org_max": 100, "hp": 78, "hp_max": 100, "exp": 55, "exp_max": 100})),
    ("v4_dense8", "4 8 类满编（高密档）", army(
        "北境远征军团", [("mix", 2), ("inf", 1), ("cav", 1), ("heavy", 1),
                      ("long1", 1), ("long2", 1), ("quad", 1), ("tri", 1)],
        {"org": 45, "org_max": 100, "hp": 61, "hp_max": 100, "exp": 88, "exp_max": 100})),
    ("v5_long", "5 超长军团名 / 模板名", army(
        "神圣罗马帝国北境远征军团", [("royal", 3), ("long1", 2)],
        {"org": 88, "org_max": 100, "hp": 96, "hp_max": 100, "exp": 30, "exp_max": 100})),
    ("v6_empty", "6 空编（状态条缺数据）", army(
        "新募军团", [], {"org": None, "org_max": 100, "hp": None, "hp_max": 100,
                       "exp": None, "exp_max": 100})),
    ("v7_overflow", "7 超过 8 类（溢出折叠）", army(
        "十类编制测试军团", [("mix", 2), ("inf", 1), ("cav", 1), ("heavy", 1), ("long1", 1),
                         ("long2", 1), ("quad", 1), ("tri", 1), ("royal", 1), ("extra", 1)],
        {"org": 50, "org_max": 100, "hp": 66, "hp_max": 100, "exp": 40, "exp_max": 100})),
]


def contact_sheet(items, out_path, cols=4, tw=380, pad=24, cap=40):
    """items: [(png_path, label)]"""
    imgs = [Image.open(p).convert("RGB") for p, _ in items]
    th = int(tw * imgs[0].height / imgs[0].width)
    rows = math.ceil(len(imgs) / cols)
    Wd = cols * tw + (cols + 1) * pad
    Ht = rows * (th + cap) + (rows + 1) * pad
    sheet = Image.new("RGB", (Wd, Ht), (14, 28, 36))
    dr = ImageDraw.Draw(sheet)
    font = ImageFont.truetype(FONT_KAI, 26)
    for i, (im, (_, lab)) in enumerate(zip(imgs, items)):
        r, c = divmod(i, cols)
        x = pad + c * (tw + pad)
        y = pad + r * (th + cap + pad)
        sheet.paste(im.resize((tw, th), Image.LANCZOS), (x, y))
        dr.text((x + tw // 2, y + th + 22), lab, font=font, fill=(234, 224, 202), anchor="mm")
    sheet.save(out_path, optimize=True)
    print("sheet", out_path, sheet.size)


def main():
    items = []
    for name, label, data in CASES:
        p = VAR / (name + ".png")
        info = render_army_card(data, p)
        print("%-12s rows=%d groups=%d density=%-8s trunc=%s" % (
            name, info["rows"], info["groups"], info["density"],
            [t[0] for t in info["truncated"]] or "-"))
        items.append((p, label))
    contact_sheet(items, SHOTS / "army_cards_variants.png")


if __name__ == "__main__":
    main()
