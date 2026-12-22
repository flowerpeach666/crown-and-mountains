/* 王冠与山河 · 静态内容表（可整表替换成真实历史模组）
 * 单位、建筑、科技、国策、特质、事件全部数据驱动，core 逻辑不写死任何内容。 */
(function (root) {
  'use strict';
  var LC = root.LC = root.LC || {};
  function Y(food, prod, gold, sci, culture) {
    return { food: food || 0, prod: prod || 0, gold: gold || 0, sci: sci || 0, culture: culture || 0 };
  }

  var TERRAIN = {
    ocean:    { id: 'ocean',    name: '深海', color: '#1d3d5c', yields: Y(0, 0, 0),            move: 0, def: 0,  pass: false, water: true,  settle: false, weight: 0 },
    coast:    { id: 'coast',    name: '浅海', color: '#2f6488', yields: Y(1, 0, 1),            move: 0, def: 0,  pass: false, water: true,  settle: false, weight: 1.0 },
    river:    { id: 'river',    name: '河流', color: '#3f86ad', yields: Y(0, 0, 0),            move: 2, def: 0,  pass: false, water: true,  settle: false, weight: 0 },
    lake:     { id: 'lake',     name: '湖泊', color: '#4f8fa8', yields: Y(2, 0, 0),            move: 0, def: 0,  pass: false, water: true,  settle: false, weight: 0 },
    grassland:{ id: 'grassland',name: '草原', color: '#86a35e', yields: Y(2, 0, 0),            move: 1, def: 0,  pass: true,  water: false, settle: true,  weight: 2.0 },
    plains:   { id: 'plains',   name: '平原', color: '#9dab6c', yields: Y(1, 1, 0),            move: 1, def: 5,  pass: true,  water: false, settle: true,  weight: 1.8 },
    desert_plains: { id: 'desert_plains', name: '沙漠平原', color: '#c2a96b', yields: Y(1, 0, 1), move: 1, def: 0, pass: true, water: false, settle: true, weight: 0.7 },
    forest:   { id: 'forest',   name: '森林', color: '#4d774d', yields: Y(1, 2, 0),            move: 2, def: 25, pass: true,  water: false, settle: true,  weight: 1.6 },
    hills:    { id: 'hills',    name: '丘陵', color: '#9d8c63', yields: Y(1, 2, 0),            move: 2, def: 35, pass: true,  water: false, settle: true,  weight: 1.4 },
    mountain: { id: 'mountain', name: '山地', color: '#8d9096', yields: Y(0, 0, 0),            move: 0, def: 0,  pass: false, water: false, settle: false, weight: 0 },
    pass:     { id: 'pass',     name: '关隘', color: '#9b8767', yields: Y(0, 0, 0),            move: 2, def: 45, pass: true,  water: false, settle: false, weight: 0 },
    desert:   { id: 'desert',   name: '荒漠', color: '#dcc58e', yields: Y(0, 0, 1),            move: 1, def: 0,  pass: true,  water: false, settle: true,  weight: 0.6 },
    tundra:   { id: 'tundra',   name: '冻土', color: '#9ba8a6', yields: Y(1, 0, 0),            move: 1, def: 10, pass: true,  water: false, settle: true,  weight: 0.8 },
    marsh:    { id: 'marsh',    name: '沼泽', color: '#58776b', yields: Y(1, 0, 1),            move: 2, def: 10, pass: true,  water: false, settle: false, weight: 0 },
    woodland: { id: 'woodland', name: '疏林', color: '#6f8f5a', yields: Y(1, 1, 0),            move: 2, def: 10, pass: true,  water: false, settle: true,  weight: 0 },
    plateau:  { id: 'plateau',  name: '高原', color: '#a89a7c', yields: Y(0, 2, 0),            move: 2, def: 30, pass: true,  water: false, settle: true,  weight: 0 }
  };

  // 兵种：gold/manpower/prod 为造价，upkeep 为每回合军饷，atk/def 为战斗力，move 为行军力
  var UNIT_TYPES = {
    infantry: { id: 'infantry', name: '步兵',     glyph: '步', gold: 8,  manpower: 8,  prod: 12, upkeep: 0.6, atk: 7,  def: 9,  move: 3, req: null,      desc: '廉价可靠的中坚，攻弱守强。' },
    archer:   { id: 'archer',   name: '弓手',     glyph: '弓', gold: 9,  manpower: 6,  prod: 12, upkeep: 0.6, atk: 11, def: 5,  move: 3, req: null,      desc: '远程输出，近战脆弱。' },
    cavalry:  { id: 'cavalry',  name: '骑兵',     glyph: '骑', gold: 16, manpower: 12, prod: 18, upkeep: 1.2, atk: 16, def: 8,  move: 4, req: 'riding',  desc: '机动与冲击力出众，需要「骑术」。' },
    heavy:    { id: 'heavy',    name: '重甲步卒', glyph: '甲', gold: 15, manpower: 14, prod: 20, upkeep: 1.2, atk: 14, def: 16, move: 2, req: 'iron',    desc: '披甲步卒，攻守兼备但行军迟缓，需要「铁器」。' },
    warship:  { id: 'warship',  name: '战船',     glyph: '舰', gold: 12, manpower: 4,  prod: 22, upkeep: 0.8, atk: 22, def: 15, move: 5, req: 'navigation', desc: '水师主力：海战输出与沿海攻城加成，不能载运陆军。' },
    transport: { id: 'transport', name: '运输船', glyph: '运', gold: 8,  manpower: 2,  prod: 16, upkeep: 0.3, atk: 2,  def: 4,  move: 4, req: 'navigation', desc: '每艘可载运 2 队陆军登船渡海；海战薄弱，需战船护航。' }
  };
  var UNIT_ORDER = ['infantry', 'archer', 'cavalry', 'heavy'];

  // 兵种克制：行＝攻方兵种，列＝对方兵种，数值为战力乘数（对不同兵种按对方兵力占比加权）
  var COUNTER = {
    infantry: { infantry: 1.00, archer: 1.05, cavalry: 1.30, heavy: 0.90 },
    archer:   { infantry: 1.20, archer: 1.00, cavalry: 0.90, heavy: 1.10 },
    cavalry:  { infantry: 0.90, archer: 1.35, cavalry: 1.00, heavy: 0.85 },
    heavy:    { infantry: 1.25, archer: 1.10, cavalry: 1.10, heavy: 1.00 }
  };

  // 会战战术：由玩家在战前评估中三选一；AI 按力量对比自选
  var TACTICS = [
    { id: 'steady',  name: '稳守', desc: '攻势稍缓，自损减少。',            atkMul: 0.95, ownLoss: 0.80, foeLoss: 0.92, ignoreTerrain: false, needCav: 0 },
    { id: 'assault', name: '突击', desc: '全力猛攻，自损增加、破城更快。',  atkMul: 1.10, ownLoss: 1.10, foeLoss: 1.00, ignoreTerrain: false, needCav: 0, dmgMul: 1.10 },
    { id: 'flank',   name: '包抄', desc: '需骑军占比≥25%；无视敌方地形防御。', atkMul: 1.18, ownLoss: 1.00, foeLoss: 1.00, ignoreTerrain: true, needCav: 0.25 }
  ];
  var TACTIC_BY_ID = {};
  TACTICS.forEach(function (t) { TACTIC_BY_ID[t.id] = t; });
  // 0.5.0 战前阵型：atk/def 按野战三阶段（前哨/主力/追击）生效；攻城取主力阶段（索引 1）系数
  var FORMATIONS = [
    { id: 'fengshi', name: '锋矢阵', desc: '前哨攻击 +15%、主力自损 +10%、前哨防御 -5%', atk: [1.15, 1.0, 1.05], def: [0.95, 1.0, 1.0], ownLoss: [1.10, 1.10, 1.0], foeLoss: [1, 1, 1] },
    { id: 'fangyuan', name: '方圆阵', desc: '前哨/主力防御 +15%、攻击 -5%', atk: [0.95, 0.95, 1.0], def: [1.15, 1.15, 1.0], ownLoss: [1, 1, 1], foeLoss: [1, 1, 1] },
    { id: 'heyi', name: '鹤翼阵', desc: '主力/追击攻击 +10%/+15%、前哨防御 -5%', atk: [0.95, 1.10, 1.15], def: [0.95, 1.0, 1.0], ownLoss: [1, 1, 1], foeLoss: [1, 1, 1] }
  ];
  var FORMATION_BY_ID = {};
  FORMATIONS.forEach(function (f) { FORMATION_BY_ID[f.id] = f; });

  // 战略点/特殊地貌：掌控（领有该格）者获得全国修正；地块本身另有产出加成
  var FEATURES = {
    pass:    { id: 'pass',    name: '关隘',   glyph: '关', color: '#c9b184', desc: '群山之间唯一的通道。掌控者：城防 +5%。', mods: { cityDefPct: 0.05 }, tileYield: {} },
    ford:    { id: 'ford',    name: '渡口',   glyph: '渡', color: '#7fb3d6', desc: '大军可在此渡过小河与大河，渡河进攻不受减益。掌控者：金收 +3%。', mods: { goldPct: 0.03 }, tileYield: {} },
    iron:    { id: 'iron',    name: '铁矿',   glyph: '铁', color: '#c1795a', desc: '掌控者：生产 +6%。所在地块额外 +1 生产。', mods: { prodPct: 0.06 }, tileYield: { prod: 1 } },
    horse:   { id: 'horse',   name: '牧马地', glyph: '马', color: '#d2a35f', desc: '掌控者：人力增长 +8%。所在地块额外 +1 粮。', mods: { manpowerPct: 0.08 }, tileYield: { food: 1 } },
    salt:    { id: 'salt',    name: '盐场',   glyph: '盐', color: '#ddd8c9', desc: '掌控者：金收 +8%。所在地块额外 +1 金。', mods: { goldPct: 0.08 }, tileYield: { gold: 1 } },
    grain:   { id: 'grain',   name: '粮仓之地', glyph: '粮', color: '#e0bd5c', desc: '掌控者：粮食产出 +8%。所在地块额外 +1 粮。', mods: { foodPct: 0.08 }, tileYield: { food: 1 } },
    scholar: { id: 'scholar', name: '文脉之地', glyph: '文', color: '#8bb7de', desc: '掌控者：科研 +8%、文化 +5%。所在地块额外 +1 科研。', mods: { sciPct: 0.08, culturePct: 0.05 }, tileYield: { sci: 1 } }
  };
  var FEATURE_IDS = ['iron', 'horse', 'salt', 'grain', 'scholar'];
  var TERRAIN_COMBAT_NOTE = {
    plains: '守方防御 +5%；骑兵攻击 +25%×骑军占比',
    desert_plains: '守方防御 +0%；骑兵攻击 +25%×骑军占比；不可修普通牧场',
    grassland: '守方防御 +0%；骑兵攻击 +25%×骑军占比',
    desert: '守方防御 +0%；骑兵攻击 +25%×骑军占比；产粮为零',
    forest: '守方防御 +25%；骑兵攻击 -30%×骑军占比；行军消耗 2',
    hills: '守方防御 +35%；骑兵攻击 -30%×骑军占比；行军消耗 2',
    tundra: '守方防御 +10%；骑兵攻击 -10%×骑军占比',
    mountain: '不可通行',
    pass: '守方防御 +45%；关隘要冲；骑兵攻击 -35%×骑军占比',
    coast: '浅海，陆军不可通行',
    marsh: '守方防御 +10%；行军消耗 2；不可建城',
    woodland: '守方防御 +10%；行军消耗 2；产粮 1、生产 1',
    plateau: '守方防御 +30%；行军消耗 2；产生产出 2'
  };

  // 0.4 天气：每年轮换（权重令），影响粮食、稳定与战斗；开局为晴好
  var WEATHERS = [
    { id: 'clear',   name: '晴好', glyph: '晴', color: '#e8c56a', weight: 36, desc: '天朗气清，无额外影响。', foodPct: 0, atkPct: 0, defPct: 0, cavPct: 0, stability: 0 },
    { id: 'rain',    name: '甘霖', glyph: '雨', color: '#7fb3d5', weight: 18, desc: '粮食 +8%，骑兵攻击 -10%。', foodPct: 0.08, atkPct: 0, defPct: 0, cavPct: -0.10, stability: 0 },
    { id: 'drought', name: '亢旱', glyph: '旱', color: '#d9a45b', weight: 13, desc: '粮食 -15%，稳定每回合 -0.3。', foodPct: -0.15, atkPct: 0, defPct: 0, cavPct: 0, stability: -0.3 },
    { id: 'snow',    name: '瑞雪', glyph: '雪', color: '#cfe3ef', weight: 12, desc: '粮食 -8%，骑兵攻击 -12%，守方防御 +5%。', foodPct: -0.08, atkPct: 0, defPct: 0.05, cavPct: -0.12, stability: 0 },
    { id: 'fog',     name: '大雾', glyph: '雾', color: '#a9b4bd', weight: 11, desc: '攻方攻击 -8%。', foodPct: 0, atkPct: -0.08, defPct: 0, cavPct: 0, stability: 0 },
    { id: 'cold',    name: '寒潮', glyph: '寒', color: '#9ec5d8', weight: 10, desc: '粮食 -10%，守方防御 +6%。', foodPct: -0.10, atkPct: 0, defPct: 0.06, cavPct: 0, stability: 0 }
  ];
  var WEATHER_BY_ID = {};
  WEATHERS.forEach(function (w) { WEATHER_BY_ID[w.id] = w; });

  // 建筑按城市计，每城每座只能建一次
  var BUILDINGS = [
    { id: 'granary',   name: '粮仓',   cost: 30, req: null,          effects: { food: 2 },                     desc: '每回合 +2 粮产。' },
    { id: 'workshop',  name: '工坊',   cost: 35, req: null,          effects: { prod: 2 },                     desc: '每回合 +2 生产。' },
    { id: 'market',    name: '市集',   cost: 30, req: null,          effects: { gold: 2 },                     desc: '每回合 +2 金收。' },
    { id: 'barracks',  name: '兵营',   cost: 35, req: 'bronze',      effects: { manpower: 2, cityDefPct: 0.05 }, desc: '每回合 +2 人力，城防 +5%。' },
    { id: 'library',   name: '学宫',   cost: 40, req: 'writing',     effects: { sci: 2, culture: 1 },          desc: '每回合 +2 科研、+1 文化。' },
    { id: 'temple',    name: '神庙',   cost: 35, req: 'rites',       effects: { culture: 2 },                  desc: '每回合 +2 文化。' },
    { id: 'walls',     name: '城墙',   cost: 45, req: 'masonry',     effects: { cityDefPct: 0.30 },            desc: '城防 +30%。' },
    { id: 'aqueduct',  name: '水渠',   cost: 45, req: 'irrigation',  effects: { food: 2, growthPct: 0.15 },    desc: '每回合 +2 粮产，人口增长 +15%。' },
    { id: 'courthouse',name: '官署',   cost: 45, req: 'bureaucracy', effects: { gold: 3 },                     desc: '每回合 +3 金收。' },
    { id: 'guildhall', name: '行会公所', cost: 60, req: 'guilds',    effects: { prod: 2, gold: 3 },            desc: '每回合 +2 生产、+3 金收。' },
    { id: 'university',name: '太学',   cost: 65, req: 'academy',     effects: { sci: 3, culture: 1 },          desc: '每回合 +3 科研、+1 文化。' },
    { id: 'bank',      name: '钱庄',   cost: 70, req: 'banking',     effects: { gold: 4 },                     desc: '每回合 +4 金收。' },
    { id: 'port',      name: '港口',   cost: 45, req: 'masonry',     effects: { gold: 2 },                     desc: '须临海而建。每回合 +2 金收；建成后可营造战船，水师可渡浅海。' }
  ];

  // 镇（次级聚落）专精：镇无营造队列，生产按倍率折为金收；可花金升格为城
  // 0.4 世界奇观：全图唯一，先到先得（AI 也会抢）；城市建成后全局生效，随城市易主
  var WONDERS = [
    { id: 'pyramid',    name: '大金字塔',   glyph: '金', color: '#e2c06b', cost: 70, gold: 30, reqTech: ['masonry'],    cond: 'any',       site: { terrain: ['desert', 'desert_plains'], text: '荒漠或沙漠平原' }, mods: { culturePct: 0.12 },                 instant: { prestige: 25 }, desc: '文化 +12%，威望 +25。' },
    { id: 'gardens',    name: '空中花园',   glyph: '园', color: '#89c47a', cost: 65, gold: 25, reqTech: ['masonry'],    cond: 'inland',    site: { terrain: ['grassland', 'plains'], text: '草原或平原' },     mods: { growthPct: 0.15, foodPct: 0.10 },  instant: { stability: 5 }, desc: '增长 +15%、粮食 +10%，稳定 +5。' },
    { id: 'great_wall', name: '万里长城',   glyph: '城', color: '#c9b08a', cost: 75, gold: 30, reqTech: ['bronze'],     cond: 'any',       site: { terrain: ['hills'], text: '丘陵' },                         mods: { cityDefPct: 0.25 },                  instant: { prestige: 15 }, desc: '城防 +25%，威望 +15。' },
    { id: 'library',    name: '皇家图书馆', glyph: '书', color: '#8bb7de', cost: 65, gold: 25, reqTech: ['writing'],    cond: 'any',       site: { terrain: ['grassland', 'plains', 'hills'], text: '草原、平原或丘陵' }, mods: { sciPct: 0.15, culturePct: 0.08 },   instant: { prestige: 12 }, desc: '科研 +15%、文化 +8%，威望 +12。' },
    { id: 'canal',      name: '大运河',     glyph: '渠', color: '#6fb1d6', cost: 70, gold: 30, reqTech: ['masonry'],    cond: 'river',     site: { river: true, text: '相邻河流格的陆地' },                 mods: { goldPct: 0.12, prodPct: 0.08 },     instant: { prestige: 15 }, desc: '金收 +12%、生产 +8%，威望 +15。' },
    { id: 'lighthouse', name: '大灯塔',     glyph: '塔', color: '#f0d38c', cost: 60, gold: 25, reqTech: ['navigation'], cond: 'coastCity', site: { coast: true, text: '相邻浅海或深海的陆地' },             mods: { goldPct: 0.08 },                    instant: { prestige: 20 }, desc: '金收 +8%，威望 +20。' }
  ];
  var WONDER_BY_ID = {};
  WONDERS.forEach(function (w) { WONDER_BY_ID[w.id] = w; });

  var TOWN_SPECS = [
    { id: 'agri',   name: '农本镇', desc: '粮食 +3、人口增长 +30%。', conv: 0 },
    { id: 'mining', name: '矿冶镇', desc: '生产折金倍率 140%。', conv: 0.4 },
    { id: 'trade',  name: '商埠',   desc: '生产折金倍率 160%；人口增长 -15%、城防 -15%。', conv: 0.6 },
    { id: 'fort',   name: '军镇',   desc: '城防 +35%，每年额外 +2 人力。', conv: 0 }
  ];
  var TOWN_SPEC_BY_ID = {};
  TOWN_SPECS.forEach(function (t) { TOWN_SPEC_BY_ID[t.id] = t; });

  // 朝臣任务（与官职/领军/令长互斥）
  var TASKS = [
    { id: 'works',  name: '督造', stat: 'stewardship', desc: '每年为每座城市的生产队列 +0.6 + 治国×0.15 生产。' },
    { id: 'trade',  name: '通商', stat: 'stewardship', desc: '每年 +1 + 治国×0.2 金收。' },
    { id: 'study',  name: '兴学', stat: 'intrigue',    desc: '每年 +1 + 智谋×0.25 科研点、+0.5 文化。' },
    { id: 'pacify', name: '招抚', stat: 'charisma',    desc: '每年 +1 + 魅力×0.2 人力，稳定 +0.15。' },
    { id: 'envoys', name: '出使', stat: 'charisma',    desc: '与未交战诸国关系每年 +0.1+魅力×0.02（至多 50），威望 +0.3。' }
  ];
  var TASK_BY_ID = {};
  TASKS.forEach(function (t) { TASK_BY_ID[t.id] = t; });

  // 地块改良（工程队修建，每格一种；不占城市营造队列）
  var IMPROVEMENTS = {
    farm:    { id: 'farm',    name: '农田', glyph: '田', cost: 8,  terrains: ['plains', 'grassland'], y: { food: 1 }, desc: '+1 粮（普通平原/草原）。' },
    pasture: { id: 'pasture', name: '牧场', glyph: '牧', cost: 8,  terrains: ['grassland', 'plains'], y: { prod: 1 }, desc: '+1 生产（普通平原/草原；沙漠平原与荒漠不可修）。' },
    mine:    { id: 'mine',    name: '矿场', glyph: '矿', cost: 10, terrains: ['hills', 'desert', 'tundra'], y: { prod: 1 }, desc: '+1 生产（丘陵/荒漠/冻土）。' },
    lumber:  { id: 'lumber',  name: '林场', glyph: '林', cost: 10, terrains: ['forest'], y: { prod: 1 }, desc: '+1 生产（森林）。' },
    fort:    { id: 'fort',    name: '堡垒', glyph: '堡', cost: 12, terrains: ['plains', 'grassland', 'forest', 'hills', 'desert', 'tundra'], y: {}, desc: '驻守此格的军队防御 +15%。' },
    // 0.4.4 特殊资源改良（只能在对应资源点上修建；效果与普通改良叠加在资源点地块产出上）
    ironworks:   { id: 'ironworks',   name: '冶铁场', glyph: '铁', cost: 12, terrains: [], feature: 'iron',    y: { prod: 2 },          res: { iron: 2 },  desc: '+2 生产、+2 铁/年（仅可建于铁矿上；底子产出另计）。' },
    horsefarm:   { id: 'horsefarm',   name: '军马场', glyph: '马', cost: 12, terrains: [], feature: 'horse',   y: { food: 1, prod: 1 }, res: { horse: 2 }, desc: '+1 粮、+1 生产、+2 马/年（仅可建于牧马地上；底子产出另计）。' },
    saltwell:    { id: 'saltwell',    name: '盐井',   glyph: '盐', cost: 12, terrains: [], feature: 'salt',    y: { gold: 2 },          res: { salt: 2 },  desc: '+2 金、+2 盐/年（仅可建于盐场上；底子产出另计）。' },
    stategranary:{ id: 'stategranary',name: '官仓',   glyph: '仓', cost: 12, terrains: [], feature: 'grain',   y: { food: 2 },          res: { grain: 2 }, desc: '+2 粮、+2 粮（军粮库存）/年（仅可建于粮仓之地上；底子产出另计）。' },
    shuyuan:     { id: 'shuyuan',     name: '书院',   glyph: '书', cost: 15, terrains: [], feature: 'scholar', y: { sci: 1, culture: 1 }, desc: '+1 科研、+1 文化（仅可建于文脉之地上）。' }
  };
  var IMPROVEMENT_BY_ID = IMPROVEMENTS;

  // ===== 0.6A 战略资源 =====
  // 铁、马＝战略资源；盐＝经济资源（更值钱，后续可扩茶/丝绸/酒）；粮＝人口增长＋军粮＋可贸易余粮。
  var RESOURCES = {
    iron:  { id: 'iron',  name: '铁', seal: '铁', kind: 'strategic', cap: 80,  revealTech: 'iron',        price: 8,  color: '#c1795a', unit: '锭', desc: '战略资源：征募、维护重甲步卒；可出售或预售产出。' },
    horse: { id: 'horse', name: '马', seal: '马', kind: 'strategic', cap: 60,  revealTech: 'riding',      price: 10, color: '#d2a35f', unit: '匹', desc: '战略资源：征募、维护骑兵；可出售或预售产出。' },
    salt:  { id: 'salt',  name: '盐', seal: '盐', kind: 'economic',  cap: 60,  revealTech: 'currency',    price: 18, color: '#ddd8c9', unit: '石', desc: '经济资源：每城基础产出，可出售或预售，价格高于粮。' },
    grain: { id: 'grain', name: '粮', seal: '粮', kind: 'grain',     cap: 300, revealTech: 'agriculture', price: 3,  color: '#e0bd5c', unit: '石', desc: '人口增长＋军粮＋可贸易余粮：每年粮产按比例转军粮，余粮可出售或预售。' },
    // 0.7.3 奢侈品（文明6式经济资源）：每城少量产出、价格高，靠城市与资源点积累
    silk:  { id: 'silk',  name: '丝绸', seal: '丝', kind: 'luxury', cap: 50, revealTech: null, price: 26, color: '#d9a0b8', unit: '匹', desc: '奢侈品：每城少量产出、售价高；可出售或预售产出。' },
    tea:   { id: 'tea',   name: '茶叶', seal: '茶', kind: 'luxury', cap: 50, revealTech: null, price: 22, color: '#8fb56e', unit: '担', desc: '奢侈品：每城少量产出、售价高；可出售或预售产出。' },
    wine:  { id: 'wine',  name: '美酒', seal: '酒', kind: 'luxury', cap: 50, revealTech: null, price: 24, color: '#b8657a', unit: '坛', desc: '奢侈品：每城少量产出、售价高；可出售或预售产出。' }
  };
  var RESOURCE_ORDER = ['iron', 'horse', 'salt', 'grain', 'silk', 'tea', 'wine'];
  var RESOURCE_GRADES = {
    scarce:  { id: 'scarce',  name: '稀缺', yield: 1, weight: 30 },
    average: { id: 'average', name: '平庸', yield: 2, weight: 40 },
    rich:    { id: 'rich',    name: '丰富', yield: 3, weight: 22 },
    surplus: { id: 'surplus', name: '盈余', yield: 5, weight: 8 }
  };
  var RESOURCE_GRADE_ORDER = ['scarce', 'average', 'rich', 'surplus'];
  var RESOURCE_FEATURE_RES = { iron: 'iron', horse: 'horse', salt: 'salt', grain: 'grain' };
  var RESOURCE_RECRUIT_COST = { heavy: { iron: 3 }, cavalry: { horse: 2 } };
  var RESOURCE_UPKEEP = { heavy: { iron: 1 }, cavalry: { horse: 1 } };
  var ARMY_GRAIN_UPKEEP = 0.4;
  var GRAIN_RATIO_DEFAULT = 0.3, GRAIN_RATIO_MAX = 0.8, GRAIN_RATIO_STEP = 0.1;
  var RESOURCE_INIT = { iron: 12, horse: 8, salt: 8, grain: 60, silk: 4, tea: 4, wine: 4 };

  // 科技四纪元。mods 为累积百分比修正（0.1 = +10%），instant 为完成时一次性奖励
  var TECHS = [
    { id: 'navigation', name: '航海术', era: 2, cost: 55, req: ['masonry'], mods: { goldPct: 0.05 }, desc: '造船航海之术。金收 +5%，解锁战船与运输船（需先在临海城建港口）；陆军也可涉渡大河（多耗 2 行军力）。' },
    { id: 'seafaring',  name: '远洋术', era: 3, cost: 75, req: ['navigation'], mods: { goldPct: 0.05 }, desc: '罗盘牵星，涉彼重洋。金收 +5%，水师可驶入深海格。' },
    // 第一纪元 · 萌芽
    { id: 'agriculture', name: '农耕术', era: 1, cost: 25, req: [], mods: { foodPct: 0.10 }, desc: '选育良种，推广轮作。粮食产出 +10%。' },
    { id: 'writing',     name: '文字',   era: 1, cost: 30, req: [], mods: { sciPct: 0.10 }, unlock: ['library'], desc: '结绳记事变为刻写文书。科研 +10%，解锁学宫。' },
    { id: 'bronze',      name: '青铜铸造', era: 1, cost: 30, req: [], mods: { armyAtkPct: 0.08 }, unlock: ['barracks'], desc: '熔铜为兵。陆军攻击 +8%，解锁兵营。' },
    { id: 'rites',       name: '礼制',   era: 1, cost: 30, req: [], mods: { culturePct: 0.10 }, unlock: ['temple'], desc: '定尊卑、明祭祀。文化 +10%，解锁神庙。' },
    { id: 'currency',    name: '铸币',   era: 1, cost: 35, req: [], mods: { goldPct: 0.10 }, desc: '统一币制，商旅称便。金收 +10%。' },
    // 第二纪元 · 古典
    { id: 'riding',      name: '骑术',   era: 2, cost: 55, req: ['bronze'], mods: { armyAtkPct: 0.05 }, unlock: ['cavalry'], desc: '驯马备鞍，编练骑队。攻击 +5%，解锁骑兵。' },
    { id: 'irrigation',  name: '灌溉',   era: 2, cost: 60, req: ['agriculture'], mods: { foodPct: 0.10, growthPct: 0.10 }, unlock: ['aqueduct'], desc: '开渠引水。粮食 +10%、增长 +10%，解锁水渠。' },
    { id: 'masonry',     name: '营造术', era: 2, cost: 60, req: ['bronze'], mods: { prodPct: 0.10, cityDefPct: 0.10 }, unlock: ['walls'], desc: '版筑夯土，城郭益固。生产 +10%、城防 +10%，解锁城墙。' },
    { id: 'iron',        name: '铁器',   era: 2, cost: 70, req: ['bronze'], mods: { armyAtkPct: 0.10, prodPct: 0.05 }, unlock: ['heavy'], desc: '熟铁锻打，农具兵器俱利。攻击 +10%、生产 +5%，解锁重甲步卒。' },
    { id: 'bureaucracy', name: '官僚制', era: 2, cost: 75, req: ['writing'], mods: { goldPct: 0.12 }, instant: { stability: 5 }, unlock: ['courthouse'], desc: '设官分职，考课黜陟。金收 +12%，解锁官署。' },
    { id: 'philosophy',  name: '百家争鸣', era: 2, cost: 75, req: ['writing', 'rites'], mods: { sciPct: 0.15, culturePct: 0.10 }, desc: '处士横议，学派并起。科研 +15%、文化 +10%。' },
    // 第三纪元 · 封建
    { id: 'engineering', name: '攻城术', era: 3, cost: 110, req: ['masonry', 'iron'], mods: { siegePct: 0.20 }, desc: '云梯、冲车、投石之具。攻城伤害 +20%。' },
    { id: 'guilds',      name: '行会',   era: 3, cost: 110, req: ['currency', 'bureaucracy'], mods: { goldPct: 0.15, prodPct: 0.10 }, unlock: ['guildhall'], desc: '匠户结社，百工竞巧。金收 +15%、生产 +10%，解锁行会公所。' },
    { id: 'stirrups',    name: '马镫',   era: 3, cost: 115, req: ['riding', 'iron'], mods: { armyAtkPct: 0.12 }, desc: '双镫既具，马上挥击自如。陆军攻击 +12%。' },
    { id: 'academy',     name: '书院',   era: 3, cost: 115, req: ['philosophy', 'bureaucracy'], mods: { sciPct: 0.15 }, unlock: ['university'], desc: '聚徒讲学，藏书刻经。科研 +15%，解锁太学。' },
    { id: 'banking',     name: '银行',   era: 3, cost: 130, req: ['guilds'], mods: { goldPct: 0.15 }, unlock: ['bank'], desc: '汇兑、放贷、生息。金收 +15%，解锁钱庄。' },
    { id: 'strategy',    name: '兵法',   era: 3, cost: 110, req: ['iron'], mods: { armyDefPct: 0.12, cityDefPct: 0.10 }, desc: '兵者诡道，先为不可胜。陆军防御 +12%、城防 +10%。' },
    // 第四纪元 · 盛世
    { id: 'printing',    name: '印刷术', era: 4, cost: 190, req: ['academy'], mods: { sciPct: 0.20, culturePct: 0.15 }, desc: '雕版既成，典籍流布。科研 +20%、文化 +15%。' },
    { id: 'gunpowder',   name: '火药',   era: 4, cost: 200, req: ['engineering', 'strategy'], mods: { armyAtkPct: 0.15 }, desc: '硝石硫黄，震天动地。陆军攻击 +15%。' },
    { id: 'exam',        name: '科举取士', era: 4, cost: 190, req: ['academy', 'bureaucracy'], mods: { sciPct: 0.10, goldPct: 0.10 }, instant: { manpower: 20, stability: 5 }, desc: '以文取士，寒门可进。科研 +10%、金收 +10%。' },
    { id: 'nationalism', name: '家国一体', era: 4, cost: 200, req: ['stirrups', 'exam'], mods: { manpowerPct: 0.20, armyDefPct: 0.10 }, instant: { stability: 8 }, desc: '编户与国同休，耕战一体。人力 +20%、防御 +10%。' },
    // 第五纪元 · 鼎盛（0.7.3 后期科技：让第 100～200 年仍有可研究项目）
    { id: 'papermoney',  name: '交子纸币', era: 5, cost: 160, req: ['banking', 'printing'], mods: { goldPct: 0.15, sciPct: 0.05 }, instant: { prestige: 10 }, desc: '以纸代钱，汇兑通行。金收 +15%、科研 +5%，威望 +10。' },
    { id: 'astronomy',   name: '天文历法', era: 5, cost: 160, req: ['academy', 'printing'], mods: { sciPct: 0.15, foodPct: 0.08 }, desc: '观象授时，历法渐密。科研 +15%、粮食 +8%。' },
    { id: 'cannon',      name: '火炮',     era: 5, cost: 170, req: ['gunpowder', 'iron'], mods: { armyAtkPct: 0.10, siegePct: 0.20 }, desc: '铸炮攻城的利器。陆军攻击 +10%、攻城伤害 +20%。' },
    { id: 'standing_army', name: '常备新军', era: 5, cost: 170, req: ['nationalism', 'gunpowder'], mods: { armyDefPct: 0.12, manpowerPct: 0.10 }, instant: { manpower: 30 }, desc: '募练新军，衣粮足备。防御 +12%、人力 +10%，立得 30 人力。' },
    { id: 'agronomy',    name: '农书水利', era: 5, cost: 160, req: ['irrigation', 'printing'], mods: { foodPct: 0.15, growthPct: 0.08 }, desc: '刊行农书，广修陂塘。粮食 +15%、人口增长 +8%。' },
    { id: 'code_law',    name: '成文法典', era: 5, cost: 160, req: ['exam', 'bureaucracy'], mods: { goldPct: 0.10, prodPct: 0.08 }, instant: { stability: 6 }, desc: '律令颁行天下。金收 +10%、生产 +8%，稳定 +6。' },
    { id: 'porcelain',   name: '名窑工艺', era: 5, cost: 160, req: ['guilds', 'printing'], mods: { goldPct: 0.15, culturePct: 0.10 }, desc: '窑火不熄，器成天下。金收 +15%、文化 +10%。' },
    { id: 'medicine',    name: '医典本草', era: 5, cost: 160, req: ['academy', 'irrigation'], mods: { growthPct: 0.12, manpowerPct: 0.10 }, desc: '编修医典，普施药方。人口增长 +12%、人力 +10%。' }
  ];
  var ERA_NAMES = { 1: '第一纪元 · 萌芽', 2: '第二纪元 · 古典', 3: '第三纪元 · 封建', 4: '第四纪元 · 盛世', 5: '第五纪元 · 鼎盛' };
  // 0.5.1：科技成本曲线后移（不再 60～100 年点满；早期保持便宜，后期更重）
  TECHS.forEach(function (t) {
    var mult = t.era === 5 ? 15.0 : (t.era === 4 ? 12.0 : (t.era === 3 ? 4.0 : (t.era === 2 ? 1.6 : 1.0)));
    t.cost = Math.round(t.cost * mult);
  });

  var MOD_LABELS = {
    foodPct: '粮食产出', prodPct: '生产', goldPct: '金收', sciPct: '科研', culturePct: '文化',
    manpowerPct: '人力增长', armyAtkPct: '陆军攻击', armyDefPct: '陆军防御',
    growthPct: '人口增长', cityDefPct: '城防', siegePct: '攻城伤害', giftBonus: '赠礼效果'
  };
  var EFFECT_LABELS = {
    gold: '金', manpower: '人力', prestige: '威望', stability: '稳定', sci: '科研进度',
    culture: '文化', courtOpinion: '朝臣好感', relationsAll: '列国关系'
  };

  // 国策树：四条支线，每支 5 层；同层多节点互斥
  var FOCUS_BRANCHES = [
    {
      id: 'governance', name: '内政', color: '#c9a45c',
      nodes: [
        { id: 'g1', tier: 1, name: '编户齐民', cost: 3, req: [], mods: { manpowerPct: 0.15 }, desc: '清查户口，登记丁壮。人力增长 +15%。' },
        { id: 'g2', tier: 2, name: '劝课农桑', cost: 3, req: ['g1'], mods: { foodPct: 0.10, growthPct: 0.05 }, desc: '郡守岁课农桑。粮食 +10%、人口增长 +5%。' },
        { id: 'g3a', tier: 3, name: '轻徭薄赋', cost: 4, req: ['g2'], excl: ['g3b'], mods: { growthPct: 0.15, foodPct: 0.05 }, instant: { stability: 5 }, desc: '与民休息。增长 +15%、粮食 +5%，稳定 +5。' },
        { id: 'g3b', tier: 3, name: '盐铁官营', cost: 4, req: ['g2'], excl: ['g3a'], mods: { goldPct: 0.15, prodPct: 0.05 }, instant: { stability: -3 }, desc: '官收官卖。金收 +15%、生产 +5%，稳定 -3。' },
        { id: 'g4', tier: 4, name: '兴修水利', cost: 4, req: [], reqAny: ['g3a', 'g3b'], mods: { foodPct: 0.10, growthPct: 0.10 }, desc: '浚河筑陂，旱涝有备。粮食 +10%、增长 +10%。' },
        { id: 'g5', tier: 5, name: '变法图强', cost: 5, req: ['g4'], excl: ['r2', 't2'], mods: { sciPct: 0.10, goldPct: 0.10, prodPct: 0.10 }, desc: '更法立制，富国强兵。科研、金收、生产各 +10%。' },
        { id: 'g6', tier: 6, name: '官制革新', cost: 6, req: ['g5'], mods: { sciPct: 0.08, goldPct: 0.08, prodPct: 0.08 }, instant: { stability: 5 }, desc: '厘定官制，考课责实。科研、金收、生产各 +8%，稳定 +5。' },
        { id: 'g7', tier: 7, name: '百年基业', cost: 8, req: ['g6'], mods: { foodPct: 0.12, growthPct: 0.08, goldPct: 0.10 }, instant: { prestige: 20 }, desc: '仓廪充实，府库有余。粮食 +12%、增长 +8%、金收 +10%，威望 +20。' },
        { id: 'g8', tier: 8, name: '政通人和', cost: 12, req: ['g7'], mods: { goldPct: 0.12, prodPct: 0.12, growthPct: 0.10 }, instant: { stability: 8, prestige: 25 }, desc: '（后期国策）政令畅通，百姓安乐。金收、生产各 +12%、增长 +10%，稳定 +8，威望 +25。' }
      ]
    },
    {
      id: 'military', name: '军事', color: '#c0584b',
      nodes: [
        { id: 'm1', tier: 1, name: '什伍之制', cost: 3, req: [], mods: { armyDefPct: 0.10, manpowerPct: 0.05 }, desc: '五人为伍，十人为什。防御 +10%、人力 +5%。' },
        { id: 'm2', tier: 2, name: '常备军制', cost: 3, req: ['m1'], mods: { armyAtkPct: 0.10, manpowerPct: 0.10 }, instant: { manpower: 15 }, desc: '募兵为业，训练有素。攻击 +10%、人力 +10%，立得 15 人力。' },
        { id: 'm3a', tier: 3, name: '铁骑纵横', cost: 4, req: ['m2'], excl: ['m3b'], mods: { armyAtkPct: 0.15 }, instant: { prestige: 8 }, desc: '以骑制胜。攻击 +15%，威望 +8。' },
        { id: 'm3b', tier: 3, name: '坚壁清野', cost: 4, req: ['m2'], excl: ['m3a'], mods: { armyDefPct: 0.15, cityDefPct: 0.15 }, desc: '深沟高垒。防御 +15%、城防 +15%。' },
        { id: 'm4', tier: 4, name: '军功爵制', cost: 4, req: [], reqAny: ['m3a', 'm3b'], mods: { armyAtkPct: 0.10 }, instant: { prestige: 12, stability: -3 }, desc: '斩首授爵，士卒用命。攻击 +10%，威望 +12，稳定 -3。' },
        { id: 'm5', tier: 5, name: '帝国陆军', cost: 5, req: ['m4'], mods: { armyAtkPct: 0.15, armyDefPct: 0.10 }, instant: { manpower: 30 }, desc: '车步骑俱备，号令统一。攻击 +15%、防御 +10%，立得 30 人力。' },
        { id: 'm6', tier: 6, name: '参谋本部', cost: 7, req: ['m5'], mods: { armyAtkPct: 0.12, armyDefPct: 0.08 }, instant: { manpower: 15 }, desc: '运筹帷幄，节制诸军。攻击 +12%、防御 +8%，立得 15 人力。' },
        { id: 'm7', tier: 7, name: '举国动员', cost: 9, req: ['m6'], mods: { manpowerPct: 0.20, armyAtkPct: 0.10, armyDefPct: 0.08 }, instant: { manpower: 40 }, desc: '全民皆兵，举国同仇。人力 +20%、攻击 +10%、防御 +8%，立得 40 人力。' },
        { id: 'm8', tier: 8, name: '天下强军', cost: 12, req: ['m7'], mods: { armyAtkPct: 0.12, armyDefPct: 0.10, manpowerPct: 0.10 }, instant: { prestige: 20, manpower: 30 }, desc: '（后期国策）兵甲甲于列国。攻击 +12%、防御 +10%、人力 +10%，威望 +20，立得 30 人力。' }
      ]
    },
    {
      id: 'culture', name: '文教', color: '#5b8bb8',
      nodes: [
        { id: 'c1', tier: 1, name: '设学宫', cost: 3, req: [], mods: { sciPct: 0.10 }, desc: '建学宫，聚生徒。科研 +10%。' },
        { id: 'c2', tier: 2, name: '察举贤才', cost: 3, req: ['c1'], mods: { sciPct: 0.05, culturePct: 0.05 }, instant: { stability: 3 }, desc: '乡举里选，贤者在位。科研、文化各 +5%，稳定 +3。' },
        { id: 'c3a', tier: 3, name: '独尊一学', cost: 4, req: ['c2'], excl: ['c3b'], mods: { sciPct: 0.15 }, instant: { stability: 6 }, desc: '罢黜异说，定于一尊。科研 +15%，稳定 +6。' },
        { id: 'c3b', tier: 3, name: '百家争鸣', cost: 4, req: ['c2'], excl: ['c3a'], mods: { culturePct: 0.20, sciPct: 0.10 }, desc: '广开言路，学派并兴。文化 +20%、科研 +10%。' },
        { id: 'c4', tier: 4, name: '编修史书', cost: 4, req: [], reqAny: ['c3a', 'c3b'], mods: { culturePct: 0.15 }, instant: { prestige: 10, stability: 3 }, desc: '立史馆，修国史。文化 +15%，威望 +10，稳定 +3。' },
        { id: 'c5', tier: 5, name: '文治昌明', cost: 5, req: ['c4'], mods: { sciPct: 0.15, culturePct: 0.15 }, instant: { stability: 5 }, desc: '礼乐兴，教化行。科研、文化各 +15%，稳定 +5。' },
        { id: 'c6', tier: 6, name: '礼乐制度', cost: 7, req: ['c5'], policySlots: 2, mods: { culturePct: 0.20, sciPct: 0.08 }, instant: { stability: 5, prestige: 10 }, desc: '制礼作乐，教化四方。文化 +20%、科研 +8%；政策卡槽 +2，稳定 +5，威望 +10。' },
        { id: 'c7', tier: 7, name: '文明昌盛', cost: 9, req: ['c6'], mods: { culturePct: 0.25, sciPct: 0.10 }, instant: { prestige: 20 }, desc: '典章文物，甲于天下。文化 +25%、科研 +10%，威望 +20。' },
        { id: 'c8', tier: 8, name: '万世文教', cost: 12, req: ['c7'], mods: { culturePct: 0.15, sciPct: 0.10, growthPct: 0.05 }, instant: { culture: 80, prestige: 20 }, desc: '（后期国策）教化远播，文脉不绝。文化 +15%、科研 +10%、增长 +5%，立得 80 文化，威望 +20。' }
      ]
    },
    {
      id: 'expansion', name: '霸业', color: '#9878bd',
      nodes: [
        { id: 'e1', tier: 1, name: '屯田戍边', cost: 3, req: [], mods: { foodPct: 0.05, manpowerPct: 0.10 }, desc: '兵农合一，边地自给。粮食 +5%、人力 +10%。' },
        { id: 'e2', tier: 2, name: '远交近攻', cost: 3, req: ['e1'], mods: { giftBonus: 0.50 }, instant: { prestige: 5 }, desc: '结远邻而攻近敌。赠礼效果 +50%，威望 +5。' },
        { id: 'e3a', tier: 3, name: '开疆拓土', cost: 4, req: ['e2'], excl: ['e3b'], mods: { armyAtkPct: 0.10 }, instant: { manpower: 20 }, desc: '以攻为守。攻击 +10%，立得 20 人力。' },
        { id: 'e3b', tier: 3, name: '守成之主', cost: 4, req: ['e2'], excl: ['e3a'], mods: { growthPct: 0.10, prodPct: 0.10 }, instant: { stability: 6 }, desc: '固本培元。增长 +10%、生产 +10%，稳定 +6。' },
        { id: 'e4', tier: 4, name: '四方来朝', cost: 4, req: [], reqAny: ['e3a', 'e3b'], mods: { goldPct: 0.10, culturePct: 0.10 }, instant: { prestige: 20 }, desc: '威德远播。金收、文化各 +10%，威望 +20。' },
        { id: 'e5', tier: 5, name: '天下共主', cost: 6, req: ['e4'], excl: ['d2'], mods: { armyAtkPct: 0.10, armyDefPct: 0.10, sciPct: 0.10, goldPct: 0.10 }, instant: { prestige: 30 }, desc: '九合诸侯，一匡天下。四维各 +10%，威望 +30。' },
        { id: 'e6', tier: 6, name: '郡县天下', cost: 7, req: ['e5'], mods: { goldPct: 0.10, prodPct: 0.10, culturePct: 0.08 }, instant: { prestige: 10 }, desc: '车同轨、书同文。金收、生产各 +10%，文化 +8%，威望 +10。' },
        { id: 'e7', tier: 7, name: '万国来朝', cost: 9, req: ['e6'], mods: { goldPct: 0.12, culturePct: 0.12, giftBonus: 0.30 }, instant: { prestige: 30 }, desc: '四夷宾服，万国来朝。金收、文化各 +12%，赠礼效果 +30%，威望 +30。' },
        { id: 'e8', tier: 8, name: '四海一家', cost: 12, req: ['e7'], mods: { goldPct: 0.10, prodPct: 0.08, culturePct: 0.10, giftBonus: 0.20 }, instant: { prestige: 30 }, desc: '（后期国策）天下一家，四海同风。金收 +10%、生产 +8%、文化 +10%，赠礼效果 +20%，威望 +30。' }
      ]
    },
    {
      id: 'reform', name: '法家 · 变法', color: '#b07a4a',
      nodes: [
        { id: 'r1', tier: 1, name: '刑名之学', cost: 3, req: [], mods: { sciPct: 0.05, goldPct: 0.05 }, desc: '明定法令，综核名实。科研、金收各 +5%。' },
        { id: 'r2', tier: 2, name: '富国强兵', cost: 4, req: ['r1'], excl: ['g5'], mods: { goldPct: 0.10, prodPct: 0.05, armyAtkPct: 0.05 }, desc: '以法致富，以法强兵。金收 +10%、生产 +5%、攻击 +5%。与内政「变法图强」互斥。' },
        { id: 'r3', tier: 3, name: '令行禁止', cost: 6, req: ['r2'], mods: { goldPct: 0.10, prodPct: 0.10, armyDefPct: 0.06 }, instant: { stability: 5 }, desc: '（支线后期）法立而令行。金收、生产各 +10%、防御 +6%，稳定 +5。' }
      ]
    },
    {
      id: 'diplomacy', name: '纵横 · 邦交', color: '#7f8fbd',
      nodes: [
        { id: 'd1', tier: 1, name: '合纵连横', cost: 3, req: [], mods: { giftBonus: 0.25, culturePct: 0.03 }, desc: '结盟而制敌。赠礼效果 +25%，文化 +3%。' },
        { id: 'd2', tier: 2, name: '纵横捭阖', cost: 4, req: ['d1'], excl: ['e5'], mods: { giftBonus: 0.50, goldPct: 0.05, culturePct: 0.05 }, instant: { prestige: 15 }, desc: '一怒而诸侯惧，安居而天下熄。赠礼效果 +50%，金收、文化各 +5%，威望 +15。与霸业「天下共主」互斥。' },
        { id: 'd3', tier: 3, name: '纵横天下', cost: 6, req: ['d2'], mods: { giftBonus: 0.30, goldPct: 0.08, culturePct: 0.08 }, instant: { prestige: 10 }, desc: '（支线后期）纵横之士，游说列国。赠礼效果 +30%，金收、文化各 +8%，威望 +10。' }
      ]
    },
    {
      id: 'commerce', name: '货殖 · 商工', color: '#c9a25c',
      nodes: [
        { id: 't1', tier: 1, name: '通商惠工', cost: 3, req: [], mods: { goldPct: 0.05, prodPct: 0.03 }, desc: '关市无扰，百工乐业。金收 +5%、生产 +3%。' },
        { id: 't2', tier: 2, name: '平准均输', cost: 4, req: ['t1'], excl: ['g5'], mods: { goldPct: 0.10, prodPct: 0.05, growthPct: 0.03 }, desc: '均输平准，财货流通。金收 +10%、生产 +5%、增长 +3%。与内政「变法图强」互斥。' },
        { id: 't3', tier: 3, name: '百业俱兴', cost: 6, req: ['t2'], mods: { goldPct: 0.12, prodPct: 0.08, growthPct: 0.05 }, instant: { gold: 50 }, desc: '（支线后期）商工并盛。金收 +12%、生产 +8%、增长 +5%，立得 50 金。' }
      ]
    }
  ];
  // 0.4 历史文明风味国策：满足条件后解锁；每国只能择定一条文化认同（三选一，同层互斥）
  var FLAVOR_FOCUS = [
    {
      id: 'flavor_rome', name: '罗马 · 内海帝国', color: '#b0503f', flavor: true, cond: 'rome',
      condDesc: '拥有至少 2 座临海城市、建成至少 1 座港口，且水师 ≥ 2 艘',
      nodes: [
        { id: 'ro1', tier: 1, name: '军团大道', cost: 3, req: [], mods: { armyDefPct: 0.08, goldPct: 0.05 }, desc: '条条大路通罗马。防御 +8%、金收 +5%。' },
        { id: 'ro2', tier: 2, name: '内海舰队', cost: 4, req: ['ro1'], mods: { goldPct: 0.10, armyAtkPct: 0.05 }, desc: '我们的海。金收 +10%、攻击 +5%。' },
        { id: 'ro3', tier: 3, name: '罗马和平', cost: 5, req: ['ro2'], mods: { culturePct: 0.15, sciPct: 0.05 }, instant: { prestige: 20, stability: 5 }, desc: '条条大路皆通法治。文化 +15%、科研 +5%，威望 +20、稳定 +5。' }
      ]
    },
    {
      id: 'flavor_egypt', name: '埃及 · 尼罗河的赠礼', color: '#c9a45c', flavor: true, cond: 'egypt',
      condDesc: '拥有至少 3 座城市，且领有 1 处「粮仓之地」战略点',
      nodes: [
        { id: 'eg1', tier: 1, name: '灌溉工程', cost: 3, req: [], mods: { foodPct: 0.15, growthPct: 0.08 }, desc: '引水灌田。粮食 +15%、增长 +8%。' },
        { id: 'eg2', tier: 2, name: '金字塔群', cost: 4, req: ['eg1'], mods: { culturePct: 0.15 }, instant: { prestige: 15 }, desc: '事死如生。文化 +15%、威望 +15。' },
        { id: 'eg3', tier: 3, name: '法老粮仓', cost: 5, req: ['eg2'], mods: { growthPct: 0.12, foodPct: 0.10 }, instant: { manpower: 20 }, desc: '七年丰年、七年荒年皆有所备。增长 +12%、粮食 +10%，立得 20 人力。' }
      ]
    },
    {
      id: 'flavor_han', name: '华夏 · 礼乐天下', color: '#b0503f', flavor: true, cond: 'han',
      condDesc: '已研究至少 5 项科技，且建成至少 1 座学宫或图书馆等文教建筑',
      nodes: [
        { id: 'ha1', tier: 1, name: '史官制度', cost: 3, req: [], mods: { sciPct: 0.10, culturePct: 0.08 }, desc: '左史记言，右史记事。科研 +10%、文化 +8%。' },
        { id: 'ha2', tier: 2, name: '郡县制', cost: 4, req: ['ha1'], mods: { goldPct: 0.10, prodPct: 0.10 }, desc: '海内为郡县。金收 +10%、生产 +10%。' },
        { id: 'ha3', tier: 3, name: '天下秩序', cost: 5, req: ['ha2'], mods: { sciPct: 0.05, culturePct: 0.05 }, instant: { prestige: 25, stability: 5 }, desc: '书同文，车同轨。科研、文化各 +5%，威望 +25、稳定 +5。' }
      ]
    }
  ];
  var FLAVOR_FOCUS_BY_ID = {};
  FLAVOR_FOCUS.forEach(function (b) { FLAVOR_FOCUS_BY_ID[b.id] = b; });
  var FOCUS_BY_ID = {};
  FOCUS_BRANCHES.concat(FLAVOR_FOCUS).forEach(function (b) {
    b.nodes.forEach(function (n) {
      n.branchId = b.id; n.branchName = b.name; n.color = b.color; if (b.flavor) n.flavor = b.id;
      FOCUS_BY_ID[n.id] = n;
    });
  });
  // 0.5.1：国策成本按层后移，深层显著更贵
  var FOCUS_TIER_COSTS = { 1: 4, 2: 4, 3: 6, 4: 7, 5: 10, 6: 13, 7: 16, 8: 12 };
  FOCUS_BRANCHES.concat(FLAVOR_FOCUS).forEach(function (b) {
    b.nodes.forEach(function (n) { if (FOCUS_TIER_COSTS[n.tier]) n.cost = FOCUS_TIER_COSTS[n.tier]; });
  });

  var TRAITS = {
    brave:      { id: 'brave',      name: '勇武',   desc: '临阵不退。勇武+3、武略+2，所率军队攻击+5%。', stats: { prowess: 3, martial: 2 }, mods: { armyAtkPct: 0.05 } },
    calm:       { id: 'calm',       name: '沉稳',   desc: '老成持重。治国+2、魅力+1，生产+4%、增长+3%。', stats: { stewardship: 2, charisma: 1 }, mods: { prodPct: 0.04, growthPct: 0.03 } },
    cruel:      { id: 'cruel',      name: '暴虐',   desc: '严刑峻法。智谋+3，攻击+10%、金收+8%。', stats: { intrigue: 3 }, mods: { armyAtkPct: 0.10, goldPct: 0.08 } },
    benevolent: { id: 'benevolent', name: '仁厚',   desc: '宽以待民。魅力+3、增长+10%、粮食+5%。', stats: { charisma: 3 }, mods: { growthPct: 0.10, foodPct: 0.05 } },
    suspicious: { id: 'suspicious', name: '多疑',   desc: '草木皆兵。智谋+3、科研+5%、防御+4%。', stats: { intrigue: 3 }, mods: { sciPct: 0.05, armyDefPct: 0.04 } },
    scholar:    { id: 'scholar',    name: '博学',   desc: '旁通百家。治国+2、智谋+1，科研+10%。', stats: { stewardship: 2, intrigue: 1 }, mods: { sciPct: 0.10 } },
    strategist: { id: 'strategist', name: '战略家', desc: '知彼知己。武略+3、武艺+2，防御+10%、攻击+5%。', stats: { martial: 3, prowess: 2 }, mods: { armyDefPct: 0.10, armyAtkPct: 0.05 } },
    orator:     { id: 'orator',     name: '辩才',   desc: '折冲樽俎。魅力+3，赠礼效果+50%。', stats: { charisma: 3 }, mods: { giftBonus: 0.5 } },
    greedy:     { id: 'greedy',     name: '贪婪',   desc: '聚敛无度。治国+2，金收+12%（缺陷：贪墨之名）。', stats: { stewardship: 2 }, mods: { goldPct: 0.12 } },
    pious:      { id: 'pious',      name: '虔敬',   desc: '敬天法祖。魅力+2、治国+2，文化+10%。', stats: { charisma: 2, stewardship: 2 }, mods: { culturePct: 0.10 } },
    quick:      { id: 'quick',      name: '机敏',   desc: '善于应变。智谋+2、武略+1，攻击+4%、防御+3%。', stats: { intrigue: 2, martial: 1 }, mods: { armyAtkPct: 0.04, armyDefPct: 0.03 } },
    diligent:   { id: 'diligent',   name: '勤勉',   desc: '事必躬亲。治国+3，生产+8%。', stats: { stewardship: 3 }, mods: { prodPct: 0.08 } },
    just:       { id: 'just',       name: '公正',   desc: '赏罚分明。魅力+2、治国+2，增长+5%、金收+5%。', stats: { charisma: 2, stewardship: 2 }, mods: { growthPct: 0.05, goldPct: 0.05 } },
    wrathful:   { id: 'wrathful',   name: '暴烈',   desc: '雷霆之怒。武略+2、武艺+1，攻击+10%。', stats: { martial: 2, prowess: 1 }, mods: { armyAtkPct: 0.10 } },
    craven:     { id: 'craven',     name: '怯懦',   desc: '临阵畏缩。武艺-2、武略-1（缺陷，可换点数）。', stats: { prowess: -2, martial: -1 } },
    sickly:     { id: 'sickly',     name: '体弱',   desc: '不耐劳苦。武艺-2、武略-1，科研+5%（缺陷，可换点数）。', stats: { prowess: -2, martial: -1 }, mods: { sciPct: 0.05 } },
    gp_general:  { id: 'gp_general',  name: '万人敌',   desc: '一代名将，所向披靡。武略+3、勇武+2，陆军攻击 +8%、防御 +5%。', stats: { martial: 3, prowess: 2 }, mods: { armyAtkPct: 0.08, armyDefPct: 0.05 } },
    gp_merchant: { id: 'gp_merchant', name: '陶朱之才', desc: '货殖通神。治国+3、智谋+1，金收 +10%、赠礼效果 +10%。', stats: { stewardship: 3, intrigue: 1 }, mods: { goldPct: 0.10, giftBonus: 0.10 } },
    gp_writer:   { id: 'gp_writer',   name: '文采风流', desc: '文章传世。魅力+2、智谋+2，文化 +12%、科研 +5%。', stats: { charisma: 2, intrigue: 2 }, mods: { culturePct: 0.12, sciPct: 0.05 } },
    gp_engineer: { id: 'gp_engineer', name: '匠心独运', desc: '营造如神。治国+3，生产 +10%、城防 +5%。', stats: { stewardship: 3 }, mods: { prodPct: 0.10, cityDefPct: 0.05 } }
  };
  var TRAIT_IDS = Object.keys(TRAITS);
  // 0.5.4 伟人：文化/奇观/商贸/战功里程碑授予；1 个独特特质 + 1 个主动能力。
  var GREAT_PEOPLE = {
    writer: {
      id: 'writer', name: '文豪', trait: 'gp_writer', trigger: { cultureEarned: 2000 },
      desc: '以文章教化天下。',
      ability: { id: 'masterpiece', name: '传世之作', desc: '立即获得 60 文化和 5 威望。', cd: 5 }
    },
    engineer: {
      id: 'engineer', name: '工师', trait: 'gp_engineer', trigger: { wonderBuilds: 2 },
      desc: '营造宫室、兴修水利。',
      ability: { id: 'build', name: '督造', desc: '都城立即获得 60 生产。', cd: 5 }
    },
    merchant: {
      id: 'merchant', name: '大商', trait: 'gp_merchant', trigger: { tech: 'banking', activeRoutes: 3, sharePct: 40 },
      desc: '通有无，权贵贱，富甲一方。',
      ability: { id: 'windfall', name: '奇货可居', desc: '立即获得一笔金收（按当前商路规模）。', cd: 5 }
    },
    general: {
      id: 'general', name: '名将', trait: 'gp_general', trigger: { battleWins: 5 },
      desc: '临阵决胜，威震邻邦。',
      ability: { id: 'drill', name: '沙场点兵', desc: '须先拜将；所率军团获得 30 点经验。', cd: 5 }
    }
  };
  // 0.5.4 轻量宗教：5 个教派/学派择一；神庙产信仰；信仰换 5 年神眷。
  var RELIGIONS = {
    heaven:    { id: 'heaven', name: '敬天教', desc: '敬天畏命，重农安民。', mods: { growthPct: 0.02, culturePct: 0.02 }, favor: { name: '风调雨顺', cost: 40, duration: 5, mods: { foodPct: 0.10, growthPct: 0.06 } } },
    ancestors: { id: 'ancestors', name: '祖先崇拜', desc: '慎终追远，宗族相保。', mods: { armyDefPct: 0.02, growthPct: 0.02 }, favor: { name: '祖灵庇佑', cost: 40, duration: 5, mods: { armyAtkPct: 0.06, armyDefPct: 0.06, manpowerPct: 0.10 } } },
    scholars:  { id: 'scholars', name: '文庙学统', desc: '尊师重道，以学化民。', mods: { sciPct: 0.03, culturePct: 0.02 }, favor: { name: '文运昌盛', cost: 40, duration: 5, mods: { sciPct: 0.08, culturePct: 0.06 } } },
    nature:    { id: 'nature', name: '山川信仰', desc: '依山傍水，敬奉自然。', mods: { foodPct: 0.03 }, favor: { name: '山川丰年', cost: 40, duration: 5, mods: { foodPct: 0.12, growthPct: 0.06 } } },
    merchants: { id: 'merchants', name: '财神商道', desc: '通商逐利，财货流通。', mods: { goldPct: 0.03 }, favor: { name: '财源广进', cost: 40, duration: 5, mods: { goldPct: 0.10, prodPct: 0.05 } } }
  };
  var RELIGION_IDS = Object.keys(RELIGIONS);
  // 0.5.3 政策卡：用文化研习并放入卡槽；基础 8 槽，国策「礼乐制度」完成后 +2 槽。
  var POLICY_CARDS = [
    { id: 'light_tax', name: '轻徭薄赋', cost: 30, mods: { goldPct: 0.04, growthPct: 0.03 }, desc: '与民休息。金收 +4%、人口增长 +3%。' },
    { id: 'farm_policy', name: '劝农桑', cost: 35, mods: { foodPct: 0.06, growthPct: 0.03 }, desc: '重农固本。粮食 +6%、人口增长 +3%。' },
    { id: 'craft_policy', name: '百工之政', cost: 45, mods: { prodPct: 0.05, goldPct: 0.03 }, desc: '百工竞巧。生产 +5%、金收 +3%。' },
    { id: 'scholar_policy', name: '崇文兴学', cost: 40, mods: { sciPct: 0.05, culturePct: 0.04 }, desc: '尊师重道。科研 +5%、文化 +4%。' },
    { id: 'rites_policy', name: '礼乐教化', cost: 35, mods: { culturePct: 0.07 }, desc: '礼乐兴邦。文化 +7%。' },
    { id: 'law_policy', name: '明法慎刑', cost: 45, mods: { armyDefPct: 0.03, goldPct: 0.03 }, desc: '法度严明。陆军防御 +3%、金收 +3%。' },
    { id: 'army_policy', name: '强兵之法', cost: 40, mods: { armyAtkPct: 0.04, armyDefPct: 0.03 }, desc: '治军经武。陆军攻击 +4%、防御 +3%。' },
    { id: 'maritime_policy', name: '漕运海贸', cost: 50, mods: { goldPct: 0.06 }, desc: '通江达海。金收 +6%。' },
    { id: 'academy_policy', name: '兴学养士', cost: 55, mods: { sciPct: 0.07 }, desc: '广设学馆。科研 +7%。' },
    { id: 'charity_policy', name: '赈灾济民', cost: 35, mods: { foodPct: 0.03, growthPct: 0.05 }, desc: '仓廪有备。粮食 +3%、人口增长 +5%。' },
    { id: 'envoy_policy', name: '遣使通好', cost: 40, mods: { giftBonus: 0.15, culturePct: 0.03 }, desc: '折冲樽俎。赠礼效果 +15%、文化 +3%。' },
    { id: 'reform_policy', name: '军制改革', cost: 60, mods: { armyAtkPct: 0.06, armyDefPct: 0.04 }, desc: '整顿军制。陆军攻击 +6%、防御 +4%。' }
  ];
  var POLICY_BY_ID = {};
  POLICY_CARDS.forEach(function (c) { POLICY_BY_ID[c.id] = c; });

  // 0.5.3 开局词条：每次开局滚 10 条（白 4 / 蓝 3 / 紫 2 / 金 1），取 2 正 1 负为「本局天命词条」。
  var QUALITY_NAMES = { white: '白', blue: '蓝', purple: '紫', gold: '金' };
  var OPENING_TRAITS = [
    { id: 'w_brave', name: '勇武', quality: 'white', polarity: 'pos', mods: { armyAtkPct: 0.03 }, desc: '士卒乐战，陆军攻击 +3%。' },
    { id: 'w_thrifty', name: '节俭', quality: 'white', polarity: 'pos', mods: { goldPct: 0.02 }, desc: '用度有节，金收 +2%。' },
    { id: 'w_diligent', name: '勤勉', quality: 'white', polarity: 'pos', mods: { prodPct: 0.02 }, desc: '百务不怠，生产 +2%。' },
    { id: 'w_craven', name: '怯懦', quality: 'white', polarity: 'neg', mods: { armyDefPct: -0.03 }, desc: '临阵畏缩，防御 -3%。' },
    { id: 'w_sickly', name: '体弱', quality: 'white', polarity: 'neg', mods: { manpowerPct: -0.03 }, desc: '不耐劳苦，人力增长 -3%。' },
    { id: 'w_greedy', name: '贪婪', quality: 'white', polarity: 'neg', mods: { growthPct: -0.02, goldPct: 0.02 }, desc: '聚敛无度，增长 -2%、金收 +2%。' },
    { id: 'b_scholar', name: '博学', quality: 'blue', polarity: 'pos', mods: { sciPct: 0.04 }, desc: '旁通典籍，科研 +4%。' },
    { id: 'b_orator', name: '善辩', quality: 'blue', polarity: 'pos', mods: { giftBonus: 0.10 }, desc: '辞令敏捷，赠礼效果 +10%。' },
    { id: 'b_just', name: '公正', quality: 'blue', polarity: 'pos', mods: { growthPct: 0.03 }, desc: '刑罚平允，增长 +3%。' },
    { id: 'b_suspicious', name: '多疑', quality: 'blue', polarity: 'neg', mods: { giftBonus: -0.10 }, desc: '猜忌群臣，赠礼效果 -10%。' },
    { id: 'b_lazy', name: '怠惰', quality: 'blue', polarity: 'neg', mods: { prodPct: -0.04 }, desc: '政事废弛，生产 -4%。' },
    { id: 'p_strategist', name: '知兵', quality: 'purple', polarity: 'pos', mods: { armyAtkPct: 0.03, armyDefPct: 0.04 }, desc: '知彼知己，陆军攻击 +3%、防御 +4%。' },
    { id: 'p_administrator', name: '理财', quality: 'purple', polarity: 'pos', mods: { goldPct: 0.05 }, desc: '善于度支，金收 +5%。' },
    { id: 'p_pious', name: '虔敬', quality: 'purple', polarity: 'pos', mods: { culturePct: 0.05 }, desc: '敬天法祖，文化 +5%。' },
    { id: 'p_cruel', name: '暴虐', quality: 'purple', polarity: 'neg', mods: { growthPct: -0.04, armyAtkPct: 0.02 }, desc: '严刑峻法，增长 -4%、攻击 +2%。' },
    { id: 'p_paranoid', name: '猜忌', quality: 'purple', polarity: 'neg', mods: { sciPct: -0.03, armyDefPct: 0.02 }, desc: '内耗才智，科研 -3%、防御 +2%。' },
    { id: 'g_unifier', name: '天命所归', quality: 'gold', polarity: 'pos', mods: { goldPct: 0.08, culturePct: 0.08 }, desc: '众望所归，金收、文化各 +8%。' },
    { id: 'g_sage', name: '圣王之资', quality: 'gold', polarity: 'pos', mods: { sciPct: 0.08, culturePct: 0.06 }, desc: '天纵之圣，科研 +8%、文化 +6%。' },
    { id: 'g_conqueror', name: '征服之才', quality: 'gold', polarity: 'pos', mods: { armyAtkPct: 0.08, armyDefPct: 0.04 }, desc: '雄才大略，陆军攻击 +8%、防御 +4%。' },
    { id: 'g_tyrant', name: '暴君之相', quality: 'gold', polarity: 'neg', mods: { armyAtkPct: 0.06, growthPct: -0.06, culturePct: -0.04 }, desc: '以力服人，攻击 +6%，增长 -6%、文化 -4%。' }
  ];
  var OPENING_BY_ID = {};
  OPENING_TRAITS.forEach(function (t) { OPENING_BY_ID[t.id] = t; });

  var STAT_NAMES = { martial: '武略', prowess: '勇武', intrigue: '智谋', stewardship: '治国', charisma: '魅力' };
  var STAT_KEYS = ['martial', 'prowess', 'intrigue', 'stewardship', 'charisma'];
  var OFFICES = {
    marshal:    { id: 'marshal',    name: '大司马', stat: 'martial',     desc: '每点武略为陆军攻击、防御各提供 +1%。' },
    chancellor: { id: 'chancellor', name: '丞相',   stat: 'stewardship', desc: '每点治国为金收、生产各提供 +1%。' }
  };
  var OFFICE_IDS = ['marshal', 'chancellor'];

  // 事件库：when 为触发条件，choices 二选一或三选一；带 stat/dc 的选项按成功率判定
  var EVENTS = [
    {
      id: 'drought', title: '大旱蝗灾', when: { minTurn: 2 },
      text: '今岁大旱，赤地千里，蝗群蔽日。郡县急报如雪片飞入宫中，仓廪告急，流民塞道。',
      choices: [
        { label: '开仓赈济', effects: { gold: -25, stability: 6, prestige: 2 }, result: '粮车出关，饥民扶老携幼跪于道旁。朝野称颂君上仁德。' },
        { label: '祈禳于社', stat: 'charisma', dc: 7,
          success: { text: '君上亲登社坛，斋戒三日，国人感其诚，人心稍定。', effects: { stability: 7, prestige: 2 } },
          failure: { text: '祭礼未毕而风沙骤起，百姓窃语君上失德，人心愈乱。', effects: { stability: -4, prestige: -2 } } },
        { label: '加赋于民', effects: { gold: 20, stability: -8 }, result: '府库稍充，而怨声载道。里巷之间已有童谣讥讽。' }
      ]
    },
    {
      id: 'envoy', title: '邻邦来聘', once: false, when: { minTurn: 3 },
      text: '{other}遣使来聘，献玉璧一双，言辞间探问我国虚实。',
      choices: [
        { label: '厚礼相待', effects: { gold: -15, relationsAll: 8, prestige: 2 }, result: '宾主尽欢，使者归国后盛称君上宽厚。' },
        { label: '薄礼应付', effects: { relationsAll: 2 }, result: '使者面色微沉，礼节性地告辞。' },
        { label: '扣押来使', effects: { relationsAll: -12, prestige: 3, gold: 10 }, result: '君上命人收押来使，搜出其行囊中的地图与密信。列国闻之侧目。' }
      ]
    },
    {
      id: 'border_general', title: '边将请战', once: false, when: { atWar: true, minTurn: 3 },
      text: '边关急书：前线将士士气正盛，诸将请战，愿以一月为期，破敌于国门之外。',
      choices: [
        { label: '亲往犒军', effects: { gold: -15, stability: 3, prestige: 4, courtOpinion: 3 }, result: '君上亲至军营，赐酒杀牛。士卒欢呼动地，请战之声更炽。' },
        { label: '令其固守', effects: { stability: 2, manpower: 4 }, result: '诸将虽有不甘，仍遵令深沟高垒。' },
        { label: '遣使督战', stat: 'martial', dc: 8,
          success: { text: '君上遣使持节督战，诸将奋勇，斩获颇多。', effects: { prestige: 8, manpower: 5 } },
          failure: { text: '使者催战太急，诸将轻进遇伏，损兵折将。', effects: { stability: -4, prestige: -3, manpower: -8 } } }
      ]
    },
    {
      id: 'wanderer', title: '游侠来投', once: false, when: { minTurn: 2 },
      text: '有游侠负剑至都门，自言能开两石之弓、熟谙兵势，愿为君上效死。',
      choices: [
        { label: '校场试艺', stat: 'prowess', dc: 8,
          success: { text: '游侠连发三箭皆中靶心，又舞剑如飞。君上大悦，厚加礼聘。', effects: { addCourtier: 'martial', prestige: 3, courtOpinion: 2 } },
          failure: { text: '游侠弓弦忽断，面红耳赤，讪讪而去。旁观众人窃笑。', effects: { prestige: -2, gold: -5 } } },
        { label: '以礼相待', effects: { gold: -10, addCourtier: 'martial', courtOpinion: 2 }, result: '君上不问出身，授其职事。游侠感激，愿以死相报。' },
        { label: '谢而不纳', effects: { courtOpinion: -2 }, result: '游侠长叹一声，转身没入人群。' }
      ]
    },
    {
      id: 'succession_question', title: '宗室问嗣', once: false, when: { minCities: 2, minTurn: 5 },
      text: '宗室诸老于宴上问及储位，言辞恳切，目光却在诸公子之间来回打量。',
      choices: [
        { label: '立长子以安人心', effects: { stability: 5, courtOpinion: -2 }, result: '席间一时静默。立长之名已出，纵有不服者也只能咽回酒里。' },
        { label: '言“立贤不立长”', stat: 'charisma', dc: 8,
          success: { text: '君上侃侃而谈，诸老频频颔首，储位之争暂且按下。', effects: { courtOpinion: 6, stability: 2, prestige: 2 } },
          failure: { text: '一位宗老当场拂袖，席间议论纷纷，人心浮动。', effects: { courtOpinion: -6, stability: -3 } } },
        { label: '拂衣而去', effects: { prestige: 2, courtOpinion: -3 }, result: '君上掷杯而起。诸老面面相觑，俯首送驾。' }
      ]
    },
    {
      id: 'merchant_gift', title: '富商献宝', once: false, when: { goldMin: 25, minTurn: 3 },
      text: '都中巨贾捧来一匣珠玉，称愿输财助国，只求君上一句许诺。',
      choices: [
        { label: '收下献礼', effects: { gold: 25, prestige: -3, courtOpinion: -3 }, result: '珠玉入库，而“君上爱货”的风声也随之传开。' },
        { label: '却而不受', effects: { prestige: 4, courtOpinion: 2 }, result: '君上笑而却之：“国用自有常度。”商人惶恐而退，朝野称廉。' },
        { label: '收礼而许以爵', effects: { gold: 30, stability: -4, courtOpinion: -4, prestige: -2 }, result: '商人叩首而去，坊间议论君上卖爵鬻名。' }
      ]
    },
    {
      id: 'scholar_book', title: '布衣著书', once: false, when: { minTurn: 5 },
      text: '有布衣著书立说，讲学于市井，一时从者如云，声闻诸侯。',
      choices: [
        { label: '厚币征召', effects: { gold: -20, addCourtier: 'stewardship', prestige: 4, sci: 30 }, result: '学者入朝，讲论治国之道，群臣屏息而听。' },
        { label: '亲往问道', stat: 'intrigue', dc: 8,
          success: { text: '君上与学者论难竟日，归来叹服，命人录其书于简册。', effects: { sci: 40, culture: 10, prestige: 2 } },
          failure: { text: '学者所论玄远，君上半途不能应对，拂袖还宫。学者抚须微笑。', effects: { prestige: -2, culture: 5 } } },
        { label: '禁其书', effects: { stability: 3, sci: -10, culture: -5, prestige: -2 }, result: '郡吏收其书版，市面上再无人敢谈新学。' }
      ]
    },
    {
      id: 'foreign_trade', title: '外邦商旅', once: false, when: { minTurn: 4 },
      text: '西来商旅结队入市，带来毛褐、良马与琉璃，也带来厚利与眼红。',
      choices: [
        { label: '开关互市', effects: { gold: 15, relationsAll: 4, culture: 4 }, result: '市廛烟火更盛，异域之物渐入寻常人家。' },
        { label: '课以重税', effects: { gold: 30, relationsAll: -6 }, result: '税吏日夜守关，商队怨声载道。' },
        { label: '闭境绝商', effects: { gold: -8, stability: 2, culture: -3 }, result: '关卡封闭，市面顿时冷清不少。' }
      ]
    },
    {
      id: 'court_banquet', title: '岁末大宴', once: false, when: { minTurn: 3 },
      text: '岁晏，群臣请举大宴。宫中计吏低声禀报府库近况。',
      choices: [
        { label: '大宴群臣，与民同乐', effects: { gold: -20, courtOpinion: 8, stability: 2 }, result: '灯火彻夜，酒香十里。群臣醉归，犹称君上恩厚。' },
        { label: '从简操办', effects: { gold: -5, courtOpinion: -2, stability: 1 }, result: '一盏清酒，两碟素肴。群臣口称俭德，心下各有思量。' },
        { label: '令群臣自备酒宴', effects: { gold: 8, courtOpinion: -6, prestige: -2 }, result: '诏令一出，席间笑语立时稀疏。' }
      ]
    },
    {
      id: 'assassin', title: '刺客夜至', once: false, when: { minTurn: 5 },
      text: '夜半，寝殿檐上有黑影一闪。卫士尚在十步之外。',
      choices: [
        { label: '拔剑自御', stat: 'prowess', dc: 9,
          success: { text: '君上侧身避过致命一击，反手将刺客刺倒。卫士赶来时，只余廊下血迹。', effects: { prestige: 8, stability: 3, courtOpinion: 3 } },
          failure: { text: '刺客一击划破君上臂膀，越墙而遁。宫中大索三日，人心惶惶。', effects: { stability: -5, prestige: -3, gold: -10 } } },
        { label: '呼卫士擒之', stat: 'martial', dc: 8,
          success: { text: '卫士一拥而上，刺客被乱戟按住，当场服毒自尽。', effects: { stability: 3, prestige: 2 } },
          failure: { text: '卫士赶到时刺客已遁走，只截下一截带血的衣角。', effects: { stability: -4, prestige: -2 } } },
        { label: '悬赏购其主谋', effects: { gold: -25, stability: 2, courtOpinion: 1 }, result: '重金之下，线索渐明，幕后之人却已先一步遁走。风雨欲来。' }
      ]
    },
    {
      id: 'water_dispute', title: '属邑争水', once: false, when: { minCities: 2, minTurn: 4 },
      text: '两邑为灌溉之水争讼数月，几乎械斗。士绅联名上书，请君上亲断。',
      choices: [
        { label: '亲往断案', stat: 'stewardship', dc: 8,
          success: { text: '君上勘渠定界，两邑皆服，称其明断。', effects: { stability: 6, courtOpinion: 4, prestige: 3 } },
          failure: { text: '两邑各执一词，君上所断反被一方指为偏袒，讼事愈烈。', effects: { stability: -3, courtOpinion: -3 } } },
        { label: '令地方自决', effects: { stability: -2, gold: 5 }, result: '公文批回，两邑自行协商。县吏从中抽了点油水。' },
        { label: '偏袒大都', effects: { stability: -3, gold: 8, courtOpinion: 2 }, result: '上游大户得水，下游小邑愤愤不平。' }
      ]
    },
    {
      id: 'plague', title: '瘟疫流行', once: false, when: { minTurn: 8 },
      text: '大疫起于市井，旬日之间蔓延数邑。药石罔效，死者日以百计。',
      choices: [
        { label: '分置病坊，往来隔断', effects: { gold: -20, manpower: -8, stability: 2, sci: 10 }, result: '官设病坊，出入有禁。疫势渐缓，然街巷十室九空。' },
        { label: '祷于神庙', stat: 'charisma', dc: 8,
          success: { text: '君上率群臣祷于神庙，民心稍安，疫势竟也渐退。', effects: { stability: 4, prestige: 2 } },
          failure: { text: '祭礼过后，疫情反炽，里巷传言君上德薄。', effects: { manpower: -15, stability: -6, prestige: -2 } } },
        { label: '讳疫不报', effects: { stability: -8, manpower: -12, prestige: -4 }, result: '官府讳莫如深，市井流言四起，死者相枕于道。' }
      ]
    },
    {
      id: 'enemy_tribute', title: '敌国索贡', once: false, when: { minTurn: 6, notAtWar: true },
      text: '{other}遣使至，言辞倨傲，索要金帛，名曰“通好之礼”。',
      choices: [
        { label: '严词拒绝', effects: { relationsAll: -8, prestige: 4, stability: 1 }, result: '君上掷还国书。使者面如土色，狼狈而归。' },
        { label: '纳贡求和', effects: { gold: -30, relationsAll: 8, prestige: -5 }, result: '金帛出关，使者满意而归。群臣低头，无人敢迎君上目光。' },
        { label: '扣留使者', effects: { gold: 5, relationsAll: -15, prestige: 2 }, result: '使团被扣，列国哗然。' }
      ]
    },
    {
      id: 'auspicious', title: '祥瑞现世', once: false, when: { minTurn: 3 },
      text: '郡上言白鹿见于山林，又有嘉禾一茎九穗。百官称贺，请上尊号。',
      choices: [
        { label: '大赦天下', effects: { stability: 5, gold: -10, courtOpinion: 3 }, result: '诏书一下，狱中欢声雷动，市井皆称君上宽仁。' },
        { label: '祭天纪瑞', effects: { gold: -15, prestige: 6, stability: 2 }, result: '君上率百官祭天，改元之议随之而起。' },
        { label: '斥为虚妄', effects: { sci: 20, prestige: -2, stability: -2 }, result: '君上曰：“嘉禾白鹿，何补于民？”儒生失望，方士噤声。' }
      ]
    },
    {
      id: 'general_volunteer', title: '勇将请缨', once: false, when: { minTurn: 4 },
      text: '校场大阅，一员偏将连破三人，按剑请命，愿率一军为君上开疆。',
      choices: [
        { label: '拔擢为将', effects: { courtOpinion: 2, addCourtier: 'martial', prestige: 3 }, result: '偏将单膝跪地，声如洪钟：“末将愿为君上效死！”' },
        { label: '令其比试决胜', stat: 'martial', dc: 8,
          success: { text: '君上亲试其能，偏将心服口服，从此愿效犬马之劳。', effects: { addCourtier: 'martial', prestige: 5, manpower: 5 } },
          failure: { text: '偏将出手不知轻重，君上险些落败，场面一时尴尬。', effects: { prestige: -2, addCourtier: 'martial' } } },
        { label: '厚赐金帛遣归', effects: { gold: -10, courtOpinion: 1 }, result: '偏将捧金而退，眼中颇有失落。' }
      ]
    },
    {
      id: 'trade_route', title: '商路断绝', once: false, when: { minTurn: 6 },
      text: '往岁通商大道为山洪所毁，商队绕行险径，货值大损。',
      choices: [
        { label: '拨金修路', effects: { gold: -15, stability: 2, sci: 10 }, result: '数月之后大道重通，车马复来。' },
        { label: '改走他道', effects: { sci: 10, stability: -1 }, result: '新道绕远而险，行商叫苦不迭。' },
        { label: '重征关税以补损失', effects: { gold: 20, stability: -4 }, result: '关税一加再加，商队纷纷改投别国。' }
      ]
    },
    {
      id: 'old_minister', title: '老臣致仕', once: false, when: { minTurn: 10 },
      text: '老臣须发皆白，上表请骸骨归乡。其执掌机要多年，门生故吏遍布朝堂。',
      choices: [
        { label: '厚赐荣归', effects: { gold: -20, courtOpinion: 6, prestige: 3 }, result: '君上亲送出都门，赐车马田宅。老臣涕泣再拜而去。' },
        { label: '再三挽留', stat: 'charisma', dc: 8,
          success: { text: '君上执其手曰：“国不可一日无卿。”老臣感泣，暂留任事。', effects: { courtOpinion: 5, stability: 2 } },
          failure: { text: '老臣去意已决，君上挽留不成，反显朝廷恋栈。', effects: { courtOpinion: -2, prestige: -2 } } },
        { label: '允其归田', effects: { courtOpinion: 2, prestige: 2, stability: 1 }, result: '诏书温言允准。老臣辞朝之日，门生故吏相送者塞道。' }
      ]
    },
    {
      id: 'hungry_mob', title: '饥民聚啸', once: false, when: { minTurn: 7 },
      text: '外郡饥民数千聚于山泽，为首者自号“均平将军”，郡兵不敢进。',
      choices: [
        { label: '招抚为兵', effects: { manpower: 15, gold: -15, stability: 3 }, result: '诏书许其自新，饥民解甲就食。军营里多了几千张嘴。' },
        { label: '发兵剿捕', stat: 'martial', dc: 8,
          success: { text: '郡兵夜袭其营，首恶授首，余众溃散。', effects: { stability: 4, prestige: 3 } },
          failure: { text: '官兵进山反中埋伏，损兵折将，乱民声势更盛。', effects: { stability: -6, manpower: -8, prestige: -3 } } },
        { label: '置之不理', effects: { stability: -7 }, result: '奏章被压在案底。月余之后，乱民已破一县。' }
      ]
    },
    {
      id: 'enemy_defector', title: '敌将请降', once: false, when: { atWar: true, minTurn: 5 },
      text: '敌国一将遣密使来，自言愿举城来降，只求君上保全其部曲。',
      choices: [
        { label: '纳降厚待', stat: 'intrigue', dc: 8,
          success: { text: '来将果然举城归附，君上厚加封赏，敌国震动。', effects: { prestige: 10, gold: 20, addCourtier: 'martial', relationsAll: -3 } },
          failure: { text: '所谓归降原是诈降，君上折兵损财，贻笑列国。', effects: { gold: -15, prestige: -6, manpower: -5 } } },
        { label: '斩使明志', effects: { prestige: 4, stability: 2 }, result: '使者首级悬于辕门。敌军闻之，知君上不可轻辱。' },
        { label: '假意应允', stat: 'intrigue', dc: 9,
          success: { text: '君上表面许以高官，暗地设伏，尽收其众。', effects: { gold: 30, prestige: 6, addCourtier: 'intrigue' } },
          failure: { text: '计谋泄露，敌将大怒，反以我军虚实告之其主。', effects: { prestige: -3, stability: -2 } } }
      ]
    },
    {
      id: 'tax_survey', title: '清丈田亩', once: false, when: { minTurn: 8 },
      text: '计吏奏：豪右隐匿田亩者甚众，国课日削。若清丈田亩，岁入可增，恐触世家。',
      choices: [
        { label: '厉行清丈', stat: 'stewardship', dc: 8,
          success: { text: '君上遣廉吏分道清丈，隐匿之田尽出，府库为之一充。', effects: { gold: 35, stability: -2, courtOpinion: -3 } },
          failure: { text: '清丈之令为豪右所沮，吏胥借机勒索，民间怨声载道。', effects: { gold: -5, stability: -6, courtOpinion: -2 } } },
        { label: '先拿几个大户开刀', effects: { gold: 15, stability: -3, courtOpinion: -4 }, result: '几家豪右一夜之间被籍没，余者噤若寒蝉，纷纷补缴。' },
        { label: '暂且搁置', effects: { courtOpinion: 3 }, result: '君上按下奏章。世家松了口气，府库却依旧空瘪。' }
      ]
    },
    {
      id: 'refugees', title: '边民内附', once: false, when: { minTurn: 8 },
      text: '邻境战乱，边民扶老携幼求入我境，日以千计。',
      choices: [
        { label: '收为编户', effects: { manpower: 20, stability: -2 }, result: '官府授田给种，数年之后，这些人便成了编户齐民。' },
        { label: '遣返其土', effects: { prestige: 3, relationsAll: 4 }, result: '边吏以兵驱之，哭声震野。列国称君上守礼，边民自此不敢来。' },
        { label: '厚给粮米，听其去留', effects: { gold: -20, prestige: 5, relationsAll: 5, manpower: 5 }, result: '君上命开粥棚于关外。消息传开，来投者更多了。' }
      ]
    },
    {
      id: 'eunuch', title: '近侍弄权', once: false, when: { minTurn: 10 },
      text: '近侍恃宠而骄，交通外官，鬻卖官爵达数十人。谏官请诛之。',
      choices: [
        { label: '下狱究治', effects: { stability: 4, courtOpinion: 4, prestige: 3, gold: 10 }, result: '近侍下狱，抄出金帛无数。朝野称快，宫中人皆屏息。' },
        { label: '斥其小过，留用', effects: { courtOpinion: -4, gold: 15 }, result: '君上只薄责数语。近侍伏地谢恩，转脸笑纳了下一笔贿金。' },
        { label: '令其自请致仕', stat: 'intrigue', dc: 8,
          success: { text: '君上以言语相敲，近侍惊惧，自请骸骨以去。', effects: { courtOpinion: 3, stability: 2 } },
          failure: { text: '近侍反咬一口，谏官反被贬斥，朝中一时钳口。', effects: { courtOpinion: -6, stability: -3 } } }
      ]
    },
    {
      id: 'bountiful', title: '丰年', once: false, when: { minTurn: 4 },
      text: '风调雨顺，五谷丰登，仓廪皆满。里社鼓乐相庆。',
      choices: [
        { label: '减租一年', effects: { gold: -10, stability: 7, prestige: 3 }, result: '诏令减租，百姓欢呼，田间地头皆传君上德政。' },
        { label: '广积粮储', effects: { stability: 4, manpower: 6 }, result: '新粮入仓，军民皆以为安。' },
        { label: '设宴庆贺', effects: { gold: -12, prestige: 4, courtOpinion: 3 }, result: '笙歌达旦，君上与民同乐。' }
      ]
    },
    {
      id: 'empty_treasury', title: '用度浩繁', once: false, when: { minTurn: 6 },
      text: '司库奏：府库将罄，百官俸禄几不能支。朝堂上目光齐刷刷落在君上身上。',
      choices: [
        { label: '向富户借贷', effects: { gold: 25, stability: -3, courtOpinion: -2 }, result: '富户们笑着借出钱来，利息写得比借据还长。' },
        { label: '裁撤冗员', effects: { gold: 10, stability: -2, courtOpinion: -3, sci: 5 }, result: '一批闲散官吏被遣归乡里，官署里顿时清净了许多。' },
        { label: '增税', effects: { gold: 15, stability: -6 }, result: '税令一下，市井间骂声不绝。' }
      ]
    },
    {
      id: 'heir_study', title: '择师教子', once: false, when: { minTurn: 4 },
      text: '太傅奏请为宗室子弟择师。{ruler}沉吟片刻，问群臣有何教法。',
      choices: [
        { label: '严师督课，诵读经史', effects: { sci: 20, stability: 2 }, result: '书声自东宫传出，太傅手持戒尺，宗室子弟再无人敢逃学。' },
        { label: '令其随军历练', effects: { manpower: 10, prestige: 2 }, result: '少年披甲随军，虽晒得黝黑，眉目间却多了几分英气。' },
        { label: '任其所好，不加拘束', effects: { courtOpinion: 4 }, result: '宗室子弟或射猎、或弄弦，倒与诸臣子弟混得烂熟。' }
      ]
    },
    {
      id: 'lean_years', title: '连年歉收', once: false, when: { minTurn: 5 },
      text: '去岁薄收，今春又少雨，乡间已有卖儿鬻女者。郡守告急文书堆满案头。',
      choices: [
        { label: '开仓赈济', effects: { gold: -20, stability: 5 }, result: '粥棚沿官道一字排开，饥民捧着热粥，哭谢君恩。' },
        { label: '兴修水利，以工代赈', effects: { gold: -30, sci: 20, stability: 2 }, result: '沟渠开挖，饥民得食，工地上号子声传出十里。' },
        { label: '听天由命', effects: { stability: -5 }, result: '郡县奏报一日三至，坊间流言渐起。' }
      ]
    },
    {
      id: 'rival_insult', title: '敌使无礼', once: false, when: { notAtWar: true, minTurn: 5 },
      text: '{other}使臣入朝，言辞倨傲，竟当殿问起我国兵甲几何、仓廪几许。',
      choices: [
        { label: '怒斥来使', effects: { prestige: 4, relationsAll: -6 }, result: '君上掷杯于地，使臣面如土色。列国闻之，或敬或惧。' },
        { label: '一笑置之', stat: 'charisma', dc: 7,
          success: { text: '君上笑而不答，反以妙语相讽。使者词穷，归国后盛称君上气度。', effects: { relationsAll: 5, prestige: 2 } },
          failure: { text: '君上言语失据，被使者抓住话柄。朝臣低头掩面，颇为难堪。', effects: { prestige: -2 } } },
        { label: '厚赠遣还', effects: { gold: -15, relationsAll: 6 }, result: '使者满载而归，临行时倒多了几分客气。' }
      ]
    },
    {
      id: 'lantern_festival', title: '上元灯会', once: false, when: { minTurn: 3 },
      text: '上元将至，都中父老请开灯会，连日张灯结彩。计吏却在一旁低声提醒开销。',
      choices: [
        { label: '与民同乐', effects: { gold: -10, stability: 5, courtOpinion: 2 }, result: '满城灯火如昼，百姓携幼扶老，笑语盈街。' },
        { label: '大操大办，以彰国威', effects: { gold: -20, prestige: 5 }, result: '宫灯高百尺，邻国商人惊叹不已。府库却又瘪了几分。' },
        { label: '禁止铺张', effects: { gold: 5, stability: -2 }, result: '灯会停办，街巷冷清。有孩童在门后小声嘟囔。' }
      ]
    },
    {
      id: 'royal_marriage', title: '宗女和亲', once: false, when: { notAtWar: true, minCities: 3, minTurn: 8 },
      text: '{other}遣使为世子请婚，愿以宗女结两国之好。宗室诸老议论纷纷。',
      choices: [
        { label: '许嫁邻邦', effects: { relationsAll: 12, prestige: 2 }, result: '送亲车队绵延十里，两国边境的烽燧也冷清了下来。' },
        { label: '留于宗室', effects: { courtOpinion: 3, stability: 2 }, result: '宗女留在都中，宗室诸老松了口气。' },
        { label: '择良婿于朝臣', stat: 'charisma', dc: 8,
          success: { text: '君上从朝臣子弟中择得良婿，宗女欢喜，朝野称颂。', effects: { courtOpinion: 6, prestige: 2 } },
          failure: { text: '择婿之事闹得满城风雨，几家争婚不成，反生嫌隙。', effects: { prestige: -2, courtOpinion: -2 } } }
      ]
    },
    {
      id: 'proud_general', title: '大将恃功', once: false, when: { minTurn: 6 },
      text: '大将{courtier}恃功而骄，席间言语多有不逊，又广纳门客、私蓄甲士。朝中已有弹章。',
      choices: [
        { label: '加官进爵以安其心', effects: { gold: -15, courtOpinion: 5, prestige: 2 }, result: '君上亲赐金印，{courtier}伏地谢恩，神色却看不出多少恭谨。' },
        { label: '召还闲居', stat: 'intrigue', dc: 8,
          success: { text: '君上以荣衔召还，{courtier}的交椅还没坐热，就被架空了起来。', effects: { courtOpinion: 2, stability: 3 } },
          failure: { text: '召还令下，{courtier}称病不朝，其党羽四处串联，朝堂暗流涌动。', effects: { courtOpinion: -5, stability: -4 } } },
        { label: '设宴安抚', effects: { gold: -10, stability: 3, courtOpinion: 2 }, result: '酒过三巡，君上执其手言笑甚欢。{courtier}酒醒之后，倒也收敛了几分。' }
      ]
    },
    {
      id: 'border_market', title: '边市初开', once: false, when: { minTurn: 4 },
      text: '边关互市初开，胡商云集，牛马、毛皮、盐茶堆积如山。关吏请示章程。',
      choices: [
        { label: '许民自由贸易', effects: { gold: 20, relationsAll: 4 }, result: '边城一月之内多了三家酒楼、两座马市，关吏数钱数得手软。' },
        { label: '严加稽查', effects: { stability: 2, gold: 10 }, result: '货物一一过秤，商队怨声载道，税收却一文不少。' },
        { label: '重税盘剥', effects: { gold: 30, stability: -4 }, result: '关税翻了一番，商队纷纷绕道，边城很快冷清下来。' }
      ]
    },
    {
      id: 'artisan_court', title: '巧匠入宫', once: false, when: { minTurn: 5 },
      text: '有巧匠自荐入宫，能造机关木鸟、连弩百步，又善营建楼阁。',
      choices: [
        { label: '令造宫室', effects: { gold: -25, prestige: 6 }, result: '台阁巍峨，飞檐斗拱。列国使臣来朝，无不仰头赞叹。' },
        { label: '令造军械', effects: { gold: -15, sci: 20 }, result: '新弩发到军中，连老兵都试射再三，啧啧称奇。' },
        { label: '厚赐遣归', effects: { gold: -5, courtOpinion: 1 }, result: '巧匠带着赏钱回乡，临行前留下两卷图纸。' }
      ]
    },
    {
      id: 'levy_mutiny', title: '征役哗变', once: false, when: { atWar: true, minTurn: 4 },
      text: '连月征发民夫转运粮草，郡县怨声载道。今日有数百役夫持械冲入县衙，为首者振臂高呼。',
      choices: [
        { label: '犒赏安抚', effects: { gold: -20, stability: 4 }, result: '酒肉送到工地，为首者被推举出来领赏，一场风波就此平息。' },
        { label: '严厉镇压', stat: 'martial', dc: 8,
          success: { text: '郡兵连夜围捕，为首者尽数拿下，余众散去。', effects: { stability: 3, manpower: -5 } },
          failure: { text: '官军反被乱民击退，消息传开，邻县也有样学样。', effects: { stability: -7, manpower: -5 } } },
        { label: '减免徭役', effects: { gold: -10, stability: 5 }, result: '诏书一下，役夫们放下器械，三三两两散了。' }
      ]
    },
    {
      id: 'old_dream', title: '老臣梦谏', once: false, when: { minTurn: 6 },
      text: '老臣{courtier}入见，称昨夜梦到先君持简书立于阶下，特来进谏。',
      choices: [
        { label: '敛容纳其言', effects: { sci: 15, stability: 3 }, result: '君上命人记下谏言。老臣退下时，背脊竟挺直了几分。' },
        { label: '令其详述梦境', effects: { culture: 8, courtOpinion: 2 }, result: '老臣讲得眉飞色舞，君上听得入神，竟误了午膳。' },
        { label: '不以为意', effects: { courtOpinion: -3 }, result: '君上摆摆手。老臣长叹一声，退到殿外，站了很久。' }
      ]
    },
    {
      id: 'border_raid', title: '边患骤起', once: false, when: { minTurn: 6 },
      text: '边塞急报：境外游骑越过界碑，焚毁两处亭障，掠走牛马数百。',
      choices: [
        { label: '遣将御之', stat: 'martial', dc: 8,
          success: { text: '边将率轻骑追击百里，夺回牛马，斩获甚众。', effects: { prestige: 6, manpower: 5 } },
          failure: { text: '官军中了埋伏，狼狈退回，边地人心惶惶。', effects: { stability: -4, gold: -15 } } },
        { label: '坚壁清野', effects: { gold: -10, stability: 2 }, result: '边民迁入堡寨，游骑无所得，转了两圈便退了。' },
        { label: '遣使议和', effects: { gold: -20, relationsAll: 4, prestige: -4 }, result: '使臣带着金帛出塞，边地暂时安静下来。朝中却有人骂君上软弱。' }
      ]
    },
    {
      id: 'scholar_debate', title: '儒法之争', once: false, when: { minTurn: 7 },
      text: '朝堂之上，儒生与法吏各执一词：一曰以德化民，一曰以法治国，争得面红耳赤。',
      choices: [
        { label: '尊儒术', effects: { sci: 15, stability: 3 }, result: '学宫之中书声琅琅，儒生们欢欣鼓舞，法吏则在一旁冷眼旁观。' },
        { label: '重法度', effects: { gold: 15, courtOpinion: -4 }, result: '律令重新张贴于各城门，胥吏腰杆硬了起来。' },
        { label: '兼采并用', stat: 'intrigue', dc: 8,
          success: { text: '君上曰：“马上得天下，不可马上治之。”儒法皆有所得，朝堂一时称颂。', effects: { sci: 20, culture: 5 } },
          failure: { text: '君上折中两可，两边都不满意。退朝后仍是各说各话。', effects: { courtOpinion: -4 } } }
      ]
    },
    {
      id: 'worthy_visit', title: '贤士来投', once: false, when: { minTurn: 8 },
      text: '有贤士自远方来，一介布衣，却纵论天下形势如指掌。门吏不知该不该通报。',
      choices: [
        { label: '厚礼相待，留为谋主', effects: { gold: -15, addCourtier: 'intrigue', prestige: 3 }, result: '贤士入幕，接连上了三封书，篇篇切中时弊。' },
        { label: '延入军中，以观其能', effects: { addCourtier: 'martial', prestige: 2 }, result: '贤士一到军营，便与士卒同食同住，竟毫不怯场。' },
        { label: '婉言谢绝', effects: { prestige: -2 }, result: '贤士笑而不语，转身去了邻国。没过多久，邻国便重用了他。' }
      ]
    },
    {
      id: 'sweet_spring', title: '甘泉出于地', once: false, when: { minTurn: 4 },
      text: '城南忽有清泉涌出，水味甘洌，父老相传此乃国运将兴之兆。',
      choices: [
        { label: '凿池引水，灌溉民田', effects: { gold: -20, sci: 10, stability: 4 }, result: '清渠绕城而过，两岸禾苗油绿，百姓都说这是君上带来的福气。' },
        { label: '建祠祭祀', effects: { gold: -10, culture: 6, stability: 3 }, result: '祠中香火不绝，来往行人都要驻足拜上一拜。' },
        { label: '令人验之', effects: { sci: 20 }, result: '太史取水化验，说是地脉贯通之故。君上下令将泉水引入园圃。' }
      ]
    },
    {
      id: 'ruler_dream', title: '君上梦兆', once: false, when: { minTurn: 5 },
      text: '夜半，君上梦见大河断流、群鸟北飞。醒来时，窗外星斗满天。',
      choices: [
        { label: '召太史解梦', effects: { sci: 10, stability: 2 }, result: '太史翻遍古书，言此梦主“去旧布新”。君上沉吟良久。' },
        { label: '祷于宗庙', effects: { gold: -10, courtOpinion: 2, stability: 3 }, result: '君上素服祭于宗庙，诸臣陪祭，礼成而天色微明。' },
        { label: '不以为意', effects: { prestige: 1 }, result: '君上笑道：“梦由心生，何足怪也。”照常临朝。' }
      ]
    },
    {
      id: 'old_veteran', title: '老兵上书', once: false, when: { minTurn: 7 },
      text: '一名退役老兵于阙下上书，言边关旧事，字迹歪斜，却句句沉痛。',
      choices: [
        { label: '召见，问边关事', effects: { prestige: 4, manpower: 5 }, result: '老兵跛足入殿，讲到阵亡的同袍，几度哽咽。君上命人记下他所言。' },
        { label: '厚赐遣归', effects: { gold: -10, courtOpinion: 3 }, result: '老兵捧着赏钱，朝宫门拜了三拜，一瘸一拐地走了。' },
        { label: '留书不留人', effects: { courtOpinion: -3, sci: 5 }, result: '书生抄下书信送进军机处，此后便再无下文。' }
      ]
    },
    {
      id: 'flood_relief', title: '大河涨水', once: false, when: { minTurn: 6 },
      text: '连日大雨，大河涨水漫过堤岸，沿河田庐尽没。灾民扶老携幼，聚于城下。',
      choices: [
        { label: '发帑赈灾，修筑长堤', effects: { gold: -25, stability: 5 }, result: '新堤告成，灾民领粮还乡；沿河父老立碑记之。' },
        { label: '以工代赈，疏浚河道', effects: { gold: -15, sci: 15, stability: 2 }, result: '数千灾民上堤挑土，河工之法也因此精进了不少。' },
        { label: '力有不及，听之任之', effects: { stability: -5, manpower: -5 }, result: '洪水退去后，沿河村落十室九空。' }
      ]
    },
    {
      id: 'comet_omen', title: '彗星犯帝座', once: false, when: { minTurn: 5 },
      text: '夜有彗星出于东方，尾长数丈，太史夜观星象，面有忧色。坊间已有人私下议论。',
      choices: [
        { label: '下诏罪己，减膳撤乐', effects: { prestige: -2, stability: 5, courtOpinion: 2 }, result: '诏书一下，朝野称颂君上敬天爱民，流言渐息。' },
        { label: '命太史详察星象', effects: { sci: 20 }, result: '太史日夜观测，竟推算出下次彗星回归之期，朝中传为奇谈。' },
        { label: '禁民妄言天象', effects: { stability: -3, courtOpinion: -2 }, result: '禁令难堵众口，市井间反而传得更凶。' }
      ]
    },
    {
      id: 'wandering_scholar', title: '游学士子', once: false, when: { minTurn: 4 },
      text: '有游学士子数人负笈来都，言谈间颇有见识，却苦无门路求见君上。',
      choices: [
        { label: '设馆留之，厚给廪饩', effects: { gold: -10, culture: 8, sci: 10 }, result: '学馆之中论辩之声不绝，都中士风为之一振。' },
        { label: '令其上书言事', effects: { sci: 22 }, result: '数篇策论呈上，其中几条切中时弊，君上命人抄录备览。' },
        { label: '遣之归乡', effects: { prestige: -1 }, result: '士子们收拾书箱离去，临行前在城门口题了几句诗。' }
      ]
    },
    {
      id: 'market_fraud', title: '市井诈伪', once: false, when: { minTurn: 5 },
      text: '都中市肆屡有伪币假货，商旅苦之；捕吏拿了几个市井无赖，却牵出背后有豪强庇护。',
      choices: [
        { label: '严刑峻法，整顿市肆', effects: { gold: 10, stability: 2, courtOpinion: -2 }, result: '数名市豪伏法，市面顿时清静，只是豪族子弟暗中颇有怨言。' },
        { label: '设市署，定度量衡', effects: { gold: -10, sci: 12, stability: 3 }, result: '新铸的权、尺发到各市，商旅称便。' },
        { label: '罚金了事', effects: { gold: 20, stability: -3 }, result: '罚金入库，豪强交了钱，假货照旧上市。' }
      ]
    },
    {
      id: 'camp_feast', title: '军中宴饮', once: false, when: { atWar: true, minTurn: 4 },
      text: '前线捷报未至，军中却传来消息：有将领连日置酒高会，士卒颇有怨言。',
      choices: [
        { label: '遣使责问，申明军纪', effects: { prestige: 2, stability: 2 }, result: '使者持节至军，诸将敛容听命，酒宴自此而罢。' },
        { label: '犒赏三军，以安其心', effects: { gold: -20, manpower: 8 }, result: '美酒肥羊送到营中，士卒欢呼，士气复振。' },
        { label: '佯作不知', effects: { prestige: -2, stability: -2 }, result: '军中议论纷纷，说朝中无人管束。' }
      ]
    },
    {
      id: 'widow_estate', title: '寡妇争产', once: false, when: { minTurn: 6 },
      text: '有豪族家主新丧，遗孀与族老为田产对簿公堂，族人各执一词，官司打到御前。',
      choices: [
        { label: '依法断归遗孀', effects: { stability: 3, courtOpinion: -3 }, result: '判词一下，弱者可依，豪族却大为不满。' },
        { label: '令族中公议', effects: { courtOpinion: 3, stability: -1 }, result: '族老们议了半月，最后各退一步，官司不了了之。' },
        { label: '没入官田', effects: { gold: 15, courtOpinion: -4, stability: 1 }, result: '田产充公，府库多了一笔进项，士族背地里骂君上贪财。' }
      ]
    },
    {
      id: 'autumn_hunt', title: '秋狝大典', once: false, when: { minTurn: 4 },
      text: '秋高马肥，有司请循旧例举行秋狩。宗室与武将们都跃跃欲试。',
      choices: [
        { label: '亲率群臣出猎', effects: { gold: -10, prestige: 4, courtOpinion: 2 }, result: '君上弯弓射鹿，群臣山呼，宗室子弟也得了场热闹。' },
        { label: '命宗室代行', effects: { courtOpinion: 4, stability: 1 }, result: '宗室子弟在猎场上争相表现，倒也扬了国威。' },
        { label: '罢猎，以省民力', effects: { gold: 5, courtOpinion: -2, stability: 2 }, result: '诏罢秋狩，百姓称善，武将们却有些扫兴。' }
      ]
    },
    {
      id: 'attendant_power', title: '近侍弄权', once: false, when: { minTurn: 7 },
      text: '有近侍内臣倚仗君宠，在外招权纳贿，朝臣侧目，却少有人敢言。',
      choices: [
        { label: '交有司查办', stat: 'intrigue', dc: 8,
          success: { text: '君上密令有司查实其罪，近侍伏诛，朝纲为之一肃。', effects: { courtOpinion: 5, stability: 3 } },
          failure: { text: '查办之令走漏风声，近侍销毁账册，反咬举报者一口。', effects: { courtOpinion: -3, stability: -3 } } },
        { label: '当面申饬，留用', effects: { courtOpinion: 1, stability: 1 }, result: '近侍叩首谢罪，一时收敛，只是私下里结交更广了。' },
        { label: '不闻不问', effects: { courtOpinion: -4, gold: 10 }, result: '近侍送来一份厚礼，君上收下了，朝臣们把话咽回了肚里。' }
      ]
    },
    {
      id: 'enemy_peace', title: '敌国请成', once: false, when: { atWar: true, minTurn: 5 },
      text: '有敌国密使入见，言两国兵连祸结，愿纳金帛以求罢兵，请君上三思。',
      choices: [
        { label: '受其金帛，休兵息民', effects: { gold: 25, prestige: -2, stability: 3 }, result: '金帛入库，边境暂时安静下来；武将们却说这是养虎遗患。' },
        { label: '拒之，誓不两立', effects: { prestige: 3, stability: -2 }, result: '密使被逐出境外，军中闻讯，士气为之一振。' },
        { label: '佯许而缓兵', stat: 'intrigue', dc: 8,
          success: { text: '君上假意许和，暗中调兵遣将，敌国果然松懈。', effects: { prestige: 2, manpower: 8 } },
          failure: { text: '缓兵之计被敌国看破，密使回去后，边关反而吃紧。', effects: { prestige: -3, stability: -2 } } }
      ]
    },
    {
      id: 'dike_breach', title: '河堤告急', once: false, when: { minTurn: 8 },
      text: '大河沿岸的堤防年久失修，郡守急报：再不抢修，汛期一到恐有决口之虞。',
      choices: [
        { label: '征发民夫，加筑新堤', effects: { gold: -20, stability: 3, sci: 10 }, result: '新堤比旧堤高出一丈，沿河百姓夜里终于能睡个安稳觉。' },
        { label: '迁移沿河村舍', effects: { gold: -10, stability: 2 }, result: '村舍迁到高处，田亩却荒了不少。' },
        { label: '府库吃紧，暂缓', effects: { stability: -2 }, result: '郡守叹着气退下，回去把告示又贴了一遍。' }
      ]
    },
    {
      id: 'recommend_talent', title: '察举贤才', once: false, when: { minTurn: 8 },
      text: '又逢察举之年，各郡推举贤良方正，朝中缺人主事，君上命人将名册呈上。',
      choices: [
        { label: '亲策于殿，择优录用', effects: { addCourtier: 'stewardship', prestige: 2, sci: 8 }, result: '一名对策出众的寒门士子被留在朝中，诸臣颇感意外。' },
        { label: '简拔一将才', effects: { addCourtier: 'martial', prestige: 2 }, result: '一人论兵法如流，君上大喜，当即留作武臣。' },
        { label: '名录留中不发', effects: { courtOpinion: -2 }, result: '名册压在案头，荐才的郡守等不到回音，慢慢也就没了下文。' }
      ]
    },
    {
      id: 'draft_temple_fire', title: '太庙雷火', once: false, when: { minTurn: 6 },
      text: '夜雷击太庙，正殿梁柱起火，虽经扑救，先祖牌位已毁其半。宗正免冠请罪，朝野议论纷纷，皆看{ruler}如何处置。',
      choices: [
        { label: '素服罪己，亲往祭告', stat: 'charisma', dc: 8,
          success: { text: '君上素服避殿，亲捧残牌告于太庙，言辞恳切。群臣感泣，都中浮言渐息。', effects: { stability: 5, prestige: 3, courtOpinion: 3 } },
          failure: { text: '祭告未毕，余烬复燃，观者哗然。君上虽自责，众人却疑天意未回。', effects: { stability: -5, prestige: -3 } } },
        { label: '密查火因，究其怠慢', stat: 'intrigue', dc: 8,
          success: { text: '查出庙祝多年侵修庙之资，粮木皆以次充好。君上命斩首恶，清点账册，舆情为之一转。', effects: { stability: 4, courtOpinion: 4, prestige: 2 } },
          failure: { text: '查来查去，只拿住两个守夜小吏。宗室反指君上借火立威，太庙内外人心愈疑。', effects: { stability: -3, courtOpinion: -4 } } },
        { label: '拨金重修，命宗正督工', effects: { gold: -25, stability: 2, prestige: 1 }, result: '新木自远方运来，工匠昼夜赶工。宗正虽受了申饬，到底把差事办得妥帖。' }
      ]
    },
    {
      id: 'draft_ledger_fraud', title: '上计虚报', once: false, when: { minTurn: 8, minCities: 2 },
      text: '岁终上计，{courtier}核对郡国簿册，见户口骤增而垦田未加，疑有郡守虚报政绩、侵挪赋税。',
      choices: [
        { label: '亲核簿籍，逐郡钩考', stat: 'stewardship', dc: 9,
          success: { text: '君上连夜核验户版田册，虚报之数无所遁形。数名郡守下狱，追回钱粮甚众。', effects: { gold: 20, stability: 4, courtOpinion: 3, prestige: 2 } },
          failure: { text: '簿册堆积如山，君上考至天明，反被巧吏以旧例蒙混。郡国闻之，愈发轻视朝廷。', effects: { stability: -3, courtOpinion: -2, gold: -5 } } },
        { label: '遣绣衣使者暗访', stat: 'intrigue', dc: 8,
          success: { text: '使者伪作商旅入郡，查得郡守私增口赋、以大秤收粮。罪证既明，朝野肃然。', effects: { gold: 15, stability: 3, prestige: 2 } },
          failure: { text: '使者车马太盛，未入郡界已被察觉。郡守连夜改账，反上表称使者扰民。', effects: { stability: -2, courtOpinion: -3 } } },
        { label: '下诏申饬，令其自纠', effects: { stability: 1, courtOpinion: -1 }, result: '诏书措辞温和，各郡回文也都是“并无此弊”。此事便暂且搁下。' }
      ]
    },
    {
      id: 'draft_grain_convoy', title: '漕粮漂没', once: false, when: { minTurn: 7, notAtWar: true, minCities: 2 },
      text: '漕船行至三门滩，遇风浪打翻十余艘，京仓急缺三月之粮。押运官却言船只超载，是仓吏私货所致。',
      choices: [
        { label: '亲勘漕渠，重定运法', stat: 'stewardship', dc: 8,
          success: { text: '君上沿渠勘查，改分船次、定吃水之限，又命沿岸置救生小艇。漕运渐复，京仓转危为安。', effects: { gold: -10, stability: 4, sci: 10 } },
          failure: { text: '新法条条下来，押运与仓吏互相推诿。粮船仍滞滩上，京仓告急如故。', effects: { gold: -10, stability: -3, courtOpinion: -2 } } },
        { label: '锁拿押运，根究私货', stat: 'intrigue', dc: 8,
          success: { text: '审讯之下，押运官供出私货账目及同谋仓吏。追赃入库，漕丁拍手称快。', effects: { gold: 15, stability: 2, prestige: 2 } },
          failure: { text: '押运官在狱中暴毙，账册也缺了数页。线索断在这里，漕吏们反倒人人自危。', effects: { stability: -2, courtOpinion: -2 } } },
        { label: '遣使告籴于邻邦', effects: { gold: -18, stability: 2, relationsAll: -2 }, result: '{other}虽允借粮，却将粮价抬了三成。京师安稳了，人情却欠下了。' }
      ]
    },
    {
      id: 'draft_clan_feud', title: '两宗争爵', once: false, when: { minTurn: 6, minCities: 2 },
      text: '老侯薨逝，无嫡子。长房与次房各执一份旧牒，皆称当袭其爵，两家子弟已在府前持械相向。',
      choices: [
        { label: '援引礼法，当廷决之', stat: 'stewardship', dc: 8,
          success: { text: '君上取宗谱与律令对读，一纸判词说得两房哑口无言。爵归长房，次房虽恨，也无从再争。', effects: { stability: 4, courtOpinion: 3, prestige: 2 } },
          failure: { text: '礼法条文互相龃龉，君上所断反落人口实。两房各自上诉，争爵之事愈演愈烈。', effects: { stability: -4, courtOpinion: -3 } } },
        { label: '密查旧牒真伪', stat: 'intrigue', dc: 8,
          success: { text: '旧牒纸墨崭新，印泥却已干裂。伪证当廷揭破，次房主谋俯首认罪，爵位之争遂定。', effects: { stability: 3, courtOpinion: 4 } },
          failure: { text: '两份旧牒竟都查不出破绽，反是查案之人收了两家不少“程仪”。宗室窃笑，朝议哗然。', effects: { courtOpinion: -4, prestige: -2 } } },
        { label: '两房皆黜，别择贤者承爵', effects: { stability: -2, prestige: 1, courtOpinion: -2 }, result: '两房都失了爵，各自回家怄气。旁人却说君上趁火打劫，收回了侯国实权。' }
      ]
    },
    {
      id: 'draft_calendar_reform', title: '太史改历', once: false, when: { minTurn: 9, notAtWar: true },
      text: '太史令夜观星象，言现行历法岁差渐显，节气已错三日，请诏天下更定新历。守旧诸儒闻之，纷纷上书反对。',
      choices: [
        { label: '设观星台，验测三年', stat: 'stewardship', dc: 9,
          success: { text: '新历以实测为本，日月交食一一应验。历成颁行，农时得准，诸儒再无话可说。', effects: { sci: 40, culture: 10, prestige: 3, gold: -15 } },
          failure: { text: '三年之约未满，观星台毁于暴雨。旧历未改，新历难产，朝中只多了一桩互相攻讦的公案。', effects: { gold: -15, prestige: -3, courtOpinion: -2 } } },
        { label: '召儒老辩难于明堂', stat: 'charisma', dc: 8,
          success: { text: '君上端坐明堂，听双方历数至日落。儒老终为君上持论所服，愿共订新历。', effects: { sci: 25, culture: 8, courtOpinion: 4 } },
          failure: { text: '辩至激烈处，一位老儒拂袖指君上“变乱天时”。史官低头记录，朝堂一时难堪。', effects: { courtOpinion: -4, sci: 10 } } },
        { label: '仍循旧历，以安人心', effects: { stability: 2, sci: -5, culture: -2 }, result: '旧历照颁，太史令默默收起星图。观星台上的灯，从此暗了一盏。' }
      ]
    },
    {
      id: 'draft_exiled_prince', title: '流亡公子来奔', once: false, when: { minTurn: 7, notAtWar: true },
      text: '{other}公子因嗣位之争出奔，携随从数人夜叩边关，愿以客卿之身留居我国。守将不敢擅专，飞书请命。',
      choices: [
        { label: '大开城门，以客礼待之', stat: 'charisma', dc: 8,
          success: { text: '君上亲迎于城门，赐宅第、车马。公子感激涕零，列国士人闻之，皆称君上好贤。', effects: { prestige: 4, addCourtier: 'intrigue', relationsAll: 2, courtOpinion: 2 } },
          failure: { text: '接待之礼逾制，朝臣议论纷纷；{other}又遣使责问。公子成了烫手山芋，君上悔之晚矣。', effects: { relationsAll: -5, courtOpinion: -3, prestige: -2 } } },
        { label: '先试其才，再定去留', stat: 'intrigue', dc: 8,
          success: { text: '君上与公子议论国事，探得其熟知故国山川险要。留之既可制衡{other}，又可备咨询，可谓一举两得。', effects: { prestige: 3, addCourtier: 'martial', relationsAll: -2 } },
          failure: { text: '公子看出君上试探之意，言辞滴水不漏，却透出几分轻慢。宾主尽欢而散，什么也没有谈成。', effects: { courtOpinion: -1, prestige: -1 } } },
        { label: '赠金遣送出境', effects: { gold: -8, relationsAll: 3, prestige: -1 }, result: '公子收下盘缠，朝边关外走了。{other}闻讯遣使致谢，朝中却有士人叹息失去一条门路。' }
      ]
    },
    {
      id: 'draft_satirical_ballad', title: '市井童谣', once: false, when: { minTurn: 6 },
      text: '都中忽传童谣，讥讽君上“金修宫苑，粟少民仓”。小儿沿街拍手而歌，听者相视而笑。',
      choices: [
        { label: '缉查谣源，按律严治', stat: 'intrigue', dc: 8,
          success: { text: '缇骑循声查至一间茶肆，拿住编词的落第士子。谣言源头既断，市面上渐渐无人再提。', effects: { stability: 3, courtOpinion: 2, prestige: -1 } },
          failure: { text: '抓了几名传谣小贩，童谣反倒传得更快。谣言改头换面，连宫里都有人会哼两句。', effects: { stability: -4, courtOpinion: -2, prestige: -2 } } },
        { label: '微服入巷，听其所歌', stat: 'charisma', dc: 8,
          success: { text: '君上换衣出宫，坐在茶棚里把歌听完，回宫便减免了今岁宫苑用度。百姓不知来客是谁，却见谣言渐渐变了颂词。', effects: { gold: -10, stability: 5, prestige: 3, courtOpinion: 2 } },
          failure: { text: '君上才入巷口，便被眼尖的门吏认出。百姓呼啦一下散尽，歌没听全，倒是“君上禁言”的新谣传开了。', effects: { stability: -3, prestige: -3 } } },
        { label: '令乐府采其声，改词而歌', effects: { culture: 5, stability: 1, prestige: -1 }, result: '新词写的是五谷丰登。小儿们唱得很熟，只是偶尔还会漏出两句旧调。' }
      ]
    },
    {
      id: 'draft_prisoner_ransom', title: '俘囚议赎', once: false, when: { minTurn: 5, atWar: true },
      text: '大军新擒敌国贵戚数人，敌国闻讯，遣使愿以金帛赎回。营中将士却请斩俘祭旗，以寒敌胆。',
      choices: [
        { label: '佯作许赎，密探敌情', stat: 'intrigue', dc: 8,
          success: { text: '君上许其来赎，却借交接之机扣住来使，尽得敌营粮道虚实。俘囚未归，军情已明。', effects: { stability: 2, prestige: 3, manpower: 5 } },
          failure: { text: '敌使察觉有诈，割须换服而逃。赎金分文未见，敌国反将计就计，放出假消息。', effects: { prestige: -3, courtOpinion: -2 } } },
        { label: '当众校阅，示以军威', stat: 'martial', dc: 8,
          success: { text: '君上亲临营中阅兵，戈甲耀日，鼓声震地。敌使归报后，敌军士气为之一挫。', effects: { prestige: 5, courtOpinion: 3 } },
          failure: { text: '校阅时忽降大雨，军阵散乱，旗帜倒伏。敌使看在眼里，回去后敌军气焰反增。', effects: { prestige: -4, stability: -2 } } },
        { label: '受金还俘，以充军资', effects: { gold: 25, manpower: 2, prestige: -2, courtOpinion: -2 }, result: '赎金入库，俘囚出营。军中将士望着他们远去的背影，愤愤地吐了口唾沫。' }
      ]
    }
  ];
  // 0.5.1 后期危机事件：第 80 年之后才会进入事件池（once 默认只出现一次）
  var LATE_EVENTS = [
    {
      id: 'late_plague', title: '大疫流行', when: { minTurn: 141 },
      text: '大疫起于郡县，旬月之间蔓延数城。里巷闭户，医者不足，郡守飞章告急，请君上裁断。',
      choices: [
        { label: '开仓施药', effects: { gold: -40, stability: 5, prestige: 2 }, result: '药饵遍及闾里，疫势稍缓。百姓扶老携幼，望宫门而拜。' },
        { label: '封城禁行', effects: { gold: 10, stability: -4, manpower: -12 }, result: '商旅断绝，疫虽稍止，市井已是一片萧条。' },
        { label: '亲祷于社', stat: 'charisma', dc: 9,
          success: { text: '君上斋戒祷于社坛，国人感其诚，人心稍定，疫势渐退。', effects: { stability: 6, prestige: 4, manpower: -4 } },
          failure: { text: '祷礼未毕而疫报愈急，百姓窃语君上失德，人心愈乱。', effects: { stability: -7, prestige: -3, manpower: -8 } } }
      ]
    },
    {
      id: 'late_famine', title: '赤地千里', when: { minTurn: 142 },
      text: '连岁亢旱，河渠断流，粟价腾贵。流民载道，边郡已有啸聚者。',
      choices: [
        { label: '开仓赈饥', effects: { gold: -35, stability: 6, prestige: 2 }, result: '粮车出关，粥棚相接。流民得食，道路渐安。' },
        { label: '募流民为兵', effects: { gold: -15, manpower: 12, stability: -3 }, result: '青壮应募入伍，老弱仍在道旁。军营渐满，乡里却少了耕夫。' },
        { label: '遣使劝农', stat: 'stewardship', dc: 9,
          success: { text: '使者巡行郡县，督修陂塘，贷种劝耕，来年已有复苏之望。', effects: { stability: 4, sci: 12, manpower: 4 } },
          failure: { text: '使者所至，郡县虚报垦田，赈粮中饱。灾情未减，民怨反增。', effects: { stability: -5, gold: -10 } } }
      ]
    },
    {
      id: 'late_powerful_minister', title: '权臣秉政', when: { minTurn: 143 },
      text: '相国久掌枢机，门生故吏遍于朝野，近日又私纳边将。朝中议论纷纷，皆言相权太重。',
      choices: [
        { label: '明升暗降', effects: { prestige: 2, stability: 2, courtOpinion: -3 }, result: '相国拜太傅，名位尊崇，实权渐移。其党羽心知肚明，却无人敢言。' },
        { label: '密查其党', stat: 'intrigue', dc: 9,
          success: { text: '绣衣使者夜发奏章，相国结党之状尽露。君上收其印绶，朝野肃然。', effects: { prestige: 5, stability: 4, courtOpinion: 2 } },
          failure: { text: '密查走漏风声，相国反以“清君侧”为名聚兵。朝堂一时剑拔弩张。', effects: { stability: -5, prestige: -4 } } },
        { label: '结以姻亲', effects: { gold: -25, stability: 4, courtOpinion: 5, prestige: -2 }, result: '宗室女下嫁相门，两家结为姻亲。权臣暂且敛手，君上却失了三分威势。' }
      ]
    },
    {
      id: 'late_succession', title: '储位之争', when: { minTurn: 144 },
      text: '储君年渐长，而诸子各结朝臣，宫闱之内暗流涌动。有近臣密请早定名分，以安国本。',
      choices: [
        { label: '立长以定名分', effects: { stability: 4, prestige: 2 }, result: '诏书既下，长幼有序，群臣山呼。诸子虽有人不服，也只能俯首。' },
        { label: '择贤而立方为社稷', stat: 'stewardship', dc: 9,
          success: { text: '君上考较诸子，择其贤者而立之。朝野服其公，国本遂安。', effects: { stability: 6, sci: 10, courtOpinion: 3 } },
          failure: { text: '择贤之议一出，诸子争相结党，朝堂分裂，反而更甚从前。', effects: { stability: -6, courtOpinion: -4 } } },
        { label: '密察诸子', stat: 'intrigue', dc: 8,
          success: { text: '君上暗遣心腹察诸子行止，得其实情，选用得其人。', effects: { prestige: 3, stability: 3, addCourtier: 'intrigue' } },
          failure: { text: '密察之事为诸子所知，各自藏匿行迹，反在君前互相攻讦。', effects: { stability: -4 } } }
      ]
    },
    {
      id: 'late_fiscal', title: '府库告急', when: { minTurn: 145 },
      text: '府库连年用兵，入不敷出。岁末赏赉将发，度支称金帛不足，群臣请增赋或裁费。',
      choices: [
        { label: '加赋于民', effects: { gold: 45, stability: -7 }, result: '诏加田赋，府库稍充。乡间里巷却已传开怨声。' },
        { label: '裁撤冗官', effects: { gold: 25, stability: 1, courtOpinion: -5 }, result: '一批闲曹被裁，省下不少俸禄。被裁者四处诉苦，朝中怨气渐生。' },
        { label: '借富室之资', effects: { gold: 35, prestige: -3, stability: -2 }, result: '君上向豪商大族借金，许以厚利。府库暂济，市井却议论君上受制于人。' }
      ]
    },
    {
      id: 'late_army_unrest', title: '军中怨望', when: { minTurn: 146, atWar: true },
      text: '边军久戍，粮饷已欠数月。军中有怨言，诸将恐生变，急报入都。',
      choices: [
        { label: '犒赏三军', effects: { gold: -35, stability: 2, prestige: 3 }, result: '酒肉入营，士卒欢呼。边将趁势整军，军心稍定。' },
        { label: '严查克扣', stat: 'intrigue', dc: 9,
          success: { text: '军资舞弊之案尽发，贪吏伏法，欠饷补发。军中欢声雷动。', effects: { gold: 12, stability: 3, prestige: 2 } },
          failure: { text: '查案牵连甚广，军中将校人人自危，营中流言更盛。', effects: { stability: -5, prestige: -3 } } },
        { label: '亲巡军营', stat: 'martial', dc: 8,
          success: { text: '君上亲至营中，解衣推食，与士卒同食。三军感泣，愿为君上死战。', effects: { prestige: 5, stability: 2 } },
          failure: { text: '君上巡营时，有士卒当众鼓噪。护卫急护驾而回，军心愈显浮动。', effects: { prestige: -3, stability: -4 } } }
      ]
    },
    {
      id: 'late_border_raid', title: '边患大起', when: { minTurn: 147 },
      text: '北境边报：胡骑数万越塞而入，焚亭障、掠人畜。边将请益兵，朝中主战主和两议未决。',
      choices: [
        { label: '发兵逐北', stat: 'martial', dc: 9,
          success: { text: '大军出塞，连战皆捷，胡骑远遁。边地百姓焚香相迎。', effects: { prestige: 8, stability: 3, manpower: -8 } },
          failure: { text: '轻敌深入，反为胡骑所诱。粮道被断，边军损兵折将而回。', effects: { prestige: -5, stability: -4, gold: -20 } } },
        { label: '固守边塞', effects: { gold: -10, manpower: -3, stability: 2 }, result: '边军收拢入堡，深沟高垒。胡骑掠无所获，遂引去。' },
        { label: '遣使议和', effects: { gold: -25, prestige: -2, stability: 3 }, result: '使者携金帛出塞，胡酋许和而去。边地暂安，朝中主战者愤愤不平。' }
      ]
    },
    {
      id: 'late_heresy', title: '妖言惑众', when: { minTurn: 148 },
      text: '有方士倡言“天变将至”，聚徒数千，闾里争奉其言。有司请禁，士林亦有为其张目者。',
      choices: [
        { label: '禁毁其书', effects: { stability: 4, culture: -6, sci: -5 }, result: '官军查封经卷，方士遁走。街巷安静下来，士林却私下藏起抄本。' },
        { label: '广开言路', effects: { culture: 8, sci: 8, stability: -3 }, result: '君上下诏不罪言者。一时学派并起，清议纷纷，朝野秩序反显松散。' },
        { label: '亲试其术', stat: 'intrigue', dc: 8,
          success: { text: '君上召方士入宫，当面试其术，破其虚妄。士林称快，流言自息。', effects: { prestige: 4, culture: 6, stability: 2 } },
          failure: { text: '方士言辞诡辩，反借君上召见大张其势。城中信者更多。', effects: { prestige: -3, stability: -5 } } }
      ]
    },
    {
      id: 'late_corruption', title: '贪墨大案', when: { minTurn: 149 },
      text: '御史劾奏一部尚书贪墨军资，牵连郡守十余人。案牍如山，朝野侧目，或请严办，或请安定。',
      choices: [
        { label: '彻查到底', stat: 'intrigue', dc: 9,
          success: { text: '案牍尽发，赃金入府库，涉案者一一论罪。朝野震动，百官肃然。', effects: { gold: 30, prestige: 5, stability: 4, courtOpinion: -2 } },
          failure: { text: '查案愈深，牵连愈广，朝臣人人自危，反使政务停摆。', effects: { stability: -4, courtOpinion: -5 } } },
        { label: '只诛首恶', effects: { stability: 3, prestige: 2, courtOpinion: -1 }, result: '尚书弃市，余者贬谪。朝野称快，亦有人暗松一口气。' },
        { label: '留中不发', effects: { gold: 10, stability: -4, courtOpinion: 2 }, result: '奏章留中，风头渐过。被劾者感激涕零，御史却闭门称病。' }
      ]
    },
    {
      id: 'late_old_guard', title: '元老持旧', when: { minTurn: 150 },
      text: '开国元老尚在朝者数人，颇持旧制，屡沮新法。今岁又有老臣当廷力争，称“祖宗之法不可变”。',
      choices: [
        { label: '尊以虚位', effects: { prestige: 2, stability: 3, courtOpinion: 2 }, result: '君上益其俸禄，尊以“国老”之名，而不使预机务。老臣体面犹存，新法得行。' },
        { label: '新旧并听', stat: 'stewardship', dc: 9,
          success: { text: '君上命老臣与新进同议政事，择善而从。朝堂一时和衷共济。', effects: { sci: 10, stability: 3, prestige: 2 } },
          failure: { text: '新旧两党争辩终日，政令朝出夕改，百官无所适从。', effects: { stability: -4, courtOpinion: -3 } } },
        { label: '明正典刑', effects: { stability: 2, prestige: 3, courtOpinion: -5, manpower: -2 }, result: '老臣下狱，新法再无掣肘。朝中老成之士却自此噤若寒蝉。' }
      ]
    }
  ];
  // 0.5.3 词条事件树：由国君性格词条触发，共 8 个新事件
  var TRAIT_EVENTS = [
    { id: 'trait_brave', title: '勇武之君', when: { rulerTrait: 'brave', minTurn: 3 },
      text: '君上素以勇武闻名。近日校场新铸兵器，诸将请君上亲临阅视，以示三军。',
      choices: [
        { label: '亲临校场', stat: 'martial', dc: 8,
          success: { text: '君上弯弓射柳，三发皆中。三军欢呼，士气大振。', effects: { prestige: 4, stability: 2, manpower: 4 } },
          failure: { text: '君上试弓时弦断伤指，诸将急忙遮掩。校场上的笑声压都压不住。', effects: { prestige: -2, stability: -2 } } },
        { label: '命将练兵', effects: { gold: -10, manpower: 5, prestige: 1 }, result: '诸将得令，日夜操演。校场杀声阵阵，君上在宫中也能听见。' }
      ]
    },
    { id: 'trait_benevolent', title: '仁厚之君', when: { rulerTrait: 'benevolent', minTurn: 3 },
      text: '郡县奏报今岁收成不丰。君上素以仁厚著称，朝臣皆观望君上如何处置。',
      choices: [
        { label: '减免今岁赋税', effects: { gold: -20, stability: 5, prestige: 2 }, result: '诏书一下，乡里奔走相告。府库少了一笔进项，百姓多了几分从容。' },
        { label: '开仓赈贫', effects: { gold: -15, stability: 4, culture: 3 }, result: '粥棚设于四门，老弱得食。士人作歌记之，声传列国。' }
      ]
    },
    { id: 'trait_scholar', title: '博学之君', when: { rulerTrait: 'scholar', minTurn: 3 },
      text: '君上平日博览群书，近日得一部失传古籍，士林皆想一观。太学博士请君上示下。',
      choices: [
        { label: '开筵讲学', effects: { gold: -10, culture: 8, sci: 15 }, result: '君上讲经终日，听者忘倦。太学生把竹简抄了一遍又一遍。' },
        { label: '诏求遗书', effects: { gold: -15, sci: 20, culture: 5 }, result: '郡县遍访藏书之家，残编断简陆续送入京师。' }
      ]
    },
    { id: 'trait_strategist', title: '知兵之君', when: { rulerTrait: 'strategist', minTurn: 3 },
      text: '君上素知兵事。边将新呈阵图，请君上裁示；朝中也有文臣担心君上过于尚武。',
      choices: [
        { label: '校阅三军', stat: 'martial', dc: 8,
          success: { text: '君上登台指麾，阵势变化如臂使指。边将叹服，士卒用命。', effects: { prestige: 4, manpower: 5 } },
          failure: { text: '校阅时令旗错乱，两营相撞，军阵一时大乱。君上脸色铁青。', effects: { prestige: -3, gold: -10 } } },
        { label: '修订兵书', effects: { sci: 15, prestige: 2 }, result: '君上取历代战例，删繁就简，编成新书。边将得之，如获至宝。' }
      ]
    },
    { id: 'trait_orator', title: '辩才之君', when: { rulerTrait: 'orator', minTurn: 3 },
      text: '君上辞令敏捷，列国使节多有慕名而来者。近日数国使臣同时入朝，朝堂上好不热闹。',
      choices: [
        { label: '遣使列国', effects: { gold: -10, relationsAll: 6, prestige: 2 }, result: '使者分赴列国，携君上亲笔书信。诸国国君读罢，各有思量。' },
        { label: '设坛盟会', stat: 'charisma', dc: 8,
          success: { text: '君上登坛陈辞，诸国使臣为之动容，争相缔约。', effects: { relationsAll: 8, prestige: 4 } },
          failure: { text: '君上言辞虽壮，诸国使臣却各怀心思，盟约未成便纷纷辞归。', effects: { prestige: -2, relationsAll: -3 } } }
      ]
    },
    { id: 'trait_pious', title: '虔敬之君', when: { rulerTrait: 'pious', minTurn: 3 },
      text: '君上敬天法祖，四时祭祀从不懈怠。今岁宗庙将行大祭，礼官请君上定仪节。',
      choices: [
        { label: '大祭宗庙', effects: { gold: -15, stability: 4, culture: 6 }, result: '钟鼓齐鸣，香烟缭绕。百姓观礼，皆感君上敬慎。' },
        { label: '斋戒祈年', stat: 'charisma', dc: 8,
          success: { text: '君上斋戒三日，祷于宗庙。是岁风雨调和，国人皆称君上至诚。', effects: { stability: 5, culture: 5 } },
          failure: { text: '斋戒之中君上偶感风寒，礼官惶恐，民间也有了闲话。', effects: { stability: -3 } } }
      ]
    },
    { id: 'trait_cruel', title: '暴虐之君', when: { rulerTrait: 'cruel', minTurn: 3 },
      text: '君上素以严刑峻法闻名。近日狱中囚犯过多，廷尉请君上裁决，朝臣却多有微词。',
      choices: [
        { label: '严刑立威', effects: { stability: 2, prestige: 2, culture: -3 }, result: '诏令既下，刑徒塞道。市井一时噤声，士林却私下议论。' },
        { label: '宽刑安民', effects: { stability: 3, culture: 2, prestige: -1 }, result: '君上忽降宽诏，释放轻罪囚徒。百姓感其意外之仁，朝中酷吏却面面相觑。' }
      ]
    },
    { id: 'trait_greedy', title: '贪婪之君', when: { rulerTrait: 'greedy', minTurn: 3 },
      text: '君上素好聚敛，府库日丰而民间颇有怨言。近日掌计之臣奏报，商税又增了不少。',
      choices: [
        { label: '加征商税', effects: { gold: 22, stability: -3 }, result: '关市之税又加一成。府库添了新帛，市井却多了几声咒骂。' },
        { label: '罢贡省费', effects: { gold: -10, stability: 3, courtOpinion: 2 }, result: '君上忽罢四时贡献，朝臣与百姓都愣了一愣，继而交口称颂。' }
      ]
    }
  ];
  // ---------- 0.6.3-fix 五时代 · 危机 · 时代评定（君主特质 / 国家精神）----------
  var ERA_LENGTH = 40, ERA_COUNT = 5;
  // 时代评定池：君主特质（个人，随君主；只进 TRAITS 查找表，不进随机特质池）
  var ERA_MONARCH_TRAITS = [
    { id: 'mt_legislator', name: '立法者', desc: '治国+2；金收+5%、生产+5%。', stats: { stewardship: 2 }, mods: { goldPct: 0.05, prodPct: 0.05 } },
    { id: 'mt_conqueror', name: '征服者', desc: '武略+2、武艺+1；陆军攻击+7%。', stats: { martial: 2, prowess: 1 }, mods: { armyAtkPct: 0.07 } },
    { id: 'mt_patron', name: '文教之主', desc: '魅力+1、智谋+2；文化+8%、科研+4%。', stats: { charisma: 1, intrigue: 2 }, mods: { culturePct: 0.08, sciPct: 0.04 } },
    { id: 'mt_merchant_prince', name: '善贾之君', desc: '治国+2；金收+8%。', stats: { stewardship: 2 }, mods: { goldPct: 0.08 } },
    { id: 'mt_builder', name: '营造之君', desc: '治国+2；生产+6%、城防+5%。', stats: { stewardship: 2 }, mods: { prodPct: 0.06, cityDefPct: 0.05 } },
    { id: 'mt_defender', name: '守成之主', desc: '武略+1、治国+1；陆军防御+6%、城防+8%。', stats: { martial: 1, stewardship: 1 }, mods: { armyDefPct: 0.06, cityDefPct: 0.08 } },
    { id: 'mt_diplomat', name: '纵横之君', desc: '魅力+2；赠礼效果+40%。', stats: { charisma: 2 }, mods: { giftBonus: 0.4 } },
    { id: 'mt_reformer', name: '变法者', desc: '智谋+2；科研+6%、生产+4%。', stats: { intrigue: 2 }, mods: { sciPct: 0.06, prodPct: 0.04 } },
    { id: 'mt_beloved', name: '民心之主', desc: '魅力+2；人口增长+6%。', stats: { charisma: 2 }, mods: { growthPct: 0.06 } },
    { id: 'mt_ironhand', name: '铁腕君主', desc: '武略+2；陆军攻击+4%、防御+4%。', stats: { martial: 2 }, mods: { armyAtkPct: 0.04, armyDefPct: 0.04 } },
    { id: 'mt_learned', name: '好学士', desc: '智谋+2；科研+8%。', stats: { intrigue: 2 }, mods: { sciPct: 0.08 } },
    { id: 'mt_devout', name: '虔信者', desc: '魅力+1；文化+6%、人口增长+4%。', stats: { charisma: 1 }, mods: { culturePct: 0.06, growthPct: 0.04 } },
    { id: 'mt_just_ruler', name: '明法之君', desc: '治国+2、魅力+1；金收+3%、人口增长+3%。', stats: { stewardship: 2, charisma: 1 }, mods: { goldPct: 0.03, growthPct: 0.03 } },
    { id: 'mt_tyrant', name: '暴君', desc: '魅力-1；人口增长-5%、金收+4%。', stats: { charisma: -1 }, mods: { growthPct: -0.05, goldPct: 0.04 }, neg: true },
    { id: 'mt_indecisive', name: '优柔寡断', desc: '武略-1、治国-1；陆军攻击-5%。', stats: { martial: -1, stewardship: -1 }, mods: { armyAtkPct: -0.05 }, neg: true },
    { id: 'mt_extravagant', name: '奢靡之主', desc: '治国-1；金收-6%。', stats: { stewardship: -1 }, mods: { goldPct: -0.06 }, neg: true },
    { id: 'mt_suspicious_era', name: '猜忌之主', desc: '魅力-1；科研-5%、陆军防御-3%。', stats: { charisma: -1 }, mods: { sciPct: -0.05, armyDefPct: -0.03 }, neg: true },
    { id: 'mt_frail', name: '体弱多病', desc: '武艺-1、武略-1；生产-4%。', stats: { prowess: -1, martial: -1 }, mods: { prodPct: -0.04 }, neg: true },
    { id: 'mt_stubborn', name: '刚愎自用', desc: '魅力-1；赠礼效果-20%、陆军防御-3%。', stats: { charisma: -1 }, mods: { giftBonus: -0.2, armyDefPct: -0.03 }, neg: true },
    { id: 'mt_war_hungry', name: '穷兵黩武', desc: '武略+1；陆军攻击+5%、金收-6%。', stats: { martial: 1 }, mods: { armyAtkPct: 0.05, goldPct: -0.06 }, neg: true },
    // 0.7.2 世界大战固定词条（fixed：不进随机池，只在大战结束时授予）
    { id: 'mt_ww_winner', name: '世界大战的胜利者', desc: '武略+2、武艺+1；陆军攻击+5%、金收-5%。', stats: { martial: 2, prowess: 1 }, mods: { armyAtkPct: 0.05, goldPct: -0.05 }, fixed: true },
    { id: 'mt_ww_loser', name: '世界大战的战败者', desc: '武略-2、武艺-1；陆军防御-6%、金收-6%。', stats: { martial: -2, prowess: -1 }, mods: { armyDefPct: -0.06, goldPct: -0.06 }, neg: true, fixed: true }
  ];
  ERA_MONARCH_TRAITS.forEach(function (t) { TRAITS[t.id] = t; });
  // 国家精神池（国家层面，计入 getMods；上限 4 个）
  var ERA_SPIRITS = [
    { id: 'sp_merchant', name: '商路通达', desc: '金收+10%。', mods: { goldPct: 0.10 } },
    { id: 'sp_agrarian', name: '劝农重本', desc: '粮食产出+10%。', mods: { foodPct: 0.10 } },
    { id: 'sp_craftsmen', name: '百工兴盛', desc: '生产+10%。', mods: { prodPct: 0.10 } },
    { id: 'sp_scholars', name: '文教昌明', desc: '科研+8%、文化+8%。', mods: { sciPct: 0.08, culturePct: 0.08 } },
    { id: 'sp_legions', name: '军容整肃', desc: '陆军攻击+6%、防御+6%。', mods: { armyAtkPct: 0.06, armyDefPct: 0.06 } },
    { id: 'sp_fortress', name: '筑城守土', desc: '城防+15%。', mods: { cityDefPct: 0.15 } },
    { id: 'sp_unity', name: '上下一心', desc: '人口增长+8%、人力增长+8%。', mods: { growthPct: 0.08, manpowerPct: 0.08 } },
    { id: 'sp_iron', name: '铁器精良', desc: '陆军攻击+5%、生产+5%。', mods: { armyAtkPct: 0.05, prodPct: 0.05 } },
    { id: 'sp_cavalry', name: '骑阵雄健', desc: '陆军攻击+8%。', mods: { armyAtkPct: 0.08 } },
    { id: 'sp_engineers', name: '营造有法', desc: '攻城伤害+15%、生产+5%。', mods: { siegePct: 0.15, prodPct: 0.05 } },
    { id: 'sp_diplomats', name: '折冲樽俎', desc: '赠礼效果+50%。', mods: { giftBonus: 0.5 } },
    { id: 'sp_piety', name: '敬天法祖', desc: '人口增长+10%。', mods: { growthPct: 0.10 } },
    { id: 'sp_veterans', name: '百战之师', desc: '陆军防御+8%、攻击+4%。', mods: { armyDefPct: 0.08, armyAtkPct: 0.04 } },
    { id: 'sp_famine_memory', name: '饥馑余悸', desc: '粮食产出-8%、人口增长-5%。', mods: { foodPct: -0.08, growthPct: -0.05 }, neg: true, counter: 'g2', flip: 'sp_agrarian' },
    { id: 'sp_war_weariness', name: '厌战', desc: '陆军攻击-8%、防御-5%。', mods: { armyAtkPct: -0.08, armyDefPct: -0.05 }, neg: true, counter: 'm2', flip: 'sp_legions' },
    { id: 'sp_debt', name: '债台高筑', desc: '金收-8%。', mods: { goldPct: -0.08 }, neg: true, counter: 't2', flip: 'sp_merchant' },
    { id: 'sp_faction', name: '朋党相争', desc: '科研-6%、文化-6%。', mods: { sciPct: -0.06, culturePct: -0.06 }, neg: true, counter: 'c3b', flip: 'sp_scholars' },
    { id: 'sp_paranoia', name: '君疑臣惧', desc: '陆军防御-6%、生产-5%。', mods: { armyDefPct: -0.06, prodPct: -0.05 }, neg: true, counter: 'm3b', flip: 'sp_unity' },
    { id: 'sp_drought_scar', name: '旱涝之患', desc: '粮食产出-10%。', mods: { foodPct: -0.10 }, neg: true, counter: 'g4', flip: 'sp_agrarian' },
    { id: 'sp_arrogance', name: '骄兵', desc: '陆军防御-8%、城防-10%。', mods: { armyDefPct: -0.08, cityDefPct: -0.10 }, neg: true, counter: 'm4', flip: 'sp_veterans' },
    // 0.7.2 世界大战固定精神（fixed：不进随机池，只在大战结束时授予）
    { id: 'sp_ww_winner', name: '世界大战的胜利者', desc: '金收-8%、陆军防御-6%（胜利的代价：骄兵与倦怠）。', mods: { goldPct: -0.08, armyDefPct: -0.06 }, neg: true, fixed: true, counter: 'm6', flip: 'sp_veterans' },
    { id: 'sp_ww_loser', name: '世界大战的战败者', desc: '陆军攻击-10%、防御-8%、金收-10%。', mods: { armyAtkPct: -0.10, armyDefPct: -0.08, goldPct: -0.10 }, neg: true, fixed: true, counter: 'g5', flip: 'sp_unity' }
  ];
  var ERA_SPIRIT_BY_ID = {};
  ERA_SPIRITS.forEach(function (s) { ERA_SPIRIT_BY_ID[s.id] = s; });
  // 0.7.2 AI 固定国家精神（按 civ.id 分配，仅非玩家国生效）与 AI 基础数值补偿
  var AI_FIXED_SPIRITS = [
    { id: 'ai_martial', name: '军国传统', desc: '陆军攻击+8%、防御+5%。', mods: { armyAtkPct: 0.08, armyDefPct: 0.05 } },
    { id: 'ai_mercantile', name: '重商传统', desc: '金收+12%。', mods: { goldPct: 0.12 } },
    { id: 'ai_scholarly', name: '尚学传统', desc: '科研+10%、文化+5%。', mods: { sciPct: 0.10, culturePct: 0.05 } },
    { id: 'ai_agrarian', name: '农本传统', desc: '粮食+10%、人口增长+5%。', mods: { foodPct: 0.10, growthPct: 0.05 } },
    { id: 'ai_builder', name: '营造传统', desc: '生产+10%、城防+5%。', mods: { prodPct: 0.10, cityDefPct: 0.05 } }
  ];
  var AI_BASE_MODS = { goldPct: 0.14, prodPct: 0.14, sciPct: 0.14, foodPct: 0.06, growthPct: 0.04, manpowerPct: 0.08, armyAtkPct: 0.03, armyDefPct: 0.04 };
  // 0.7.5 AI 时代成长修正：每进一个时代（40 年）再加一档，让中后期 AI 有竞争力
  var AI_ERA_SCALE = { goldPct: 0.03, prodPct: 0.03, sciPct: 0.03, foodPct: 0.02, growthPct: 0.015, manpowerPct: 0.03, armyAtkPct: 0.015, armyDefPct: 0.015 };

  // 每时代两次危机（每 20 年一次；第 1 次在时代中段，第 2 次在时代末并与时代评定同一回合）
  var ERA_CRISES = [
    { id: 'crisis_kp_1', crisis: true, title: '开篇 · 春荒', text: '新朝初立，仓廪未实。开春青黄不接，郡县飞书告急，流民已聚于城外。',
      choices: [
        { label: '开仓赈济', effects: { gold: -20, stability: 5, prestige: 1 }, result: '粮车出城，饥民得食。朝野都记住了新君的第一道恩令。' },
        { label: '令富户出粟', effects: { gold: 10, stability: -4 }, result: '豪强怨声载道，流民却暂得一口粥。' },
        { label: '遣使劝农', effects: { sci: 6, stability: 2 }, result: '使者巡行阡陌，督修沟渠，田畴里渐渐又有了人声。' }
      ] },
    { id: 'crisis_kp_2', crisis: true, title: '开篇 · 群盗并起', text: '山泽之间群盗并起，商旅不通，郡兵屡剿屡散。',
      choices: [
        { label: '发兵征剿', effects: { gold: -18, stability: 4, prestige: 2 }, result: '官军荡平山寨，道路复通，只是府库又空了一截。' },
        { label: '招安为首者', effects: { gold: -8, stability: 2, manpower: 6 }, result: '盗首受印归降，部众编入行伍；乡里仍有隐忧。' },
        { label: '只守城邑', effects: { stability: -3, gold: 6 }, result: '盗众掠了乡野便退，城中安稳，乡民却暗暗心寒。' }
      ] },
    { id: 'crisis_qm_1', crisis: true, title: '启蒙 · 百家争鸣', text: '学派蜂起，士人聚于都下争论治国之道，朝中也分成了几派。',
      choices: [
        { label: '立学宫取士', effects: { gold: -20, sci: 14, culture: 8 }, result: '学宫落成，诸子各吐其说，国中学术为之一新。' },
        { label: '独尊一说', effects: { stability: 6, culture: -4 }, result: '朝廷定于一尊，议论渐息，士人却各有去留。' },
        { label: '听其自便', effects: { culture: 8, stability: -2 }, result: '不设禁令，市井之间辩声不绝。' }
      ] },
    { id: 'crisis_qm_2', crisis: true, title: '启蒙 · 盐铁之议', text: '盐铁利厚，朝议纷纷：官营则利归国库，私营则商贾富而民便。',
      choices: [
        { label: '收归官营', effects: { gold: 26, stability: -3 }, result: '盐铁之利尽入府库，市井间已有怨言。' },
        { label: '听民私营', effects: { gold: 8, stability: 3 }, result: '商贾欢欣，抽分入税，府库也添了几分进项。' },
        { label: '官民分营', effects: { gold: 14, sci: 4, stability: 1 }, result: '官营一半，民营一半，两边都说得过去。' }
      ] },
    { id: 'crisis_fz_1', crisis: true, title: '发展 · 大水决堤', text: '连日暴雨，大河决堤，田庐漂没，流民载道。',
      choices: [
        { label: '征夫筑堤', effects: { gold: -30, stability: 4, prestige: 2 }, result: '万人上堤，水势渐退。百姓称颂，府库吃紧。' },
        { label: '开仓抚流民', effects: { gold: -18, stability: 5 }, result: '粥棚沿街摆开，饿殍渐少，士气稍定。' },
        { label: '徙民就食', effects: { gold: -8, manpower: 8, stability: -2 }, result: '灾民北徙，他乡添了人手，故土却空了一片。' }
      ] },
    { id: 'crisis_fz_2', crisis: true, title: '发展 · 权臣当道', text: '朝中重臣久居枢要，门生遍于郡县，君上之令有时竟出不了宫门。',
      choices: [
        { label: '收回权柄', effects: { stability: -4, prestige: 4, courtOpinion: -6 }, result: '权臣交印归第，朝堂一夜之间静了下来。' },
        { label: '与之共治', effects: { gold: 8, sci: 6, stability: 2 }, result: '君相同心，政务顺畅，只是君权又添了一层阴影。' },
        { label: '外放边郡', effects: { prestige: 1, stability: 1 }, result: '以边任远之，朝中党羽一时失了首领。' }
      ] },
    { id: 'crisis_zb_1', crisis: true, title: '争霸 · 邻邦挑衅', text: '邻国陈兵边境，遣使索地，言辞倨傲，列国都在看着我国的反应。',
      choices: [
        { label: '强兵拒之', effects: { gold: -22, prestige: 4, stability: 2 }, result: '边军列阵，来使无功而返，列国闻之侧目。' },
        { label: '割地求和', effects: { stability: -3, prestige: -4, gold: 6 }, result: '使者携地券而归，举国上下都觉得抬不起头。' },
        { label: '合纵求援', effects: { gold: -10, relationsAll: 6 }, result: '书信遍走列国，有几家愿意为我国的边疆说一句话了。' }
      ] },
    { id: 'crisis_zb_2', crisis: true, title: '争霸 · 合纵连横', text: '列国之间使者往来不绝，或相约攻守，或互相窥探。',
      choices: [
        { label: '重金结盟', effects: { gold: -24, relationsAll: 10 }, result: '盟约既成，列国都知道了我国的钱袋与立场。' },
        { label: '静观其变', effects: { stability: 2, prestige: -1 }, result: '君上按兵不动，静待列国自己先乱起来。' },
        { label: '散布流言', effects: { prestige: 3, relationsAll: -6 }, result: '流言在列国宫廷里扎了根，谁也不知道下一个信谁。' }
      ] },
    { id: 'crisis_zz_1', crisis: true, title: '终章 · 边关大战', text: '边境烽烟大起，敌国主力尽出，一场会战已在所难免。',
      choices: [
        { label: '倾国迎战', effects: { gold: -30, prestige: 6, stability: 2 }, result: '大军尽出，边关旌旗蔽日，胜负已在一战之间。' },
        { label: '凭城固守', effects: { gold: -12, stability: 4, prestige: 1 }, result: '诸城坚壁清野，敌军顿于坚城之下。' },
        { label: '遣使议和', effects: { gold: -16, prestige: -3, stability: 3 }, result: '和议既成，边关暂息兵戈，列国各有评说。' }
      ] },
    { id: 'crisis_zz_2', crisis: true, title: '终章 · 储位之危', text: '诸子争位，朝中各有拥戴，储君之位悬而未决，人心浮动。',
      choices: [
        { label: '早立太子', effects: { stability: 6, prestige: 2, courtOpinion: -4 }, result: '储位既定，朝堂稍安，失意者却已生异心。' },
        { label: '暂缓其事', effects: { stability: -3, culture: 4 }, result: '君上对此事闭口不言，暗流仍在宫墙下涌动。' },
        { label: '令诸子历练', effects: { sci: 8, culture: 6, stability: -2 }, result: '诸子分赴郡县，各有建树，也各有党羽。' }
      ] }
  ];
  EVENTS = EVENTS.concat(LATE_EVENTS).concat(TRAIT_EVENTS).concat(ERA_CRISES);
  var EVENT_BY_ID = {};
  EVENTS.forEach(function (e) { EVENT_BY_ID[e.id] = e; });

  var NAMES = {
    surnames: ['姜', '嬴', '芈', '姬', '姒', '子', '风', '祁', '晏', '苏', '沈', '陆', '顾', '谢', '萧', '裴', '崔', '卢', '郑', '宋', '卫', '陈', '许', '傅', '薛', '秦', '楚', '燕', '韩', '赵', '魏', '田', '范', '荀', '程', '段', '钟', '虞', '商', '荣', '桓', '鲍', '乐', '百里', '东郭', '南宫', '公孙', '慕容', '宇文', '司马'],
    given: ['明', '彻', '珩', '琊', '骞', '昭', '晏', '桓', '襄', '靖', '怀', '承', '元', '度', '砺', '钧', '徽', '肃', '清', '远', '玄', '修', '朗', '泽', '衍', '骁', '烈', '翀', '翊', '燮', '衡', '崧', '峤', '峻', '崇', '岳', '岚', '岫', '渊', '澜', '泓', '沛', '沐', '霖', '霁', '霄', '曜', '晟', '旻', '昂', '昊', '昇', '哲', '宁', '安', '康', '穆', '宣', '平', '定', '文', '武', '贞', '懿', '庄', '景', '敬', '恭', '惠', '思', '显', '简', '匡', '绥', '和', '顺', '冲', '献', '孝', '忱', '恪', '恂', '恒', '恬', '恺', '悌', '悠', '慎', '懋', '勋', '勉', '勤', '简', '策', '籍', '纶', '绮', '纨', '瑜', '瑾', '璇', '玦', '琅', '珩', '璞', '瑛', '瑶', '珂', '玮', '琛', '琦', '琮', '璆', '琬', '琰', '瑄', '璋', '璟', '璜', '瓒'],
    stateNames: ['大岚', '玄梁', '赤雁', '青芜', '北朔', '长瀛', '南离', '西岐', '东垣', '云梁', '苍梧', '大雍', '成周', '北庭', '南诏', '东莱', '西凉', '朔方', '雁门', '龙城', '燕然', '沧澜', '云梦', '琅琊', '扶摇', '青冥', '赤霄', '白鹿', '玄鸟', '重明', '大夔', '有虞', '庞渊', '黎阳', '漳南', '汝阴', '江夏', '零陵', '武陵', '上谷', '渔阳', '右北', '辽西', '陇西', '汉中', '河东', '河内', '颍川', '南阳', '济北', '山阳'],
    cityPre: ['临', '安', '平', '新', '故', '南', '北', '东', '西', '上', '下', '云', '长', '清', '高', '明', '广', '武', '文', '兴', '宁', '永', '定', '延', '寿', '昌', '盛', '嘉', '敦', '彰', '襄', '雍', '凉', '汴', '洛', '郢', '蓟', '邯', '邺', '宛', '陈', '蔡', '曹', '鲁', '齐', '晋', '魏', '赵', '韩', '岐', '幽', '并', '豫', '徐', '扬', '荆', '益', '交', '原', '代', '雁', '云', '朔', '恒', '易', '沧', '景', '瀛', '莫', '易', '檀', '蓟'],
    citySuf: ['邑', '城', '州', '郡', '关', '津', '原', '川', '山', '安', '平', '阳', '陵', '丘', '都', '门', '口', '野', '中', '东', '西', '南', '北', '上', '下', '里', '谷', '乡', '亭', '台', '苑', '林', '溪', '阴', '泽', '浦', '皋', '城', '邑', '阳', '平', '安', '宁', '康', '陵', '丘', '水', '泉', '池', '桥', '渡', '驿', '堡', '镇', '村', '庄', '园', '圃'],
    titleAlt: ['君上', '主公', '陛下']
  };

  var CIV_COLORS = ['#c8553d', '#3f7cac', '#d9a441', '#6a994e', '#8e5ea2', '#2a9d8f', '#b56576', '#4f6d7a', '#a26769', '#5c8d89'];

  // 0.5.1 胜利类型。经济/文化先留接口（enabled:false），0.5.2/0.5.3 再启用。
  var VICTORY_ORDER = ['unification', 'domination', 'highScore', 'economic', 'culture'];
  var VICTORY_TYPES = {
    unification: { id: 'unification', name: '一统胜利', title: '四海宾服', enabled: true, desc: '灭尽列国，天下混一。', narr: '史官曰：自起兵以来，削平群雄，混一天下，功盖当世。' },
    domination: { id: 'domination', name: '统治胜利', title: '天下共主', enabled: true, desc: '控制所有国家的原始首都。', narr: '史官曰：列国旧都尽入版图，诸侯虽在，已无宗庙可依。君上可谓天下共主。' },
    highScore: { id: 'highScore', name: '高分结局', title: '盛世 · 列国第一', enabled: true, desc: '第 200 年结算时分数列国第一。', narr: '史官曰：立国二百年，内修法度，外定疆场，终以列国第一之绩比肩前代盛世。' },
    economic: { id: 'economic', name: '经济胜利', title: '商路帝国', enabled: true, desc: '第 81 年起（发展时代）才结算：贸易份额 ≥40%、顺差 > 8、活跃商路 ≥4 条并保持 5 年（份额/年限/顺差阈值可在商贸面板调整）。', narr: '史官曰：商路四通，府库充盈。列国货殖之利，半入我朝；不烦一兵而富强甲于天下。' },
    culture: { id: 'culture', name: '文化胜利', title: '文明灯塔', enabled: true, desc: '第 81 年起（发展时代）才结算：全图 60% 以上的城市认可我国文化、文化影响力份额 ≥25%、拥有至少 2 座世界奇观并保持 5 年。', narr: '史官曰：礼乐既兴，文教四播。列国士民仰望风教，如众星之拱北辰；不必以兵车相加，而天下自化。' }
  };
  // 0.6.3-fix 五时代（各 40 年，总 200 年）：开篇 / 启蒙 / 发展 / 争霸 / 终章；每 40 年末做「时代评定」。
  var ERA_STAGES = [
    { id: 'kaipian', name: '开篇', goal: '第 1–40 年：站稳脚跟，建城、劝农、立制度（第 40 年末时代评定）', event: {
      title: '时代 · 开篇', text: '列国初立，四野未辟。开篇四十年，当务之急是筑城、劝农、立制度，让社稷先站稳脚跟。' } },
    { id: 'qimeng', name: '启蒙', goal: '第 41–80 年：兴学、通商、变法（第 80 年末时代评定）', event: {
      title: '时代 · 启蒙', text: '仓廪渐实，士人始兴。启蒙四十年，学问、律法与商路将决定谁能走得更远。' } },
    { id: 'fazhan', name: '发展', goal: '第 81–120 年：充实国力、经营四方（第 120 年末时代评定）', event: {
      title: '时代 · 发展', text: '府库既盈，兵甲渐备。发展四十年，正是筑城、通商、扩军、结盟的好时候。' } },
    { id: 'zhengba', name: '争霸', goal: '第 121–160 年：列国争雄，图谋霸业（第 160 年末时代评定）', event: {
      title: '时代 · 争霸', text: '列国之间已无缓冲。争霸四十年，或扩土强兵，或凭文教经济胜人；百五十年后，天下大势将定。' } },
    { id: 'zhongzhang', name: '终章', goal: '第 161–200 年：终局之战，第 200 年结算列国最高分', event: {
      title: '时代 · 终章', text: '百年经营，终章开启。最后四十年，是收官、定鼎，还是被后来者超越，全看君上。' } }
  ];
  var ECONOMIC_VICTORY = { sharePct: 40, holdYears: 5, minSurplus: 8, minRoutes: 4, minYear: 81 };
  var CULTURE_VICTORY = { cityPct: 60, sharePct: 25, holdYears: 5, minWonders: 2, minYear: 81 };
  var FOCUS_RUSH_COST = 25;

  // 0.6 新手教程：每节都用「是什么 / 有什么用 / 怎么用」讲清一个系统
  // 0.6.3-fix 开局步进引导（手把手 10~15 步；引擎在 js/ui/ui.js 的 U.guideTick）
  var ONBOARD = [
    { id: 'welcome', title: '欢迎，君主', manual: true, btn: '开始引导',
      text: '你执掌一国：一座都城、一支军团、80 金。每年是一个回合，200 年里壮大自己即可（统治/一统/高分/经济/文化任一胜利）。跟着下面十来步走一遍，就懂怎么玩了。',
      hint: '' },
    { id: 'build', title: '第一步：建一座建筑', tab: 'city', target: '[data-action="queue-building"]',
      text: '城市提供金、粮、科研与人力。先让都城开工一项建筑。',
      hint: '在右侧「城市」页 → 找「营造建筑」（如粮仓、市集），点「营造」。' },
    { id: 'research', title: '第二步：选一项科研', tab: 'tech', target: '[data-action="research"]',
      text: '科研点每年自动积累，攒满即研究完成，解锁新建筑、兵种与修正。',
      hint: '点右侧「科技」页签 → 点一个亮着的科技。' },
    { id: 'focus', title: '第三步：推行国策', tab: 'focus', target: '[data-action="focus"]',
      text: '国策每年 +1 进度，完成后给全国加成；同一层互斥，选一条路线。',
      hint: '点右侧「国策」页签 → 点一个可推行的节点。' },
    { id: 'recruit', title: '第四步：征募一队兵', tab: 'city', target: '[data-action="queue-division"]',
      text: '军队守土开疆。征募会占用城市的营造队列，并消耗金、人力与战略资源。',
      hint: '回「城市」页 → 下方「征募」区点「征募」。' },
    { id: 'select_army', title: '第五步：选中你的军团', target: '#mapCanvas',
      text: '你的军团在地图上以旗帜标出。选中它才能指挥。',
      hint: '点地图上你的军团（金色圆环），或到「军团」页点一支本国军团。' },
    { id: 'move_army', title: '第六步：移动军团', target: '#mapCanvas',
      text: '金边格是可到的格子，每年有行军力上限。',
      hint: '军团选中后，点一个金边格移动。' },
    { id: 'grain', title: '第七步：调军粮比例', target: '[data-action="res-ledger"]',
      text: '粮产一部分转军粮供养军队，比例越高军粮越多，但留给人口增长的余粮越少。',
      hint: '点顶栏「资源账」→ 找到「每年粮产转军粮比例」下拉框，换一个比例。' },
    { id: 'end_turn', title: '第八步：结束本年', target: '#endTurn',
      text: '点「结束本年」后确认，结算生产、科研、国策、外交与列国行动。',
      hint: '点右上角「结束本年」→ 弹窗里点「确定进入下一年」。' },
    { id: 'diplo', title: '第九步：看看外交', tab: 'diplo', target: '[data-action="tab"][data-tab="diplo"]',
      text: '列国关系、赠礼、联姻、宣战、商贸都在外交页。开局可先送礼或签贸易协定攒人缘。',
      hint: '点右侧「外交」页签看看。' },
    { id: 'save', title: '第十步：手动存一次档', target: '[data-action="save"]',
      text: '游戏会自动存档，也可以手动存档或导出存档文件。',
      hint: '点顶栏「存档」。' },
    { id: 'finish', title: '引导完成', manual: true, btn: '完成',
      text: '核心循环走完了！更详细的规则与说明在顶栏「教程」「帮助」「指引」里，随时可重看。',
      hint: '祝君武运昌隆。' }
  ];

  var TUTORIAL = [
    { id: 'intro', title: '开局与目标',
      what: '你执掌列国之一，在 <b>200 年</b>里经营城邑、朝堂与军队。每年是一个回合，年底会结算生产、科研、国策、贸易与列国行动；全史分五时代（开篇/启蒙/发展/争霸/终章，各 40 年）。',
      why: '先知道要往哪走：胜利路径有 <b>统治</b>（夺下所有原始首都）、<b>一统</b>（灭尽列国）、<b>高分</b>（第 200 年列国第一）、<b>经济</b>（贸易份额 40%＋顺差 >8＋活跃商路 ≥4＋保持 5 年，阈值可调）、<b>文化</b>（全图 60% 城市认可我国文化＋影响力份额 ≥25%＋2 座奇观＋保持 5 年）。',
      how: '开局先在主界面选国或自捏君主；进入后点地图选军队、点城市管内政；每回合准备好后点右上角<b>结束本年</b>。右侧页签（城市/国策/军团/朝堂/科技/外交/国史/纪事）是八大面板，顶栏可展开「更多」与「战略物资」。' },
    { id: 'map', title: '地图与行军',
      what: '地图是六角格：草原/平原/森林/丘陵/山地/荒漠/冻土/沼泽/高原等各有产出与通行消耗；山地不可通行，只能走山间<b>关隘</b>。河流沿格边或格心流动，<b>小河</b>可涉渡（多耗行军力、渡河进攻减益），<b>大河</b>只有渡口或桥才能过。',
      why: '地形决定产粮、生产、城防与行军；资源点和关隘、渡口是要地，谁领有谁受益。行军力（每军每年）决定能走多远。',
      how: '点击己方军队选中 → 地图上<b>金边格</b>是可移动范围；<b>红格</b>是可攻击目标（需先宣战），点红格会先弹出战前评估；滚轮缩放、拖拽平移、右键取消。工程队可修驰道、架桥、修改良；拓荒队可在无主可耕格建城/建镇。' },
    { id: 'city', title: '城市与镇',
      what: '城是你的基本盘：人口、领地、产出（粮/生产/金/科研/文化）。<b>镇</b>没有营造队列，但可定专精（农本/矿冶/商埠/军镇），也可以花金升格为城。人口靠城市粮仓净粮推动增长，人口达到 4、7 时领地半径扩到 3、4。',
      why: '城越多、人口越高，产出、人力、科研都越多；但城市有维护和管理成本，贪多会拖累财政。',
      how: '点击地图上的城市或右侧「城市」页签 → 看产出、营造队列、征募、建筑、镇专精；点「拓荒队」造好后走到无主可耕格（距任何城至少 3 格）再「在此建城/建镇」。给城任命<b>令长</b>（朝臣外放）可提高产出与增长。' },
    { id: 'production', title: '营造与生产队列',
      what: '城有<b>生产存量</b>，每回合按城市生产收入累加；队列首项攒够「需生产」就完成，然后开始下一项。建筑（粮仓、市集、兵营、学宫、神庙等）与<b>奇观</b>都在这里排。',
      why: '建筑提供长期加成（粮食、生产、金收、科研、城防等）；奇观给强力全国修正与威望，且被攻陷会易主。',
      how: '在城市页「营造建筑」里点选即可排队（队列上限 6）；点队列条目的 ✕ 可取消并退一半金/人力/战略资源。奇观每人只能建一次，先建成者独占。' },
    { id: 'army', title: '征募与军团',
      what: '军队按<b>编制</b>组建：步卒、弓手、骑兵（需骑术）、重甲步卒（需铁器）四类。编制在「军团」页新建，可自定义兵种数量。',
      why: '不同兵种攻防、行军力、克制不同（弓克步、骑克弓、步克骑、重甲综合最强但慢）。军饷、补给与主将决定军队能否长期作战。',
      how: '在「军团」页建好编制后回城市页点<b>征募</b>：立即扣金、人力以及战略资源（重甲 铁 3/队、骑兵 马 2/队），攒够生产后在城里成军。可以合并/拆分军团、任命主将；每队每年维护军饷，重甲还要铁、骑兵还要马。' },
    { id: 'war', title: '战争与战斗',
      what: '先宣战才能进攻。战斗按<b>战前评估</b>给出的攻守战力对比判定；可三选一战术（稳守/突击/包抄）与三选一阵型（锋矢/方圆/鹤翼），野战分前哨、主力、追击三阶段。',
      why: '打赢能占城、夺地、抢奇观；但战争消耗军费与人力，久战伤稳定。守城靠城防与驻军；河、关隘、地形与天气都有修正。',
      how: '点选军队 → 红格先看<b>战前评估</b>（逐项列出攻防来源、胜率、战术），确认后才开战；攻城走到城旁再点城格。敌方来犯会有宣战预警与边报；可「紧急征召」救急。打不动时可以求和；对方也可能索贡。' },
    { id: 'warlog', title: '战争经营：组织度、补给、ZoC、战线（0.6.1）',
      what: '每支军团有<b>组织度</b>与<b>士气</b>（各 0～100）；<b>补给</b>按离最近本国城市的距离分「充足 / 紧张 / 断绝」（在本国领土上补给半径更大）；与交战国接壤或邻接敌军的己方领土是<b>战线</b>；敌军野战军团相邻的 6 格是 <b>ZoC（控制区）</b>。',
      why: '组织度乘 0.75～1.0、士气乘 0.8～1.0 直接影响攻防战力；补给紧张/断绝每年会掉组织度、士气并减员；在己方城里休整恢复最快；站在战线上的己方军团防守 +10%；进入 ZoC 格多耗 2 行军力，穿越敌阵更难。',
      how: '「军团」页会显示所选军团的组织度、士气、补给与是否在战线；远征时注意离本土城市的距离，打久了就回城休整。按住 <b>Shift</b> 在 2D 地图上拖拽可框选多支军团，再点击目的地一起移动（多选只走动，进攻请单选军团）。交战时地图会标出红色战线与橙色虚线的 ZoC 格。' },
    { id: 'tech', title: '科研与科技',
      what: '科技分四纪元；每回合科研点累加推进当前课题，完成后解锁兵种、建筑与全国修正，进度永不清零。',
      why: '科技是长期滚雪球：农业、灌溉加粮；货币、官僚加金；铁器、骑术解锁新兵；学术线加科研/文化。',
      how: '在「科技」页选一个可研究的课题（灰掉的是尚未满足前置）；科研点来自城市产出与建筑、朝臣「兴学」；可在科技页调整科研点分配。' },
    { id: 'focus', title: '国策与政策卡',
      what: '国策树分支（内政/军事/文教/霸业 + 风味支线）每项需若干年推进；同层常有互斥二选一。另有<b>政策卡</b>（文化研习、占卡槽）与开局<b>天命词条</b>。',
      why: '国策提供稳定的全国加成与解锁；政策卡可组合增益；天命词条是开局随机抽取的 2 正 1 负，影响整局走向。',
      how: '在「国策」页选一项可推进的国策；花 25 文化可「文化加速」+1 年进度；政策卡用文化研习后自动启用，满槽时在卡面上切换；国策页还能看已拥有的词条。' },
    { id: 'court', title: '朝堂与人物',
      what: '朝堂管人：国君与朝臣有武略、智谋、治国、魅力、勇武五维和特质；可授官（丞相/大司马/学者等）、外放令长、领军、派朝臣任务；还能培养、求贤。',
      why: '人决定加成：主将武略加战力，令长治国加产出、魅力加增长；任务给金/科研/人力/稳定；伟人有独特技能；宗教（择一教派）给常驻修正与神眷；国君会老、会死、要继承人。',
      how: '在「朝堂」页任官、指派任务，点人物可「培养」；「察举求贤」花金找人才；伟人（文豪/工师/大商/名将）满足里程碑后出现；在国策页选教派、攒信仰换神眷。' },
    { id: 'diplo', title: '外交与商贸',
      what: '列国之间有和战与关系（-100～100）；可赠礼、联姻、通商协定、设关税、禁运、倾销、垄断。贸易额按人口、城市、港口、距离、关系、关税计算。',
      why: '通商给金与贸易份额，经济胜利靠它；关系好可结盟、联姻，关系差会被宣战或禁运。商战（倾销/垄断）可打压对手份额。',
      how: '「外交」页对某国：赠礼加关系、联姻绑定、宣战/议和；通商按钮谈贸易协定，可设关税与禁运；关系够好对方才愿签约。各国关系在页面顶部列国卡片上可看。' },
    { id: 'resource', title: '战略资源（0.6A）',
      what: '铁、马、盐、粮四类物资。铁、马是<b>战略资源</b>（征募/维护重甲与骑兵）；盐是<b>经济资源</b>（更值钱，主要用于贸易）；粮＝人口增长＋军粮＋可贸易余粮。每座城另有基础产出（铁 0.5、马 0.3、盐 0.3/年），地图资源点有等级（稀缺/平庸/丰富/盈余，底子 +1/+2/+3/+5）并可与专属改良（冶铁场/军马场/盐井/官仓）叠加，需科技揭示并领有该格才产出。',
      why: '没有铁/马就征不了重甲/骑兵，缺料会打折扣；粮不够会掉稳定、驻军逃散；盐的库存可高价卖成金。资源有余可卖成金，是本作新的经济循环。',
      how: '顶栏「战略物资」行看库存与年净，点「资源账」看年产/年耗/缺口、调<b>军粮比例</b>（0～80%：越高军粮越多、口粮越少）、<b>卖库存</b>或<b>预售回合产出</b>。城市征募卡会标明所需铁/马。资源点格子在工程队走到后可修专属改良。' },
    { id: 'victory', title: '胜利、时代与史评',
      what: '推演至第 200 年按城市、疆域、人口、科技、国策、奇观、威望、文化、金库评总分；期间还按条件触发统治/一统/经济/文化胜利。时代分五段：开篇→启蒙→发展→争霸→终章（各 40 年），每时代两次危机、时代末做一次时代评定（君主特质+国家精神各三选一）。',
      why: '知道现在该干什么：顶栏「下一目标」与「奇观目标」会提示当前最优先的事；胜利后可以继续沙盒或重新开局。',
      how: '平时看顶栏目标与「国史」「纪事」页；终局或提前达成条件会弹功业评定，可「继续沙盒」；「纪事」里可随时提前评定。' }
  ];

  var C = {
  VERSION: '0.7.22',
    MAX_TURNS: 200,
    SCORE_FORMULA_TEXT: '分数 = 城市（前 3 城×8，之后×4）+ 疆域×0.3 + 人口×2 + 科技×6 + 国策×5 + 奇观×30 + 威望×0.9 + 金×0.005 + 文化开方×4',
    STAT_NAMES: STAT_NAMES,
    STAT_KEYS: STAT_KEYS,
    MOD_LABELS: MOD_LABELS,
    EFFECT_LABELS: EFFECT_LABELS,
    TERRAIN: TERRAIN,
    COUNTER: COUNTER,
    TACTICS: TACTICS,
    TACTIC_BY_ID: TACTIC_BY_ID,
    FORMATIONS: FORMATIONS,
    FORMATION_BY_ID: FORMATION_BY_ID,
    FEATURES: FEATURES,
    FEATURE_IDS: FEATURE_IDS,
    TERRAIN_COMBAT_NOTE: TERRAIN_COMBAT_NOTE,
    TOWN_SPECS: TOWN_SPECS,
    WONDERS: WONDERS,
    WONDER_BY_ID: WONDER_BY_ID,
    WEATHERS: WEATHERS,
    WEATHER_BY_ID: WEATHER_BY_ID,
    TOWN_SPEC_BY_ID: TOWN_SPEC_BY_ID,
    TASKS: TASKS,
    TASK_BY_ID: TASK_BY_ID,
    IMPROVEMENTS: IMPROVEMENTS,
    UNIT_TYPES: UNIT_TYPES,
    UNIT_ORDER: UNIT_ORDER,
    BUILDINGS: BUILDINGS,
    TECHS: TECHS,
    ERA_NAMES: ERA_NAMES,
    FOCUS_BRANCHES: FOCUS_BRANCHES,
    FOCUS_BY_ID: FOCUS_BY_ID,
    FLAVOR_FOCUS: FLAVOR_FOCUS,
    FLAVOR_FOCUS_BY_ID: FLAVOR_FOCUS_BY_ID,
    TRAITS: TRAITS,
    TRAIT_IDS: TRAIT_IDS,
    OFFICES: OFFICES,
    OFFICE_IDS: OFFICE_IDS,
    EVENTS: EVENTS,
    EVENT_BY_ID: EVENT_BY_ID,
    NAMES: NAMES,
    CIV_COLORS: CIV_COLORS,
    VICTORY_ORDER: VICTORY_ORDER,
    VICTORY_TYPES: VICTORY_TYPES,
    ERA_STAGES: ERA_STAGES,
    ERA_LENGTH: ERA_LENGTH, ERA_COUNT: ERA_COUNT,
    ERA_MONARCH_TRAITS: ERA_MONARCH_TRAITS, ERA_SPIRITS: ERA_SPIRITS, ERA_SPIRIT_BY_ID: ERA_SPIRIT_BY_ID,
    AI_FIXED_SPIRITS: AI_FIXED_SPIRITS, AI_BASE_MODS: AI_BASE_MODS, AI_ERA_SCALE: AI_ERA_SCALE,
    ERA_CRISES: ERA_CRISES,
    ECONOMIC_VICTORY: ECONOMIC_VICTORY,
    CULTURE_VICTORY: CULTURE_VICTORY,
    FOCUS_RUSH_COST: FOCUS_RUSH_COST,
    POLICY_CARDS: POLICY_CARDS,
    POLICY_BY_ID: POLICY_BY_ID,
    OPENING_TRAITS: OPENING_TRAITS,
    OPENING_BY_ID: OPENING_BY_ID,
    QUALITY_NAMES: QUALITY_NAMES,
    GREAT_PEOPLE: GREAT_PEOPLE,
    RELIGIONS: RELIGIONS,
    RELIGION_IDS: RELIGION_IDS,
    RESOURCES: RESOURCES,
    RESOURCE_ORDER: RESOURCE_ORDER,
    RESOURCE_GRADES: RESOURCE_GRADES,
    RESOURCE_GRADE_ORDER: RESOURCE_GRADE_ORDER,
    RESOURCE_FEATURE_RES: RESOURCE_FEATURE_RES,
    RESOURCE_RECRUIT_COST: RESOURCE_RECRUIT_COST,
    RESOURCE_UPKEEP: RESOURCE_UPKEEP,
    ARMY_GRAIN_UPKEEP: ARMY_GRAIN_UPKEEP,
    GRAIN_RATIO_DEFAULT: GRAIN_RATIO_DEFAULT,
    GRAIN_RATIO_MAX: GRAIN_RATIO_MAX,
    GRAIN_RATIO_STEP: GRAIN_RATIO_STEP,
    RESOURCE_INIT: RESOURCE_INIT,
    TUTORIAL: TUTORIAL, ONBOARD: ONBOARD
  };

  C.TECH_BY_ID = {};
  TECHS.forEach(function (t) { C.TECH_BY_ID[t.id] = t; });
  C.BUILDING_BY_ID = {};
  BUILDINGS.forEach(function (b) { C.BUILDING_BY_ID[b.id] = b; });
  C.TRAIT_BY_ID = TRAITS;
  LC.C = C;

  // 派生编制：由兵种数量表计算攻防、造价、行军
  LC.deriveTemplate = function (comp) {
    var t = { atk: 0, def: 0, gold: 0, manpower: 0, prod: 0, upkeep: 0, move: 99, count: 0 };
    UNIT_ORDER.concat(['warship', 'transport']).forEach(function (u) {
      var n = comp[u] || 0;
      if (n <= 0) return;
      var d = UNIT_TYPES[u];
      t.atk += d.atk * n; t.def += d.def * n;
      t.gold += d.gold * n; t.manpower += d.manpower * n; t.prod += d.prod * n; t.upkeep += d.upkeep * n;
      if (d.move < t.move) t.move = d.move;
      t.count += n;
    });
    if (t.count === 0) t.move = 3;
    return t;
  };
})(typeof window !== 'undefined' ? window : globalThis);
