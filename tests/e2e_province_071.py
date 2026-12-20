# -*- coding: utf-8 -*-
"""0.7.1 省制 UI 回归：省面板（总督/税率/省军粮/肃贪/全省征募/并省拆省）。"""
import sys, time, json, urllib.parse
sys.path.insert(0, 'tests')
from cdp import Browser

URL = 'file:///D:/game/' + urllib.parse.quote('王冠与山河.html')
fails = []


def check(cond, name):
    print(('PASS - ' if cond else 'FAIL - ') + name)
    if not cond:
        fails.append(name)


b = Browser(port=9429, profile=r'D:\game\tests\edge-prov-071')
try:
    b.navigate(URL, wait=2.0)
    b.eval("(function(){var G=LC.Game,s=G.newGame('prov-ui-071'); G.beginGame(s,0); LC.state=s; LC.UI.afterNewGame(true); LC.UI.render(); return true;})()")
    info = b.eval("""(function(){var s=LC.state,c=s.civs[s.playerCiv]; var pr=LC.Game.provinceListOfCiv(s,c.id)[0];
      return {provs:LC.Game.provinceListOfCiv(s,c.id).length, card:!!document.querySelector('[data-change="prov-view"]'),
        tax:!!document.querySelector('[data-change="prov-tax"]'), grain:!!document.querySelector('[data-change="prov-grain"]'),
        gov:!!document.querySelector('[data-change="prov-governor"]'), recruit:!!document.querySelector('[data-change="prov-recruit"]'),
        anti:!!document.querySelector('[data-action="prov-anti-corrupt"]'), provId:pr?pr.id:''};})()""")
    print(json.dumps(info, ensure_ascii=False))
    check(info['provs'] >= 1 and info['card'], 'province card appears in the city panel')
    check(info['tax'] and info['grain'] and info['gov'] and info['recruit'] and info['anti'], 'province card exposes governor/tax/grain/recruit/anti-corruption controls')

    # 税率、省军粮
    r = b.eval("""(function(){var s=LC.state,c=s.civs[s.playerCiv]; var pr=LC.Game.provinceListOfCiv(s,c.id)[0];
      var tax=document.querySelector('[data-change="prov-tax"]'); if(!tax) return {ok:false};
      tax.value='1.2'; tax.dispatchEvent(new Event('change',{bubbles:true}));
      var grain=document.querySelector('[data-change="prov-grain"]'); if(!grain) return {ok:false, tax:pr.taxRate};
      grain.value='0.5'; grain.dispatchEvent(new Event('change',{bubbles:true}));
      return {ok:true, tax:pr.taxRate, grain:pr.grainRatio};})()""")
    check(abs(r.get('tax', 0) - 1.2) < 1e-9 and abs(r.get('grain', 0) - 0.5) < 1e-9, 'tax rate and province grain ratio changes apply')

    # 总督任命
    r = b.eval("""(function(){var s=LC.state,c=s.civs[s.playerCiv]; var pr=LC.Game.provinceListOfCiv(s,c.id)[0];
      var gov=document.querySelector('[data-change="prov-governor"]'); if(!gov) return {ok:false};
      var opt=[].slice.call(gov.options).filter(function(o){return o.value;})[0]; if(!opt) return {ok:false,msg:'no courtier'};
      gov.value=opt.value; gov.dispatchEvent(new Event('change',{bubbles:true}));
      return {ok:true, gov:pr.governorId, chosen:opt.value};})()""")
    check(r.get('ok') and r.get('gov') == r.get('chosen'), 'province governor can be assigned from the panel')

    # 肃贪
    r = b.eval("""(function(){var s=LC.state,c=s.civs[s.playerCiv]; var pr=LC.Game.provinceListOfCiv(s,c.id)[0]; pr.corruption=60; c.gold=100; LC.UI.render();
      var btn=document.querySelector('[data-action="prov-anti-corrupt"]'); if(!btn) return {ok:false}; btn.click();
      return {ok:true, corr:pr.corruption, gold:c.gold};})()""")
    check(r.get('ok') and r.get('corr') == 35 and r.get('gold') == 75, 'anti-corruption button reduces corruption by 25 for 25 gold')

    # 全省征募
    r = b.eval("""(function(){var s=LC.state,c=s.civs[s.playerCiv]; c.gold=500; c.manpower=300; LC.UI.render();
      var sel=document.querySelector('[data-change="prov-recruit"]'); if(!sel) return {ok:false};
      var opt=[].slice.call(sel.options).filter(function(o){return o.value;})[0]; if(!opt) return {ok:false,msg:'no tpl'};
      var before=0; c.cities.forEach(function(id){var cc=LC.Game.getCity(s,id); if(cc&&cc.kind!=='town') before+=cc.queue.length;});
      sel.value=opt.value; sel.dispatchEvent(new Event('change',{bubbles:true}));
      var after=0; c.cities.forEach(function(id){var cc=LC.Game.getCity(s,id); if(cc&&cc.kind!=='town') after+=cc.queue.length;});
      return {ok:after>before, before:before, after:after};})()""")
    check(r.get('ok') is True, 'province-wide recruitment queues a division in a province city')

    # 拆省按钮存在且可拆（先捏第二城）
    r = b.eval("""(function(){var s=LC.state,c=s.civs[s.playerCiv],G=LC.Game;
      var site=-1; for(var i=0;i<s.tiles.length&&site<0;i++){ if(G.canFoundCity(s,c.id,i)) site=i; }
      if(site<0) return {ok:false,msg:'no site'};
      var settler=G._internal.newArmy(s,c.id,site,{settler:true}); G.foundCity(s,c,settler);
      LC.UI.render();
      return {ok:true, provs:G.provinceListOfCiv(s,c.id).length};})()""")
    check(r.get('ok') is True and r.get('provs', 0) >= 2, 'founding a city creates a second province for merge/split UI')
    r = b.eval("""(function(){var s=LC.state,c=s.civs[s.playerCiv],G=LC.Game; var prs=G.provinceListOfCiv(s,c.id);
      LC.UI.provView=prs[0].id; LC.UI.render();
      var merge=document.querySelector('[data-change="prov-merge"]'); if(!merge) return {ok:false,msg:'no merge select'};
      var opt=[].slice.call(merge.options).filter(function(o){return o.value;})[0]; if(!opt) return {ok:false,msg:'no merge target'};
      merge.value=opt.value; merge.dispatchEvent(new Event('change',{bubbles:true}));
      return {ok:true, provs:G.provinceListOfCiv(s,c.id).length};})()""")
    check(r.get('ok') is True and r.get('provs') == 1, 'merge-province select merges the second province into the first')
    r = b.eval("""(function(){var s=LC.state,c=s.civs[s.playerCiv],G=LC.Game;
      var splitBtn=document.querySelector('[data-action="prov-split"]'); if(!splitBtn) return {ok:false,msg:'no split button'};
      splitBtn.click();
      return {ok:true, provs:G.provinceListOfCiv(s,c.id).length};})()""")
    check(r.get('ok') is True and r.get('provs', 0) == 2, 'split-province button splits a city out into a new province')
finally:
    b.close()

print('PROVINCE UI SUMMARY: %d failures' % len(fails))
sys.exit(1 if fails else 0)
