# -*- coding: utf-8 -*-
"""0.7.24 rule-pack UI smoke: defense stance buttons, supply line label, war goals / peace terms / weariness,
local recruitment & grain text, court handover note. Uses the built single-file HTML."""
import sys, urllib.parse
sys.path.insert(0, 'tests')
from cdp import Browser

URL = 'file:///D:/game/' + urllib.parse.quote('王冠与山河.html')
fails = []
def check(cond, name):
    print(('PASS - ' if cond else 'FAIL - ') + name)
    if not cond: fails.append(name)

b = Browser(port=9455, profile=r'D:\game\tests\edge-rulepack-0724')
try:
    b.navigate(URL, wait=1.5)
    b.eval("(function(){var s=LC.Game.newGame('rulepack-ui'); LC.Game.beginGame(s,0); LC.state=s; LC.UI.afterNewGame(true); LC.UI.render(); return true;})()")
    # 1) 军团页：防守方略按钮 + 补给线文字；点击「反击」真实改状态
    r = b.eval("""(function(){var s=LC.state,c=s.civs[s.playerCiv]; var a=s.armies.find(function(x){return x.owner===c.id;});
      LC.UI.selArmy=a.id; LC.UI.selTile=a.tile; LC.UI.selArmies=[a.id]; LC.UI.tab='army'; LC.UI.render();
      var txt=document.getElementById('tabContent').textContent;
      var btn=document.querySelector('[data-action="def-tactic"][data-tactic="assault"]');
      if(btn) btn.click();
      var a2=LC.Game.getArmy(s,a.id);
      return {stance: /防守方略/.test(txt), supply: /补给线/.test(txt), clicked: !!btn, tactic: a2.defTactic, doctrine: /军团学说/.test(txt)};})()""")
    check(r['stance'] and r['supply'], 'army panel shows defense-stance card and supply-line text')
    check(r['clicked'] and r['tactic'] == 'assault', 'clicking 反击 button sets defense stance on the army')
    check(r.get('doctrine'), 'army panel shows the tech-unlocked doctrine card')
    # 2) 朝堂页：跨岗交接说明
    court = b.eval("(function(){LC.UI.tab='court'; LC.UI.render(); return document.getElementById('tabContent').textContent;})()") or ''
    check('跨岗调任需交印绶交割费' in court, 'court page explains cross-post fee and one-year handover')
    check('岗位一览' in court and '成长：16–48 岁' in court, 'court page shows post overview and growth guidance')
    check('现任：' in court, 'courtier cards show current-post contribution summary (transfer delta hint)')
    # 3) 外交页：战争目标按钮（夺都/索贡）与当前战事信息
    dip = b.eval("""(function(){var s=LC.state,c=s.civs[s.playerCiv]; var o=s.civs.find(function(x){return x.alive&&x.id!==c.id;});
      LC.UI.tab='diplo'; LC.UI.render();
      var gbtn=document.querySelector('[data-action="declare-war"][data-goal="tribute"][data-civ="'+o.id+'"]');
      if(gbtn) gbtn.click();
      var c2=LC.state.civs[LC.state.playerCiv]; var o2=LC.state.civs[o.id];
      var goal=(c2.warGoals&&c2.warGoals[o.id])?c2.warGoals[o.id].goal:'';
      LC.UI.tab='diplo'; LC.UI.render();
      var txt=document.getElementById('tabContent').textContent||'';
      var hasInd=!!document.querySelector('[data-action="peace-terms"][data-terms="indemnity"]');
      var hasCes=!!document.querySelector('[data-action="peace-terms"][data-terms="cession"]');
      return {goal:goal, war:LC.Game.isWar(LC.state,c2.id,o2.id), exhaust:/厌战/.test(txt), aim:/目标：索贡/.test(txt), hasInd:hasInd, hasCes:hasCes, will:/对方签约意愿/.test(txt)};})()""")
    check(dip.get('war') and dip.get('goal') == 'tribute', 'clicking 索贡 declares war with tribute war goal')
    check(dip.get('exhaust') and dip.get('aim'), 'diplomacy page shows war weariness and war goal')
    check(dip.get('hasInd') and dip.get('hasCes'), 'diplomacy page shows indemnity and cession peace-term buttons')
    check(dip.get('will'), 'diplomacy page explains trade willingness breakdown')
    # 4) 省份页 / 城市页：地方兵源文字；开发省后征募卡出现折扣标记
    prov = b.eval("(function(){LC.UI.tab='prov'; LC.UI.render(); return document.getElementById('tabContent').textContent;})()") or ''
    check('地方兵源' in prov and '本地粮秣' in prov, 'province page shows local manpower discount and grain support')
    local = b.eval("""(function(){var s=LC.state,c=s.civs[s.playerCiv]; var city=LC.Game.getCity(s,c.cities[0]); var prov=LC.Game.provinceOfCity(s,city);
      prov.development=80; prov.adminLevel=5; prov.corruption=0; prov.unrest=0;
      LC.UI.selCity=city.id; LC.UI.tab='city'; LC.UI.render();
      var txt=document.getElementById('tabContent').textContent||'';
      return {disc:/省兵源折扣/.test(txt), local:/地方兵源/.test(txt)};})()""")
    check(local.get('disc') and local.get('local'), 'city page shows provincial recruit discount tag and local military summary')
    # 5) A1 胜利进度 / B14 城市角色 / A4 产出来源
    extra = b.eval("""(function(){var s=LC.state,c=s.civs[s.playerCiv]; var city=LC.Game.getCity(s,c.cities[0]);
      LC.UI.tab='annals'; LC.UI.render(); var at=document.getElementById('tabContent').textContent||'';
      city.buildings.push('granary'); city.buildings.push('aqueduct');
      LC.UI.selCity=city.id; LC.UI.tab='city'; LC.UI.render(); var ct=document.getElementById('tabContent').textContent||'';
      return {vp:/胜利进度/.test(at), role:/粮城/.test(ct), bd:/产出来源/.test(ct)};})()""")
    check(extra.get('vp'), 'annals page shows victory progress card')
    check(extra.get('role') and extra.get('bd'), 'city page shows city role and yield-source breakdown')
    print('0.7.24 RULEPACK UI SUMMARY: %d failures' % len(fails))
finally:
    b.close()
sys.exit(1 if fails else 0)
