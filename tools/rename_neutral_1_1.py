# -*- coding: utf-8 -*-
"""1.1 命名中性化（C 风格·意译）：改显示名，不改 id。
运行：python -X utf8 tools/rename_neutral_1_1.py
"""
import io, re
P = r'D:\game\js\core\content.js'
s = io.open(P, encoding='utf-8').read()

NEW_STATE = ['风原','霜港','黑桥','铁谷','白崖','长湖','赤岩','金丘','银溪','灰湾',
             '青林','星湾','月湖','雾岭','石城','铁港','白原','黑松','鹰巢','狼原',
             '渡口','铁桥','风谷','霜原','潮湾','松林','翠谷','红石','霜岭','灰渡',
             '铁哨','白湖','黑石','星港','月谷','云岭','云桥','风渡','雪港','火石',
             '金湾','银岭','铁崖','灰原','青谷','绿湾','赤湾','白谷','黑原','铁岭','霜谷']
NEW_PRE = '霜 铁 银 金 赤 黑 白 灰 青 碧 翠 蓝 紫 风 雷 雨 雪 星 月 日 光 影 石 木 林 河 海 湖 泉 谷 山 丘 原 野 桥 门 港 湾 渡 哨 塔 堡 墙 磨 矿 盐 麦 杉 桦 橡 藤 莓 葡 棉 麻 玉 珀 珊 珍 珠 潮 雾 松 柏 枫 柳'.split()
NEW_SUF = '城 镇 堡 港 湾 原 谷 桥 渡 门 塔 哨 丘 岭 湖 河 溪 林 野 坡 台 站 滩 洲 岛 岸 崖 峰 口 集 坊 垒'.split()
WEST_GIVEN = ['阿德里安','阿尔文','布兰登','塞德里克','德里克','埃德蒙','菲利克斯','加雷斯','哈罗德','伊恩','贾斯珀','肯尼思','卢西恩','马库斯','诺曼','奥斯瓦尔德','帕特里克','罗兰','塞拉斯','西奥多','乌尔里克','维克多','沃尔特','埃德温','奥登','赛勒斯','达里安','埃利奥特','芬恩','格雷厄姆','休伯特','伊萨克','朱利安','凯尔','利奥','米洛','内森','奥利弗','普雷斯顿','昆廷','鲁弗斯','所罗门','托拜厄斯','尤利西斯','文森特','威尔弗雷德']
WEST_SUR = ['阿什福德','布莱克伍德','卡文迪许','邓恩','埃尔文','福赛斯','格雷','霍尔特','欧文斯','金斯利','兰开斯特','马洛里','诺斯','奥斯本','彭德尔顿','拉德克利夫','斯坦顿','索恩','沃恩','温特斯']

lines = s.split('\n')
def find(prefix):
    for i, l in enumerate(lines):
        if l.strip().startswith(prefix):
            return i
    raise SystemExit('not found ' + prefix)

# stateNames
i = find('stateNames:')
old = re.findall(r"'([^']+)'", lines[i])
assert len(old) == len(NEW_STATE), (len(old), len(NEW_STATE))
lines[i] = '    stateNames: [' + ', '.join("'%s'" % x for x in NEW_STATE) + '],'
# cityPre / citySuf
i = find('cityPre:'); lines[i] = '    cityPre: ' + str(NEW_PRE).replace("'", "'") + ','
i = find('citySuf:'); lines[i] = '    citySuf: ' + str(NEW_SUF) + ','
# surnames: append western
i = find('surnames:')
cur = re.findall(r"'([^']+)'", lines[i])
for w in WEST_SUR:
    if w not in cur: cur.append(w)
lines[i] = '    surnames: [' + ', '.join("'%s'" % x for x in cur) + '],'
# given: append western
i = find('given:')
cur = re.findall(r"'([^']+)'", lines[i])
for w in WEST_GIVEN:
    if w not in cur: cur.append(w)
lines[i] = '    given: [' + ', '.join("'%s'" % x for x in cur) + '],'
s = '\n'.join(lines)

repl = {
 '粮仓': '谷仓', '学宫': '学院', '太学': '学府', '钱庄': '银行', '官署': '政务厅',
 '行会公所': '行会厅', '市集': '市场', '神庙': '神殿', '水渠': '引水渠',
 '农本镇': '农耕镇', '矿冶镇': '采矿镇', '商埠': '贸易镇',
 '大司马': '元帅', '丞相': '首相', '令长': '市长',
 '宗庙': '神殿', '社稷': '国家',
 '书院': '学术院', '科举取士': '文官考试', '百家争鸣': '学派争鸣', '礼制': '仪典制度',
 '营造术': '砌筑术', '交子纸币': '纸币', '名窑工艺': '瓷器工艺', '医典本草': '医学典籍',
 '常备新军': '常备军',
}
cnt = {}
for a, b in repl.items():
    n = s.count(a)
    if n:
        s = s.replace(a, b); cnt[a] = n
io.open(P, 'w', encoding='utf-8').write(s)
print('state/pre/suf/surnames/given updated')
print('replaced:', ' '.join('%s->%s(%d)' % (a, b, cnt[a]) for a, b in repl.items() if cnt.get(a)))
