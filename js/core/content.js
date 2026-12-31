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
    heavy:    { id: 'heavy',    name: '重甲步卒', glyph: '甲', gold: 15, manpower: 14, prod: 20, upkeep: 1.2, atk: 14, def: 16, move: 3, req: 'iron',    desc: '披甲步卒，攻守兼备；披甲行军仍吃力（行军力 3），需要「铁器」。' },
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
    grain:   { id: 'grain',   name: '谷仓之地', glyph: '粮', color: '#e0bd5c', desc: '掌控者：粮食产出 +8%。所在地块额外 +1 粮。', mods: { foodPct: 0.08 }, tileYield: { food: 1 } },
    scholar: { id: 'scholar', name: '文脉之地', glyph: '文', color: '#8bb7de', desc: '掌控者：科研 +8%、文化 +5%。所在地块额外 +1 科研。', mods: { sciPct: 0.08, culturePct: 0.05 }, tileYield: { sci: 1 }, revealTech: 'writing' }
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
    { id: 'granary',   name: '谷仓',   cost: 30, req: null,          effects: { food: 2 },                     desc: '每回合 +2 粮产。' },
    { id: 'workshop',  name: '工坊',   cost: 35, req: null,          effects: { prod: 2 },                     desc: '每回合 +2 生产。' },
    { id: 'market',    name: '市场',   cost: 30, req: null,          effects: { gold: 2 },                     desc: '每回合 +2 金收。' },
    { id: 'barracks',  name: '兵营',   cost: 35, req: 'bronze',      effects: { manpower: 2, cityDefPct: 0.05 }, desc: '每回合 +2 人力，城防 +5%。' },
    { id: 'library',   name: '学院',   cost: 40, req: 'writing',     effects: { sci: 2, culture: 1 },          desc: '每回合 +2 科研、+1 文化。' },
    { id: 'temple',    name: '神殿',   cost: 35, req: 'rites',       effects: { culture: 2 },                  desc: '每回合 +2 文化。' },
    { id: 'walls',     name: '城墙',   cost: 45, req: 'masonry',     effects: { cityDefPct: 0.30 },            desc: '城防 +30%。' },
    { id: 'aqueduct',  name: '引水渠',   cost: 45, req: 'irrigation',  effects: { food: 2, growthPct: 0.15 },    desc: '每回合 +2 粮产，人口增长 +15%。' },
    { id: 'courthouse',name: '政务厅',   cost: 45, req: 'bureaucracy', effects: { gold: 3 },                     desc: '每回合 +3 金收。' },
    { id: 'guildhall', name: '行会厅', cost: 60, req: 'guilds',    effects: { prod: 2, gold: 3 },            desc: '每回合 +2 生产、+3 金收。' },
    { id: 'university',name: '学府',   cost: 65, req: 'academy',     effects: { sci: 3, culture: 1 },          desc: '每回合 +3 科研、+1 文化。' },
    { id: 'bank',      name: '银行',   cost: 70, req: 'banking',     effects: { gold: 4 },                     desc: '每回合 +4 金收。' },
    { id: 'port',      name: '港口',   cost: 45, req: 'masonry',     effects: { gold: 2 },                     desc: '须临海而建。每回合 +2 金收；建成后可建设战船，水师可渡浅海。' }
  ];

  // 镇（次级聚落）专精：镇无营造队列，生产按倍率折为金收；可花金升格为城
  // 0.4 世界奇观：全图唯一，先到先得（AI 也会抢）；城市建成后全局生效，随城市易主
  var WONDERS = [
    { id: 'pyramid',    name: '大金字塔',   glyph: '金', color: '#e2c06b', cost: 70, gold: 30, reqTech: ['masonry'],    cond: 'any',       site: { terrain: ['desert', 'desert_plains'], text: '荒漠或沙漠平原' }, mods: { culturePct: 0.12 },                 instant: { prestige: 25 }, desc: '文化 +12%，威望 +25。' },
    { id: 'gardens',    name: '空中花园',   glyph: '园', color: '#89c47a', cost: 65, gold: 25, reqTech: ['masonry'],    cond: 'inland',    site: { terrain: ['grassland', 'plains'], text: '草原或平原' },     mods: { growthPct: 0.15, foodPct: 0.10 },  instant: { stability: 5 }, desc: '增长 +15%、粮食 +10%，稳定 +5。' },
    { id: 'great_wall', name: '万里长墙',   glyph: '城', color: '#c9b08a', cost: 75, gold: 30, reqTech: ['bronze'],     cond: 'any',       site: { terrain: ['hills'], text: '丘陵' },                         mods: { cityDefPct: 0.25 },                  instant: { prestige: 15 }, desc: '城防 +25%，威望 +15。' },
    { id: 'library',    name: '皇家图书馆', glyph: '书', color: '#8bb7de', cost: 65, gold: 25, reqTech: ['writing'],    cond: 'any',       site: { terrain: ['grassland', 'plains', 'hills'], text: '草原、平原或丘陵' }, mods: { sciPct: 0.15, culturePct: 0.08 },   instant: { prestige: 12 }, desc: '科研 +15%、文化 +8%，威望 +12。' },
    { id: 'canal',      name: '大运河',     glyph: '渠', color: '#6fb1d6', cost: 70, gold: 30, reqTech: ['masonry'],    cond: 'river',     site: { river: true, text: '相邻河流格的陆地' },                 mods: { goldPct: 0.12, prodPct: 0.08 },     instant: { prestige: 15 }, desc: '金收 +12%、生产 +8%，威望 +15。' },
    { id: 'lighthouse', name: '大灯塔',     glyph: '塔', color: '#f0d38c', cost: 60, gold: 25, reqTech: ['navigation'], cond: 'coastCity', site: { coast: true, text: '相邻浅海或深海的陆地' },             mods: { goldPct: 0.08 },                    instant: { prestige: 20 }, desc: '金收 +8%，威望 +20。' }
  ];
  var WONDER_BY_ID = {};
  WONDERS.forEach(function (w) { WONDER_BY_ID[w.id] = w; });

  var TOWN_SPECS = [
    { id: 'agri',   name: '农耕镇', desc: '粮食 +3、人口增长 +30%。', conv: 0 },
    { id: 'mining', name: '采矿镇', desc: '生产折金倍率 140%。', conv: 0.4 },
    { id: 'trade',  name: '贸易镇',   desc: '生产折金倍率 160%；人口增长 -15%、城防 -15%。', conv: 0.6 },
    { id: 'fort',   name: '军镇',   desc: '城防 +35%，每年额外 +2 人力。', conv: 0 }
  ];
  var TOWN_SPEC_BY_ID = {};
  TOWN_SPECS.forEach(function (t) { TOWN_SPEC_BY_ID[t.id] = t; });

  // 朝臣任务（与官职/领军/市长互斥）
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
    stategranary:{ id: 'stategranary',name: '公共粮仓',   glyph: '仓', cost: 12, terrains: [], feature: 'grain',   y: { food: 2 },          res: { grain: 2 }, desc: '+2 粮、+2 粮（军粮库存）/年（仅可建于谷仓之地上；底子产出另计）。' },
    shuyuan:     { id: 'shuyuan',     name: '学术院',   glyph: '书', cost: 15, terrains: [], feature: 'scholar', y: { sci: 1, culture: 1 }, desc: '+1 科研、+1 文化（仅可建于文脉之地上）。' }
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
    { id: 'navigation', name: '航海术', era: 2, cost: 55, req: ['masonry'], mods: { goldPct: 0.05 }, desc: '造船和航海的技术。金收 +5%，解锁战船与运输船（需先在临海城建港口）；陆军也可涉渡大河（多耗 2 行军力）。' },
    { id: 'seafaring',  name: '远洋术', era: 3, cost: 75, req: ['navigation'], mods: { goldPct: 0.05 }, desc: '用罗盘导航，横渡远洋。金收 +5%，水师可驶入深海格。' },
    // 第一纪元 · 萌芽
    { id: 'agriculture', name: '农耕术', era: 1, cost: 25, req: [], mods: { foodPct: 0.10 }, desc: '选育良种，推广轮作。粮食产出 +10%。' },
    { id: 'writing',     name: '文字',   era: 1, cost: 30, req: [], mods: { sciPct: 0.10 }, unlock: ['library'], desc: '结绳记事变为刻写文书。科研 +10%，解锁学院。' },
    { id: 'bronze',      name: '青铜铸造', era: 1, cost: 30, req: [], mods: { armyAtkPct: 0.08 }, unlock: ['barracks'], desc: '用铜铸造兵器。陆军攻击 +8%，解锁兵营。' },
    { id: 'rites',       name: '仪典制度',   era: 1, cost: 30, req: [], mods: { culturePct: 0.10 }, unlock: ['temple'], desc: '定下等级礼仪，明确祭典制度。文化 +10%，解锁神殿。' },
    { id: 'currency',    name: '铸币',   era: 1, cost: 35, req: [], mods: { goldPct: 0.10 }, desc: '统一货币，商旅方便。金收 +10%。' },
    // 第二纪元 · 古典
    { id: 'riding',      name: '骑术',   era: 2, cost: 55, req: ['bronze'], mods: { armyAtkPct: 0.05 }, unlock: ['cavalry'], desc: '训练战马、配好马鞍，组建骑兵部队。攻击 +5%，解锁骑兵。' },
    { id: 'irrigation',  name: '灌溉',   era: 2, cost: 60, req: ['agriculture'], mods: { foodPct: 0.10, growthPct: 0.10 }, unlock: ['aqueduct'], desc: '开凿渠道引水。粮食 +10%、增长 +10%，解锁引水渠。' },
    { id: 'masonry',     name: '砌筑术', era: 2, cost: 60, req: ['bronze'], mods: { prodPct: 0.10, cityDefPct: 0.10 }, unlock: ['walls'], desc: '用夯土筑墙，城池更加坚固。生产 +10%、城防 +10%，解锁城墙。' },
    { id: 'iron',        name: '铁器',   era: 2, cost: 70, req: ['bronze'], mods: { armyAtkPct: 0.10, prodPct: 0.05 }, unlock: ['heavy'], desc: '锻打熟铁，农具和兵器都更锋利。攻击 +10%、生产 +5%，解锁重甲步卒。' },
    { id: 'bureaucracy', name: '官僚制', era: 2, cost: 75, req: ['writing'], mods: { goldPct: 0.12 }, instant: { stability: 5 }, unlock: ['courthouse'], desc: '设置官职、划分职责，按考核升降官员。金收 +12%，解锁政务厅。' },
    { id: 'philosophy',  name: '学派争鸣', era: 2, cost: 75, req: ['writing', 'rites'], mods: { sciPct: 0.15, culturePct: 0.10 }, desc: '在野学者纷纷议论，各学派兴起。科研 +15%、文化 +10%。' },
    // 第三纪元 · 封建
    { id: 'engineering', name: '攻城术', era: 3, cost: 110, req: ['masonry', 'iron'], mods: { siegePct: 0.20 }, desc: '云梯、冲车、投石机等攻城器械。攻城伤害 +20%。' },
    { id: 'guilds',      name: '行会',   era: 3, cost: 110, req: ['currency', 'bureaucracy'], mods: { goldPct: 0.15, prodPct: 0.10 }, unlock: ['guildhall'], desc: '工匠结成行会，工匠争相钻研技艺。金收 +15%、生产 +10%，解锁行会厅。' },
    { id: 'stirrups',    name: '马镫',   era: 3, cost: 115, req: ['riding', 'iron'], mods: { armyAtkPct: 0.12 }, desc: '马镫装好，骑在马上挥击自如。陆军攻击 +12%。' },
    { id: 'academy',     name: '学术院',   era: 3, cost: 115, req: ['philosophy', 'bureaucracy'], mods: { sciPct: 0.15 }, unlock: ['university'], desc: '招收学生讲学，收藏书籍、刻印经典。科研 +15%，解锁学府。' },
    { id: 'banking',     name: '银行',   era: 3, cost: 130, req: ['guilds'], mods: { goldPct: 0.15 }, unlock: ['bank'], desc: '办理汇兑、放贷、收息。金收 +15%，解锁银行。' },
    { id: 'strategy',    name: '兵法',   era: 3, cost: 110, req: ['iron'], mods: { armyDefPct: 0.12, cityDefPct: 0.10 }, desc: '用兵讲究诡诈，先让自己立于不败之地。陆军防御 +12%、城防 +10%。' },
    // 第四纪元 · 盛世
    { id: 'printing',    name: '印刷术', era: 4, cost: 190, req: ['academy'], mods: { sciPct: 0.20, culturePct: 0.15 }, desc: '雕版制成，典籍得以广泛流传。科研 +20%、文化 +15%。' },
    { id: 'gunpowder',   name: '火药',   era: 4, cost: 200, req: ['engineering', 'strategy'], mods: { armyAtkPct: 0.15 }, desc: '硝石和硫黄，威力震动天地。陆军攻击 +15%。' },
    { id: 'exam',        name: '文官考试', era: 4, cost: 190, req: ['academy', 'bureaucracy'], mods: { sciPct: 0.10, goldPct: 0.10 }, instant: { manpower: 20, stability: 5 }, desc: '按才学选拔官员，平民子弟也能出头。科研 +10%、金收 +10%。' },
    { id: 'nationalism', name: '家国一体', era: 4, cost: 200, req: ['stirrups', 'exam'], mods: { manpowerPct: 0.20, armyDefPct: 0.10 }, instant: { stability: 8 }, desc: '登记在册的民众与国家共命运，耕种和作战合一。人力 +20%、防御 +10%。' },
    // 第五纪元 · 鼎盛（0.7.3 后期科技：让第 100～200 年仍有可研究项目）
    { id: 'papermoney',  name: '纸币', era: 5, cost: 160, req: ['banking', 'printing'], mods: { goldPct: 0.15, sciPct: 0.05 }, instant: { prestige: 10 }, desc: '用纸币代替金属货币，汇兑通行。金收 +15%、科研 +5%，威望 +10。' },
    { id: 'astronomy',   name: '天文历法', era: 5, cost: 160, req: ['academy', 'printing'], mods: { sciPct: 0.15, foodPct: 0.08 }, desc: '观测天象确定季节，历法越来越精密。科研 +15%、粮食 +8%。' },
    { id: 'cannon',      name: '火炮',     era: 5, cost: 170, req: ['gunpowder', 'iron'], mods: { armyAtkPct: 0.10, siegePct: 0.20 }, desc: '铸炮攻城的利器。陆军攻击 +10%、攻城伤害 +20%。' },
    { id: 'standing_army', name: '常备军', era: 5, cost: 170, req: ['nationalism', 'gunpowder'], mods: { armyDefPct: 0.12, manpowerPct: 0.10 }, instant: { manpower: 30 }, desc: '招募训练新军，衣物粮食齐备。防御 +12%、人力 +10%，立得 30 人力。' },
    { id: 'agronomy',    name: '农书水利', era: 5, cost: 160, req: ['irrigation', 'printing'], mods: { foodPct: 0.15, growthPct: 0.08 }, desc: '刊印农书，广泛修建水塘。粮食 +15%、人口增长 +8%。' },
    { id: 'code_law',    name: '成文法典', era: 5, cost: 160, req: ['exam', 'bureaucracy'], mods: { goldPct: 0.10, prodPct: 0.08 }, instant: { stability: 6 }, desc: '律令颁行天下。金收 +10%、生产 +8%，稳定 +6。' },
    { id: 'porcelain',   name: '瓷器工艺', era: 5, cost: 160, req: ['guilds', 'printing'], mods: { goldPct: 0.15, culturePct: 0.10 }, desc: '窑火整夜不熄，瓷器销往天下。金收 +15%、文化 +10%。' },
    { id: 'medicine',    name: '医学典籍', era: 5, cost: 160, req: ['academy', 'irrigation'], mods: { growthPct: 0.12, manpowerPct: 0.10 }, desc: '编修医书，推广药方。人口增长 +12%、人力 +10%。' }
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
    culture: '文化', courtOpinion: '官员好感', relationsAll: '列国关系'
  };

  // 国策树：四条支线，每支 5 层；同层多节点互斥
  var FOCUS_BRANCHES = [
    {
      id: 'governance', name: '内政', color: '#c9a45c',
      nodes: [
        { id: 'g1', tier: 1, name: '户籍登记', cost: 3, req: [], mods: { manpowerPct: 0.15 }, desc: '清查户口，登记壮劳力。人力增长 +15%。' },
        { id: 'g2', tier: 2, name: '鼓励农商', cost: 3, req: ['g1'], mods: { foodPct: 0.10, growthPct: 0.05 }, desc: '行政官每年督促农桑。粮食 +10%、人口增长 +5%。' },
        { id: 'g3a', tier: 3, name: '轻税薄役', cost: 4, req: ['g2'], excl: ['g3b'], mods: { growthPct: 0.15, foodPct: 0.05 }, instant: { stability: 5 }, desc: '让民众休养生息。增长 +15%、粮食 +5%，稳定 +5。' },
        { id: 'g3b', tier: 3, name: '盐铁专卖', cost: 4, req: ['g2'], excl: ['g3a'], mods: { goldPct: 0.15, prodPct: 0.05 }, instant: { stability: -3 }, desc: '由政府收购并专卖。金收 +15%、生产 +5%，稳定 -3。' },
        { id: 'g4', tier: 4, name: '兴修水利', cost: 4, req: [], reqAny: ['g3a', 'g3b'], mods: { foodPct: 0.10, growthPct: 0.10 }, desc: '疏浚河道、修筑水塘，旱涝都有准备。粮食 +10%、增长 +10%。' },
        { id: 'g5', tier: 5, name: '变法图强', cost: 5, req: ['g4'], excl: ['r2', 't2'], mods: { sciPct: 0.10, goldPct: 0.10, prodPct: 0.10 }, desc: '改革法令、建立制度，富国强兵。科研、金收、生产各 +10%。' },
        { id: 'g6', tier: 6, name: '官制革新', cost: 6, req: ['g5'], mods: { sciPct: 0.08, goldPct: 0.08, prodPct: 0.08 }, instant: { stability: 5 }, desc: '整顿官制，按实绩考核官员。科研、金收、生产各 +8%，稳定 +5。' },
        { id: 'g7', tier: 7, name: '百年基业', cost: 8, req: ['g6'], mods: { foodPct: 0.12, growthPct: 0.08, goldPct: 0.10 }, instant: { prestige: 20 }, desc: '谷仓充实，国库有余钱。粮食 +12%、增长 +8%、金收 +10%，威望 +20。' },
        { id: 'g8', tier: 8, name: '政通人和', cost: 12, req: ['g7'], mods: { goldPct: 0.12, prodPct: 0.12, growthPct: 0.10 }, instant: { stability: 8, prestige: 25 }, desc: '（后期国策）政令畅通，民众安乐。金收、生产各 +12%、增长 +10%，稳定 +8，威望 +25。' }
      ]
    },
    {
      id: 'military', name: '军事', color: '#c0584b',
      nodes: [
        { id: 'm1', tier: 1, name: '小队编制', cost: 3, req: [], mods: { armyDefPct: 0.10, manpowerPct: 0.05 }, desc: '五人编成一班，十人编成一组。防御 +10%、人力 +5%。' },
        { id: 'm2', tier: 2, name: '常备军制', cost: 3, req: ['m1'], mods: { armyAtkPct: 0.10, manpowerPct: 0.10 }, instant: { manpower: 15 }, desc: '招募职业士兵，常年训练。攻击 +10%、人力 +10%，立得 15 人力。' },
        { id: 'm3a', tier: 3, name: '铁骑驰骋', cost: 4, req: ['m2'], excl: ['m3b'], mods: { armyAtkPct: 0.15 }, instant: { prestige: 8 }, desc: '靠骑兵取胜。攻击 +15%，威望 +8。' },
        { id: 'm3b', tier: 3, name: '深沟高墙', cost: 4, req: ['m2'], excl: ['m3a'], mods: { armyDefPct: 0.15, cityDefPct: 0.15 }, desc: '挖深沟、筑高墙。防御 +15%、城防 +15%。' },
        { id: 'm4', tier: 4, name: '军功勋位制', cost: 4, req: [], reqAny: ['m3a', 'm3b'], mods: { armyAtkPct: 0.10 }, instant: { prestige: 12, stability: -3 }, desc: '按斩获敌人首级授予勋位，士兵愿意拼命。攻击 +10%，威望 +12，稳定 -3。' },
        { id: 'm5', tier: 5, name: '帝国陆军', cost: 5, req: ['m4'], mods: { armyAtkPct: 0.15, armyDefPct: 0.10 }, instant: { manpower: 30 }, desc: '车步骑俱备，号令统一。攻击 +15%、防御 +10%，立得 30 人力。' },
        { id: 'm6', tier: 6, name: '参谋本部', cost: 7, req: ['m5'], mods: { armyAtkPct: 0.12, armyDefPct: 0.08 }, instant: { manpower: 15 }, desc: '在帐中谋划，统一指挥各路军队。攻击 +12%、防御 +8%，立得 15 人力。' },
        { id: 'm7', tier: 7, name: '举国动员', cost: 9, req: ['m6'], mods: { manpowerPct: 0.20, armyAtkPct: 0.10, armyDefPct: 0.08 }, instant: { manpower: 40 }, desc: '全民皆兵，举国上下同仇敌忾。人力 +20%、攻击 +10%、防御 +8%，立得 40 人力。' },
        { id: 'm8', tier: 8, name: '天下强军', cost: 12, req: ['m7'], mods: { armyAtkPct: 0.12, armyDefPct: 0.10, manpowerPct: 0.10 }, instant: { prestige: 20, manpower: 30 }, desc: '（后期国策）军队装备列国第一。攻击 +12%、防御 +10%、人力 +10%，威望 +20，立得 30 人力。' }
      ]
    },
    {
      id: 'culture', name: '文教', color: '#5b8bb8',
      nodes: [
        { id: 'c1', tier: 1, name: '设学院', cost: 3, req: [], mods: { sciPct: 0.10 }, desc: '建立学院，招收学生。科研 +10%。' },
        { id: 'c2', tier: 2, name: '推举贤才', cost: 3, req: ['c1'], mods: { sciPct: 0.05, culturePct: 0.05 }, instant: { stability: 3 }, desc: '由地方推举，让贤能的人做官。科研、文化各 +5%，稳定 +3。' },
        { id: 'c3a', tier: 3, name: '独尊一学', cost: 4, req: ['c2'], excl: ['c3b'], mods: { sciPct: 0.15 }, instant: { stability: 6 }, desc: '压制不同学说，只尊一家。科研 +15%，稳定 +6。' },
        { id: 'c3b', tier: 3, name: '学派争鸣', cost: 4, req: ['c2'], excl: ['c3a'], mods: { culturePct: 0.20, sciPct: 0.10 }, desc: '让人愿意说话，让各家学派兴起。文化 +20%、科研 +10%。' },
        { id: 'c4', tier: 4, name: '编修史册', cost: 4, req: [], reqAny: ['c3a', 'c3b'], mods: { culturePct: 0.15 }, instant: { prestige: 10, stability: 3 }, desc: '设立史馆，编修国史。文化 +15%，威望 +10，稳定 +3。' },
        { id: 'c5', tier: 5, name: '文化昌明', cost: 5, req: ['c4'], mods: { sciPct: 0.15, culturePct: 0.15 }, instant: { stability: 5 }, desc: '文化兴起，教化推行。科研、文化各 +15%，稳定 +5。' },
        { id: 'c6', tier: 6, name: '仪典制度', cost: 7, req: ['c5'], policySlots: 2, mods: { culturePct: 0.20, sciPct: 0.08 }, instant: { stability: 5, prestige: 10 }, desc: '制定仪典，向四方推行教化。文化 +20%、科研 +8%；政策卡槽 +2，稳定 +5，威望 +10。' },
        { id: 'c7', tier: 7, name: '文明昌盛', cost: 9, req: ['c6'], mods: { culturePct: 0.25, sciPct: 0.10 }, instant: { prestige: 20 }, desc: '典章制度和文化成就，列国第一。文化 +25%、科研 +10%，威望 +20。' },
        { id: 'c8', tier: 8, name: '万世文教', cost: 12, req: ['c7'], mods: { culturePct: 0.15, sciPct: 0.10, growthPct: 0.05 }, instant: { culture: 80, prestige: 20 }, desc: '（后期国策）教化传得很远，文脉不断。文化 +15%、科研 +10%、增长 +5%，立得 80 文化，威望 +20。' }
      ]
    },
    {
      id: 'expansion', name: '霸业', color: '#9878bd',
      nodes: [
        { id: 'e1', tier: 1, name: '垦荒守边', cost: 3, req: [], mods: { foodPct: 0.05, manpowerPct: 0.10 }, desc: '士兵战时打仗、闲时种田，边地自给自足。粮食 +5%、人力 +10%。' },
        { id: 'e2', tier: 2, name: '远邦近邻', cost: 3, req: ['e1'], mods: { giftBonus: 0.50 }, instant: { prestige: 5 }, desc: '结交远方的邻国，进攻近处的敌人。赠礼效果 +50%，威望 +5。' },
        { id: 'e3a', tier: 3, name: '开疆拓土', cost: 4, req: ['e2'], excl: ['e3b'], mods: { armyAtkPct: 0.10 }, instant: { manpower: 20 }, desc: '用进攻代替防守。攻击 +10%，立得 20 人力。' },
        { id: 'e3b', tier: 3, name: '守成之主', cost: 4, req: ['e2'], excl: ['e3a'], mods: { growthPct: 0.10, prodPct: 0.10 }, instant: { stability: 6 }, desc: '巩固根本。增长 +10%、生产 +10%，稳定 +6。' },
        { id: 'e4', tier: 4, name: '四方来使', cost: 4, req: [], reqAny: ['e3a', 'e3b'], mods: { goldPct: 0.10, culturePct: 0.10 }, instant: { prestige: 20 }, desc: '威望和恩德传向远方。金收、文化各 +10%，威望 +20。' },
        { id: 'e5', tier: 5, name: '天下共主', cost: 6, req: ['e4'], excl: ['d2'], mods: { armyAtkPct: 0.10, armyDefPct: 0.10, sciPct: 0.10, goldPct: 0.10 }, instant: { prestige: 30 }, desc: '多次会合列国，扶正天下秩序。四维各 +10%，威望 +30。' },
        { id: 'e6', tier: 6, name: '政区统一', cost: 7, req: ['e5'], mods: { goldPct: 0.10, prodPct: 0.10, culturePct: 0.08 }, instant: { prestige: 10 }, desc: '统一文字，统一车轨。金收、生产各 +10%，文化 +8%，威望 +10。' },
        { id: 'e7', tier: 7, name: '万国来使', cost: 9, req: ['e6'], mods: { goldPct: 0.12, culturePct: 0.12, giftBonus: 0.30 }, instant: { prestige: 30 }, desc: '周边各部归服，各国前来拜访。金收、文化各 +12%，赠礼效果 +30%，威望 +30。' },
        { id: 'e8', tier: 8, name: '四海一家', cost: 12, req: ['e7'], mods: { goldPct: 0.10, prodPct: 0.08, culturePct: 0.10, giftBonus: 0.20 }, instant: { prestige: 30 }, desc: '（后期国策）天下一家，四海风俗相同。金收 +10%、生产 +8%、文化 +10%，赠礼效果 +20%，威望 +30。' }
      ]
    },
    {
      id: 'reform', name: '法理 · 变法', color: '#b07a4a',
      nodes: [
        { id: 'r1', tier: 1, name: '法令之学', cost: 3, req: [], mods: { sciPct: 0.05, goldPct: 0.05 }, desc: '明确法令，按实际政绩核对名声。科研、金收各 +5%。' },
        { id: 'r2', tier: 2, name: '富国强兵', cost: 4, req: ['r1'], excl: ['g5'], mods: { goldPct: 0.10, prodPct: 0.05, armyAtkPct: 0.05 }, desc: '靠法令富国，靠法令强军。金收 +10%、生产 +5%、攻击 +5%。与内政「变法图强」互斥。' },
        { id: 'r3', tier: 3, name: '令行禁止', cost: 6, req: ['r2'], mods: { goldPct: 0.10, prodPct: 0.10, armyDefPct: 0.06 }, instant: { stability: 5 }, desc: '（支线后期）法令立下，就能推行。金收、生产各 +10%、防御 +6%，稳定 +5。' }
      ]
    },
    {
      id: 'diplomacy', name: '外交 · 邦交', color: '#7f8fbd',
      nodes: [
        { id: 'd1', tier: 1, name: '合纵连横', cost: 3, req: [], mods: { giftBonus: 0.25, culturePct: 0.03 }, desc: '靠结盟牵制敌人。赠礼效果 +25%，文化 +3%。' },
        { id: 'd2', tier: 2, name: '外交手腕', cost: 4, req: ['d1'], excl: ['e5'], mods: { giftBonus: 0.50, goldPct: 0.05, culturePct: 0.05 }, instant: { prestige: 15 }, desc: '一发怒列国都害怕，一安定天下就太平。赠礼效果 +50%，金收、文化各 +5%，威望 +15。与霸业「天下共主」互斥。' },
        { id: 'd3', tier: 3, name: '外交周旋', cost: 6, req: ['d2'], mods: { giftBonus: 0.30, goldPct: 0.08, culturePct: 0.08 }, instant: { prestige: 10 }, desc: '（支线后期）靠游说列国的外交家。赠礼效果 +30%，金收、文化各 +8%，威望 +10。' }
      ]
    },
    {
      id: 'commerce', name: '商贸 · 商工', color: '#c9a25c',
      nodes: [
        { id: 't1', tier: 1, name: '通商兴工', cost: 3, req: [], mods: { goldPct: 0.05, prodPct: 0.03 }, desc: '关卡集市不设阻碍，工匠安心生产。金收 +5%、生产 +3%。' },
        { id: 't2', tier: 2, name: '市场调节', cost: 4, req: ['t1'], excl: ['g5'], mods: { goldPct: 0.10, prodPct: 0.05, growthPct: 0.03 }, desc: '由国家调节运输和物价，让货物流通。金收 +10%、生产 +5%、增长 +3%。与内政「变法图强」互斥。' },
        { id: 't3', tier: 3, name: '百业俱兴', cost: 6, req: ['t2'], mods: { goldPct: 0.12, prodPct: 0.08, growthPct: 0.05 }, instant: { gold: 50 }, desc: '（支线后期）商业和手工业一起兴旺。金收 +12%、生产 +8%、增长 +5%，立得 50 金。' }
      ]
    }
  ];
  // 0.7.29 Phase 4 后期国策扩充：主线 tier 9–10（第 101 年起）、三支线扩到 6 层、两条后期新分支（第 81 年起）
  var FOCUS_EXTRA_NODES = {
    governance: [
      { id: 'g9', tier: 9, name: '考核法', cost: 16, req: ['g8'], minYear: 101, mods: { goldPct: 0.08, prodPct: 0.06, growthPct: 0.04 }, instant: { stability: 5 }, desc: '（终章国策）按实绩考核官员，层层立限。金收 +8%、生产 +6%、增长 +4%，稳定 +5。' },
      { id: 'g10', tier: 10, name: '税制并征', cost: 20, req: ['g9'], minYear: 101, policySlots: 1, mods: { goldPct: 0.08, prodPct: 0.05 }, instant: { stability: 4 }, desc: '（终章国策）税役折银、一并征收。金收 +8%、生产 +5%，政策卡槽 +1，稳定 +4。' }
    ],
    military: [
      { id: 'm9', tier: 9, name: '军制改革', cost: 16, req: ['m8'], minYear: 101, mods: { armyAtkPct: 0.06, armyDefPct: 0.06 }, instant: { manpower: 40 }, desc: '（终章国策）汰冗兵、练新军。攻防各 +6%，立得 40 人力。' },
      { id: 'm10', tier: 10, name: '后勤新法', cost: 20, req: ['m9'], minYear: 101, mods: { armyDefPct: 0.05, armyAtkPct: 0.05, siegePct: 0.08, manpowerPct: 0.06 }, desc: '（终章国策）转输有法、器械有备。攻防各 +5%、攻城 +8%、人力 +6%。' }
    ],
    culture: [
      { id: 'c9', tier: 9, name: '官学下乡', cost: 16, req: ['c8'], minYear: 101, mods: { sciPct: 0.08, culturePct: 0.08 }, instant: { culture: 60, prestige: 10 }, desc: '（终章国策）县县设学，教化及于乡野。科研、文化各 +8%，立得 60 文化、威望 +10。' },
      { id: 'c10', tier: 10, name: '典籍总集', cost: 20, req: ['c9'], minYear: 101, policySlots: 1, mods: { culturePct: 0.08, sciPct: 0.06, growthPct: 0.03 }, instant: { prestige: 15 }, desc: '（终章国策）征书天下，分类编纂。文化 +8%、科研 +6%、增长 +3%，政策卡槽 +1，威望 +15。' }
    ],
    expansion: [
      { id: 'e9', tier: 9, name: '四方经略', cost: 16, req: ['e8'], minYear: 101, mods: { armyAtkPct: 0.05, goldPct: 0.06 }, instant: { prestige: 20 }, desc: '（终章国策）结交远邦，经略四方。攻击 +5%、金收 +6%，威望 +20。' },
      { id: 'e10', tier: 10, name: '天下一统', cost: 20, req: ['e9'], minYear: 101, grantPolicy: 'reform_policy', mods: { armyAtkPct: 0.06, armyDefPct: 0.04, prodPct: 0.05, manpowerPct: 0.05 }, desc: '（终章国策）天下一统之志。攻 +6%、防 +4%、生产 +5%、人力 +5%；免费获得并启用政策卡「军制改革」。' }
    ],
    reform: [
      { id: 'r4', tier: 4, name: '严刑峻法', cost: 7, req: ['r3'], mods: { goldPct: 0.08, prodPct: 0.06, armyAtkPct: 0.04 }, instant: { stability: 3 }, desc: '（变法支线）法令如山，赏罚必信。金收 +8%、生产 +6%、攻击 +4%，稳定 +3。' },
      { id: 'r5', tier: 5, name: '军功勋位制', cost: 10, req: ['r4'], mods: { armyAtkPct: 0.06, armyDefPct: 0.04, manpowerPct: 0.08 }, instant: { manpower: 25 }, desc: '（变法支线）立功者授勋，力战者受赏。攻击 +6%、防御 +4%、人力 +8%，立得 25 人力。' },
      { id: 'r6', tier: 6, name: '变法图成', cost: 13, req: ['r5'], grantPolicy: 'law_policy', mods: { goldPct: 0.08, prodPct: 0.06, sciPct: 0.04 }, instant: { stability: 4, prestige: 10 }, desc: '（变法支线）十年变法，国人富强。金收 +8%、生产 +6%、科研 +4%，稳定 +4，威望 +10；免费获得并启用政策卡「明法慎刑」。' }
    ],
    diplomacy: [
      { id: 'd4', tier: 4, name: '远邦近邻', cost: 7, req: ['d3'], mods: { giftBonus: 0.25, goldPct: 0.05, culturePct: 0.04 }, instant: { prestige: 8 }, desc: '（外交支线）结交远邦，先取近邻。赠礼 +25%、金收 +5%、文化 +4%，威望 +8。' },
      { id: 'd5', tier: 5, name: '盟约体系', cost: 10, req: ['d4'], mods: { giftBonus: 0.25, goldPct: 0.06, sciPct: 0.04 }, instant: { prestige: 10 }, desc: '（外交支线）以盟誓约束列国。赠礼 +25%、金收 +6%、科研 +4%，威望 +10。' },
      { id: 'd6', tier: 6, name: '万国来使', cost: 13, req: ['d5'], grantPolicy: 'envoy_policy', mods: { giftBonus: 0.30, culturePct: 0.05, goldPct: 0.06 }, instant: { prestige: 15 }, desc: '（外交支线）四方使节齐聚宫廷。赠礼 +30%、文化 +5%、金收 +6%，威望 +15；免费获得并启用政策卡「遣使通好」。' }
    ],
    commerce: [
      { id: 't4', tier: 4, name: '盐铁专卖', cost: 7, req: ['t3'], mods: { goldPct: 0.08, prodPct: 0.05 }, instant: { gold: 40 }, desc: '（商贸支线）盐铁之利尽归政府。金收 +8%、生产 +5%，立得 40 金。' },
      { id: 't5', tier: 5, name: '物价调节法', cost: 10, req: ['t4'], mods: { goldPct: 0.08, prodPct: 0.06, growthPct: 0.03 }, instant: { gold: 50 }, desc: '（商贸支线）贵则卖之，贱则买之。金收 +8%、生产 +6%、增长 +3%，立得 50 金。' },
      { id: 't6', tier: 6, name: '银行商会', cost: 13, req: ['t5'], grantPolicy: 'maritime_policy', mods: { goldPct: 0.10, prodPct: 0.06, sciPct: 0.03 }, instant: { gold: 60 }, desc: '（商贸支线）银行通天下，商会走四方。金收 +10%、生产 +6%、科研 +3%，立得 60 金；免费获得并启用政策卡「水运海贸」。' }
    ]
  };
  var FOCUS_NEW_BRANCHES = [
    { id: 'official', name: '官制 · 选任', color: '#8f7fb8', nodes: [
      { id: 'og1', tier: 1, name: '考核法', cost: 4, req: [], minYear: 81, mods: { goldPct: 0.06, prodPct: 0.05 }, instant: { stability: 3 }, desc: '（后期分支，第 81 年起）按年考课官员。金收 +6%、生产 +5%，稳定 +3。' },
      { id: 'og2', tier: 2, name: '监察官', cost: 4, req: ['og1'], minYear: 81, mods: { goldPct: 0.05, culturePct: 0.04 }, instant: { stability: 4 }, desc: '（后期分支）遣监察官巡行各地。金收 +5%、文化 +4%，稳定 +4。' },
      { id: 'og3', tier: 3, name: '公开选拔', cost: 6, req: ['og2'], minYear: 81, policySlots: 1, mods: { sciPct: 0.06, culturePct: 0.04 }, instant: { prestige: 8 }, desc: '（后期分支）公开选拔，平民也有出路。科研 +6%、文化 +4%，政策卡槽 +1，威望 +8。' },
      { id: 'og4', tier: 4, name: '大区新制', cost: 7, req: ['og3'], minYear: 81, grantPolicy: 'law_policy', mods: { goldPct: 0.08, prodPct: 0.05, growthPct: 0.03 }, instant: { stability: 5 }, desc: '（后期分支）大区定制，中央与地方各得其分。金收 +8%、生产 +5%、增长 +3%，稳定 +5；免费获得并启用政策卡「明法慎刑」。' }
    ] },
    { id: 'maritime', name: '海权 · 远洋', color: '#3f7cac', nodes: [
      { id: 'ma1', tier: 1, name: '海贸署', cost: 4, req: [], minYear: 81, mods: { goldPct: 0.08, prodPct: 0.03 }, desc: '（后期分支，第 81 年起）设海贸署抽舶税。金收 +8%、生产 +3%。' },
      { id: 'ma2', tier: 2, name: '远洋船队', cost: 4, req: ['ma1'], minYear: 81, mods: { goldPct: 0.06, armyAtkPct: 0.04 }, instant: { manpower: 10 }, desc: '（后期分支）造巨舰出海。金收 +6%、攻击 +4%，立得 10 人力。' },
      { id: 'ma3', tier: 3, name: '海贸垄断', cost: 6, req: ['ma2'], minYear: 81, mods: { goldPct: 0.10, culturePct: 0.05 }, instant: { gold: 60 }, desc: '（后期分支）独揽远洋之利。金收 +10%、文化 +5%，立得 60 金。' },
      { id: 'ma4', tier: 4, name: '四海通商', cost: 7, req: ['ma3'], minYear: 81, grantPolicy: 'maritime_policy', mods: { goldPct: 0.08, culturePct: 0.06 }, instant: { prestige: 15 }, desc: '（后期分支）四海舶来，万商云集。金收 +8%、文化 +6%，威望 +15；免费获得并启用政策卡「水运海贸」。' }
    ] }
  ];
  FOCUS_BRANCHES.forEach(function (b) { var ex = FOCUS_EXTRA_NODES[b.id]; if (ex) ex.forEach(function (n) { b.nodes.push(n); }); });
  FOCUS_NEW_BRANCHES.forEach(function (b) { FOCUS_BRANCHES.push(b); });
  // 0.4 历史文明风味国策：满足条件后解锁；每国只能择定一条文化认同（三选一，同层互斥）
  var FLAVOR_FOCUS = [
    {
      id: 'flavor_rome', name: '内海 · 环海帝国', color: '#b0503f', flavor: true, cond: 'rome',
      condDesc: '拥有至少 2 座临海城市、建成至少 1 座港口，且水师 ≥ 2 艘',
      nodes: [
        { id: 'ro1', tier: 1, name: '军团大道', cost: 3, req: [], mods: { armyDefPct: 0.08, goldPct: 0.05 }, desc: '条条大道通都城。防御 +8%、金收 +5%。' },
        { id: 'ro2', tier: 2, name: '内海舰队', cost: 4, req: ['ro1'], mods: { goldPct: 0.10, armyAtkPct: 0.05 }, desc: '我们的海。金收 +10%、攻击 +5%。' },
        { id: 'ro3', tier: 3, name: '内海和平', cost: 5, req: ['ro2'], mods: { culturePct: 0.15, sciPct: 0.05 }, instant: { prestige: 20, stability: 5 }, desc: '条条大路都通向法治。文化 +15%、科研 +5%，威望 +20、稳定 +5。' }
      ]
    },
    {
      id: 'flavor_egypt', name: '河洲 · 河谷的赠礼', color: '#c9a45c', flavor: true, cond: 'egypt',
      condDesc: '拥有至少 3 座城市，且领有 1 处「谷仓之地」战略点',
      nodes: [
        { id: 'eg1', tier: 1, name: '灌溉工程', cost: 3, req: [], mods: { foodPct: 0.15, growthPct: 0.08 }, desc: '引水灌溉农田。粮食 +15%、增长 +8%。' },
        { id: 'eg2', tier: 2, name: '金字塔群', cost: 4, req: ['eg1'], mods: { culturePct: 0.15 }, instant: { prestige: 15 }, desc: '对待死者如同生前。文化 +15%、威望 +15。' },
        { id: 'eg3', tier: 3, name: '法老谷仓', cost: 5, req: ['eg2'], mods: { growthPct: 0.12, foodPct: 0.10 }, instant: { manpower: 20 }, desc: '七年丰年、七年荒年都有储备。增长 +12%、粮食 +10%，立得 20 人力。' }
      ]
    },
    {
      id: 'flavor_han', name: '礼乐 · 天下秩序', color: '#b0503f', flavor: true, cond: 'han',
      condDesc: '已研究至少 5 项科技，且建成至少 1 座学院或图书馆等文教建筑',
      nodes: [
        { id: 'ha1', tier: 1, name: '书记官制度', cost: 3, req: [], mods: { sciPct: 0.10, culturePct: 0.08 }, desc: '书记官记下言论，也记下事件。科研 +10%、文化 +8%。' },
        { id: 'ha2', tier: 2, name: '行政区制', cost: 4, req: ['ha1'], mods: { goldPct: 0.10, prodPct: 0.10 }, desc: '把全国划分为行政区。金收 +10%、生产 +10%。' },
        { id: 'ha3', tier: 3, name: '天下秩序', cost: 5, req: ['ha2'], mods: { sciPct: 0.05, culturePct: 0.05 }, instant: { prestige: 25, stability: 5 }, desc: '统一文字，统一车轨。科研、文化各 +5%，威望 +25、稳定 +5。' }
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
    brave:      { id: 'brave',      name: '勇武',   desc: '带头冲锋，绝不后退。勇武+3、武略+2，所率军队攻击+5%。', stats: { prowess: 3, martial: 2 }, mods: { armyAtkPct: 0.05 } },
    calm:       { id: 'calm',       name: '沉稳',   desc: '遇事稳重。治国+2、魅力+1，生产+4%、增长+3%。', stats: { stewardship: 2, charisma: 1 }, mods: { prodPct: 0.04, growthPct: 0.03 } },
    cruel:      { id: 'cruel',      name: '暴虐',   desc: '靠严刑立威。智谋+3，攻击+10%、金收+8%。', stats: { intrigue: 3 }, mods: { armyAtkPct: 0.10, goldPct: 0.08 } },
    benevolent: { id: 'benevolent', name: '仁厚',   desc: '对民众宽厚。魅力+3、增长+10%、粮食+5%。', stats: { charisma: 3 }, mods: { growthPct: 0.10, foodPct: 0.05 } },
    suspicious: { id: 'suspicious', name: '多疑',   desc: '对谁都提防。智谋+3、科研+5%、防御+4%。', stats: { intrigue: 3 }, mods: { sciPct: 0.05, armyDefPct: 0.04 } },
    scholar:    { id: 'scholar',    name: '博学',   desc: '博览群书。治国+2、智谋+1，科研+10%。', stats: { stewardship: 2, intrigue: 1 }, mods: { sciPct: 0.10 } },
    strategist: { id: 'strategist', name: '战略家', desc: '了解敌我。武略+3、武艺+2，防御+10%、攻击+5%。', stats: { martial: 3, prowess: 2 }, mods: { armyDefPct: 0.10, armyAtkPct: 0.05 } },
    orator:     { id: 'orator',     name: '辩才',   desc: '擅长在谈判桌上取胜。魅力+3，赠礼效果+50%。', stats: { charisma: 3 }, mods: { giftBonus: 0.5 } },
    greedy:     { id: 'greedy',     name: '贪婪',   desc: '搜刮钱财没有节制。治国+2，金收+12%（缺陷：贪墨之名）。', stats: { stewardship: 2 }, mods: { goldPct: 0.12 } },
    pious:      { id: 'pious',      name: '虔诚',   desc: '敬重上天，按时祭拜祖先。魅力+2、治国+2，文化+10%。', stats: { charisma: 2, stewardship: 2 }, mods: { culturePct: 0.10 } },
    quick:      { id: 'quick',      name: '机敏',   desc: '善于应变。智谋+2、武略+1，攻击+4%、防御+3%。', stats: { intrigue: 2, martial: 1 }, mods: { armyAtkPct: 0.04, armyDefPct: 0.03 } },
    diligent:   { id: 'diligent',   name: '勤勉',   desc: '凡事亲自过问。治国+3，生产+8%。', stats: { stewardship: 3 }, mods: { prodPct: 0.08 } },
    just:       { id: 'just',       name: '公正',   desc: '赏罚分明。魅力+2、治国+2，增长+5%、金收+5%。', stats: { charisma: 2, stewardship: 2 }, mods: { growthPct: 0.05, goldPct: 0.05 } },
    wrathful:   { id: 'wrathful',   name: '暴烈',   desc: '脾气暴烈。武略+2、武艺+1，攻击+10%。', stats: { martial: 2, prowess: 1 }, mods: { armyAtkPct: 0.10 } },
    craven:     { id: 'craven',     name: '怯懦',   desc: '一上阵就怯场。武艺-2、武略-1（缺陷，可换点数）。', stats: { prowess: -2, martial: -1 } },
    sickly:     { id: 'sickly',     name: '体弱',   desc: '不耐劳苦。武艺-2、武略-1，科研+5%（缺陷，可换点数）。', stats: { prowess: -2, martial: -1 }, mods: { sciPct: 0.05 } },
    gp_general:  { id: 'gp_general',  name: '绝世名将',   desc: '一代名将，打到哪里赢到哪里。武略+3、勇武+2，陆军攻击 +8%、防御 +5%。', stats: { martial: 3, prowess: 2 }, mods: { armyAtkPct: 0.08, armyDefPct: 0.05 } },
    gp_merchant: { id: 'gp_merchant', name: '商界奇才', desc: '经商的天才。治国+3、智谋+1，金收 +10%、赠礼效果 +10%。', stats: { stewardship: 3, intrigue: 1 }, mods: { goldPct: 0.10, giftBonus: 0.10 } },
    gp_writer:   { id: 'gp_writer',   name: '文采出众', desc: '文章传世。魅力+2、智谋+2，文化 +12%、科研 +5%。', stats: { charisma: 2, intrigue: 2 }, mods: { culturePct: 0.12, sciPct: 0.05 } },
    gp_engineer: { id: 'gp_engineer', name: '匠心独运', desc: '建设技艺出神入化。治国+3，生产 +10%、城防 +5%。', stats: { stewardship: 3 }, mods: { prodPct: 0.10, cityDefPct: 0.05 } },
    zhongnong:  { id: 'zhongnong',  name: '重农',   desc: '重视农桑。粮产 +6%。', mods: { foodPct: 0.06 } },
    fumin:      { id: 'fumin',      name: '抚民',   desc: '体恤民众。人口增长 +4%、文化 +3%。', mods: { growthPct: 0.04, culturePct: 0.03 } },
    lishi:      { id: 'lishi',      name: '励士',   desc: '奖励军功。人力增长 +6%。', mods: { manpowerPct: 0.06 } },
    qiaojiang:  { id: 'qiaojiang',  name: '巧匠',   desc: '重用工匠。生产 +4%、城防 +3%。', mods: { prodPct: 0.04, cityDefPct: 0.03 } },
    mingcha:    { id: 'mingcha',    name: '明察',   desc: '明察秋毫。科研 +4%、金收 +4%。', mods: { sciPct: 0.04, goldPct: 0.04 } },
    shenxing:   { id: 'shenxing',   name: '慎刑',   desc: '慎用刑罚。文化 +4%、城防 +3%。', mods: { culturePct: 0.04, cityDefPct: 0.03 } },
    jianglue:   { id: 'jianglue',   name: '将略',   desc: '知兵善战。陆军攻击 +7%、攻城伤害 +5%。', mods: { armyAtkPct: 0.07, siegePct: 0.05 } },
    tongshang:  { id: 'tongshang',  name: '通商',   desc: '通商兴工。金收 +8%、赠礼效果 +10%。', mods: { goldPct: 0.08, giftBonus: 0.10 } },
    renhe:      { id: 'renhe',      name: '人和',   desc: '上下和睦。人口增长 +8%、人力增长 +5%。', mods: { growthPct: 0.08, manpowerPct: 0.05 } },
    minxue:     { id: 'minxue',     name: '敏学',   desc: '敏而好学。科研 +9%。', mods: { sciPct: 0.09 } },
    junshen:    { id: 'junshen',    name: '军神',   desc: '用兵如神。陆军攻击 +10%、防御 +6%。', mods: { armyAtkPct: 0.10, armyDefPct: 0.06 } },
    tiangong:   { id: 'tiangong',   name: '天工',   desc: '巧夺天工。生产 +9%、攻城伤害 +8%。', mods: { prodPct: 0.09, siegePct: 0.08 } },
    wangzuo:    { id: 'wangzuo',    name: '辅政',   desc: '辅政之才。金收 +7%、科研 +7%、文化 +5%。', mods: { goldPct: 0.07, sciPct: 0.07, culturePct: 0.05 } },
    tianming:   { id: 'tianming',   name: '众望所归', desc: '人心所向。陆军攻击 +8%、防御 +8%、金收 +6%、科研 +6%。', mods: { armyAtkPct: 0.08, armyDefPct: 0.08, goldPct: 0.06, sciPct: 0.06 } },
    lanzheng:   { id: 'lanzheng',   name: '懒政',   desc: '倦于政事。生产 -5%。', mods: { prodPct: -0.05 } },
    huihuo:     { id: 'huihuo',     name: '挥霍',   desc: '用度无节。金收 -6%。', mods: { goldPct: -0.06 } },
    jiaobing:   { id: 'jiaobing',   name: '骄兵',   desc: '军心骄惰。陆军防御 -6%。', mods: { armyDefPct: -0.06 } },
    qiongbing:  { id: 'qiongbing',  name: '穷兵',   desc: '穷兵黩武。陆军攻击 +8%、金收 -6%。', mods: { armyAtkPct: 0.08, goldPct: -0.06 } },
    jiaoshe:    { id: 'jiaoshe',    name: '骄奢',   desc: '骄奢淫逸。金收 -8%、人口增长 -5%。', mods: { goldPct: -0.08, growthPct: -0.05 } },
    wudao:      { id: 'wudao',      name: '无道',   desc: '为政无道。陆军攻击 -8%、文化 -10%、科研 -6%。', mods: { armyAtkPct: -0.08, culturePct: -0.10, sciPct: -0.06 } }
  };
  var TRAIT_IDS = Object.keys(TRAITS);
  // 0.5.4 伟人：文化/奇观/商贸/战功里程碑授予；1 个独特特质 + 1 个主动能力。
  var GREAT_PEOPLE = {
    writer: {
      id: 'writer', name: '文豪', trait: 'gp_writer', trigger: { cultureEarned: 2000 },
      desc: '用文章影响天下。',
      ability: { id: 'masterpiece', name: '传世之作', desc: '立即获得 60 文化和 5 威望。', cd: 5 }
    },
    engineer: {
      id: 'engineer', name: '工程师', trait: 'gp_engineer', trigger: { wonderBuilds: 2 },
      desc: '建设宫室、兴修水利。',
      ability: { id: 'build', name: '督造', desc: '都城立即获得 60 生产。', cd: 5 }
    },
    merchant: {
      id: 'merchant', name: '大商', trait: 'gp_merchant', trigger: { tech: 'banking', activeRoutes: 3, sharePct: 40 },
      desc: '互通有无、调节物价，富甲一方。',
      ability: { id: 'windfall', name: '把握商机', desc: '立即获得一笔金收（按当前商路规模）。', cd: 5 }
    },
    general: {
      id: 'general', name: '名将', trait: 'gp_general', trigger: { battleWins: 5 },
      desc: '在战场上决出胜负，威名震动邻国。',
      ability: { id: 'drill', name: '检阅军队', desc: '须先任命主将；所率军团获得 30 点经验。', cd: 5 }
    }
  };
  // 0.5.4 轻量宗教：5 个教派/学派择一；神殿产信仰；信仰换 5 年神眷。
  var RELIGIONS = {
    heaven:    { id: 'heaven', name: '敬天教', desc: '敬畏天意，重视农业、安定民众。', mods: { growthPct: 0.02, culturePct: 0.02 }, favor: { name: '风调雨顺', cost: 40, duration: 5, mods: { foodPct: 0.10, growthPct: 0.06 } } },
    ancestors: { id: 'ancestors', name: '祖先崇拜', desc: '郑重办理丧祭、追念先人，家族互相扶持。', mods: { armyDefPct: 0.02, growthPct: 0.02 }, favor: { name: '祖灵庇佑', cost: 40, duration: 5, mods: { armyAtkPct: 0.06, armyDefPct: 0.06, manpowerPct: 0.10 } } },
    scholars:  { id: 'scholars', name: '学府传统', desc: '尊敬师长、重视学问，用教育感化民众。', mods: { sciPct: 0.03, culturePct: 0.02 }, favor: { name: '文运昌盛', cost: 40, duration: 5, mods: { sciPct: 0.08, culturePct: 0.06 } } },
    nature:    { id: 'nature', name: '山川信仰', desc: '依山傍水，敬奉自然。', mods: { foodPct: 0.03 }, favor: { name: '山川丰年', cost: 40, duration: 5, mods: { foodPct: 0.12, growthPct: 0.06 } } },
    merchants: { id: 'merchants', name: '商贸信仰', desc: '通商赚钱，让货物流通。', mods: { goldPct: 0.03 }, favor: { name: '财源广进', cost: 40, duration: 5, mods: { goldPct: 0.10, prodPct: 0.05 } } }
  };
  var RELIGION_IDS = Object.keys(RELIGIONS);
  // 0.5.3 政策卡：用文化研习并放入卡槽；基础 8 槽，国策「礼乐制度」完成后 +2 槽。
  var POLICY_CARDS = [
    { id: 'light_tax', name: '轻税薄役', cost: 30, mods: { goldPct: 0.04, growthPct: 0.03 }, desc: '让民众休养生息。金收 +4%、人口增长 +3%。' },
    { id: 'farm_policy', name: '鼓励农耕', cost: 35, mods: { foodPct: 0.06, growthPct: 0.03 }, desc: '重视农业，巩固根本。粮食 +6%、人口增长 +3%。' },
    { id: 'craft_policy', name: '工匠之政', cost: 45, mods: { prodPct: 0.05, goldPct: 0.03 }, desc: '工匠争相钻研技艺。生产 +5%、金收 +3%。' },
    { id: 'scholar_policy', name: '崇文兴学', cost: 40, mods: { sciPct: 0.05, culturePct: 0.04 }, desc: '尊敬师长、重视学问。科研 +5%、文化 +4%。' },
    { id: 'rites_policy', name: '仪典教化', cost: 35, mods: { culturePct: 0.07 }, desc: '用仪典治理国家。文化 +7%。' },
    { id: 'law_policy', name: '明法慎刑', cost: 45, mods: { armyDefPct: 0.03, goldPct: 0.03 }, desc: '法令严明。陆军防御 +3%、金收 +3%。' },
    { id: 'army_policy', name: '强兵之法', cost: 40, mods: { armyAtkPct: 0.04, armyDefPct: 0.03 }, desc: '整顿军队，经营武备。陆军攻击 +4%、防御 +3%。' },
    { id: 'maritime_policy', name: '水运海贸', cost: 50, mods: { goldPct: 0.06 }, desc: '打通内河和海上航路。金收 +6%。' },
    { id: 'academy_policy', name: '兴学养士', cost: 55, mods: { sciPct: 0.07 }, desc: '广设学馆。科研 +7%。' },
    { id: 'charity_policy', name: '赈灾济民', cost: 35, mods: { foodPct: 0.03, growthPct: 0.05 }, desc: '谷仓有储备。粮食 +3%、人口增长 +5%。' },
    { id: 'envoy_policy', name: '遣使通好', cost: 40, mods: { giftBonus: 0.15, culturePct: 0.03 }, desc: '擅长在谈判桌上取胜。赠礼效果 +15%、文化 +3%。' },
    { id: 'reform_policy', name: '军制改革', cost: 60, mods: { armyAtkPct: 0.06, armyDefPct: 0.04 }, desc: '整顿军制。陆军攻击 +6%、防御 +4%。' }
  ];
  var POLICY_BY_ID = {};
  POLICY_CARDS.forEach(function (c) { POLICY_BY_ID[c.id] = c; });

  // 0.5.3 开局词条：每次开局滚 10 条（白 4 / 蓝 3 / 紫 2 / 金 1），取 2 正 1 负为「本局天命词条」。
  var QUALITY_NAMES = { white: '白', blue: '蓝', purple: '紫', gold: '金' };
  var OPENING_TRAITS = [
    { id: 'w_brave', name: '勇武', quality: 'white', polarity: 'pos', mods: { armyAtkPct: 0.03 }, desc: '士兵愿意打仗，陆军攻击 +3%。' },
    { id: 'w_thrifty', name: '节俭', quality: 'white', polarity: 'pos', mods: { goldPct: 0.02 }, desc: '花钱有节制，金收 +2%。' },
    { id: 'w_diligent', name: '勤勉', quality: 'white', polarity: 'pos', mods: { prodPct: 0.02 }, desc: '各样事务都不懈怠，生产 +2%。' },
    { id: 'w_craven', name: '怯懦', quality: 'white', polarity: 'neg', mods: { armyDefPct: -0.03 }, desc: '一上阵就退缩，防御 -3%。' },
    { id: 'w_sickly', name: '体弱', quality: 'white', polarity: 'neg', mods: { manpowerPct: -0.03 }, desc: '吃不了苦，人力增长 -3%。' },
    { id: 'w_greedy', name: '贪婪', quality: 'white', polarity: 'neg', mods: { growthPct: -0.02, goldPct: 0.02 }, desc: '搜刮钱财没有节制，增长 -2%、金收 +2%。' },
    { id: 'b_scholar', name: '博学', quality: 'blue', polarity: 'pos', mods: { sciPct: 0.04 }, desc: '读遍各家典籍，科研 +4%。' },
    { id: 'b_orator', name: '善辩', quality: 'blue', polarity: 'pos', mods: { giftBonus: 0.10 }, desc: '口才好，赠礼效果 +10%。' },
    { id: 'b_just', name: '公正', quality: 'blue', polarity: 'pos', mods: { growthPct: 0.03 }, desc: '刑罚公正，增长 +3%。' },
    { id: 'b_suspicious', name: '多疑', quality: 'blue', polarity: 'neg', mods: { giftBonus: -0.10 }, desc: '猜疑官员们，赠礼效果 -10%。' },
    { id: 'b_lazy', name: '怠惰', quality: 'blue', polarity: 'neg', mods: { prodPct: -0.04 }, desc: '政务荒废，生产 -4%。' },
    { id: 'p_strategist', name: '知兵', quality: 'purple', polarity: 'pos', mods: { armyAtkPct: 0.03, armyDefPct: 0.04 }, desc: '了解敌我，陆军攻击 +3%、防御 +4%。' },
    { id: 'p_administrator', name: '理财', quality: 'purple', polarity: 'pos', mods: { goldPct: 0.05 }, desc: '善于理财，金收 +5%。' },
    { id: 'p_pious', name: '虔诚', quality: 'purple', polarity: 'pos', mods: { culturePct: 0.05 }, desc: '敬重上天、按时祭拜祖先，文化 +5%。' },
    { id: 'p_cruel', name: '暴虐', quality: 'purple', polarity: 'neg', mods: { growthPct: -0.04, armyAtkPct: 0.02 }, desc: '靠严刑立威，增长 -4%、攻击 +2%。' },
    { id: 'p_paranoid', name: '猜忌', quality: 'purple', polarity: 'neg', mods: { sciPct: -0.03, armyDefPct: 0.02 }, desc: '把聪明才智耗在内斗上，科研 -3%、防御 +2%。' },
    { id: 'g_unifier', name: '众望所归', quality: 'gold', polarity: 'pos', mods: { goldPct: 0.08, culturePct: 0.08 }, desc: '人心所向，金收、文化各 +8%。' },
    { id: 'g_sage', name: '贤明之资', quality: 'gold', polarity: 'pos', mods: { sciPct: 0.08, culturePct: 0.06 }, desc: '天生聪慧过人，科研 +8%、文化 +6%。' },
    { id: 'g_conqueror', name: '征服之才', quality: 'gold', polarity: 'pos', mods: { armyAtkPct: 0.08, armyDefPct: 0.04 }, desc: '才干出众，陆军攻击 +8%、防御 +4%。' },
    { id: 'g_tyrant', name: '暴虐之相', quality: 'gold', polarity: 'neg', mods: { armyAtkPct: 0.06, growthPct: -0.06, culturePct: -0.04 }, desc: '靠武力压服别人，攻击 +6%，增长 -6%、文化 -4%。' }
  ];
  var OPENING_BY_ID = {};
  OPENING_TRAITS.forEach(function (t) { OPENING_BY_ID[t.id] = t; });

  var STAT_NAMES = { martial: '武略', prowess: '勇武', intrigue: '智谋', stewardship: '治国', charisma: '魅力' };
  var STAT_KEYS = ['martial', 'prowess', 'intrigue', 'stewardship', 'charisma'];
  var OFFICES = {
    marshal:    { id: 'marshal',    name: '元帅', stat: 'martial',     desc: '每点武略为陆军攻击、防御各提供 +1%。' },
    chancellor: { id: 'chancellor', name: '首相',   stat: 'stewardship', desc: '每点治国为金收、生产各提供 +1%。' }
  };
  var OFFICE_IDS = ['marshal', 'chancellor'];

  // 事件库：when 为触发条件，choices 二选一或三选一；带 stat/dc 的选项按成功率判定
  // 文案风格：编年史体（A：天灾/收成/祥瑞/制度）· 统治者视角（B：宫廷/继承/阴谋，用“你”）· 战报与新闻体（C：战争/外交/动员）
  var EVENTS = [
    {
      "id": "drought",
      "title": "大旱蝗灾",
      "when": {
        "minTurn": 2
      },
      "text": "开春之后，滴雨未落。田地晒裂，蝗虫从西边压过来，遮住了日头。各省的告急文书堆满案头：谷仓见底，流民已经堵死了主干道。",
      "choices": [
        {
          "label": "开仓赈济",
          "effects": {
            "gold": -25,
            "stability": 6,
            "prestige": 2
          },
          "result": "粮车出了城。饥民扶着老人、牵着孩子跪在路旁。举国上下都称颂君主的仁德。"
        },
        {
          "label": "祭典祈雨",
          "stat": "charisma",
          "dc": 7,
          "success": {
            "text": "你斋戒祈祷三天。民众念你的诚心，人心稍稍安定。",
            "effects": {
              "stability": 7,
              "prestige": 2
            }
          },
          "failure": {
            "text": "祭典还没完，风沙就卷了起来。民众私下议论你失德，人心更乱了。",
            "effects": {
              "stability": -4,
              "prestige": -2
            }
          }
        },
        {
          "label": "加征税收",
          "effects": {
            "gold": 20,
            "stability": -8
          },
          "result": "国库宽裕了些，民间却骂声不断。街巷里已经有人编童谣讽刺政府。"
        }
      ]
    },
    {
      "id": "envoy",
      "title": "邻邦来聘",
      "once": false,
      "when": {
        "minTurn": 3
      },
      "text": "{other}的使团进了都城，带来一对玉璧。酒席上，使者的话说得很客气，问的却是我军的数目和谷仓的存粮。",
      "choices": [
        {
          "label": "厚礼相待",
          "effects": {
            "gold": -15,
            "relationsAll": 8,
            "prestige": 2
          },
          "result": "宾主尽欢。使者回国后，逢人便说君主宽厚。"
        },
        {
          "label": "薄礼应付",
          "effects": {
            "relationsAll": 2
          },
          "result": "使者脸色沉了下来，按礼节告辞，回去的路上没再多说一句话。"
        },
        {
          "label": "扣押来使",
          "effects": {
            "relationsAll": -12,
            "prestige": 3,
            "gold": 10
          },
          "result": "你命人拿下使者，从他的行囊里搜出了我国的地图和密信。列国闻讯侧目。"
        }
      ]
    },
    {
      "id": "border_general",
      "title": "边将请战",
      "once": false,
      "when": {
        "atWar": true,
        "minTurn": 3
      },
      "text": "边关急报：前线士气正盛，将领们联名请战。他们只要一个月，说要把敌军赶出边境。",
      "choices": [
        {
          "label": "亲往犒军",
          "effects": {
            "gold": -15,
            "stability": 3,
            "prestige": 4,
            "courtOpinion": 3
          },
          "result": "你亲自到了军营，赐酒宰牛。士卒欢呼，请战的声音更高了。"
        },
        {
          "label": "令其固守",
          "effects": {
            "stability": 2,
            "manpower": 4
          },
          "result": "将领们心有不甘，还是遵令挖深沟、筑高垒，守住了阵线。"
        },
        {
          "label": "遣使督战",
          "stat": "martial",
          "dc": 8,
          "success": {
            "text": "使者持节督战，将领们奋勇争先，斩获颇多。",
            "effects": {
              "prestige": 8,
              "manpower": 5
            }
          },
          "failure": {
            "text": "使者催得太急，将领们轻率冒进，中了埋伏，损兵折将。",
            "effects": {
              "stability": -4,
              "prestige": -3,
              "manpower": -8
            }
          }
        }
      ]
    },
    {
      "id": "wanderer",
      "title": "剑客来投",
      "once": false,
      "when": {
        "minTurn": 2
      },
      "text": "一个背着剑的男人站在宫门外。他说自己能拉开两石的硬弓，熟悉兵法，愿意为你效死。",
      "choices": [
        {
          "label": "校场试艺",
          "stat": "prowess",
          "dc": 8,
          "success": {
            "text": "他连发三箭，箭箭正中靶心，舞起剑来也快得像一阵风。你大喜，重金聘下。",
            "effects": {
              "addCourtier": "martial",
              "prestige": 3,
              "courtOpinion": 2
            }
          },
          "failure": {
            "text": "弓弦突然崩断，他满脸通红，讪讪地走了。围观的人忍不住发笑。",
            "effects": {
              "prestige": -2,
              "gold": -5
            }
          }
        },
        {
          "label": "以礼相待",
          "effects": {
            "gold": -10,
            "addCourtier": "martial",
            "courtOpinion": 2
          },
          "result": "你没有问他的出身，直接给了差事。他感激不尽，说愿以死相报。"
        },
        {
          "label": "婉言谢绝",
          "effects": {
            "courtOpinion": -2
          },
          "result": "他长叹一声，转身没入人群。"
        }
      ]
    },
    {
      "id": "succession_question",
      "title": "王族问嗣",
      "once": false,
      "when": {
        "minCities": 2,
        "minTurn": 5
      },
      "text": "家宴上，王族的老人们问起了继承人的人选。话说得很恳切，眼睛却在你几个儿子之间来回打量。",
      "choices": [
        {
          "label": "立长子以安人心",
          "effects": {
            "stability": 5,
            "courtOpinion": -2
          },
          "result": "席间静了下来。立长的话已经出口，就算有人不服，也只能把话咽回酒里。"
        },
        {
          "label": "说“立贤不立长”",
          "stat": "charisma",
          "dc": 8,
          "success": {
            "text": "你从容答来，老人们频频点头，继承人之争暂时压了下去。",
            "effects": {
              "courtOpinion": 6,
              "stability": 2,
              "prestige": 2
            }
          },
          "failure": {
            "text": "一位宗老当场拂袖离席。席间议论纷纷，人心浮动。",
            "effects": {
              "courtOpinion": -6,
              "stability": -3
            }
          }
        },
        {
          "label": "拂袖而去",
          "effects": {
            "prestige": 2,
            "courtOpinion": -3
          },
          "result": "你摔了杯子起身。老人们面面相觑，低头送你出门。"
        }
      ]
    },
    {
      "id": "merchant_gift",
      "title": "富商献宝",
      "once": false,
      "when": {
        "goldMin": 25,
        "minTurn": 3
      },
      "text": "都城的富商捧着一匣珠玉进宫，说愿意出钱报国，只求你一句话。",
      "choices": [
        {
          "label": "收下献礼",
          "effects": {
            "gold": 25,
            "prestige": -3,
            "courtOpinion": -3
          },
          "result": "珠玉进了库房，“君主爱财”的风声也跟着传遍了都城。"
        },
        {
          "label": "婉言谢绝",
          "effects": {
            "prestige": 4,
            "courtOpinion": 2
          },
          "result": "你笑了笑，把匣子推回去：“国库自有定数。”商人惶恐退下，各界都赞你清廉。"
        },
        {
          "label": "收礼并许他勋位",
          "effects": {
            "gold": 30,
            "stability": -4,
            "courtOpinion": -4,
            "prestige": -2
          },
          "result": "商人鞠躬谢恩而去。坊间很快传开：政府在卖勋位。"
        }
      ]
    },
    {
      "id": "scholar_book",
      "title": "平民著书",
      "once": false,
      "when": {
        "minTurn": 5
      },
      "text": "都城里有个平民学者著书讲学，听他讲课的人挤满了巷子，名声一直传到邻国。",
      "choices": [
        {
          "label": "重金征召",
          "effects": {
            "gold": -20,
            "addCourtier": "stewardship",
            "prestige": 4,
            "sci": 30
          },
          "result": "学者进了宫廷，讲论治国之道，官员们屏息听着。"
        },
        {
          "label": "亲自登门请教",
          "stat": "intrigue",
          "dc": 8,
          "success": {
            "text": "你和他辩论了一整天，回来连声叹服，命人把他的书抄录成册。",
            "effects": {
              "sci": 40,
              "culture": 10,
              "prestige": 2
            }
          },
          "failure": {
            "text": "他讲得太深，你跟到一半接不上话，拂袖回宫。学者捻着胡子微笑。",
            "effects": {
              "prestige": -2,
              "culture": 5
            }
          }
        },
        {
          "label": "查禁其书",
          "effects": {
            "stability": 3,
            "sci": -10,
            "culture": -5,
            "prestige": -2
          },
          "result": "地方官员收走了书版。市面上再没有人敢谈新学。"
        }
      ]
    },
    {
      "id": "foreign_trade",
      "title": "外邦商旅",
      "once": false,
      "when": {
        "minTurn": 4
      },
      "text": "西边的商队进了城，带来毛布、良马和琉璃。市面热闹起来，官员们看得眼红。",
      "choices": [
        {
          "label": "开关通商",
          "effects": {
            "gold": 15,
            "relationsAll": 4,
            "culture": 4
          },
          "result": "集市上的烟火气更浓了，异域的东西渐渐进了寻常人家。"
        },
        {
          "label": "课以重税",
          "effects": {
            "gold": 30,
            "relationsAll": -6
          },
          "result": "税务员日夜守关，商队骂声不绝。"
        },
        {
          "label": "关闭边境",
          "effects": {
            "gold": -8,
            "stability": 2,
            "culture": -3
          },
          "result": "关口封了，市面很快冷清下来。"
        }
      ]
    },
    {
      "id": "court_banquet",
      "title": "岁末大宴",
      "once": false,
      "when": {
        "minTurn": 3
      },
      "text": "到了年底，官员们请示办一场大宴。管账的官员低声向你禀报了国库的情况。",
      "choices": [
        {
          "label": "大宴官员们，与民同乐",
          "effects": {
            "gold": -20,
            "courtOpinion": 8,
            "stability": 2
          },
          "result": "灯火亮了一整夜，酒香飘出十里。官员们醉着回去，嘴里还念你的恩典。"
        },
        {
          "label": "从简操办",
          "effects": {
            "gold": -5,
            "courtOpinion": -2,
            "stability": 1
          },
          "result": "一壶清酒，两碟素菜。官员们口称节俭，心里各有盘算。"
        },
        {
          "label": "令官员们自备酒宴",
          "effects": {
            "gold": 8,
            "courtOpinion": -6,
            "prestige": -2
          },
          "result": "命令一下，席间的笑声立刻少了大半。"
        }
      ]
    },
    {
      "id": "assassin",
      "title": "刺客夜至",
      "once": false,
      "when": {
        "minTurn": 5
      },
      "text": "半夜，寝殿的屋檐上有人影一闪。卫士还在十步之外。",
      "choices": [
        {
          "label": "拔剑自卫",
          "stat": "prowess",
          "dc": 9,
          "success": {
            "text": "你侧身避开致命一击，反手把刺客刺倒。卫士赶到时，廊下只剩一滩血。",
            "effects": {
              "prestige": 8,
              "stability": 3,
              "courtOpinion": 3
            }
          },
          "failure": {
            "text": "刺客一刀划破你的手臂，翻墙逃走。宫中搜了三天，人人自危。",
            "effects": {
              "stability": -5,
              "prestige": -3,
              "gold": -10
            }
          }
        },
        {
          "label": "喊卫士拿下",
          "stat": "martial",
          "dc": 8,
          "success": {
            "text": "卫士一拥而上，把刺客按在地上。他当场服毒自尽。",
            "effects": {
              "stability": 3,
              "prestige": 2
            }
          },
          "failure": {
            "text": "卫士赶到时人已经跑了，只扯下一截带血的衣角。",
            "effects": {
              "stability": -4,
              "prestige": -2
            }
          }
        },
        {
          "label": "悬赏追查主谋",
          "effects": {
            "gold": -25,
            "stability": 2,
            "courtOpinion": 1
          },
          "result": "重金之下线索渐渐清晰，幕后的人却早一步跑了。风雨将至。"
        }
      ]
    },
    {
      "id": "water_dispute",
      "title": "属邑争水",
      "once": false,
      "when": {
        "minCities": 2,
        "minTurn": 4
      },
      "text": "两个属邑为灌溉的水源打了几个月官司，差点动起手来。当地名流联名请愿，请求政府裁决。",
      "choices": [
        {
          "label": "亲自前往断案",
          "stat": "stewardship",
          "dc": 8,
          "success": {
            "text": "你勘察了引水渠，划定了界线，两邑都服，称你断得明白。",
            "effects": {
              "stability": 6,
              "courtOpinion": 4,
              "prestige": 3
            }
          },
          "failure": {
            "text": "两邑各执一词，你的裁决被一方指为偏袒，争得更凶了。",
            "effects": {
              "stability": -3,
              "courtOpinion": -3
            }
          }
        },
        {
          "label": "令地方自决",
          "effects": {
            "stability": -2,
            "gold": 5
          },
          "result": "公文批了回去，两邑自行商量。县里的办事员趁机捞了一笔。"
        },
        {
          "label": "偏袒大邑",
          "effects": {
            "stability": -3,
            "gold": 8,
            "courtOpinion": 2
          },
          "result": "上游的大户得了水，下游的小邑愤愤不平。"
        }
      ]
    },
    {
      "id": "plague",
      "title": "瘟疫流行",
      "once": false,
      "when": {
        "minTurn": 8
      },
      "text": "瘟疫从街市里起来，十来天就传遍几座城。药石无效，每天死上百人。",
      "choices": [
        {
          "label": "分设病坊，隔离往来",
          "effects": {
            "gold": -20,
            "manpower": -8,
            "stability": 2,
            "sci": 10
          },
          "result": "政府设了病坊，出入都有限制。疫情慢慢缓了下来，但街巷里十户九空。"
        },
        {
          "label": "到神殿祈祷",
          "stat": "charisma",
          "dc": 8,
          "success": {
            "text": "你带着官员们在神殿祷告，民心稍安，疫情竟也渐渐退了。",
            "effects": {
              "stability": 4,
              "prestige": 2
            }
          },
          "failure": {
            "text": "祭典过后，疫情反而更凶。街巷里传言你德行不够。",
            "effects": {
              "manpower": -15,
              "stability": -6,
              "prestige": -2
            }
          }
        },
        {
          "label": "隐瞒疫情不报",
          "effects": {
            "stability": -8,
            "manpower": -12,
            "prestige": -4
          },
          "result": "政府闭口不谈，流言却在市井里炸开了。死者相枕于道。"
        }
      ]
    },
    {
      "id": "enemy_tribute",
      "title": "敌国索要贡品",
      "once": false,
      "when": {
        "minTurn": 6,
        "notAtWar": true
      },
      "text": "{other}的使者到了，口气傲慢，开口就要金银绸缎，名义上叫做“通好”。",
      "choices": [
        {
          "label": "严词拒绝",
          "effects": {
            "relationsAll": -8,
            "prestige": 4,
            "stability": 1
          },
          "result": "你把国书掷了回去。使者面如土色，狼狈而归。"
        },
        {
          "label": "进贡求和",
          "effects": {
            "gold": -30,
            "relationsAll": 8,
            "prestige": -5
          },
          "result": "金银出了关，使者满意而归。官员们低着头，没人敢迎你的目光。"
        },
        {
          "label": "扣留使者",
          "effects": {
            "gold": 5,
            "relationsAll": -15,
            "prestige": 2
          },
          "result": "使团被扣下，列国一片哗然。"
        }
      ]
    },
    {
      "id": "auspicious",
      "title": "祥瑞现世",
      "once": false,
      "when": {
        "minTurn": 3
      },
      "text": "省里上报：山中出现白鹿，又有稻禾一根茎上结了九穗。百主干道贺，请你加尊号。",
      "choices": [
        {
          "label": "赦免天下",
          "effects": {
            "stability": 5,
            "gold": -10,
            "courtOpinion": 3
          },
          "result": "布告一下，牢里欢声雷动，市井都称你宽仁。"
        },
        {
          "label": "祭典记下祥瑞",
          "effects": {
            "gold": -15,
            "prestige": 6,
            "stability": 2
          },
          "result": "你率官员举行祭典，政界随即有人提起了更换纪年的事。"
        },
        {
          "label": "斥为虚妄",
          "effects": {
            "sci": 20,
            "prestige": -2,
            "stability": -2
          },
          "result": "你说：“白鹿和嘉禾，能让民众吃饱吗？”学者失望，术士噤声。"
        }
      ]
    },
    {
      "id": "general_volunteer",
      "title": "勇将请缨",
      "once": false,
      "when": {
        "minTurn": 4
      },
      "text": "校场大阅，一名将领连挑三人。他按剑请命：愿率一军，为领袖拓土开疆。",
      "choices": [
        {
          "label": "提拔为将",
          "effects": {
            "courtOpinion": 2,
            "addCourtier": "martial",
            "prestige": 3
          },
          "result": "将领单膝跪地，声如洪钟：“属下愿为领袖效死！”"
        },
        {
          "label": "令他当场比试",
          "stat": "martial",
          "dc": 8,
          "success": {
            "text": "你亲自试了他的本事。他输得心服口服，从此愿效犬马之劳。",
            "effects": {
              "addCourtier": "martial",
              "prestige": 5,
              "manpower": 5
            }
          },
          "failure": {
            "text": "他出手没轻没重，你险些落败，场面一时尴尬。",
            "effects": {
              "prestige": -2,
              "addCourtier": "martial"
            }
          }
        },
        {
          "label": "厚赐金帛遣回",
          "effects": {
            "gold": -10,
            "courtOpinion": 1
          },
          "result": "他捧着赏金退下，眼里明显有些失落。"
        }
      ]
    },
    {
      "id": "trade_route",
      "title": "商路断绝",
      "once": false,
      "when": {
        "minTurn": 6
      },
      "text": "往年通商的大道被山洪冲毁，商队只能绕行险路，货物损失惨重。",
      "choices": [
        {
          "label": "拨金修路",
          "effects": {
            "gold": -15,
            "stability": 2,
            "sci": 10
          },
          "result": "几个月后大道重新通行，车马又来了。"
        },
        {
          "label": "改走别的路",
          "effects": {
            "sci": 10,
            "stability": -1
          },
          "result": "新路又远又险，行商叫苦不迭。"
        },
        {
          "label": "加征关税弥补损失",
          "effects": {
            "gold": 20,
            "stability": -4
          },
          "result": "关税一加再加，商队纷纷转去了别国。"
        }
      ]
    },
    {
      "id": "old_minister",
      "title": "老官员致仕",
      "once": false,
      "when": {
        "minTurn": 10
      },
      "text": "老官员须发全白，上表请求辞官回乡。他掌管机要多年，学生故旧遍布宫廷。",
      "choices": [
        {
          "label": "厚赐荣归",
          "effects": {
            "gold": -20,
            "courtOpinion": 6,
            "prestige": 3
          },
          "result": "你亲自送他到城门外，赐车马田宅。老官员流泪告别。"
        },
        {
          "label": "再三挽留",
          "stat": "charisma",
          "dc": 8,
          "success": {
            "text": "你握着他的手说：“政界一日也少不了你。”老官员感动落泪，答应暂留。",
            "effects": {
              "courtOpinion": 5,
              "stability": 2
            }
          },
          "failure": {
            "text": "他去意已决，你挽留不成，反倒显得政府贪恋旧人。",
            "effects": {
              "courtOpinion": -2,
              "prestige": -2
            }
          }
        },
        {
          "label": "准其归乡",
          "effects": {
            "courtOpinion": 2,
            "prestige": 2,
            "stability": 1
          },
          "result": "布告温言批准。他离任那天，学生旧部挤满了送行的路。"
        }
      ]
    },
    {
      "id": "hungry_mob",
      "title": "饥民聚啸",
      "once": false,
      "when": {
        "minTurn": 7
      },
      "text": "外省数千饥民聚在山泽之间，为首的自称“均平将领”。省兵不敢进山。",
      "choices": [
        {
          "label": "招抚为兵",
          "effects": {
            "manpower": 15,
            "gold": -15,
            "stability": 3
          },
          "result": "布告许他们自新，饥民放下武器领粮。军营里一下多了几千张嘴。"
        },
        {
          "label": "发兵清剿",
          "stat": "martial",
          "dc": 8,
          "success": {
            "text": "省兵夜袭其营，为首者被斩，余众四散。",
            "effects": {
              "stability": 4,
              "prestige": 3
            }
          },
          "failure": {
            "text": "官兵进山中了埋伏，损兵折将，乱民声势更大了。",
            "effects": {
              "stability": -6,
              "manpower": -8,
              "prestige": -3
            }
          }
        },
        {
          "label": "置之不理",
          "effects": {
            "stability": -7
          },
          "result": "公文被压在案底。一个多月后，乱民已经攻破了一个县。"
        }
      ]
    },
    {
      "id": "enemy_defector",
      "title": "敌将请降",
      "once": false,
      "when": {
        "atWar": true,
        "minTurn": 5
      },
      "text": "敌国一名将领派密使来，说愿意献城投降，只求你保全他的部下。",
      "choices": [
        {
          "label": "厚待降将",
          "stat": "intrigue",
          "dc": 8,
          "success": {
            "text": "来将果然献城归附。你厚加赏赐，敌国震动。",
            "effects": {
              "prestige": 10,
              "gold": 20,
              "addCourtier": "martial",
              "relationsAll": -3
            }
          },
          "failure": {
            "text": "所谓归降原来是诈降。你折兵损财，成了列国的笑柄。",
            "effects": {
              "gold": -15,
              "prestige": -6,
              "manpower": -5
            }
          }
        },
        {
          "label": "斩使明志",
          "effects": {
            "prestige": 4,
            "stability": 2
          },
          "result": "使者的头挂在了辕门外。敌军听说后，知道你不是好欺负的。"
        },
        {
          "label": "假意应允",
          "stat": "intrigue",
          "dc": 9,
          "success": {
            "text": "你表面许他高官，暗中设下埋伏，把他的部众全收了过来。",
            "effects": {
              "gold": 30,
              "prestige": 6,
              "addCourtier": "intrigue"
            }
          },
          "failure": {
            "text": "计谋泄漏。敌将大怒，反过来把我们的虚实全告诉了君主。",
            "effects": {
              "prestige": -3,
              "stability": -2
            }
          }
        }
      ]
    },
    {
      "id": "tax_survey",
      "title": "清丈田亩",
      "once": false,
      "when": {
        "minTurn": 8
      },
      "text": "财务官上报：豪族隐匿田亩的人很多，国家税收一年比一年少。清丈田亩能增加收入，却会得罪豪门。",
      "choices": [
        {
          "label": "厉行清丈",
          "stat": "stewardship",
          "dc": 8,
          "success": {
            "text": "你派清廉的官员分路清丈，隐田全部查出，国库为之一充。",
            "effects": {
              "gold": 35,
              "stability": -2,
              "courtOpinion": -3
            }
          },
          "failure": {
            "text": "清丈令被豪族阻挠，办事员趁机勒索，民间怨声载道。",
            "effects": {
              "gold": -5,
              "stability": -6,
              "courtOpinion": -2
            }
          }
        },
        {
          "label": "先拿几个大户开刀",
          "effects": {
            "gold": 15,
            "stability": -3,
            "courtOpinion": -4
          },
          "result": "几家豪族一夜之间被抄没，其余的人噤若寒蝉，纷纷补缴。"
        },
        {
          "label": "暂且搁置",
          "effects": {
            "courtOpinion": 3
          },
          "result": "你按下公文。豪门松了一口气，国库依旧空瘪。"
        }
      ]
    },
    {
      "id": "refugees",
      "title": "边民内附",
      "once": false,
      "when": {
        "minTurn": 8
      },
      "text": "邻国战乱，边民扶老携幼请求入境，每天来上千人。",
      "choices": [
        {
          "label": "收为编户",
          "effects": {
            "manpower": 20,
            "stability": -2
          },
          "result": "政府分了田地、给了种子。几年之后，这些人就成了登记在册的民众。"
        },
        {
          "label": "遣返回乡",
          "effects": {
            "prestige": 3,
            "relationsAll": 4
          },
          "result": "边境官员用兵驱赶，哭声震野。列国称你守礼，边民从此不敢再来。"
        },
        {
          "label": "厚给粮米，听其去留",
          "effects": {
            "gold": -20,
            "prestige": 5,
            "relationsAll": 5,
            "manpower": 5
          },
          "result": "你在关外开了粥棚。消息传开，来投的人更多了。"
        }
      ]
    },
    {
      "id": "eunuch",
      "title": "侍从弄权",
      "once": false,
      "when": {
        "minTurn": 10
      },
      "text": "侍从仗着你的宠信骄横起来，勾结外官，卖出去的官位有几十个。监察官请求处死他。",
      "choices": [
        {
          "label": "下狱查办",
          "effects": {
            "stability": 4,
            "courtOpinion": 4,
            "prestige": 3,
            "gold": 10
          },
          "result": "侍从下了狱，抄出的金银无数。各界称快，宫里的人连大气都不敢出。"
        },
        {
          "label": "斥责小过，留用",
          "effects": {
            "courtOpinion": -4,
            "gold": 15
          },
          "result": "你只薄责几句。他伏地谢恩，转头又笑着收下了下一笔贿金。"
        },
        {
          "label": "逼他主动退休",
          "stat": "intrigue",
          "dc": 8,
          "success": {
            "text": "你话里带刺地敲打了几句，侍从惊惧，自己请求退休还乡。",
            "effects": {
              "courtOpinion": 3,
              "stability": 2
            }
          },
          "failure": {
            "text": "他反咬一口，监察官反倒被降职。政界一时没人敢开口。",
            "effects": {
              "courtOpinion": -6,
              "stability": -3
            }
          }
        }
      ]
    },
    {
      "id": "bountiful",
      "title": "丰年",
      "once": false,
      "when": {
        "minTurn": 4
      },
      "text": "风调雨顺，五谷丰登，谷仓都装满了。乡间敲锣打鼓庆祝。",
      "choices": [
        {
          "label": "减免一年租税",
          "effects": {
            "gold": -10,
            "stability": 7,
            "prestige": 3
          },
          "result": "政令减租，民众欢呼，田间地头都在传你的德政。"
        },
        {
          "label": "广积粮储",
          "effects": {
            "stability": 4,
            "manpower": 6
          },
          "result": "新粮入了仓。军民心里都踏实了。"
        },
        {
          "label": "设宴庆贺",
          "effects": {
            "gold": -12,
            "prestige": 4,
            "courtOpinion": 3
          },
          "result": "丝竹响了一夜，你与民同乐。"
        }
      ]
    },
    {
      "id": "empty_treasury",
      "title": "用度浩繁",
      "once": false,
      "when": {
        "minTurn": 6
      },
      "text": "财政官上报：国库就要见底，官员俸禄几乎发不出来。宫廷上，所有人的目光齐刷刷落在你身上。",
      "choices": [
        {
          "label": "向富户借贷",
          "effects": {
            "gold": 25,
            "stability": -3,
            "courtOpinion": -2
          },
          "result": "富户们笑着借出钱来，利息写得比借据还长。"
        },
        {
          "label": "裁撤冗员",
          "effects": {
            "gold": 10,
            "stability": -2,
            "courtOpinion": -3,
            "sci": 5
          },
          "result": "一批闲散官员被遣回乡下，政务厅一下清静了许多。"
        },
        {
          "label": "增税",
          "effects": {
            "gold": 15,
            "stability": -6
          },
          "result": "税令一下，市井里骂声不绝。"
        }
      ]
    },
    {
      "id": "heir_study",
      "title": "择师教子",
      "once": false,
      "when": {
        "minTurn": 4
      },
      "text": "导师提请为王族子弟挑选老师。{ruler}沉吟片刻，问官员们该怎么教。",
      "choices": [
        {
          "label": "严师督课，诵读典籍",
          "effects": {
            "sci": 20,
            "stability": 2
          },
          "result": "继承人的宫殿里传出读书声。导师手持戒尺，再没有王族子弟敢逃学。"
        },
        {
          "label": "随军历练",
          "effects": {
            "manpower": 10,
            "prestige": 2
          },
          "result": "少年披甲随军，晒得黝黑，眉目间却多了几分英气。"
        },
        {
          "label": "任其所好",
          "effects": {
            "courtOpinion": 4
          },
          "result": "王族子弟或打猎，或弹琴，倒和官员们的孩子混得很熟。"
        }
      ]
    },
    {
      "id": "lean_years",
      "title": "连年歉收",
      "once": false,
      "when": {
        "minTurn": 5
      },
      "text": "去年收成不好，今年春天又少雨。乡下已经有人卖儿卖女。行政官的告急文书堆满了案头。",
      "choices": [
        {
          "label": "开仓赈济",
          "effects": {
            "gold": -20,
            "stability": 5
          },
          "result": "粥棚沿主干道一字排开。饥民捧着热粥，哭着谢恩。"
        },
        {
          "label": "兴修水利，以工代赈",
          "effects": {
            "gold": -30,
            "sci": 20,
            "stability": 2
          },
          "result": "沟渠开了工，饥民有了饭吃，工地上的号子声传出十里。"
        },
        {
          "label": "听天由命",
          "effects": {
            "stability": -5
          },
          "result": "各地的报告一天来三回，坊间流言渐起。"
        }
      ]
    },
    {
      "id": "rival_insult",
      "title": "敌使无礼",
      "once": false,
      "when": {
        "notAtWar": true,
        "minTurn": 5
      },
      "text": "{other}的使者进宫，当着所有官员问你：贵国还有多少兵？谷仓还剩多少粮？",
      "choices": [
        {
          "label": "怒斥来使",
          "effects": {
            "prestige": 4,
            "relationsAll": -6
          },
          "result": "你把杯子摔在地上，使者面如土色。列国听说后，有的敬你，有的怕你。"
        },
        {
          "label": "一笑置之",
          "stat": "charisma",
          "dc": 7,
          "success": {
            "text": "你笑着不答，反用几句机锋刺了回去。使者词穷，回国后盛赞你的气度。",
            "effects": {
              "relationsAll": 5,
              "prestige": 2
            }
          },
          "failure": {
            "text": "你话说得失了分寸，被使者抓住把柄。官员低头掩面，颇为难堪。",
            "effects": {
              "prestige": -2
            }
          }
        },
        {
          "label": "厚赠遣还",
          "effects": {
            "gold": -15,
            "relationsAll": 6
          },
          "result": "使者满载而归，临走时客气了不少。"
        }
      ]
    },
    {
      "id": "lantern_festival",
      "title": "上元灯会",
      "once": false,
      "when": {
        "minTurn": 3
      },
      "text": "灯节快到了，都城的长者请求办灯会，连日照得满城通明。财务官在一旁小声提醒开销。",
      "choices": [
        {
          "label": "与民同乐",
          "effects": {
            "gold": -10,
            "stability": 5,
            "courtOpinion": 2
          },
          "result": "满城灯火如昼，民众扶老携幼，笑声响彻街巷。"
        },
        {
          "label": "大操大办，以彰国威",
          "effects": {
            "gold": -20,
            "prestige": 5
          },
          "result": "宫灯高挂百尺，邻国商人看得惊叹。国库却又瘪了几分。"
        },
        {
          "label": "禁止铺张",
          "effects": {
            "gold": 5,
            "stability": -2
          },
          "result": "灯会停办，街巷冷清。有孩子在门后小声嘟囔。"
        }
      ]
    },
    {
      "id": "royal_marriage",
      "title": "王族女子联姻",
      "once": false,
      "when": {
        "notAtWar": true,
        "minCities": 3,
        "minTurn": 8
      },
      "text": "{other}派使者来为继承人求婚，愿以王族女子结两国之好。王族的老人们议论纷纷。",
      "choices": [
        {
          "label": "许嫁邻邦",
          "effects": {
            "relationsAll": 12,
            "prestige": 2
          },
          "result": "送亲的车队绵延十里。两国边境的烽火也冷清了下来。"
        },
        {
          "label": "留在王族",
          "effects": {
            "courtOpinion": 3,
            "stability": 2
          },
          "result": "王族女子留在了都城，王族的老人们松了一口气。"
        },
        {
          "label": "从官员中择婿",
          "stat": "charisma",
          "dc": 8,
          "success": {
            "text": "你选了官员子弟中的良才，王族女子欢喜，各界称颂。",
            "effects": {
              "courtOpinion": 6,
              "prestige": 2
            }
          },
          "failure": {
            "text": "择婿的事闹得满城风雨，几家争婚不成，反倒结了怨。",
            "effects": {
              "prestige": -2,
              "courtOpinion": -2
            }
          }
        }
      ]
    },
    {
      "id": "proud_general",
      "title": "大将恃功",
      "once": false,
      "when": {
        "minTurn": 6
      },
      "text": "大将{courtier}仗着战功骄横起来，酒席上说话没遮拦，又广招幕僚、私养士兵。弹劾的公文已经递了上来。",
      "choices": [
        {
          "label": "加官晋级以安其心",
          "effects": {
            "gold": -15,
            "courtOpinion": 5,
            "prestige": 2
          },
          "result": "你亲手赐了金印。{courtier}伏地谢恩，脸上却看不出多少恭敬。"
        },
        {
          "label": "召还闲居",
          "stat": "intrigue",
          "dc": 8,
          "success": {
            "text": "你给了他一个荣誉头衔把他调回。{courtier}位子还没坐热，就被架空了。",
            "effects": {
              "courtOpinion": 2,
              "stability": 3
            }
          },
          "failure": {
            "text": "召还令一下，{courtier}称病不出席议事，党羽四处串联，宫廷暗流涌动。",
            "effects": {
              "courtOpinion": -5,
              "stability": -4
            }
          }
        },
        {
          "label": "设宴安抚",
          "effects": {
            "gold": -10,
            "stability": 3,
            "courtOpinion": 2
          },
          "result": "酒过三巡，你拉着他的手说笑。{courtier}酒醒之后，倒也收敛了几分。"
        }
      ]
    },
    {
      "id": "border_market",
      "title": "边市初开",
      "once": false,
      "when": {
        "minTurn": 4
      },
      "text": "边关互市刚开，外商云集。牛马、毛皮、盐茶堆得像山一样。关卡官员请示该怎么办。",
      "choices": [
        {
          "label": "听任民众自由贸易",
          "effects": {
            "gold": 20,
            "relationsAll": 4
          },
          "result": "边城一个月内多了三家酒馆、两座马市。关卡官员数钱数得手软。"
        },
        {
          "label": "严加稽查",
          "effects": {
            "stability": 2,
            "gold": 10
          },
          "result": "货物一一过秤，商队怨声载道，税收却一文不少。"
        },
        {
          "label": "重税盘剥",
          "effects": {
            "gold": 30,
            "stability": -4
          },
          "result": "关税翻了一倍，商队纷纷绕路，边城很快冷清下来。"
        }
      ]
    },
    {
      "id": "artisan_court",
      "title": "巧匠入宫",
      "once": false,
      "when": {
        "minTurn": 5
      },
      "text": "有个巧匠自荐入宫，说能造机关木鸟、百步连弩，还会建楼阁。",
      "choices": [
        {
          "label": "令他造宫室",
          "effects": {
            "gold": -25,
            "prestige": 6
          },
          "result": "台阁巍峨，飞檐斗拱。列国使者来访，无不抬头赞叹。"
        },
        {
          "label": "令他造军械",
          "effects": {
            "gold": -15,
            "sci": 20
          },
          "result": "新弩发到军中，连老兵都试射了三遍，啧啧称奇。"
        },
        {
          "label": "厚赐遣归",
          "effects": {
            "gold": -5,
            "courtOpinion": 1
          },
          "result": "他带着赏钱回乡，临走前留下两卷图纸。"
        }
      ]
    },
    {
      "id": "levy_mutiny",
      "title": "劳役过重引发哗变",
      "once": false,
      "when": {
        "atWar": true,
        "minTurn": 4
      },
      "text": "连月征民夫转运粮草，各地怨声载道。今天有几百劳工拿着家伙冲进政务厅，为首的高声吆喝。",
      "choices": [
        {
          "label": "犒赏安抚",
          "effects": {
            "gold": -20,
            "stability": 4
          },
          "result": "酒肉送到工地，为首的被推出来领赏，一场风波就此平息。"
        },
        {
          "label": "严厉镇压",
          "stat": "martial",
          "dc": 8,
          "success": {
            "text": "省兵连夜围捕，为首的全部拿下，余众散去。",
            "effects": {
              "stability": 3,
              "manpower": -5
            }
          },
          "failure": {
            "text": "官军反被乱民打退。消息传开，邻县也开始效仿。",
            "effects": {
              "stability": -7,
              "manpower": -5
            }
          }
        },
        {
          "label": "减免劳役",
          "effects": {
            "gold": -10,
            "stability": 5
          },
          "result": "布告一下，劳工们放下家伙，三三两两散了。"
        }
      ]
    },
    {
      "id": "old_dream",
      "title": "老官员托梦",
      "once": false,
      "when": {
        "minTurn": 6
      },
      "text": "老官员{courtier}求见，说昨夜梦见前任君主拿着一卷书卷站在台阶下，特意来提建议。",
      "choices": [
        {
          "label": "收敛神色，听他说完",
          "effects": {
            "sci": 15,
            "stability": 3
          },
          "result": "你命人记下建议。老官员退下时，背脊竟挺直了几分。"
        },
        {
          "label": "命他详说梦境",
          "effects": {
            "culture": 8,
            "courtOpinion": 2
          },
          "result": "老官员讲得眉飞色舞，你听得入神，连午饭都误了。"
        },
        {
          "label": "不以为意",
          "effects": {
            "courtOpinion": -3
          },
          "result": "你摆了摆手。老官员长叹一声退到殿外，站了很久。"
        }
      ]
    },
    {
      "id": "border_raid",
      "title": "边患骤起",
      "once": false,
      "when": {
        "minTurn": 6
      },
      "text": "边塞急报：境外游骑越过界碑，烧了两处哨卡，抢走牛马数百头。",
      "choices": [
        {
          "label": "遣将迎击",
          "stat": "martial",
          "dc": 8,
          "success": {
            "text": "边将率轻骑追出百里，夺回牛马，斩获甚众。",
            "effects": {
              "prestige": 6,
              "manpower": 5
            }
          },
          "failure": {
            "text": "官军中了埋伏，狼狈退回，边地人心惶惶。",
            "effects": {
              "stability": -4,
              "gold": -15
            }
          }
        },
        {
          "label": "深沟高墙",
          "effects": {
            "gold": -10,
            "stability": 2
          },
          "result": "边民迁入堡寨，游骑抢不到东西，转了两圈就退了。"
        },
        {
          "label": "遣使议和",
          "effects": {
            "gold": -20,
            "relationsAll": 4,
            "prestige": -4
          },
          "result": "使者带着金银绸缎出了塞，边境暂时安静。政界却有人骂你软弱。"
        }
      ]
    },
    {
      "id": "scholar_debate",
      "title": "学派之争",
      "once": false,
      "when": {
        "minTurn": 7
      },
      "text": "宫廷上，学者和执法官各执一词：一个说以德化民，一个说以法治国，争得面红耳赤。",
      "choices": [
        {
          "label": "尊崇学派学说",
          "effects": {
            "sci": 15,
            "stability": 3
          },
          "result": "学院里书声琅琅，学者欢欣鼓舞，执法官冷眼旁观。"
        },
        {
          "label": "重用法度",
          "effects": {
            "gold": 15,
            "courtOpinion": -4
          },
          "result": "律令重新贴到各城门，办事员挺直了腰杆。"
        },
        {
          "label": "兼采并用",
          "stat": "intrigue",
          "dc": 8,
          "success": {
            "text": "你说：“马上得天下，不能马上治天下。”学派两派各有所得，宫廷一时称颂。",
            "effects": {
              "sci": 20,
              "culture": 5
            }
          },
          "failure": {
            "text": "你两头都不得罪，两头都不满意。议事结束后还是各说各话。",
            "effects": {
              "courtOpinion": -4
            }
          }
        }
      ]
    },
    {
      "id": "worthy_visit",
      "title": "贤才来投",
      "once": false,
      "when": {
        "minTurn": 8
      },
      "text": "一位贤才从远方来，一身平民，却把天下形势讲得清清楚楚。门卫拿不准该不该通报。",
      "choices": [
        {
          "label": "厚礼相待，留为谋主",
          "effects": {
            "gold": -15,
            "addCourtier": "intrigue",
            "prestige": 3
          },
          "result": "贤才入了幕府，连上三封书信，篇篇切中时弊。"
        },
        {
          "label": "让他入军历练",
          "effects": {
            "addCourtier": "martial",
            "prestige": 2
          },
          "result": "贤才一到军营就和士卒同吃同住，一点也不怯场。"
        },
        {
          "label": "婉言谢绝",
          "effects": {
            "prestige": -2
          },
          "result": "贤才笑而不语，转身去了邻国。没过多久，邻国就重用了他。"
        }
      ]
    },
    {
      "id": "sweet_spring",
      "title": "甘泉出于地",
      "once": false,
      "when": {
        "minTurn": 4
      },
      "text": "城南忽然涌出一眼清泉，水味甘甜。长者相传，这是国运将兴的征兆。",
      "choices": [
        {
          "label": "凿池引水，灌溉民田",
          "effects": {
            "gold": -20,
            "sci": 10,
            "stability": 4
          },
          "result": "清渠绕城而过，两岸禾苗绿得发亮。民众都说这是你带来的福气。"
        },
        {
          "label": "建殿祭拜",
          "effects": {
            "gold": -10,
            "culture": 6,
            "stability": 3
          },
          "result": "神殿中香火不绝，路过的人都要停下来拜一拜。"
        },
        {
          "label": "令人查验",
          "effects": {
            "sci": 20
          },
          "result": "天文官取了水样查验，说是地脉贯通。你下令把泉水引进园圃。"
        }
      ]
    },
    {
      "id": "ruler_dream",
      "title": "君主的梦兆",
      "once": false,
      "when": {
        "minTurn": 5
      },
      "text": "夜里，你梦见大河断流，鸟群一路向北飞去。醒来时，窗外满天星斗。",
      "choices": [
        {
          "label": "召天文官解梦",
          "effects": {
            "sci": 10,
            "stability": 2
          },
          "result": "天文官翻遍古书，说这梦主“去旧布新”。你沉吟了很久。"
        },
        {
          "label": "到神殿祈祷",
          "effects": {
            "gold": -10,
            "courtOpinion": 2,
            "stability": 3
          },
          "result": "你穿着素服祭于神殿，官员们随行观礼。仪式完成时天刚蒙蒙亮。"
        },
        {
          "label": "不以为意",
          "effects": {
            "prestige": 1
          },
          "result": "你笑道：“梦由心生，有什么好奇怪。”照常执政。"
        }
      ]
    },
    {
      "id": "old_veteran",
      "title": "老兵请愿",
      "once": false,
      "when": {
        "minTurn": 7
      },
      "text": "一名退役老兵在宫门下请愿，讲边关旧事。字迹歪歪斜斜，却句句沉痛。",
      "choices": [
        {
          "label": "召见，问边关事",
          "effects": {
            "prestige": 4,
            "manpower": 5
          },
          "result": "老兵跛着脚进殿，讲到阵亡的战友，几次哽咽。你命人把他说的记了下来。"
        },
        {
          "label": "厚赐遣归",
          "effects": {
            "gold": -10,
            "courtOpinion": 3
          },
          "result": "老兵捧着赏钱，朝宫门拜了三拜，一瘸一拐地走了。"
        },
        {
          "label": "留书不留人",
          "effects": {
            "courtOpinion": -3,
            "sci": 5
          },
          "result": "文书抄了一份送进军机处，此后便再没有下文。"
        }
      ]
    },
    {
      "id": "flood_relief",
      "title": "大河涨水",
      "once": false,
      "when": {
        "minTurn": 6
      },
      "text": "连日大雨，大河水位漫过堤岸，沿河房屋田地尽被淹没。灾民扶老携幼聚在城下。",
      "choices": [
        {
          "label": "发帑赈灾，修筑长堤",
          "effects": {
            "gold": -25,
            "stability": 5
          },
          "result": "新堤筑成，灾民领粮还乡。沿河长者立碑记下了这件事。"
        },
        {
          "label": "以工代赈，疏浚河道",
          "effects": {
            "gold": -15,
            "sci": 15,
            "stability": 2
          },
          "result": "几千灾民上堤挑土，河工的法子也因此精进了不少。"
        },
        {
          "label": "力有不及，听之任之",
          "effects": {
            "stability": -5,
            "manpower": -5
          },
          "result": "洪水退后，沿河村落十户九空。"
        }
      ]
    },
    {
      "id": "comet_omen",
      "title": "彗星犯帝座",
      "once": false,
      "when": {
        "minTurn": 5
      },
      "text": "夜里，彗星从东方升起，尾部长达数丈。天文官夜观星象，面露忧色。坊间已经有人私下议论。",
      "choices": [
        {
          "label": "下令自责，减膳撤乐",
          "effects": {
            "prestige": -2,
            "stability": 5,
            "courtOpinion": 2
          },
          "result": "布告一下，各界称颂你敬天爱民，流言渐渐平息。"
        },
        {
          "label": "命天文官详查星象",
          "effects": {
            "sci": 20
          },
          "result": "天文官日夜观测，竟推算出了彗星下次回归的日期，政界传为奇谈。"
        },
        {
          "label": "禁止议论天象",
          "effects": {
            "stability": -3,
            "courtOpinion": -2
          },
          "result": "禁令堵不住众口，市井里反而传得更凶了。"
        }
      ]
    },
    {
      "id": "wandering_scholar",
      "title": "游学读书人",
      "once": false,
      "when": {
        "minTurn": 4
      },
      "text": "几个游学读书人背着书箱来到都城，言谈颇有见识，却苦于没有门路见到君主。",
      "choices": [
        {
          "label": "设馆留人，厚给食宿",
          "effects": {
            "gold": -10,
            "culture": 8,
            "sci": 10
          },
          "result": "学馆里论辩声不绝，都城的读书风气为之一振。"
        },
        {
          "label": "令其请愿言事",
          "effects": {
            "sci": 22
          },
          "result": "几篇策论呈了上来，其中几条切中时弊。你命人抄录备览。"
        },
        {
          "label": "遣返归乡",
          "effects": {
            "prestige": -1
          },
          "result": "读书人们收拾书箱离开，临行在城门上题了几句诗。"
        }
      ]
    },
    {
      "id": "market_fraud",
      "title": "市井诈伪",
      "once": false,
      "when": {
        "minTurn": 5
      },
      "text": "都城市面上屡屡出现假币和假货，商旅不堪其扰。治安员抓了几个无赖，却牵扯出背后有豪族撑腰。",
      "choices": [
        {
          "label": "严刑峻法，整顿市肆",
          "effects": {
            "gold": 10,
            "stability": 2,
            "courtOpinion": -2
          },
          "result": "几个市霸伏法，市面顿时清静。豪族子弟却在暗中骂骂咧咧。"
        },
        {
          "label": "设市署，统一度量衡",
          "effects": {
            "gold": -10,
            "sci": 12,
            "stability": 3
          },
          "result": "新铸的秤砣和尺子发到各市，商旅拍手称便。"
        },
        {
          "label": "罚钱了事",
          "effects": {
            "gold": 20,
            "stability": -3
          },
          "result": "罚金入了库，豪族交了钱，假货照旧上市。"
        }
      ]
    },
    {
      "id": "camp_feast",
      "title": "军中宴饮",
      "once": false,
      "when": {
        "atWar": true,
        "minTurn": 4
      },
      "text": "前线还没有捷报，军中先传来消息：有将领连日摆酒宴饮，士卒怨言不少。",
      "choices": [
        {
          "label": "遣使责问，申明军纪",
          "effects": {
            "prestige": 2,
            "stability": 2
          },
          "result": "使者持节到军，将领们收敛神色听令，酒宴就此停了。"
        },
        {
          "label": "犒赏三军，以安其心",
          "effects": {
            "gold": -20,
            "manpower": 8
          },
          "result": "美酒肥羊送到营中，士卒欢呼，士气恢复。"
        },
        {
          "label": "假装不知",
          "effects": {
            "prestige": -2,
            "stability": -2
          },
          "result": "军中议论纷纷，说政府根本不管。"
        }
      ]
    },
    {
      "id": "widow_estate",
      "title": "寡妇争产",
      "once": false,
      "when": {
        "minTurn": 6
      },
      "text": "一个豪族的家主刚去世，遗孀和族老为田产对簿公堂，家族成员各执一词，官司一直打到你面前。",
      "choices": [
        {
          "label": "依法判归遗孀",
          "effects": {
            "stability": 3,
            "courtOpinion": -3
          },
          "result": "判词一下，弱者有了依靠，豪族却大为不满。"
        },
        {
          "label": "令族中公议",
          "effects": {
            "courtOpinion": 3,
            "stability": -1
          },
          "result": "族老们议了半个月，最后各退一步，官司不了了之。"
        },
        {
          "label": "没收为官田",
          "effects": {
            "gold": 15,
            "courtOpinion": -4,
            "stability": 1
          },
          "result": "田产充公，国库多了一笔进项，豪门背地里骂你贪财。"
        }
      ]
    },
    {
      "id": "autumn_hunt",
      "title": "秋狝大典",
      "once": false,
      "when": {
        "minTurn": 4
      },
      "text": "秋高马肥，有关部门提请照旧例举行秋猎。王族和武将们都跃跃欲试。",
      "choices": [
        {
          "label": "亲率官员们出猎",
          "effects": {
            "gold": -10,
            "prestige": 4,
            "courtOpinion": 2
          },
          "result": "你弯弓射中一头鹿，官员们欢呼。王族子弟也凑了场热闹。"
        },
        {
          "label": "命王族代行",
          "effects": {
            "courtOpinion": 4,
            "stability": 1
          },
          "result": "王族子弟在猎场上争相表现，倒也算扬了国威。"
        },
        {
          "label": "取消秋猎，节省民力",
          "effects": {
            "gold": 5,
            "courtOpinion": -2,
            "stability": 2
          },
          "result": "政令罢猎，民众称好，武将们却有些扫兴。"
        }
      ]
    },
    {
      "id": "attendant_power",
      "title": "侍从弄权",
      "once": false,
      "when": {
        "minTurn": 7
      },
      "text": "有贴身侍从仗着你的宠信，在外招权纳贿。官员侧目，却很少有人敢开口。",
      "choices": [
        {
          "label": "交有关部门查办",
          "stat": "intrigue",
          "dc": 8,
          "success": {
            "text": "你密令有关部门查实罪证，侍从被处死，纲纪为之一肃。",
            "effects": {
              "courtOpinion": 5,
              "stability": 3
            }
          },
          "failure": {
            "text": "风声走漏，侍从销毁账册，反咬举报的人一口。",
            "effects": {
              "courtOpinion": -3,
              "stability": -3
            }
          }
        },
        {
          "label": "当面训斥，留用",
          "effects": {
            "courtOpinion": 1,
            "stability": 1
          },
          "result": "侍从鞠躬请罪，一时收敛，私下里结交的人却更多了。"
        },
        {
          "label": "不闻不问",
          "effects": {
            "courtOpinion": -4,
            "gold": 10
          },
          "result": "侍从送来一份厚礼，你收下了。官员们把话咽回了肚里。"
        }
      ]
    },
    {
      "id": "enemy_peace",
      "title": "敌国请成",
      "once": false,
      "when": {
        "atWar": true,
        "minTurn": 5
      },
      "text": "敌国密使求见，说两国打下去两败俱伤，愿献金银绸缎求和。请你三思。",
      "choices": [
        {
          "label": "受其金帛，休兵息民",
          "effects": {
            "gold": 25,
            "prestige": -2,
            "stability": 3
          },
          "result": "金银入库，边境暂时安静。武将们却说这是放虎归山。"
        },
        {
          "label": "拒之，誓不两立",
          "effects": {
            "prestige": 3,
            "stability": -2
          },
          "result": "密使被逐出境外。军中听说后，士气为之一振。"
        },
        {
          "label": "假意应允，暗中缓兵",
          "stat": "intrigue",
          "dc": 8,
          "success": {
            "text": "你假意许和，暗中调兵遣将。敌国果然松懈了。",
            "effects": {
              "prestige": 2,
              "manpower": 8
            }
          },
          "failure": {
            "text": "缓兵之计被看破。密使回去后，边关反而更紧了。",
            "effects": {
              "prestige": -3,
              "stability": -2
            }
          }
        }
      ]
    },
    {
      "id": "dike_breach",
      "title": "河堤告急",
      "once": false,
      "when": {
        "minTurn": 8
      },
      "text": "急报：大河沿岸的堤防年久失修。行政官警告，再不抢修，汛期一到随时可能决口。",
      "choices": [
        {
          "label": "征发民夫，加筑新堤",
          "effects": {
            "gold": -20,
            "stability": 3,
            "sci": 10
          },
          "result": "新堤比旧堤高出一丈。沿河民众夜里终于能睡个安稳觉。"
        },
        {
          "label": "迁移沿河村舍",
          "effects": {
            "gold": -10,
            "stability": 2
          },
          "result": "村子迁到了高处，田地却荒了不少。"
        },
        {
          "label": "府库吃紧，暂缓",
          "effects": {
            "stability": -2
          },
          "result": "行政官叹着气退下，回去又把告示贴了一遍。"
        }
      ]
    },
    {
      "id": "recommend_talent",
      "title": "推举贤才",
      "once": false,
      "when": {
        "minTurn": 8
      },
      "text": "又到推举之年，各省推举贤才。政界正缺人主事，你命人把名册呈上来。",
      "choices": [
        {
          "label": "在殿上亲自策问，择优录用",
          "effects": {
            "addCourtier": "stewardship",
            "prestige": 2,
            "sci": 8
          },
          "result": "一名才能出众的平民读书人被留在了政界。官员们颇感意外。"
        },
        {
          "label": "选拔一名将才",
          "effects": {
            "addCourtier": "martial",
            "prestige": 2
          },
          "result": "一人论兵法滔滔不绝。你大喜，当即留作武将。"
        },
        {
          "label": "名册搁置不发",
          "effects": {
            "courtOpinion": -2
          },
          "result": "名册压在案头。荐才的行政官等不到回音，慢慢也就没了下文。"
        }
      ]
    },
    {
      "id": "draft_temple_fire",
      "title": "神殿雷火",
      "once": false,
      "when": {
        "minTurn": 6
      },
      "text": "夜里雷击神殿，正殿梁柱起火。虽经扑救，先人牌位已烧毁一半。王族事务官摘冠请罪，各界议论纷纷，都在看{ruler}怎么处置。",
      "choices": [
        {
          "label": "素服自责，亲往祭拜",
          "stat": "charisma",
          "dc": 8,
          "success": {
            "text": "你换上素服避居偏殿，亲手捧着残牌告于神殿，言辞恳切。官员们感动落泪，都中的流言渐渐平息。",
            "effects": {
              "stability": 5,
              "prestige": 3,
              "courtOpinion": 3
            }
          },
          "failure": {
            "text": "祭典还没结束，余烬又烧了起来，围观的人一片哗然。你虽然自责，众人却怀疑天意没有回转。",
            "effects": {
              "stability": -5,
              "prestige": -3
            }
          }
        },
        {
          "label": "密查火因，追究失职",
          "stat": "intrigue",
          "dc": 8,
          "success": {
            "text": "查出神殿祭司多年侵吞修缮费用，粮木都以次充好。你下令斩首恶、清账册，舆论为之一转。",
            "effects": {
              "stability": 4,
              "courtOpinion": 4,
              "prestige": 2
            }
          },
          "failure": {
            "text": "查来查去，只拿住两个守夜小办事员。王族反指你借火灾立威，神殿内外人心更疑。",
            "effects": {
              "stability": -3,
              "courtOpinion": -4
            }
          }
        },
        {
          "label": "拨金重修，命王族事务官督工",
          "effects": {
            "gold": -25,
            "stability": 2,
            "prestige": 1
          },
          "result": "新木从远方运来，工匠昼夜赶工。王族事务官虽然受了训斥，差事到底办得妥当。"
        }
      ]
    },
    {
      "id": "draft_ledger_fraud",
      "title": "上计虚报",
      "once": false,
      "when": {
        "minTurn": 8,
        "minCities": 2
      },
      "text": "年终审计，{courtier}核对地方账册，发现户口突然增加，垦田却没有多。他怀疑有行政官虚报政绩、侵吞税收。",
      "choices": [
        {
          "label": "亲自核对簿籍，逐省追查",
          "stat": "stewardship",
          "dc": 9,
          "success": {
            "text": "你连夜核验户口册田亩册，虚报的数字无所遁形。数名行政官下狱，追回钱粮甚多。",
            "effects": {
              "gold": 20,
              "stability": 4,
              "courtOpinion": 3,
              "prestige": 2
            }
          },
          "failure": {
            "text": "账册堆得像山，你查到天亮，反被老办事员用旧例蒙了过去。地方听说后，更加轻视政府。",
            "effects": {
              "stability": -3,
              "courtOpinion": -2,
              "gold": -5
            }
          }
        },
        {
          "label": "派密使暗访",
          "stat": "intrigue",
          "dc": 8,
          "success": {
            "text": "使者扮作商旅入省，查出行政官私加人头税、大秤收粮。罪证确凿，各界肃然。",
            "effects": {
              "gold": 15,
              "stability": 3,
              "prestige": 2
            }
          },
          "failure": {
            "text": "使者的车马太招摇，还没进省界就被察觉。行政官连夜改账，反倒上表称使者扰民。",
            "effects": {
              "stability": -2,
              "courtOpinion": -3
            }
          }
        },
        {
          "label": "下令申斥，令其自查",
          "effects": {
            "stability": 1,
            "courtOpinion": -1
          },
          "result": "布告措辞温和，各省回文也都是“并无此弊”。这件事就暂且搁下了。"
        }
      ]
    },
    {
      "id": "draft_grain_convoy",
      "title": "水运粮漂没",
      "once": false,
      "when": {
        "minTurn": 7,
        "notAtWar": true,
        "minCities": 2
      },
      "text": "运粮船行至三门滩遇风浪，翻了十余艘。都城粮仓一下缺了三个月的粮。押运官却说船是超载，那些私货是仓库管理员夹带的。",
      "choices": [
        {
          "label": "亲勘运河，重定运法",
          "stat": "stewardship",
          "dc": 8,
          "success": {
            "text": "你沿渠勘查，改分船次、定吃水上限，又命沿岸备下救生小艇。水运渐渐恢复，都城粮仓转危为安。",
            "effects": {
              "gold": -10,
              "stability": 4,
              "sci": 10
            }
          },
          "failure": {
            "text": "新法条条下来，押运和仓库管理员互相推诿。粮船仍滞在滩上，都城粮仓照样告急。",
            "effects": {
              "gold": -10,
              "stability": -3,
              "courtOpinion": -2
            }
          }
        },
        {
          "label": "锁拿押运官，追查私货",
          "stat": "intrigue",
          "dc": 8,
          "success": {
            "text": "审讯之下，押运官供出私货账目和同谋的仓库管理员。追赃入库，船工拍手称快。",
            "effects": {
              "gold": 15,
              "stability": 2,
              "prestige": 2
            }
          },
          "failure": {
            "text": "押运官在狱中暴毙，账册也缺了几页。线索断在这里，水运官员们反倒人人自危。",
            "effects": {
              "stability": -2,
              "courtOpinion": -2
            }
          }
        },
        {
          "label": "遣使向邻邦买粮",
          "effects": {
            "gold": -18,
            "stability": 2,
            "relationsAll": -2
          },
          "result": "{other}虽然答应借粮，却把粮价抬了三成。都城安稳了，人情却欠下了。"
        }
      ]
    },
    {
      "id": "draft_clan_feud",
      "title": "两族争位",
      "once": false,
      "when": {
        "minTurn": 6,
        "minCities": 2
      },
      "text": "老侯去世，没有正妻之子。长支和次支各拿一份旧文书，都说该自己继承勋位。两家的子弟已经拿着兵器堵在宅门前。",
      "choices": [
        {
          "label": "援引礼仪法度，当廷裁决",
          "stat": "stewardship",
          "dc": 8,
          "success": {
            "text": "你取来族谱和律令逐条对照，一纸判词说得两房哑口无言。勋位归了长支，次支再恨也无从争起。",
            "effects": {
              "stability": 4,
              "courtOpinion": 3,
              "prestige": 2
            }
          },
          "failure": {
            "text": "礼仪法度条文互相矛盾，你的裁决反落人口实。两房各自上诉，争得更凶了。",
            "effects": {
              "stability": -4,
              "courtOpinion": -3
            }
          }
        },
        {
          "label": "密查旧文书真伪",
          "stat": "intrigue",
          "dc": 8,
          "success": {
            "text": "旧文书的纸墨崭新，印泥却已经干裂。伪证当廷揭破，次支主谋俯首认罪，勋位之争就此定了。",
            "effects": {
              "stability": 3,
              "courtOpinion": 4
            }
          },
          "failure": {
            "text": "两份旧文书竟然都查不出破绽，反而是查案的人收了两家不少好处。王族窃笑，会议哗然。",
            "effects": {
              "courtOpinion": -4,
              "prestige": -2
            }
          }
        },
        {
          "label": "两房都废，另择贤者继承勋位",
          "effects": {
            "stability": -2,
            "prestige": 1,
            "courtOpinion": -2
          },
          "result": "两房都丢了勋位，各自回家生闷气。旁人都说你是趁火打劫，收回了侯国的实权。"
        }
      ]
    },
    {
      "id": "draft_calendar_reform",
      "title": "天文官改历",
      "once": false,
      "when": {
        "minTurn": 9,
        "notAtWar": true
      },
      "text": "天文官夜观星象，说现行历法的误差越来越大，节气已经错了三天，请下令改用新历。守旧的学者听说后，纷纷请愿反对。",
      "choices": [
        {
          "label": "设观星台，实测三年",
          "stat": "stewardship",
          "dc": 9,
          "success": {
            "text": "新历以实测为本，日月食一一应验。历成颁行，农时得准，学者再没有话说。",
            "effects": {
              "sci": 40,
              "culture": 10,
              "prestige": 3,
              "gold": -15
            }
          },
          "failure": {
            "text": "三年之约还没满，观星台就毁于暴雨。旧历未改，新历难产，政界只多了一桩互相攻讦的公案。",
            "effects": {
              "gold": -15,
              "prestige": -3,
              "courtOpinion": -2
            }
          }
        },
        {
          "label": "召老学者于议事厅辩论",
          "stat": "charisma",
          "dc": 8,
          "success": {
            "text": "你在议事厅端坐，听双方一直辩到日落。老学者最终被你说服，愿意一起修订新历。",
            "effects": {
              "sci": 25,
              "culture": 8,
              "courtOpinion": 4
            }
          },
          "failure": {
            "text": "辩到激烈处，一位老学者拂袖指着你，骂你“变乱天时”。书记官低头记录，宫廷一时难堪。",
            "effects": {
              "courtOpinion": -4,
              "sci": 10
            }
          }
        },
        {
          "label": "仍用旧历，以安人心",
          "effects": {
            "stability": 2,
            "sci": -5,
            "culture": -2
          },
          "result": "旧历照旧颁行。天文官默默收起星图，观星台上的灯从此暗了一盏。"
        }
      ]
    },
    {
      "id": "draft_exiled_prince",
      "title": "流亡贵族来投",
      "once": false,
      "when": {
        "minTurn": 7,
        "notAtWar": true
      },
      "text": "{other}的贵族子弟因争夺继承权失败出逃，带着几个随从夜里叫开了边关，说愿以顾问身份留在我国。守将不敢做主，飞书请示。",
      "choices": [
        {
          "label": "大开城门，以客礼相待",
          "stat": "charisma",
          "dc": 8,
          "success": {
            "text": "你亲自在城门迎接，赐宅第车马。贵族子弟感激涕零，列国学者听说了，都称你好贤。",
            "effects": {
              "prestige": 4,
              "addCourtier": "intrigue",
              "relationsAll": 2,
              "courtOpinion": 2
            }
          },
          "failure": {
            "text": "接待的礼节超过了规制，官员议论纷纷；{other}又派使者来责问。贵族子弟成了烫手山芋，你后悔也晚了。",
            "effects": {
              "relationsAll": -5,
              "courtOpinion": -3,
              "prestige": -2
            }
          }
        },
        {
          "label": "先试其才，再定去留",
          "stat": "intrigue",
          "dc": 8,
          "success": {
            "text": "你和贵族子弟谈论国事，探出他熟知故国山川险要。留下他既可制衡{other}，又能随时咨询，一举两得。",
            "effects": {
              "prestige": 3,
              "addCourtier": "martial",
              "relationsAll": -2
            }
          },
          "failure": {
            "text": "贵族子弟看出你在试探，答得滴水不漏，却透出几分轻慢。宾主尽欢而散，什么也没谈成。",
            "effects": {
              "courtOpinion": -1,
              "prestige": -1
            }
          }
        },
        {
          "label": "赠金遣送出境",
          "effects": {
            "gold": -8,
            "relationsAll": 3,
            "prestige": -1
          },
          "result": "贵族子弟收下盘缠，朝关外走了。{other}听说后派使者来道谢，政界却有学者叹息失去一条门路。"
        }
      ]
    },
    {
      "id": "draft_satirical_ballad",
      "title": "市井童谣",
      "once": false,
      "when": {
        "minTurn": 6
      },
      "text": "都城里忽然传起一首童谣，讽刺你“金修宫苑，粟少民仓”。小孩沿街拍手唱着，听的人相视一笑。",
      "choices": [
        {
          "label": "追查源头，按律严治",
          "stat": "intrigue",
          "dc": 8,
          "success": {
            "text": "密探循声查到一间茶馆，拿住了编词的落第读书人。源头一断，市面上渐渐没人再提。",
            "effects": {
              "stability": 3,
              "courtOpinion": 2,
              "prestige": -1
            }
          },
          "failure": {
            "text": "抓了几个传谣的小贩，童谣反倒传得更快。歌谣改了词，连宫里都有人会哼两句。",
            "effects": {
              "stability": -4,
              "courtOpinion": -2,
              "prestige": -2
            }
          }
        },
        {
          "label": "便装入巷，听其所歌",
          "stat": "charisma",
          "dc": 8,
          "success": {
            "text": "你换了衣服出宫，坐在茶棚里把歌听完，回宫就减了今年宫苑的开支。民众不知道来客是谁，只见谣言渐渐变成了颂词。",
            "effects": {
              "gold": -10,
              "stability": 5,
              "prestige": 3,
              "courtOpinion": 2
            }
          },
          "failure": {
            "text": "你刚进巷口，就被眼尖的门卫认了出来。民众一哄而散，歌没听全，“君主禁言”的新谣言倒传开了。",
            "effects": {
              "stability": -3,
              "prestige": -3
            }
          }
        },
        {
          "label": "令乐府采其曲，改词而歌",
          "effects": {
            "culture": 5,
            "stability": 1,
            "prestige": -1
          },
          "result": "新词写的是五谷丰登。小孩们唱得很熟，只是偶尔还会漏出两句旧调。"
        }
      ]
    },
    {
      "id": "draft_prisoner_ransom",
      "title": "俘囚议赎",
      "once": false,
      "when": {
        "minTurn": 5,
        "atWar": true
      },
      "text": "大军新擒了敌国几名贵戚。敌国派人来谈赎金，营中将士却请求斩俘誓师，震慑敌军。",
      "choices": [
        {
          "label": "假意许赎，密探敌情",
          "stat": "intrigue",
          "dc": 8,
          "success": {
            "text": "你答应让他们来赎，却借交接之机扣下来使，摸清了敌营粮道的虚实。俘虏没回去，军情已经到手。",
            "effects": {
              "stability": 2,
              "prestige": 3,
              "manpower": 5
            }
          },
          "failure": {
            "text": "敌使察觉有诈，割了胡子换了衣服逃走了。赎金分文未见，敌国反倒将计就计放出了假消息。",
            "effects": {
              "prestige": -3,
              "courtOpinion": -2
            }
          }
        },
        {
          "label": "当众阅兵，示以军威",
          "stat": "martial",
          "dc": 8,
          "success": {
            "text": "你亲临营中阅兵，戈甲耀日，鼓声震地。敌使回去一报，敌军士气为之一挫。",
            "effects": {
              "prestige": 5,
              "courtOpinion": 3
            }
          },
          "failure": {
            "text": "阅兵时忽然下起大雨，军阵散乱，旗帜倒伏。敌使看在眼里，回去后敌军气焰反而更盛。",
            "effects": {
              "prestige": -4,
              "stability": -2
            }
          }
        },
        {
          "label": "收下赎金，放还俘虏",
          "effects": {
            "gold": 25,
            "manpower": 2,
            "prestige": -2,
            "courtOpinion": -2
          },
          "result": "赎金入库，俘虏出营。军中将士望着他们远去的背影，愤愤地吐了口唾沫。"
        }
      ]
    },
    {
      "id": "late_plague",
      "title": "大疫流行",
      "when": {
        "minTurn": 141
      },
      "text": "瘟疫从各地里起来，一个月内蔓延数座城。街巷关门闭户，医生不够用。行政官飞章告急，请君主裁断。",
      "choices": [
        {
          "label": "开仓施药",
          "effects": {
            "gold": -40,
            "stability": 5,
            "prestige": 2
          },
          "result": "药材发到了街巷，疫情稍稍缓解。民众扶着老人、牵着孩子，朝宫门的方向跪拜。"
        },
        {
          "label": "封城禁行",
          "effects": {
            "gold": 10,
            "stability": -4,
            "manpower": -12
          },
          "result": "商旅断绝。疫情虽然稍止，市面已是一片萧条。"
        },
        {
          "label": "亲祷于社",
          "stat": "charisma",
          "dc": 9,
          "success": {
            "text": "你斋戒后到社坛祈祷，民众感念你的诚心，人心稍定，疫情渐渐退了。",
            "effects": {
              "stability": 6,
              "prestige": 4,
              "manpower": -4
            }
          },
          "failure": {
            "text": "祷礼还没结束，疫报却越来越急。民众私下议论你失德，人心更乱。",
            "effects": {
              "stability": -7,
              "prestige": -3,
              "manpower": -8
            }
          }
        }
      ]
    },
    {
      "id": "late_famine",
      "title": "赤地千里",
      "when": {
        "minTurn": 142
      },
      "text": "连年大旱，河渠断流，粮价飞涨。流民塞满了道路，边省已经有人聚众起事。",
      "choices": [
        {
          "label": "开仓赈饥",
          "effects": {
            "gold": -35,
            "stability": 6,
            "prestige": 2
          },
          "result": "粮车出了关，粥棚一座接一座。流民吃上了饭，道路渐渐安稳下来。"
        },
        {
          "label": "招募流民为兵",
          "effects": {
            "gold": -15,
            "manpower": 12,
            "stability": -3
          },
          "result": "青壮应募入伍，老弱依旧倒在路旁。军营满了，乡里却少了耕田的人。"
        },
        {
          "label": "遣使劝农",
          "stat": "stewardship",
          "dc": 9,
          "success": {
            "text": "使者巡行各地，督促修塘，借种劝耕。来年已经能看见复苏的希望。",
            "effects": {
              "stability": 4,
              "sci": 12,
              "manpower": 4
            }
          },
          "failure": {
            "text": "使者所到之处，各地虚报垦田，赈粮被层层中饱。灾情未减，民怨反而更重。",
            "effects": {
              "stability": -5,
              "gold": -10
            }
          }
        }
      ]
    },
    {
      "id": "late_powerful_minister",
      "title": "权贵秉政",
      "when": {
        "minTurn": 143
      },
      "text": "首相掌权多年，学生旧部遍布各界，近日又私下联络了边将。政界议论纷纷，都说首相权力太重。",
      "choices": [
        {
          "label": "明升暗降",
          "effects": {
            "prestige": 2,
            "stability": 2,
            "courtOpinion": -3
          },
          "result": "首相任命为导师，名位尊崇，实权却一点点移走。他的党羽心知肚明，没人敢开口。"
        },
        {
          "label": "密查其党羽",
          "stat": "intrigue",
          "dc": 9,
          "success": {
            "text": "密使夜里送来公文，首相结党的情形败露。你收了他的印绶，各界肃然。",
            "effects": {
              "prestige": 5,
              "stability": 4,
              "courtOpinion": 2
            }
          },
          "failure": {
            "text": "密查走漏了风声。首相反以“讨伐权贵”为名聚集兵马，宫廷一时剑拔弩张。",
            "effects": {
              "stability": -5,
              "prestige": -4
            }
          }
        },
        {
          "label": "结为姻亲",
          "effects": {
            "gold": -25,
            "stability": 4,
            "courtOpinion": 5,
            "prestige": -2
          },
          "result": "王族女嫁进了首相府，两家结了亲。权贵暂且收手，你的威望却少了三分。"
        }
      ]
    },
    {
      "id": "late_succession",
      "title": "继承人之争",
      "when": {
        "minTurn": 144
      },
      "text": "继承人一天天长大，几个王子却各自结交官员，内廷暗流涌动。有亲信私下请你早定名分，以安国家根基。",
      "choices": [
        {
          "label": "立长以定名分",
          "effects": {
            "stability": 4,
            "prestige": 2
          },
          "result": "布告一下，长幼有序，官员们欢呼。王子们虽有不甘心，也只能低头。"
        },
        {
          "label": "择贤而立方为国家",
          "stat": "stewardship",
          "dc": 9,
          "success": {
            "text": "你考较了几个儿子，立了其中最贤明的。各界都服你的公道，国家根基安定下来。",
            "effects": {
              "stability": 6,
              "sci": 10,
              "courtOpinion": 3
            }
          },
          "failure": {
            "text": "择贤的说法一出，王子们争相结党，宫廷分裂得比从前更厉害。",
            "effects": {
              "stability": -6,
              "courtOpinion": -4
            }
          }
        },
        {
          "label": "密察诸子",
          "stat": "intrigue",
          "dc": 8,
          "success": {
            "text": "你暗中派心腹观察儿子们的行止，摸清了实情，选对了人。",
            "effects": {
              "prestige": 3,
              "stability": 3,
              "addCourtier": "intrigue"
            }
          },
          "failure": {
            "text": "密察的事被儿子们知道了。他们各自藏起行迹，反过来在你面前互相攻击。",
            "effects": {
              "stability": -4
            }
          }
        }
      ]
    },
    {
      "id": "late_fiscal",
      "title": "府库告急",
      "when": {
        "minTurn": 145
      },
      "text": "连年用兵，国库入不敷出。年底赏赐就要发下去，财政报告金银绸缎不够。官员们请你增税或者削减开支。",
      "choices": [
        {
          "label": "加征税收",
          "effects": {
            "gold": 45,
            "stability": -7
          },
          "result": "政令加征土地税，国库稍宽。乡间街巷已经开始传出骂声。"
        },
        {
          "label": "裁撤冗官",
          "effects": {
            "gold": 25,
            "stability": 1,
            "courtOpinion": -5
          },
          "result": "一批闲散机构被裁，省下不少俸禄。被裁的人四处诉苦，政界怨气渐生。"
        },
        {
          "label": "向富户借贷",
          "effects": {
            "gold": 35,
            "prestige": -3,
            "stability": -2
          },
          "result": "你向豪商大族借钱，许以厚利。国库暂时缓过来了，市井却议论你受制于人。"
        }
      ]
    },
    {
      "id": "late_army_unrest",
      "title": "军中怨望",
      "when": {
        "minTurn": 146,
        "atWar": true
      },
      "text": "边军长期戍守，军饷已经欠了几个月。营中怨言不断，将领们怕生变故，紧急上报都城。",
      "choices": [
        {
          "label": "犒赏三军",
          "effects": {
            "gold": -35,
            "stability": 2,
            "prestige": 3
          },
          "result": "酒肉进营，士卒欢呼。边将趁势整顿军纪，军心稍定。"
        },
        {
          "label": "严查克扣",
          "stat": "intrigue",
          "dc": 9,
          "success": {
            "text": "军资舞弊的案子被彻底查清，贪腐官员伏法，欠饷补发。军中欢声雷动。",
            "effects": {
              "gold": 12,
              "stability": 3,
              "prestige": 2
            }
          },
          "failure": {
            "text": "案件牵连太广，将校个人人自危，营中流言反而更多了。",
            "effects": {
              "stability": -5,
              "prestige": -3
            }
          }
        },
        {
          "label": "亲巡军营",
          "stat": "martial",
          "dc": 8,
          "success": {
            "text": "你亲自到营中，脱下外衣和士卒一起吃饭。三军感动落泪，愿为你死战。",
            "effects": {
              "prestige": 5,
              "stability": 2
            }
          },
          "failure": {
            "text": "你巡营的时候，有士卒当众鼓噪。护卫急忙护你回宫，军心更加浮动。",
            "effects": {
              "prestige": -3,
              "stability": -4
            }
          }
        }
      ]
    },
    {
      "id": "late_border_raid",
      "title": "边患大起",
      "when": {
        "minTurn": 147
      },
      "text": "北境急报：北境骑兵数万越过边塞，烧哨卡、抢人畜。边将请求增兵，政界主战主和争得不可开交。",
      "choices": [
        {
          "label": "发兵逐北",
          "stat": "martial",
          "dc": 9,
          "success": {
            "text": "大军出塞，连战连捷，北境骑兵远遁。边地民众焚香相迎。",
            "effects": {
              "prestige": 8,
              "stability": 3,
              "manpower": -8
            }
          },
          "failure": {
            "text": "轻敌深入，被北境骑兵诱入包围。粮道被断，边军损兵折将退回。",
            "effects": {
              "prestige": -5,
              "stability": -4,
              "gold": -20
            }
          }
        },
        {
          "label": "固守边塞",
          "effects": {
            "gold": -10,
            "manpower": -3,
            "stability": 2
          },
          "result": "边军收拢入堡，挖深沟、筑高墙。北境骑兵抢不到东西，只好退走。"
        },
        {
          "label": "遣使议和",
          "effects": {
            "gold": -25,
            "prestige": -2,
            "stability": 3
          },
          "result": "使者带着金银绸缎出塞，胡酋答应讲和退兵。边境暂时安静，主战的人愤愤不平。"
        }
      ]
    },
    {
      "id": "late_heresy",
      "title": "妖言惑众",
      "when": {
        "minTurn": 148
      },
      "text": "有术士鼓吹“天变将至”，聚了几千信徒，街巷争相传他的话。有关部门请求查禁，学者里竟然也有人替他说话。",
      "choices": [
        {
          "label": "查禁其书",
          "effects": {
            "stability": 4,
            "culture": -6,
            "sci": -5
          },
          "result": "官军查封经卷，术士逃走。街巷安静下来，学者却私下藏起了抄本。"
        },
        {
          "label": "广开言路",
          "effects": {
            "culture": 8,
            "sci": 8,
            "stability": -3
          },
          "result": "你下令不治言者之罪。一时学派并起，议论纷纷，各界秩序反而显得松散。"
        },
        {
          "label": "亲试其术",
          "stat": "intrigue",
          "dc": 8,
          "success": {
            "text": "你召术士进宫，当面试他的法术，戳穿了他的骗局。学者称快，流言自息。",
            "effects": {
              "prestige": 4,
              "culture": 6,
              "stability": 2
            }
          },
          "failure": {
            "text": "术士巧言诡辩，反借被你召见大造声势。城中信他的人更多了。",
            "effects": {
              "prestige": -3,
              "stability": -5
            }
          }
        }
      ]
    },
    {
      "id": "late_corruption",
      "title": "贪墨大案",
      "when": {
        "minTurn": 149
      },
      "text": "监察官弹劾一名高官贪污军资，牵连十多名行政官。案卷堆得像山，各界侧目，有人请求严办，有人请求安定。",
      "choices": [
        {
          "label": "彻查到底",
          "stat": "intrigue",
          "dc": 9,
          "success": {
            "text": "案卷全部查清，赃款入库，涉案者一一论罪。各界震动，官员肃然。",
            "effects": {
              "gold": 30,
              "prestige": 5,
              "stability": 4,
              "courtOpinion": -2
            }
          },
          "failure": {
            "text": "查得越深，牵连越广。官员人人自危，政务反倒停了下来。",
            "effects": {
              "stability": -4,
              "courtOpinion": -5
            }
          }
        },
        {
          "label": "只诛首恶",
          "effects": {
            "stability": 3,
            "prestige": 2,
            "courtOpinion": -1
          },
          "result": "高官处死，其余的人降职。各界称快，也有人暗暗松了一口气。"
        },
        {
          "label": "留中不发",
          "effects": {
            "gold": 10,
            "stability": -4,
            "courtOpinion": 2
          },
          "result": "公文被压了下来，风头渐渐过去。被弹劾的人感激涕零，监察官却称病闭门不出。"
        }
      ]
    },
    {
      "id": "late_old_guard",
      "title": "元老持旧",
      "when": {
        "minTurn": 150
      },
      "text": "开国元老还在位的有几个人，守着旧制，屡次阻挠新法。今年又有老官员在宫廷上力争，说“旧有法度不可变”。",
      "choices": [
        {
          "label": "尊以虚位",
          "effects": {
            "prestige": 2,
            "stability": 3,
            "courtOpinion": 2
          },
          "result": "你加了俸禄，尊他为“国老”，不让他参与机务。老官员体面还在，新法得以推行。"
        },
        {
          "label": "新旧并听",
          "stat": "stewardship",
          "dc": 9,
          "success": {
            "text": "你命老官员和新人一起议事，择善而从。宫廷一时和衷共济。",
            "effects": {
              "sci": 10,
              "stability": 3,
              "prestige": 2
            }
          },
          "failure": {
            "text": "新旧两派争辩了一整天，政令早上发出晚上就改，官员无所适从。",
            "effects": {
              "stability": -4,
              "courtOpinion": -3
            }
          }
        },
        {
          "label": "明正典刑",
          "effects": {
            "stability": 2,
            "prestige": 3,
            "courtOpinion": -5,
            "manpower": -2
          },
          "result": "老官员下狱，新法再没人掣肘。政界老成持重的人却从此不敢开口。"
        }
      ]
    },
    {
      "id": "trait_brave",
      "title": "勇武之君",
      "when": {
        "rulerTrait": "brave",
        "minTurn": 3
      },
      "text": "你素来以勇武闻名。近日校场新铸了兵器，将领们请你亲临阅视，给三军做个表率。",
      "choices": [
        {
          "label": "亲临校场",
          "stat": "martial",
          "dc": 8,
          "success": {
            "text": "你弯弓射柳，三箭全中。三军欢呼，士气大振。",
            "effects": {
              "prestige": 4,
              "stability": 2,
              "manpower": 4
            }
          },
          "failure": {
            "text": "你试弓时弓弦崩断伤了手指，将领们急忙遮掩。校场上的笑声压都压不住。",
            "effects": {
              "prestige": -2,
              "stability": -2
            }
          }
        },
        {
          "label": "命将练兵",
          "effects": {
            "gold": -10,
            "manpower": 5,
            "prestige": 1
          },
          "result": "将领们得令，日夜操演。校场上的杀声，你在宫里都能听见。"
        }
      ]
    },
    {
      "id": "trait_benevolent",
      "title": "仁厚之君",
      "when": {
        "rulerTrait": "benevolent",
        "minTurn": 3
      },
      "text": "各地上报今年收成不好。你一向以仁厚出名，官员都在看你打算怎么办。",
      "choices": [
        {
          "label": "减免今年税收",
          "effects": {
            "gold": -20,
            "stability": 5,
            "prestige": 2
          },
          "result": "布告一下，乡里奔走相告。国库少了一笔进项，民众多了几分从容。"
        },
        {
          "label": "开仓赈贫",
          "effects": {
            "gold": -15,
            "stability": 4,
            "culture": 3
          },
          "result": "粥棚设在四门，老弱都吃上了饭。学者写歌记述，名声传到列国。"
        }
      ]
    },
    {
      "id": "trait_scholar",
      "title": "博学之君",
      "when": {
        "rulerTrait": "scholar",
        "minTurn": 3
      },
      "text": "你平日博览群书。近日得到一部失传的古籍，士林都想一睹为快，学府博士请你示下。",
      "choices": [
        {
          "label": "开筵讲学",
          "effects": {
            "gold": -10,
            "culture": 8,
            "sci": 15
          },
          "result": "你讲了一整天经典，听的人忘了疲倦。学生把书卷抄了一遍又一遍。"
        },
        {
          "label": "下令搜求遗书",
          "effects": {
            "gold": -15,
            "sci": 20,
            "culture": 5
          },
          "result": "各地遍访藏书人家，残缺的书卷陆续送进了都城。"
        }
      ]
    },
    {
      "id": "trait_strategist",
      "title": "知兵之君",
      "when": {
        "rulerTrait": "strategist",
        "minTurn": 3
      },
      "text": "你素来熟悉兵事。边将新呈上阵图请你裁决；政界也有文官担心你过于崇尚武力。",
      "choices": [
        {
          "label": "校阅三军",
          "stat": "martial",
          "dc": 8,
          "success": {
            "text": "你登台指挥，阵势变化像手臂指挥手指一样自如。边将叹服，士卒用命。",
            "effects": {
              "prestige": 4,
              "manpower": 5
            }
          },
          "failure": {
            "text": "校阅时令旗错乱，两营撞在一起，军阵一时大乱。你脸色铁青。",
            "effects": {
              "prestige": -3,
              "gold": -10
            }
          }
        },
        {
          "label": "修订军事典籍",
          "effects": {
            "sci": 15,
            "prestige": 2
          },
          "result": "你取历代战例删繁就简，编成新书。边将得到后，如获至宝。"
        }
      ]
    },
    {
      "id": "trait_orator",
      "title": "辩才之君",
      "when": {
        "rulerTrait": "orator",
        "minTurn": 3
      },
      "text": "你口才敏捷，列国使节中不少人慕名而来。近日几国使者同时来访，宫廷上好不热闹。",
      "choices": [
        {
          "label": "遣使列国",
          "effects": {
            "gold": -10,
            "relationsAll": 6,
            "prestige": 2
          },
          "result": "使者分赴各国，带着你亲笔写的信。各国君主读罢，各有思量。"
        },
        {
          "label": "设坛盟会",
          "stat": "charisma",
          "dc": 8,
          "success": {
            "text": "你登坛陈辞，各国使者为之动容，争相缔约。",
            "effects": {
              "relationsAll": 8,
              "prestige": 4
            }
          },
          "failure": {
            "text": "你的话虽然说得漂亮，诸国使者却各怀心思。盟约没成，人就纷纷告辞了。",
            "effects": {
              "prestige": -2,
              "relationsAll": -3
            }
          }
        }
      ]
    },
    {
      "id": "trait_pious",
      "title": "虔诚之君",
      "when": {
        "rulerTrait": "pious",
        "minTurn": 3
      },
      "text": "你敬奉传统，按时举行祭典从不松懈。今年神殿要举行大典，仪典官请你定仪式。",
      "choices": [
        {
          "label": "神殿大典",
          "effects": {
            "gold": -15,
            "stability": 4,
            "culture": 6
          },
          "result": "钟鼓齐鸣，香烟缭绕。民众观礼，都感念你的敬慎。"
        },
        {
          "label": "斋戒祈年",
          "stat": "charisma",
          "dc": 8,
          "success": {
            "text": "你斋戒三天，祷于神殿。这一年风调雨顺，民众都说你至诚。",
            "effects": {
              "stability": 5,
              "culture": 5
            }
          },
          "failure": {
            "text": "斋戒中你偶感风寒。仪典官惶恐，民间也有了闲话。",
            "effects": {
              "stability": -3
            }
          }
        }
      ]
    },
    {
      "id": "trait_cruel",
      "title": "暴虐之君",
      "when": {
        "rulerTrait": "cruel",
        "minTurn": 3
      },
      "text": "你一向以严刑峻法闻名。近来狱中囚犯过多，司法官请你裁决，官员却颇有微词。",
      "choices": [
        {
          "label": "严刑立威",
          "effects": {
            "stability": 2,
            "prestige": 2,
            "culture": -3
          },
          "result": "政令一下，路上挤满了刑徒。市井一时噤声，士林却私下议论。"
        },
        {
          "label": "宽刑安民",
          "effects": {
            "stability": 3,
            "culture": 2,
            "prestige": -1
          },
          "result": "你忽然下了一道宽免令，释放轻罪囚徒。民众感念这意外的仁德，政府里的严苛官员却面面相觑。"
        }
      ]
    },
    {
      "id": "trait_greedy",
      "title": "贪婪之君",
      "when": {
        "rulerTrait": "greedy",
        "minTurn": 3
      },
      "text": "你一向喜欢聚敛，国库一天天充实，民间却怨言不少。近日掌计的官员报告，商税又增了不少。",
      "choices": [
        {
          "label": "加征商税",
          "effects": {
            "gold": 22,
            "stability": -3
          },
          "result": "关卡市税又加一成。国库添了新帛，市井里却多了几声咒骂。"
        },
        {
          "label": "停贡省费",
          "effects": {
            "gold": -10,
            "stability": 3,
            "courtOpinion": 2
          },
          "result": "你忽然免了定期贡品。官员和民众都愣了一下，随即交口称颂。"
        }
      ]
    }
  ];

  // 0.5.1 后期危机事件、0.5.3 词条事件树：已并入上面的 EVENTS，统一维护
  var LATE_EVENTS = [];
  var TRAIT_EVENTS = [
    { id: 'trait_calm', title: '沉稳之君', when: { rulerTrait: 'calm', minTurn: 3 },
      text: '你遇事沉稳。连日暴雨，河堤告急，官员们各执一词，都看着你。',
      choices: [
        { label: '亲赴河堤督工', effects: { gold: -10, prestige: 3, stability: 3 }, result: '你在堤上站了一整天，水势终于退去。' },
        { label: '令行政官照旧例赈济', effects: { gold: -6, stability: 2 }, result: '行政官按旧例开仓放粮，民众渐渐安定。' }
      ] },
    { id: 'trait_quick', title: '机敏之君', when: { rulerTrait: 'quick', minTurn: 3 },
      text: '你素来机敏。宫中夜宴，忽报边关有急报送到。',
      choices: [
        { label: '连夜召官员密议', effects: { sci: 6, stability: 2 }, result: '一夜灯火未熄，天亮时应对之策已定。' },
        { label: '先派人探明虚实', effects: { gold: -6, prestige: 2 }, result: '探马回报只是虚惊一场，但你的警觉让官员佩服。' }
      ] },
    { id: 'trait_diligent', title: '勤勉之君', when: { rulerTrait: 'diligent', minTurn: 3 },
      text: '你每日亲自批阅公文，案上文书堆得比人还高。亲信劝你保重身体。',
      choices: [
        { label: '仍亲理政务', effects: { gold: 10, stability: -2 }, result: '你把最后一卷文书看完时，宫里已响了晨钟。' },
        { label: '委官员分理', effects: { courtOpinion: 3, gold: 4 }, result: '你把几件事分给要员，自己倒也松了口气。' }
      ] },
    { id: 'trait_just', title: '公正之君', when: { rulerTrait: 'just', minTurn: 3 },
      text: '两省争水，行政官各执一词，都进京来告状。',
      choices: [
        { label: '依律断案', effects: { stability: 4, prestige: 2 }, result: '你依律而断，输的那位也心服口服。' },
        { label: '令二省合修引水渠', effects: { gold: -10, stability: 2, culture: 2 }, result: '两省行政官握手言和，引水渠第二年就通了。' }
      ] },
    { id: 'trait_craven', title: '怯懦之君', when: { rulerTrait: 'craven', minTurn: 3 },
      text: '边将提请主动出击，政界却有人说你素来胆小，不敢用兵。',
      choices: [
        { label: '许其出兵', effects: { gold: -8, prestige: 2, stability: 1 }, result: '你点了头。消息传出去，边军倒真打了几场小胜。' },
        { label: '下令坚守勿出', effects: { prestige: -2, stability: 2 }, result: '边关闭门不出，倒也安稳。只是“怯战”的名声传开了。' }
      ] },
    { id: 'trait_sickly', title: '体弱之君', when: { rulerTrait: 'sickly', minTurn: 3 },
      text: '你一向体弱。入冬后又染了风寒，太医院请脉。',
      choices: [
        { label: '静养数日', effects: { gold: -6, prestige: -1 }, result: '你歇了几天，精神好了些，只是政务积了一摞。' },
        { label: '强撑理政', effects: { gold: 4, stability: 1, prestige: 1 }, result: '你撑着病体出席议事，官员们都劝你回宫歇息。' }
      ] },
    { id: 'trait_wrathful', title: '暴烈之君', when: { rulerTrait: 'wrathful', minTurn: 3 },
      text: '议事时有人当面顶撞了你。你脾气暴烈，满殿寂然。',
      choices: [
        { label: '当廷喝斥', effects: { prestige: 2, stability: -2, courtOpinion: -2 }, result: '那人被拖了出去。官员从此不敢多言。' },
        { label: '压下怒火', effects: { stability: 2, culture: 2 }, result: '你深吸一口气，摆了摆手。众人暗暗称奇。' }
      ] },
    { id: 'trait_suspicious', title: '多疑之君', when: { rulerTrait: 'suspicious', minTurn: 3 },
      text: '你总觉得政界有人结党，深宫夜里也睡不安稳。',
      choices: [
        { label: '密令查探', effects: { gold: -6, sci: 4, stability: -1 }, result: '密探报上来一堆人名，真真假假，你越看越疑。' },
        { label: '不予追究', effects: { courtOpinion: 3, stability: 2 }, result: '你按下疑心，政界气氛松动了些。' }
      ] },
    { id: 'trait_zhongnong', title: '重农之君', when: { rulerTrait: 'zhongnong', minTurn: 3 },
      text: '今年春旱，农时将近。你一向重农，亲自过问田事。',
      choices: [
        { label: '开凿引水渠', effects: { gold: -12, stability: 3, manpower: 4 }, result: '渠成之后，两岸旱田都浇上了水。' },
        { label: '亲耕籍田以示劝农', effects: { prestige: 2, stability: 2 }, result: '你扶着犁走了几垄，民众在田边看得真切。' }
      ] },
    { id: 'trait_fumin', title: '抚民之君', when: { rulerTrait: 'fumin', minTurn: 3 },
      text: '各地上报流民返乡，可田舍已经荒了。你素来体恤民众。',
      choices: [
        { label: '免赋一年', effects: { gold: -15, stability: 5 }, result: '布告贴到村口，回乡的人渐渐多了。' },
        { label: '设厂安置，给牛给种', effects: { gold: -10, manpower: 5, prestige: 1 }, result: '流民有了地有了牛，荒田又冒出了炊烟。' }
      ] },
    { id: 'trait_lishi', title: '励士之君', when: { rulerTrait: 'lishi', minTurn: 3 },
      text: '军中近来有些懈怠。你一向主张厚赏勇士。',
      choices: [
        { label: '厚赏有功将士', effects: { gold: -10, manpower: 5, prestige: 1 }, result: '赏格一出，营里人人议论着要挣份赏钱。' },
        { label: '校场大阅', effects: { stability: 2, prestige: 2 }, result: '旌旗蔽日，喊声震天。三军精神为之一振。' }
      ] },
    { id: 'trait_qiaojiang', title: '巧匠之君', when: { rulerTrait: 'qiaojiang', minTurn: 3 },
      text: '工坊的匠人呈上新制的器械图纸，请你过目。',
      choices: [
        { label: '拨款督造', effects: { gold: -10, sci: 8 }, result: '新器械造了出来，各城纷纷仿制。' },
        { label: '令其推广各城', effects: { gold: -6, sci: 4, culture: 2 }, result: '匠人被派往各城，新法渐渐传开。' }
      ] },
    { id: 'trait_mingcha', title: '明察之君', when: { rulerTrait: 'mingcha', minTurn: 3 },
      text: '你明察秋毫。有监察官弹劾要员贪墨，证据却参差不齐。',
      choices: [
        { label: '严查到底', effects: { gold: 8, stability: 2 }, result: '赃银追了回来，上下为之肃然。' },
        { label: '暂不声张，暗中查访', effects: { gold: 4, sci: 4 }, result: '你按下弹章，暗里派了人。政界无人知晓。' }
      ] },
    { id: 'trait_shenxing', title: '慎刑之君', when: { rulerTrait: 'shenxing', minTurn: 3 },
      text: '司法部呈上几起疑案，请示定夺。你向来慎用刑罚。',
      choices: [
        { label: '亲自复核', effects: { prestige: 2, stability: 3 }, result: '你逐卷看过，平反了两桩冤案。' },
        { label: '令重审', effects: { gold: -6, stability: 2, culture: 2 }, result: '案子发回重审，司法部不敢怠慢。' }
      ] },
    { id: 'trait_jianglue', title: '将略之君', when: { rulerTrait: 'jianglue', minTurn: 3 },
      text: '边关战事胶着。你展开舆图，为将领们指点方略。',
      choices: [
        { label: '亲授方略', effects: { prestige: 4, manpower: 3 }, result: '将领们依计而行，边报很快传来捷音。' },
        { label: '令将领们便宜行事', effects: { gold: -6, prestige: 1, stability: 2 }, result: '边将得了自主，反倒打出了几分气象。' }
      ] },
    { id: 'trait_tongshang', title: '通商之君', when: { rulerTrait: 'tongshang', minTurn: 3 },
      text: '商队从远方回来，带来了列国的货物和消息。',
      choices: [
        { label: '开设新市', effects: { gold: 8, culture: 3 }, result: '新市开张那日，街上的吆喝声一直到半夜。' },
        { label: '设关征税', effects: { gold: 10, stability: -1 }, result: '关税一加，国库鼓了，商旅却嘀咕起来。' }
      ] },
    { id: 'trait_renhe', title: '人和之君', when: { rulerTrait: 'renhe', minTurn: 3 },
      text: '地方名流争田，两边都向你请愿。各界都说你待人和气。',
      choices: [
        { label: '亲自调解', effects: { stability: 3, prestige: 2 }, result: '两家各让一步，田地的事终于了结。' },
        { label: '令地方官查办', effects: { gold: -4, courtOpinion: 2, stability: 1 }, result: '地方官不敢偏私，照实勘了界。' }
      ] },
    { id: 'trait_minxue', title: '敏学之君', when: { rulerTrait: 'minxue', minTurn: 3 },
      text: '你敏而好学。新得一部古书，学者们争相求阅。',
      choices: [
        { label: '命学官校订刊行', effects: { sci: 10, culture: 3 }, result: '古书订正后颁行各处，士林称便。' },
        { label: '亲自主讲', effects: { prestige: 3, culture: 5, sci: 6 }, result: '你讲了一整天，听的人忘了疲倦。' }
      ] },
    { id: 'trait_junshen', title: '军神之君', when: { rulerTrait: 'junshen', minTurn: 3 },
      text: '三军将士都传说你的威名。边将请你亲临校场。',
      choices: [
        { label: '亲临校场', effects: { prestige: 5, manpower: 5 }, result: '你一到，营中欢声雷动，报名投军的人排起了队。' },
        { label: '大阅三军', effects: { gold: -12, prestige: 4, stability: 2 }, result: '甲胄鲜明，鼓角震天。列国使节回去都说：不可轻犯。' }
      ] },
    { id: 'trait_tiangong', title: '天工之君', when: { rulerTrait: 'tiangong', minTurn: 3 },
      text: '工程部呈报，新式攻城器械试制成功，请你定夺。',
      choices: [
        { label: '批银量产', effects: { gold: -15, sci: 6, prestige: 3 }, result: '器械发到军中，攻城的日子近了。' },
        { label: '命匠人再改', effects: { sci: 8, culture: 2 }, result: '匠人又改了三稿，图纸几乎臻于完善。' }
      ] },
    { id: 'trait_wangzuo', title: '辅政之君', when: { rulerTrait: 'wangzuo', minTurn: 3 },
      text: '政界人才济济，你善于任用贤才，四方名士纷纷来投。',
      choices: [
        { label: '重赏贤才', effects: { gold: -8, courtOpinion: 5, prestige: 2 }, result: '受赏的人誓言效死，宫廷上一时人才济济。' },
        { label: '设馆招贤', effects: { gold: -10, sci: 5, culture: 3 }, result: '馆中谈经论政之声不绝于耳。' }
      ] },
    { id: 'trait_tianming', title: '众望所归', when: { rulerTrait: 'tianming', minTurn: 3 },
      text: '四方来使，都说你有祥瑞之相。仪典官请你定仪典。',
      choices: [
        { label: '举行祭典', effects: { prestige: 8, stability: 3, culture: 2 }, result: '烟云缭绕，钟鼓齐鸣。观礼的人都说这是吉兆。' },
        { label: '赦免天下', effects: { gold: -10, stability: 5, prestige: 3 }, result: '赦免令下，狱门大开，民众称颂。' }
      ] },
    { id: 'trait_lanzheng', title: '懒政之君', when: { rulerTrait: 'lanzheng', minTurn: 3 },
      text: '你近来倦于政务，公文在案上堆了厚厚一摞。',
      choices: [
        { label: '勉强理政', effects: { gold: 4, stability: -1 }, result: '你打着哈欠批了几份，剩下的又推给了明日。' },
        { label: '仍赏花听曲', effects: { gold: -4, culture: 2, stability: -2 }, result: '琴声悠扬，只是宫外的骂声也传了进来。' }
      ] },
    { id: 'trait_huihuo', title: '挥霍之君', when: { rulerTrait: 'huihuo', minTurn: 3 },
      text: '你出手阔绰，宫中用度日增，主管钱粮的官员面露难色。',
      choices: [
        { label: '裁减用度', effects: { gold: 8, stability: 1 }, result: '你砍了几场宴饮，内库总算回了口气。' },
        { label: '照旧赏赐', effects: { gold: -8, courtOpinion: 3, prestige: 2 }, result: '金帛如水般赏了出去，宫中人人都念你的好。' }
      ] },
    { id: 'trait_jiaobing', title: '骄兵之君', when: { rulerTrait: 'jiaobing', minTurn: 3 },
      text: '将领们因你素来骄傲，渐渐生了惰气，操练也松懈了。',
      choices: [
        { label: '整肃军纪', effects: { gold: -6, stability: 2, prestige: 1 }, result: '你斩了几个违令的，营中操练声又响了起来。' },
        { label: '大赏三军', effects: { gold: -10, prestige: 3 }, result: '赏是赏了，只是老兵私下说：这样下去可不成。' }
      ] },
    { id: 'trait_qiongbing', title: '穷兵之君', when: { rulerTrait: 'qiongbing', minTurn: 3 },
      text: '你一心扩军，兵额日增，国库渐渐吃紧。',
      choices: [
        { label: '削减军费', effects: { gold: 6, stability: -1 }, result: '营中裁了一批老弱，军心有些不稳。' },
        { label: '加征军饷', effects: { gold: 8, stability: -3 }, result: '军费是凑足了，民间的怨声也起来了。' }
      ] },
    { id: 'trait_jiaoshe', title: '骄奢之君', when: { rulerTrait: 'jiaoshe', minTurn: 3 },
      text: '你生活奢华，宫室车马都极尽精巧，所费甚巨。',
      choices: [
        { label: '下令节俭', effects: { gold: 6, stability: 2 }, result: '你把几处华而不实的工程停了，各界称快。' },
        { label: '依旧奢华', effects: { gold: -10, prestige: 1 }, result: '新宫落成那日，民众在远处指指点点。' }
      ] },
    { id: 'trait_wudao', title: '无道之君', when: { rulerTrait: 'wudao', minTurn: 3 },
      text: '你为政无道，横征暴敛，各地告急，民怨四起。',
      choices: [
        { label: '改弦更张', effects: { gold: -8, stability: 4 }, result: '你下令罢了几项苛政，人心稍定。' },
        { label: '一意孤行', effects: { gold: 8, stability: -4 }, result: '政令照旧，只是各地报上来的“民变”越来越多。' }
      ] }
  ];

  // 0.8.1 词条升级：开局特质 20 条 + 时代评定君主特质 22 条 专属事件
  TRAIT_EVENTS = TRAIT_EVENTS.concat([
    // ---- 开局特质（when.openingTrait）----
    { id: 'ot_w_brave', title: '勇武之风', when: { openingTrait: 'w_brave', minTurn: 3 },
      text: '国中男儿多好武，边军士气高昂，军官们纷纷请战。',
      choices: [
        { label: '校阅边军', effects: { prestige: 3, manpower: 3 }, result: '校场上吼声震天，报名投军的青年排了长队。' },
        { label: '令其守边勿出', effects: { gold: -4, stability: 2 }, result: '边墙加固了，将士们虽有些不甘，倒也没出乱子。' }
      ] },
    { id: 'ot_w_thrifty', title: '节俭之君', when: { openingTrait: 'w_thrifty', minTurn: 3 },
      text: '你带头省俭，宫室朴素，财政宽裕，库房管理员都松了一口气。',
      choices: [
        { label: '大宴官员们', effects: { gold: -8, courtOpinion: 3, prestige: 1 }, result: '官员们吃得尽兴，都说领袖终于肯花钱了。' },
        { label: '设仓储粮', effects: { gold: -6, stability: 2 }, result: '公共粮仓堆得满满当当，荒年也不怕了。' }
      ] },
    { id: 'ot_w_diligent', title: '勤勉之风', when: { openingTrait: 'w_diligent', minTurn: 3 },
      text: '你日日早起视事，百僚不敢懈怠，连宫里打更的人都跟着早起。',
      choices: [
        { label: '勉励官员', effects: { gold: 5, stability: 2 }, result: '各政务厅办事快了不少。' },
        { label: '巡视各地', effects: { gold: -6, prestige: 2, stability: 3 }, result: '你一路看到乡里，民众们跪在道边迎候。' }
      ] },
    { id: 'ot_w_craven', title: '怯懦之名', when: { openingTrait: 'w_craven', minTurn: 3 },
      text: '军中传言你胆怯，有边将暗自发笑。',
      choices: [
        { label: '亲临校场壮胆', effects: { gold: -5, prestige: 2 }, result: '你在校场站了一个时辰，将士私下说：领袖还是有胆的。' },
        { label: '重赏勇士以掩', effects: { gold: -8, prestige: 1 }, result: '赏金发下去，笑声小了些。' }
      ] },
    { id: 'ot_w_sickly', title: '体弱多病', when: { openingTrait: 'w_sickly', minTurn: 3 },
      text: '你自小多病，连年服药，医务署的人天天在宫里进进出出。',
      choices: [
        { label: '静养数日', effects: { gold: -4, stability: 1 }, result: '你歇了几天，脸色好了些。' },
        { label: '强自主持政务', effects: { stability: 2, prestige: 1 }, result: '你扶着案几听政，官员们劝你保重。' }
      ] },
    { id: 'ot_w_greedy', title: '贪婪之性', when: { openingTrait: 'w_greedy', minTurn: 3 },
      text: '你爱财如命，国中税负渐重，民众私下怨声不断。',
      choices: [
        { label: '加征商税', effects: { gold: 10, stability: -2 }, result: '国库是鼓了，市井里的骂声也多了。' },
        { label: '收敛克己', effects: { gold: -4, stability: 2 }, result: '你下令罢了两项杂税，坊间竟有人焚香相谢。' }
      ] },
    { id: 'ot_b_scholar', title: '博学之名', when: { openingTrait: 'b_scholar', minTurn: 3 },
      text: '你自幼饱读诗书，四方学者闻名而来，都想见你一面。',
      choices: [
        { label: '开馆讲学', effects: { gold: -8, sci: 6, culture: 3 }, result: '馆里坐满了人，窗外还站着旁听的读书人。' },
        { label: '亲录典籍', effects: { sci: 4, culture: 2 }, result: '你抄录的古籍被士林争相传看。' }
      ] },
    { id: 'ot_b_orator', title: '善辩之才', when: { openingTrait: 'b_orator', minTurn: 3 },
      text: '你口才极好，列国使节都爱与你说话。',
      choices: [
        { label: '设宴款待使节', effects: { gold: -8, relationsAll: 6, prestige: 1 }, result: '宴上笑语不断，使节们回去都说你好。' },
        { label: '遣使交好', effects: { gold: -4, relationsAll: 4 }, result: '使者带着你的亲笔信分赴列国。' }
      ] },
    { id: 'ot_b_just', title: '公正之性', when: { openingTrait: 'b_just', minTurn: 3 },
      text: '你执法公正，民众有冤都愿来京里说。',
      choices: [
        { label: '亲自审案', effects: { stability: 3, prestige: 2 }, result: '你当堂判了几桩案子，看审的民众拍手称快。' },
        { label: '赦免轻罪', effects: { stability: 2, culture: 2 }, result: '牢里放出了不少人，天气也仿佛晴了几分。' }
      ] },
    { id: 'ot_b_suspicious', title: '多疑之性', when: { openingTrait: 'b_suspicious', minTurn: 3 },
      text: '你多疑，政界人人自危，说话都先看你眼色。',
      choices: [
        { label: '密察官员们', effects: { sci: 3, stability: -2 }, result: '密探呈上一份名单，你看得眉头紧锁。' },
        { label: '示以宽大', effects: { courtOpinion: 3, stability: 2 }, result: '你当众骂了密探几句，官员们的脸色都缓了下来。' }
      ] },
    { id: 'ot_b_lazy', title: '怠惰之君', when: { openingTrait: 'b_lazy', minTurn: 3 },
      text: '你疏于政务，公文在案上堆了厚厚一层。',
      choices: [
        { label: '强打精神理政', effects: { gold: 3, stability: -1 }, result: '你花了三天才批完一半，叹气说：真累。' },
        { label: '委政于相', effects: { gold: -3, courtOpinion: 2, stability: 1 }, result: '首相接过公文，眼里闪过一丝喜色。' }
      ] },
    { id: 'ot_p_strategist', title: '知兵之名', when: { openingTrait: 'p_strategist', minTurn: 3 },
      text: '你熟读军事典籍，边将每有疑难都来请教，营中都说领袖懂行。',
      choices: [
        { label: '亲授阵图', effects: { prestige: 3, manpower: 3 }, result: '你在沙盘上推演半日，将领们听得入神。' },
        { label: '大阅三军', effects: { prestige: 2, stability: 1 }, result: '军阵整齐，鼓角齐鸣，你策马检阅了一周。' }
      ] },
    { id: 'ot_p_administrator', title: '理财之才', when: { openingTrait: 'p_administrator', minTurn: 3 },
      text: '你善于理财，国库日渐充盈，财政部的官员都说账好算。',
      choices: [
        { label: '整顿税收', effects: { gold: 10, stability: -1 }, result: '新账册一上，漏税的豪户坐不住了。' },
        { label: '设平准仓', effects: { gold: 5, stability: 2 }, result: '粮价涨落有人管了，市面安稳不少。' }
      ] },
    { id: 'ot_p_pious', title: '虔诚之君', when: { openingTrait: 'p_pious', minTurn: 3 },
      text: '你按时举行祭典，国人称善，仪典官也觉得脸上有光。',
      choices: [
        { label: '神殿大典', effects: { gold: -8, stability: 3, culture: 3 }, result: '钟鼓齐鸣，香烟缭绕，观礼的民众都说心静了。' },
        { label: '斋戒祈年', effects: { stability: 2, culture: 3 }, result: '你斋戒三日，祷于神殿，这一年风调雨顺。' }
      ] },
    { id: 'ot_p_cruel', title: '暴虐之名', when: { openingTrait: 'p_cruel', minTurn: 3 },
      text: '你以严刑立威，路人多有怨色，狱中挤满了人。',
      choices: [
        { label: '峻法严刑', effects: { gold: 4, stability: 1, culture: -2 }, result: '市井一时噤声，士林却在私下议论。' },
        { label: '稍弛刑罚', effects: { stability: 2, culture: 1 }, result: '几个轻罪囚徒被放了出来，坊间说领袖变了。' }
      ] },
    { id: 'ot_p_paranoid', title: '猜忌之性', when: { openingTrait: 'p_paranoid', minTurn: 3 },
      text: '你猜忌王族官员，政界人人自危，议事时都不敢先开口。',
      choices: [
        { label: '大兴监狱', effects: { sci: 2, stability: -3 }, result: '监狱连开了几日，宫廷上人影稀疏。' },
        { label: '示以宽仁', effects: { courtOpinion: 3, stability: 2 }, result: '你说了几句安抚的话，殿上的气氛松了些。' }
      ] },
    { id: 'ot_g_unifier', title: '祥瑞之相', when: { openingTrait: 'g_unifier', minTurn: 3 },
      text: '国人称颂你有祥瑞之相，四方来使的人越来越多。',
      choices: [
        { label: '举行祭典', effects: { prestige: 5, stability: 2, culture: 2 }, result: '大典之上气象庄严，民众鞠躬。' },
        { label: '赦免天下', effects: { gold: -6, stability: 3 }, result: '赦免令下，举国欢腾。' }
      ] },
    { id: 'ot_g_sage', title: '贤明之资', when: { openingTrait: 'g_sage', minTurn: 3 },
      text: '你天生聪慧过人，学者们与你论道之后都叹服不已。',
      choices: [
        { label: '设立学院', effects: { gold: -8, sci: 6, culture: 3 }, result: '学院里书声琅琅，四方游学之士云集。' },
        { label: '亲著文章', effects: { culture: 3, prestige: 2 }, result: '你的文章传到列国，连敌国学者也偷偷传抄。' }
      ] },
    { id: 'ot_g_conqueror', title: '征服之才', when: { openingTrait: 'g_conqueror', minTurn: 3 },
      text: '你才干出众，将士皆愿效死，军中都说跟着领袖能打胜仗。',
      choices: [
        { label: '阅兵誓师', effects: { prestige: 4, manpower: 3 }, result: '誓师台上旌旗如林，呼声震天。' },
        { label: '抚恤老兵', effects: { gold: -8, stability: 2, manpower: 2 }, result: '老兵们捧着抚恤，都道领袖没有忘了他们。' }
      ] },
    { id: 'ot_g_tyrant', title: '暴虐之相', when: { openingTrait: 'g_tyrant', minTurn: 3 },
      text: '你以武力压服众人，各界侧目，连官员都低着头走路。',
      choices: [
        { label: '以威镇众', effects: { prestige: 2, gold: 2, stability: -2 }, result: '无人敢吱声，只是人心愈发远了。' },
        { label: '缓刑安民', effects: { stability: 3, culture: 2 }, result: '你下了一道宽免令，民众有些意外，更多的是感念。' }
      ] },
    // ---- 时代评定君主特质（when.rulerTrait = mt_*）----
    { id: 'et_mt_legislator', title: '立法者', when: { rulerTrait: 'mt_legislator', minTurn: 3 },
      text: '你主持修订律令，法条齐备，司法官请你颁行天下。',
      choices: [
        { label: '颁行新法', effects: { stability: 3, gold: 6 }, result: '新法一颁，官员和民众都有法可依。' },
        { label: '与官员们议法', effects: { sci: 4, courtOpinion: 2 }, result: '会议持续了半月，法条改了又改，终于定稿。' }
      ] },
    { id: 'et_mt_conqueror', title: '征服者', when: { rulerTrait: 'mt_conqueror', minTurn: 3 },
      text: '你亲征四方，兵威远震，军中将士都以随你出征为荣。',
      choices: [
        { label: '大赏三军', effects: { gold: -8, prestige: 4, manpower: 3 }, result: '三军欢声雷动，愿为领袖再战。' },
        { label: '班师养民', effects: { gold: 4, stability: 3 }, result: '你下令休兵一年，民众终于松了口气。' }
      ] },
    { id: 'et_mt_patron', title: '文教之主', when: { rulerTrait: 'mt_patron', minTurn: 3 },
      text: '你爱文章，招揽文人，宫门前天天有献诗献赋的人。',
      choices: [
        { label: '开宴赋诗', effects: { gold: -6, culture: 6, prestige: 2 }, result: '席上佳作频出，士林传为美谈。' },
        { label: '设馆修书', effects: { gold: -8, sci: 4, culture: 4 }, result: '一部大书修了几年，藏之名山。' }
      ] },
    { id: 'et_mt_merchant_prince', title: '商才之君', when: { rulerTrait: 'mt_merchant_prince', minTurn: 3 },
      text: '你善做生意，商利倍增，列国商队都愿来你的城里交易。',
      choices: [
        { label: '设市征商', effects: { gold: 8, stability: -1 }, result: '市面更旺了，只是商税的骂声也跟着涨。' },
        { label: '修驿道通商', effects: { gold: -5, sci: 2, culture: 2 }, result: '驿道修成，商旅往来不息。' }
      ] },
    { id: 'et_mt_builder', title: '建设之君', when: { rulerTrait: 'mt_builder', minTurn: 3 },
      text: '你大兴土木，宫室一新，工匠们却累得够呛。',
      choices: [
        { label: '修城浚池', effects: { gold: -8, stability: 2, prestige: 2 }, result: '城高池深，看着就让人心里踏实。' },
        { label: '开渠灌田', effects: { gold: -8, stability: 2, manpower: 3 }, result: '新渠通水，两岸的旱田变成了水浇地。' }
      ] },
    { id: 'et_mt_defender', title: '守成之主', when: { rulerTrait: 'mt_defender', minTurn: 3 },
      text: '你谨慎守边，不轻启战，边将都说做领袖的兵最稳。',
      choices: [
        { label: '增筑边墙', effects: { gold: -8, stability: 2, prestige: 1 }, result: '边墙又加厚了几尺，烽燧相望。' },
        { label: '犒赏边军', effects: { gold: -6, stability: 1, manpower: 2 }, result: '边军领了赏，誓言守土。' }
      ] },
    { id: 'et_mt_diplomat', title: '外交之君', when: { rulerTrait: 'mt_diplomat', minTurn: 3 },
      text: '你善游说，列国皆愿结交，列国使节在你的宫门外排起了队。',
      choices: [
        { label: '遣使交好', effects: { gold: -5, relationsAll: 6 }, result: '使者往来不绝，列国的态度都软了下来。' },
        { label: '会盟列国', effects: { gold: -8, prestige: 3, relationsAll: 4 }, result: '盟会上你主持大局，列国皆服。' }
      ] },
    { id: 'et_mt_reformer', title: '变法者', when: { rulerTrait: 'mt_reformer', minTurn: 3 },
      text: '你力行变法，百废待兴，老官员们私下里摇头叹气。',
      choices: [
        { label: '推行新政', effects: { gold: 4, sci: 5, stability: -2 }, result: '新政推行下去，有人叫好，有人叫苦。' },
        { label: '缓行以安众', effects: { gold: 2, stability: 2 }, result: '你把速度放慢，官员们渐渐习惯了新法。' }
      ] },
    { id: 'et_mt_beloved', title: '民心之主', when: { rulerTrait: 'mt_beloved', minTurn: 3 },
      text: '民众都说你是仁君，乡间童谣里都在唱你的名字。',
      choices: [
        { label: '减免杂税', effects: { gold: -8, stability: 4 }, result: '布告一下，乡里奔走相告。' },
        { label: '亲问疾苦', effects: { prestige: 2, stability: 2 }, result: '你走进农家问了几句收成，老农激动得说不出话。' }
      ] },
    { id: 'et_mt_ironhand', title: '铁腕君主', when: { rulerTrait: 'mt_ironhand', minTurn: 3 },
      text: '你法令严明，令行禁止，地方官不敢稍有怠慢。',
      choices: [
        { label: '严整官员作风', effects: { gold: 4, stability: 2 }, result: '几个贪官被撤了职，政界风气一肃。' },
        { label: '大阅三军', effects: { prestige: 3, manpower: 2 }, result: '军容整肃，列国使节看了都心里发怵。' }
      ] },
    { id: 'et_mt_learned', title: '博学之君', when: { rulerTrait: 'mt_learned', minTurn: 3 },
      text: '你学问渊博，学者称羡，学官们说领袖是百年难遇的读书人。',
      choices: [
        { label: '讲学授徒', effects: { culture: 4, sci: 5 }, result: '讲席上问难不断，你一一作答。' },
        { label: '赐书学官', effects: { gold: -5, sci: 4 }, result: '学官的藏书楼又添了新卷。' }
      ] },
    { id: 'et_mt_devout', title: '虔信者', when: { rulerTrait: 'mt_devout', minTurn: 3 },
      text: '你虔诚祭拜，民风归厚，民众的眉眼间都多了几分平和。',
      choices: [
        { label: '建殿设坛', effects: { gold: -8, stability: 2, culture: 4 }, result: '新神殿落成，香火不断。' },
        { label: '神殿大典', effects: { gold: -5, stability: 3 }, result: '祭典之上钟鼓齐鸣，香烟缭绕。' }
      ] },
    { id: 'et_mt_just_ruler', title: '明法之君', when: { rulerTrait: 'mt_just_ruler', minTurn: 3 },
      text: '你明于法度，赏罚不欺，民众都说如今断案最公道。',
      choices: [
        { label: '平反冤狱', effects: { stability: 3, prestige: 2 }, result: '几桩旧案翻了，受冤的人跪地痛哭。' },
        { label: '校定律令', effects: { sci: 3, culture: 2 }, result: '律令条目厘清，官员们行事有了准绳。' }
      ] },
    { id: 'et_mt_tyrant', title: '暴君', when: { rulerTrait: 'mt_tyrant', minTurn: 3 },
      text: '你暴虐无道，民怨沸腾，各地告急的文书堆满了案头。',
      choices: [
        { label: '高压弹压', effects: { gold: 6, stability: 1, culture: -2 }, result: '兵马四处弹压，街道上安静得可怕。' },
        { label: '改过自新', effects: { gold: -5, stability: 3 }, result: '你下了一道自责布告，民众将信将疑。' }
      ] },
    { id: 'et_mt_indecisive', title: '优柔寡断', when: { rulerTrait: 'mt_indecisive', minTurn: 3 },
      text: '你遇事迟疑，会议久而不决，官员们都在殿下打起了哈欠。',
      choices: [
        { label: '强令裁决', effects: { prestige: 1, stability: 1, gold: -3 }, result: '你硬着头皮拍了板，众人面面相觑。' },
        { label: '推给官员们', effects: { courtOpinion: 2, stability: -1 }, result: '官员们商量去了，你在殿里喝了半盏茶。' }
      ] },
    { id: 'et_mt_extravagant', title: '奢靡之主', when: { rulerTrait: 'mt_extravagant', minTurn: 3 },
      text: '你奢靡无度，费用日增，主管钱粮的官员脸都白了。',
      choices: [
        { label: '下令节俭', effects: { gold: 5, stability: 2 }, result: '几处华而不实的工程停了，各界称快。' },
        { label: '照旧挥霍', effects: { gold: -8, prestige: 1 }, result: '新宫落成那日，民众在远处指指点点。' }
      ] },
    { id: 'et_mt_suspicious_era', title: '猜忌之主', when: { rulerTrait: 'mt_suspicious_era', minTurn: 3 },
      text: '你深忌官员们，政界不安，连侍卫之间都不敢多说话。',
      choices: [
        { label: '密查官员', effects: { sci: 3, stability: -2 }, result: '密探送来的密报一封比一封厚。' },
        { label: '示以信任', effects: { courtOpinion: 3, stability: 2 }, result: '你当众把一份密报烧了，官员们松了口气。' }
      ] },
    { id: 'et_mt_frail', title: '体弱多病', when: { rulerTrait: 'mt_frail', minTurn: 3 },
      text: '你体弱多病，常卧病榻，医务署的人忙得脚不沾地。',
      choices: [
        { label: '静养数日', effects: { gold: -4, stability: 1 }, result: '你歇了几日，勉强能起身了。' },
        { label: '带病理政', effects: { prestige: 1, stability: 1, gold: 3 }, result: '你靠在榻上听政，官员们不敢多言。' }
      ] },
    { id: 'et_mt_stubborn', title: '刚愎自用', when: { rulerTrait: 'mt_stubborn', minTurn: 3 },
      text: '你刚愎自用，听不提建议言，提建议的下属一个个被赶出了殿。',
      choices: [
        { label: '一意孤行', effects: { prestige: 2, stability: -2 }, result: '你照自己的意思办了，政界一片沉默。' },
        { label: '下令征求建议', effects: { courtOpinion: 3, culture: 2 }, result: '征求建议的布告一下，殿外排起了建议的队伍。' }
      ] },
    { id: 'et_mt_war_hungry', title: '穷兵黩武', when: { rulerTrait: 'mt_war_hungry', minTurn: 3 },
      text: '你穷兵黩武，四处征伐，军费日增，国库渐渐见底。',
      choices: [
        { label: '征兵扩军', effects: { gold: -8, prestige: 2, manpower: 4 }, result: '新的兵额征下来了，军营又满了。' },
        { label: '暂息干戈', effects: { gold: 4, stability: 2 }, result: '你下令休兵，民众总算能喘口气。' }
      ] },
    { id: 'et_mt_ww_winner', title: '世界大战的胜利者', when: { rulerTrait: 'mt_ww_winner', minTurn: 3 },
      text: '列国大战，你方是胜者，四方的使节都前来祝贺。',
      choices: [
        { label: '犒赏三军', effects: { gold: -8, prestige: 6, manpower: 3 }, result: '凯旋的将士披红挂彩，欢呼声震彻都城。' },
        { label: '宽待败者', effects: { gold: -4, relationsAll: 4 }, result: '你下令释放俘虏，列国都说你有大国之风。' }
      ] },
    { id: 'et_mt_ww_loser', title: '世界大战的战败者', when: { rulerTrait: 'mt_ww_loser', minTurn: 3 },
      text: '列国大战，你方落败，城郭残破，满目疮痍。',
      choices: [
        { label: '休养生息', effects: { gold: 4, stability: 3 }, result: '你下令罢兵农桑，田野里渐渐又有了人烟。' },
        { label: '励精图治', effects: { stability: 2, sci: 4 }, result: '你招贤纳士，日与官员们商议复兴之策。' }
      ] }
  ]);

  // ---------- 0.6.3-fix 五时代 · 危机 · 时代评定（君主特质 / 国家精神）----------
  var ERA_LENGTH = 40, ERA_COUNT = 5;
  // 时代评定池：君主特质（个人，随君主；只进 TRAITS 查找表，不进随机特质池）
  var ERA_MONARCH_TRAITS = [
    { id: 'mt_legislator', name: '立法者', desc: '治国+2；金收+5%、生产+5%。', stats: { stewardship: 2 }, mods: { goldPct: 0.05, prodPct: 0.05 } },
    { id: 'mt_conqueror', name: '征服者', desc: '武略+2、武艺+1；陆军攻击+7%。', stats: { martial: 2, prowess: 1 }, mods: { armyAtkPct: 0.07 } },
    { id: 'mt_patron', name: '文教之主', desc: '魅力+1、智谋+2；文化+8%、科研+4%。', stats: { charisma: 1, intrigue: 2 }, mods: { culturePct: 0.08, sciPct: 0.04 } },
    { id: 'mt_merchant_prince', name: '商才之君', desc: '治国+2；金收+8%。', stats: { stewardship: 2 }, mods: { goldPct: 0.08 } },
    { id: 'mt_builder', name: '建设之君', desc: '治国+2；生产+6%、城防+5%。', stats: { stewardship: 2 }, mods: { prodPct: 0.06, cityDefPct: 0.05 } },
    { id: 'mt_defender', name: '守成之主', desc: '武略+1、治国+1；陆军防御+6%、城防+8%。', stats: { martial: 1, stewardship: 1 }, mods: { armyDefPct: 0.06, cityDefPct: 0.08 } },
    { id: 'mt_diplomat', name: '外交之君', desc: '魅力+2；赠礼效果+40%。', stats: { charisma: 2 }, mods: { giftBonus: 0.4 } },
    { id: 'mt_reformer', name: '变法者', desc: '智谋+2；科研+6%、生产+4%。', stats: { intrigue: 2 }, mods: { sciPct: 0.06, prodPct: 0.04 } },
    { id: 'mt_beloved', name: '民心之主', desc: '魅力+2；人口增长+6%。', stats: { charisma: 2 }, mods: { growthPct: 0.06 } },
    { id: 'mt_ironhand', name: '铁腕君主', desc: '武略+2；陆军攻击+4%、防御+4%。', stats: { martial: 2 }, mods: { armyAtkPct: 0.04, armyDefPct: 0.04 } },
    { id: 'mt_learned', name: '博学之君', desc: '智谋+2；科研+8%。', stats: { intrigue: 2 }, mods: { sciPct: 0.08 } },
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
    { id: 'sp_agrarian', name: '重视农业', desc: '粮食产出+10%。', mods: { foodPct: 0.10 } },
    { id: 'sp_craftsmen', name: '工匠兴盛', desc: '生产+10%。', mods: { prodPct: 0.10 } },
    { id: 'sp_scholars', name: '文教昌明', desc: '科研+8%、文化+8%。', mods: { sciPct: 0.08, culturePct: 0.08 } },
    { id: 'sp_legions', name: '军容整肃', desc: '陆军攻击+6%、防御+6%。', mods: { armyAtkPct: 0.06, armyDefPct: 0.06 } },
    { id: 'sp_fortress', name: '筑城守土', desc: '城防+15%。', mods: { cityDefPct: 0.15 } },
    { id: 'sp_unity', name: '上下一心', desc: '人口增长+8%、人力增长+8%。', mods: { growthPct: 0.08, manpowerPct: 0.08 } },
    { id: 'sp_iron', name: '铁器精良', desc: '陆军攻击+5%、生产+5%。', mods: { armyAtkPct: 0.05, prodPct: 0.05 } },
    { id: 'sp_cavalry', name: '骑阵雄健', desc: '陆军攻击+8%。', mods: { armyAtkPct: 0.08 } },
    { id: 'sp_engineers', name: '建设有法', desc: '攻城伤害+15%、生产+5%。', mods: { siegePct: 0.15, prodPct: 0.05 } },
    { id: 'sp_diplomats', name: '外交斡旋', desc: '赠礼效果+50%。', mods: { giftBonus: 0.5 } },
    { id: 'sp_piety', name: '敬奉传统', desc: '人口增长+10%。', mods: { growthPct: 0.10 } },
    { id: 'sp_veterans', name: '百战之师', desc: '陆军防御+8%、攻击+4%。', mods: { armyDefPct: 0.08, armyAtkPct: 0.04 } },
    { id: 'sp_famine_memory', name: '饥馑余悸', desc: '粮食产出-8%、人口增长-5%。', mods: { foodPct: -0.08, growthPct: -0.05 }, neg: true, counter: 'g2', flip: 'sp_agrarian' },
    { id: 'sp_war_weariness', name: '厌战', desc: '陆军攻击-8%、防御-5%。', mods: { armyAtkPct: -0.08, armyDefPct: -0.05 }, neg: true, counter: 'm2', flip: 'sp_legions' },
    { id: 'sp_debt', name: '债台高筑', desc: '金收-8%。', mods: { goldPct: -0.08 }, neg: true, counter: 't2', flip: 'sp_merchant' },
    { id: 'sp_faction', name: '派系相争', desc: '科研-6%、文化-6%。', mods: { sciPct: -0.06, culturePct: -0.06 }, neg: true, counter: 'c3b', flip: 'sp_scholars' },
    { id: 'sp_paranoia', name: '上下猜疑', desc: '陆军防御-6%、生产-5%。', mods: { armyDefPct: -0.06, prodPct: -0.05 }, neg: true, counter: 'm3b', flip: 'sp_unity' },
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
    { id: 'ai_builder', name: '建设传统', desc: '生产+10%、城防+5%。', mods: { prodPct: 0.10, cityDefPct: 0.05 } }
  ];
  var AI_BASE_MODS = { goldPct: 0.10, prodPct: 0.10, sciPct: 0.10, foodPct: 0.06, growthPct: 0.04, manpowerPct: 0.08, armyAtkPct: 0.03, armyDefPct: 0.04 };
  // 0.7.5 AI 时代成长修正：每进一个时代（40 年）再加一档，让中后期 AI 有竞争力
  var AI_ERA_SCALE = { goldPct: 0.02, prodPct: 0.02, sciPct: 0.02, foodPct: 0.02, growthPct: 0.015, manpowerPct: 0.03, armyAtkPct: 0.015, armyDefPct: 0.015 };

  // 每时代两次危机（每 20 年一次；第 1 次在时代中段，第 2 次在时代末并与时代评定同一回合）
  var ERA_CRISES = [
    {
      "id": "crisis_kp_1",
      "crisis": true,
      "title": "开篇 · 春荒",
      "text": "新国刚立，谷仓还是空的。开春青黄不接，各省飞书告急，流民已经聚在城外。",
      "choices": [
        {
          "label": "开仓赈济",
          "effects": {
            "gold": -20,
            "stability": 5,
            "prestige": 1
          },
          "result": "粮车出了城，饥民吃上了饭。各界都记住了新君主的第一道善政。"
        },
        {
          "label": "令富户出粟",
          "effects": {
            "gold": 10,
            "stability": -4
          },
          "result": "豪族怨声载道，流民却暂时有了一口粥。"
        },
        {
          "label": "遣使劝农",
          "effects": {
            "sci": 6,
            "stability": 2
          },
          "result": "使者走遍田埂，督促修渠。田地里渐渐又有了人声。"
        }
      ]
    },
    {
      "id": "crisis_kp_2",
      "crisis": true,
      "title": "开篇 · 群盗并起",
      "text": "山泽之间盗匪四起，商路不通。省兵围剿了几次，每次都只抓到些散兵游勇。",
      "choices": [
        {
          "label": "发兵征剿",
          "effects": {
            "gold": -18,
            "stability": 4,
            "prestige": 2
          },
          "result": "官军荡平山寨，道路恢复通行。只是国库又空了一截。"
        },
        {
          "label": "招抚为首者",
          "effects": {
            "gold": -8,
            "stability": 2,
            "manpower": 6
          },
          "result": "匪首受了印信归降，部众编入行伍。乡里仍有隐忧。"
        },
        {
          "label": "只守城邑",
          "effects": {
            "stability": -3,
            "gold": 6
          },
          "result": "盗匪抢完乡野就退了。城里安稳，乡民却暗暗心寒。"
        }
      ]
    },
    {
      "id": "crisis_qm_1",
      "crisis": true,
      "title": "启蒙 · 学派争鸣",
      "text": "学派蜂起，学者聚在都城争论治国之道，政界也分成了几派。",
      "choices": [
        {
          "label": "立学院取士",
          "effects": {
            "gold": -20,
            "sci": 14,
            "culture": 8
          },
          "result": "学院落成，诸子各抒己见，国内学术为之一新。"
        },
        {
          "label": "独尊一说",
          "effects": {
            "stability": 6,
            "culture": -4
          },
          "result": "政府定于一尊，议论渐渐平息，学者却各有去留。"
        },
        {
          "label": "听其自便",
          "effects": {
            "culture": 8,
            "stability": -2
          },
          "result": "不设禁令，市井里辩声不绝。"
        }
      ]
    },
    {
      "id": "crisis_qm_2",
      "crisis": true,
      "title": "启蒙 · 盐铁之议",
      "text": "盐铁利润丰厚，政界议论纷纷：官营，钱进国库；私营，商人发财、民众也方便。",
      "choices": [
        {
          "label": "收归官营",
          "effects": {
            "gold": 26,
            "stability": -3
          },
          "result": "盐铁之利尽入国库，市井间已经有了怨言。"
        },
        {
          "label": "听任私营",
          "effects": {
            "gold": 8,
            "stability": 3
          },
          "result": "商人欢欣鼓舞，抽税入库，国库也添了几分进项。"
        },
        {
          "label": "官民分营",
          "effects": {
            "gold": 14,
            "sci": 4,
            "stability": 1
          },
          "result": "官营一半，民营一半，两边都说得过去。"
        }
      ]
    },
    {
      "id": "crisis_fz_1",
      "crisis": true,
      "title": "发展 · 大水决堤",
      "text": "连日暴雨，大河决堤。田地房屋被冲走，流民挤满了道路。",
      "choices": [
        {
          "label": "征夫筑堤",
          "effects": {
            "gold": -30,
            "stability": 4,
            "prestige": 2
          },
          "result": "上万人上了堤，水势渐渐退去。民众称颂，国库吃紧。"
        },
        {
          "label": "开仓安置流民",
          "effects": {
            "gold": -18,
            "stability": 5
          },
          "result": "粥棚沿街摆开，饿死的人少了，士气稍定。"
        },
        {
          "label": "迁徙灾民就食",
          "effects": {
            "gold": -8,
            "manpower": 8,
            "stability": -2
          },
          "result": "灾民北迁，他乡多了人手，故土却空了一片。"
        }
      ]
    },
    {
      "id": "crisis_fz_2",
      "crisis": true,
      "title": "发展 · 权贵当道",
      "text": "政界要员久居要职，学生遍布各地。有时你的命令竟出不了宫门。",
      "choices": [
        {
          "label": "收回权柄",
          "effects": {
            "stability": -4,
            "prestige": 4,
            "courtOpinion": -6
          },
          "result": "权贵交印回家，宫廷一夜之间安静下来。"
        },
        {
          "label": "与他共治",
          "effects": {
            "gold": 8,
            "sci": 6,
            "stability": 2
          },
          "result": "上下同心，政务顺畅。只是君权上又多了一层阴影。"
        },
        {
          "label": "外派边省",
          "effects": {
            "prestige": 1,
            "stability": 1
          },
          "result": "把他调到边远地方，政界的党羽一时没了首领。"
        }
      ]
    },
    {
      "id": "crisis_zb_1",
      "crisis": true,
      "title": "争霸 · 邻邦挑衅",
      "text": "邻国陈兵边境，派使者来要地盘，话说得极为傲慢。列国都在看我国怎么回应。",
      "choices": [
        {
          "label": "强兵拒之",
          "effects": {
            "gold": -22,
            "prestige": 4,
            "stability": 2
          },
          "result": "边军列阵，来使无功而返。列国听说后侧目。"
        },
        {
          "label": "割地求和",
          "effects": {
            "stability": -3,
            "prestige": -4,
            "gold": 6
          },
          "result": "使者带着地契回去，举国上下都觉得抬不起头。"
        },
        {
          "label": "合纵求援",
          "effects": {
            "gold": -10,
            "relationsAll": 6
          },
          "result": "书信送遍列国，有几家愿意为我国的边疆说一句话了。"
        }
      ]
    },
    {
      "id": "crisis_zb_2",
      "crisis": true,
      "title": "争霸 · 合纵连横",
      "text": "列国之间使者往来不绝，有的相约攻守，有的互相试探。",
      "choices": [
        {
          "label": "重金结盟",
          "effects": {
            "gold": -24,
            "relationsAll": 10
          },
          "result": "盟约既成，列国都知道了我国钱袋的深浅和立场。"
        },
        {
          "label": "静观其变",
          "effects": {
            "stability": 2,
            "prestige": -1
          },
          "result": "你按兵不动，等列国自己先乱起来。"
        },
        {
          "label": "散布流言",
          "effects": {
            "prestige": 3,
            "relationsAll": -6
          },
          "result": "流言在列国宫廷里扎了根，谁也不知道下一个该信谁。"
        }
      ]
    },
    {
      "id": "crisis_zz_1",
      "crisis": true,
      "title": "终章 · 边关大战",
      "text": "边境烽烟大起，敌国主力尽出。一场会战已经躲不掉了。",
      "choices": [
        {
          "label": "倾国迎战",
          "effects": {
            "gold": -30,
            "prestige": 6,
            "stability": 2
          },
          "result": "大军尽出，边关旌旗蔽日。胜负全在一战之间。"
        },
        {
          "label": "凭城固守",
          "effects": {
            "gold": -12,
            "stability": 4,
            "prestige": 1
          },
          "result": "诸城深沟高墙，敌军被挡在坚城之下。"
        },
        {
          "label": "遣使议和",
          "effects": {
            "gold": -16,
            "prestige": -3,
            "stability": 3
          },
          "result": "和议达成，边关暂时停兵。列国各有评说。"
        }
      ]
    },
    {
      "id": "crisis_zz_2",
      "crisis": true,
      "title": "终章 · 继承人之危",
      "text": "几个儿子争位，政界各有拥戴的人。继承人之位悬而未决，人心浮动。",
      "choices": [
        {
          "label": "早立继承人",
          "effects": {
            "stability": 6,
            "prestige": 2,
            "courtOpinion": -4
          },
          "result": "继承人既定，宫廷稍安。失意的人却已经生了异心。"
        },
        {
          "label": "暂缓其事",
          "effects": {
            "stability": -3,
            "culture": 4
          },
          "result": "你对这件事闭口不谈，暗流还在宫墙下涌动。"
        },
        {
          "label": "令诸子历练",
          "effects": {
            "sci": 8,
            "culture": 6,
            "stability": -2
          },
          "result": "儿子们分赴各地，各有建树，也各有党羽。"
        }
      ]
    }
  ];
  EVENTS = EVENTS.concat(LATE_EVENTS).concat(TRAIT_EVENTS).concat(ERA_CRISES);
  var EVENT_BY_ID = {};
  EVENTS.forEach(function (e) { EVENT_BY_ID[e.id] = e; });

  var NAMES = {
    surnames: ['姜', '嬴', '芈', '姬', '姒', '子', '风', '祁', '晏', '苏', '沈', '陆', '顾', '谢', '萧', '裴', '崔', '卢', '郑', '宋', '卫', '陈', '许', '傅', '薛', '秦', '楚', '燕', '韩', '赵', '阿什福德', '布莱克伍德', '卡文迪许', '邓恩', '埃尔文', '福赛斯', '格雷', '霍尔特', '欧文斯', '金斯利', '兰开斯特', '马洛里', '诺斯', '奥斯本', '彭德尔顿', '拉德克利夫', '斯坦顿', '索恩', '沃恩', '温特斯'],
    given: ['明', '彻', '珩', '琊', '骞', '昭', '晏', '桓', '襄', '靖', '怀', '承', '元', '度', '砺', '钧', '徽', '肃', '清', '远', '玄', '修', '朗', '泽', '衍', '骁', '烈', '翀', '翊', '燮', '衡', '崧', '峤', '峻', '崇', '岳', '岚', '岫', '渊', '澜', '泓', '沛', '沐', '霖', '霁', '霄', '曜', '晟', '旻', '昂', '昊', '昇', '哲', '宁', '安', '康', '穆', '宣', '平', '定', '文', '武', '贞', '懿', '庄', '景', '敬', '恭', '惠', '思', '显', '简', '匡', '绥', '阿德里安', '阿尔文', '布兰登', '塞德里克', '德里克', '埃德蒙', '菲利克斯', '加雷斯', '哈罗德', '伊恩', '贾斯珀', '肯尼思', '卢西恩', '马库斯', '诺曼', '奥斯瓦尔德', '帕特里克', '罗兰', '塞拉斯', '西奥多', '乌尔里克', '维克多', '沃尔特', '埃德温', '奥登', '赛勒斯', '达里安', '埃利奥特', '芬恩', '格雷厄姆', '休伯特', '伊萨克', '朱利安', '凯尔', '利奥', '米洛', '内森', '奥利弗', '普雷斯顿', '昆廷', '鲁弗斯', '所罗门', '托拜厄斯', '尤利西斯', '文森特', '威尔弗雷德'],
    stateNames: ['风原', '霜港', '黑桥', '铁谷', '白崖', '长湖', '赤岩', '金丘', '银溪', '灰湾', '青林', '星湾', '月湖', '雾岭', '石城', '铁港', '白原', '黑松', '鹰巢', '狼原', '渡口', '铁桥', '风谷', '霜原', '潮湾', '松林', '翠谷', '红石', '霜岭', '灰渡', '铁哨', '白湖', '黑石', '星港', '月谷', '云岭', '云桥', '风渡', '雪港', '火石', '金湾', '银岭', '铁崖', '灰原', '青谷', '绿湾', '赤湾', '白谷', '黑原', '铁岭', '霜谷'],
    cityPre: ['霜', '铁', '银', '金', '赤', '黑', '白', '灰', '青', '碧', '翠', '蓝', '紫', '风', '雷', '雨', '雪', '星', '月', '日', '光', '影', '石', '木', '林', '河', '海', '湖', '泉', '谷', '山', '丘', '原', '野', '桥', '门', '港', '湾', '渡', '哨', '塔', '堡', '墙', '磨', '矿', '盐', '麦', '杉', '桦', '橡', '藤', '莓', '葡', '棉', '麻', '玉', '珀', '珊', '珍', '珠', '潮', '雾', '松', '柏', '枫', '柳', '晨', '暮', '曦', '岚', '霭', '霞'],
    citySuf: ['城', '镇', '堡', '港', '湾', '原', '谷', '桥', '渡', '门', '塔', '哨', '丘', '岭', '湖', '河', '溪', '林', '野', '坡', '台', '站', '滩', '洲', '岛', '岸', '崖', '峰', '口', '集', '坊', '垒', '店', '铺', '窑', '炉', '厂', '田', '园', '圃', '栅', '栈', '仓', '库', '厅', '堂', '院', '阁', '楼', '堤', '坝', '渠', '井', '池', '泽', '沼', '坊', '港'],
    titleAlt: ['阁下', '领袖', '陛下'],
    westSurnames: ['阿什福德','布莱克伍德','卡文迪许','邓恩','埃尔文','福赛斯','格雷','霍尔特','欧文斯','金斯利','兰开斯特','马洛里','诺斯','奥斯本','彭德尔顿','拉德克利夫','斯坦顿','索恩','沃恩','温特斯'],
    westGiven: ['阿德里安','阿尔文','布兰登','塞德里克','德里克','埃德蒙','菲利克斯','加雷斯','哈罗德','伊恩','贾斯珀','肯尼思','卢西恩','马库斯','诺曼','奥斯瓦尔德','帕特里克','罗兰','塞拉斯','西奥多','乌尔里克','维克多','沃尔特','埃德温','奥登','赛勒斯','达里安','埃利奥特','芬恩','格雷厄姆','休伯特','伊萨克','朱利安','凯尔','利奥','米洛','内森','奥利弗','普雷斯顿','昆廷','鲁弗斯','所罗门','托拜厄斯','尤利西斯','文森特','威尔弗雷德'],
  };

  var CIV_COLORS = ['#c8553d', '#3f7cac', '#d9a441', '#6a994e', '#8e5ea2', '#2a9d8f', '#b56576', '#4f6d7a', '#a26769', '#5c8d89'];

  // 0.5.1 胜利类型。经济/文化先留接口（enabled:false），0.5.2/0.5.3 再启用。
  var VICTORY_ORDER = ['unification', 'domination', 'highScore', 'economic', 'culture'];
  var VICTORY_TYPES = {
    unification: { id: 'unification', name: '一统胜利', title: '四海宾服', enabled: true, desc: '灭尽列国，天下混一。', narr: '书记官记：从起兵那一天算起，一个个对手倒下，直到天下只剩一个名字。这份功业，当世无人能比。' },
    domination: { id: 'domination', name: '统治胜利', title: '天下共主', enabled: true, desc: '控制所有国家的原始首都。', narr: '书记官记：列国的旧都一座座落入版图。旧贵族还在，却已经没有神殿可以回去。你成了天下的共主。' },
    highScore: { id: 'highScore', name: '高分结局', title: '盛世 · 列国第一', enabled: true, desc: '第 200 年结算时分数列国第一。', narr: '书记官记：立国二百年，对内整肃法度，对外定下疆界。终局时，这个国家排在列国第一，足以比肩前代的盛世。' },
    economic: { id: 'economic', name: '经济胜利', title: '商路帝国', enabled: true, desc: '第 81 年起（发展时代）才结算：贸易份额 ≥40%、顺差 > 8、活跃商路 ≥4 条并保持 5 年（份额/年限/顺差阈值可在商贸面板调整）。', narr: '书记官记：商路四通八达，国库充实。列国做生意的利润，有一半流进了我国；没动一兵一卒，就已经富甲天下。' },
    culture: { id: 'culture', name: '文化胜利', title: '文明灯塔', enabled: true, desc: '第 81 年起（发展时代）才结算：全图 65% 以上的城市认可我国文化、文化影响力份额 ≥30%、拥有至少 3 座世界奇观并保持 5 年。', narr: '书记官记：文化兴起，文教传向四方。列国的学者民众仰望我国的教化，像群星环绕北极；不必动用兵车，天下自然归附。' }
  };
  // 0.6.3-fix 五时代（各 40 年，总 200 年）：开篇 / 启蒙 / 发展 / 争霸 / 终章；每 40 年末做「时代评定」。
  var ERA_STAGES = [
    { id: 'kaipian', name: '开篇', goal: '第 1–40 年：站稳脚跟，建城、劝农、立制度（第 40 年末时代评定）', event: {
      title: '时代 · 开篇', text: '列国刚刚立起来，四野还是荒地。开篇四十年，最要紧的是筑城、劝农、立制度，先让国家站稳脚跟。' } },
    { id: 'qimeng', name: '启蒙', goal: '第 41–80 年：兴学、通商、变法（第 80 年末时代评定）', event: {
      title: '时代 · 启蒙', text: '谷仓渐渐充实，读书人开始活跃。启蒙四十年，学问、律法和商路，将决定谁走得更远。' } },
    { id: 'fazhan', name: '发展', goal: '第 81–120 年：充实国力、经营四方（第 120 年末时代评定）', event: {
      title: '时代 · 发展', text: '国库充盈，军备渐足。发展四十年，正是筑城、通商、扩军、结盟的好时候。' } },
    { id: 'zhengba', name: '争霸', goal: '第 121–160 年：列国争雄，图谋霸业（第 160 年末时代评定）', event: {
      title: '时代 · 争霸', text: '列国之间已经没有缓冲的余地。争霸四十年，可以扩土强兵，也可以靠文教和经济取胜；一百五十年后，天下大势就会定下来。' } },
    { id: 'zhongzhang', name: '终章', goal: '第 161–200 年：终局之战，第 200 年结算列国最高分', event: {
      title: '时代 · 终章', text: '百年经营，到了终章。最后四十年，是收官、定局，还是被后来者超越，全看你了。' } }
  ];
  // 0.7.31b 温和档：文化胜利 65%城/30%份额/3奇观 + 列国替代胜利第 121 年才结算，避免 AI 在 80–150 年靠文化提前收官
  var ECONOMIC_VICTORY = { sharePct: 40, holdYears: 5, minSurplus: 8, minRoutes: 4, minYear: 81 };
  var CULTURE_VICTORY = { cityPct: 65, sharePct: 30, holdYears: 5, minWonders: 3, minYear: 81 };
  var FOCUS_RUSH_COST = 25;

  // 0.6 新手教程：每节都用「是什么 / 有什么用 / 怎么用」讲清一个系统
  // 0.6.3-fix 开局步进引导（手把手 10~15 步；引擎在 js/ui/ui.js 的 U.guideTick）
  var ONBOARD = [
    { id: 'welcome', title: '欢迎，君主', manual: true, btn: '开始引导',
      text: '你执掌一国：一座都城、一支军团、80 金。每年是一个回合，200 年里壮大自己即可（统治/一统/高分/经济/文化任一胜利）。跟着下面十来步走一遍，就懂怎么玩了。',
      hint: '' },
    { id: 'build', title: '第一步：建一座建筑', tab: 'city', target: '[data-action="queue-building"]',
      text: '城市提供金、粮、科研与人力。先让都城开工一项建筑。',
      hint: '在「城市」页 → 找「建设建筑」（如谷仓、市场），点「建设」。' },
    { id: 'research', title: '第二步：选一项科研', tab: 'tech', target: '[data-action="research"]',
      text: '科研点每年自动积累，攒满即研究完成，解锁新建筑、兵种与修正。',
      hint: '点顶栏的科技图标（试管）→ 点一个亮着的科技。' },
    { id: 'focus', title: '第三步：推行国策', tab: 'focus', target: '[data-action="focus"]',
      text: '国策每年 +1 进度，完成后给全国加成；同一层互斥，选一条路线。',
      hint: '点顶栏的国策图标（树）→ 点一个可推行的节点。' },
    { id: 'recruit', title: '第四步：征募一队兵', tab: 'city', target: '[data-action="queue-division"]',
      text: '军队守土开疆。征募会占用城市的建设队列，并消耗金、人力与战略资源。',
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
      hint: '点顶栏的外交图标（信封）看看。' },
    { id: 'save', title: '第十步：手动存一次档', target: '[data-action="save"]',
      text: '游戏会自动存档，也可以手动存档或导出存档文件。',
      hint: '点顶栏「存档」。' },
    { id: 'finish', title: '引导完成', manual: true, btn: '完成',
      text: '核心循环走完了！更详细的规则与说明在顶栏「教程」「指引」「帮助」里——它们打开的是同一本《治国手册》，随时可重看。',
      hint: '祝你一切顺利。' }
  ];

  var TUTORIAL = [
    { id: 'intro', title: '开局与目标',
      what: '你执掌列国之一，在 <b>200 年</b>里经营城邑、宫廷与军队。每年是一个回合，年底会结算生产、科研、国策、贸易与列国行动；全史分五时代（开篇/启蒙/发展/争霸/终章，各 40 年）。',
      why: '先知道要往哪走：胜利路径有 <b>统治</b>（夺下所有原始首都）、<b>一统</b>（灭尽列国）、<b>高分</b>（第 200 年列国第一）、<b>经济</b>（贸易份额 40%＋顺差 >8＋活跃商路 ≥4＋保持 5 年，阈值可调）、<b>文化</b>（全图 65% 城市认可我国文化＋影响力份额 ≥30%＋3 座奇观＋保持 5 年）。',
      how: '开局先在主界面选国或自捏君主；进入后点地图选军队、点城市管内政；每回合准备好后点右上角<b>结束本年</b>。顶栏图标打开宫廷/国策/科技/外交/军团/国史，带「更多」的按钮里有城市/省份/纪事；右侧抽屉随需展开，概览顶部有「本年要点」，顶栏可展开「更多」次要数值与战略物资明细。' },
    { id: 'map', title: '地图与行军',
      what: '地图是六角格：草原/平原/森林/丘陵/山地/荒漠/冻土/沼泽/高原等各有产出与通行消耗；山地不可通行，只能走山间<b>关隘</b>。河流沿格边或格心流动，<b>小河</b>可涉渡（多耗行军力、渡河进攻减益），<b>大河</b>只有渡口或桥才能过。',
      why: '地形决定产粮、生产、城防与行军；资源点和关隘、渡口是要地，谁领有谁受益。行军力（每军每年）决定能走多远。',
      how: '点击己方军队选中 → 地图上<b>金边格</b>是可移动范围；<b>红格</b>是可攻击目标（需先宣战），点红格会先弹出战前评估；滚轮缩放、拖拽平移、右键取消。工程队可修驰道、架桥、修改良；拓荒队可在无主可耕格建城/建镇。' },
    { id: 'city', title: '城市与镇',
      what: '城是你的基本盘：人口、领地、产出（粮/生产/金/科研/文化）。<b>镇</b>没有建设队列，但可定专精（农本/矿冶/贸易镇/军镇），也可以花金升格为城。人口靠城市谷仓净粮推动增长，人口达到 4、7 时领地半径扩到 3、4。',
      why: '城越多、人口越高，产出、人力、科研都越多；但城市有维护和管理成本，贪多会拖累财政。',
      how: '点击地图上的城市（或顶栏「更多 → 城市」）→ 看产出、建设队列、征募、建筑、镇专精；点「拓荒队」造好后走到无主可耕格（距任何城至少 3 格）再「在此建城/建镇」。给城任命<b>市长</b>（官员外派）可提高产出与增长。' },
    { id: 'production', title: '建设与生产队列',
      what: '城有<b>生产存量</b>，每回合的城市产能按队列里各项的<b>分配权重</b>同时分摊，各自累计进度；权重调到 0 即暂停该项目。默认均分，可随时用 ＋/－ 微调。建筑（谷仓、市场、兵营、学院、神殿等）与<b>奇观</b>都在这里排。',
      why: '建筑提供长期加成（粮食、生产、金收、科研、城防等）；奇观给强力全国修正与威望，且被攻陷会易主。',
      how: '在城市页「建设建筑」里点选即可排队（队列上限 6）；用每项的 ＋/－ 调分配权重。点 ✕ 取消时，已投入的生产进度退回城市生产池，已付金/人力/战略资源退一半。奇观全图唯一、先建成者独占，需在地图上选合法格。' },
    { id: 'army', title: '征募与军团',
      what: '军队按<b>编制</b>组建：步卒、弓手、骑兵（需骑术）、重甲步卒（需铁器）四类。编制在「编制」页新建，可自定义兵种数量。',
      why: '不同兵种攻防、行军力、克制不同（弓克步、骑克弓、步克骑、重甲综合最强但慢）。军饷、补给与主将决定军队能否长期作战。',
      how: '在「编制」页建好编制后回「城市」页点<b>征募</b>：立即扣金、人力以及战略资源（重甲 铁 3/队、骑兵 马 2/队），攒够生产后在城里成军。可以合并/拆分军团、任命主将；每队每年维护军饷，重甲还要铁、骑兵还要马。' },
    { id: 'war', title: '战争与战斗',
      what: '先宣战才能进攻。战斗按<b>战前评估</b>给出的攻守战力对比判定；可三选一战术（稳守/突击/包抄）与三选一阵型（锋矢/方圆/鹤翼），野战分前哨、主力、追击三阶段。',
      why: '打赢能占城、夺地、抢奇观；但战争消耗军费与人力，久战伤稳定。守城靠城防与驻军；河、关隘、地形与天气都有修正。',
      how: '点选军队 → 红格先看<b>战前评估</b>（逐项列出攻防来源、胜率、战术），确认后才开战；攻城走到城旁再点城格。敌方来犯会有宣战预警与边报；可「紧急征召」救急。打不动时可以求和；对方也可能索要贡品。' },
    { id: 'warlog', title: '战争经营：组织度、补给、ZoC、战线（0.6.1）',
      what: '每支军团有<b>组织度</b>与<b>士气</b>（各 0～100）；<b>补给</b>按离最近本国城市的距离分「充足 / 紧张 / 断绝」（在本国领土上补给半径更大）；与交战国接壤或邻接敌军的己方领土是<b>战线</b>；敌军野战军团相邻的 6 格是 <b>ZoC（控制区）</b>。',
      why: '组织度乘 0.75～1.0、士气乘 0.8～1.0 直接影响攻防战力；补给紧张/断绝每年会掉组织度、士气并减员；在己方城里休整恢复最快；站在战线上的己方军团防守 +10%；进入 ZoC 格多耗 2 行军力，穿越敌阵更难。',
      how: '「军团」页会显示所选军团的组织度、士气、补给与是否在战线；远征时注意离本土城市的距离，打久了就回城休整。按住 <b>Shift</b> 在 2D 地图上拖拽可框选多支军团，再点击目的地一起移动（多选只走动，进攻请单选军团）。交战时地图会标出红色战线与橙色虚线的 ZoC 格。' },
    { id: 'tech', title: '科研与科技',
      what: '科技分五纪元；每回合科研点累加推进当前课题，完成后解锁兵种、建筑与全国修正，进度永不清零。',
      why: '科技是长期滚雪球：农业、灌溉加粮；货币、官僚加金；铁器、骑术解锁新兵；学术线加科研/文化。',
      how: '在「科技」页选一个可研究的课题（灰掉的是尚未满足前置）；科研点来自城市产出与建筑、官员「兴学」；可在科技页调整科研点分配。' },
    { id: 'focus', title: '国策与政策卡',
      what: '国策树分支（内政/军事/文教/霸业 + 风味支线）每项需若干年推进；同层常有互斥二选一。另有<b>政策卡</b>（文化研习、占卡槽）与开局<b>天命词条</b>。',
      why: '国策提供稳定的全国加成与解锁；政策卡可组合增益；天命词条是开局随机抽取的 2 正 1 负，影响整局走向。',
      how: '在「国策」页选一项可推进的国策；花 25 文化可「文化加速」+1 年进度；政策卡用文化研习后自动启用，满槽时在卡面上切换；国策页还能看已拥有的词条。' },
    { id: 'court', title: '宫廷与人物',
      what: '宫廷管人：君主与官员有武略、智谋、治国、魅力、勇武五维和特质；可授官（首相/元帅/学者等）、外派市长、领军、派官员任务；还能培养、求贤。',
      why: '人决定加成：主将武略加战力，市长治国加产出、魅力加增长；任务给金/科研/人力/稳定；伟人有独特技能；宗教（择一教派）给常驻修正与神眷；君主会老、会死、要继承人。',
      how: '在「宫廷」页任官、指派任务，点人物可「培养」；「推举求贤」花金找人才；伟人（文豪/工程师/大商/名将）满足里程碑后出现；在国策页选教派、攒信仰换神眷。' },
    { id: 'diplo', title: '外交与商贸',
      what: '列国之间有和战与关系（-100～100）；可赠礼、联姻、通商协定、设关税、禁运、倾销、垄断。贸易额按人口、城市、港口、距离、关系、关税计算。',
      why: '通商给金与贸易份额，经济胜利靠它；关系好可结盟、联姻，关系差会被宣战或禁运。商战（倾销/垄断）可打压对手份额。',
      how: '「外交」页对某国：赠礼加关系、联姻绑定、宣战/议和；通商按钮谈贸易协定，可设关税与禁运；关系够好对方才愿签约。各国关系在页面顶部列国卡片上可看。' },
    { id: 'resource', title: '战略资源（0.6A）',
      what: '铁、马、盐、粮四类物资。铁、马是<b>战略资源</b>（征募/维护重甲与骑兵）；盐是<b>经济资源</b>（更值钱，主要用于贸易）；粮＝人口增长＋军粮＋可贸易余粮。每座城另有基础产出（铁 0.5、马 0.3、盐 0.3/年），地图资源点有等级（稀缺/平庸/丰富/盈余，底子 +1/+2/+3/+5）并可与专属改良（冶铁场/军马场/盐井/公共粮仓）叠加。战略点已与战略资源合并：先研究对应科技（铁→铁器、马→骑术、盐→铸币、粮→农耕术、文脉→文字）才「发现」资源点，发现并领有该格才给基础加成（全国修正＋资源产出），建专属改良后更多。',
      why: '没有铁/马就征不了重甲/骑兵，缺料会打折扣；粮不够会掉稳定、驻军逃散；盐的库存可高价卖成金。资源有余可卖成金，是本作新的经济循环。',
      how: '顶栏「战略物资」行看库存与年净，点「资源账」看年产/年耗/缺口、调<b>军粮比例</b>（0～80%：越高军粮越多、口粮越少）、<b>卖库存</b>或<b>预售回合产出</b>。城市征募卡会标明所需铁/马。资源点格子在工程队走到后可修专属改良。' },
    { id: 'victory', title: '胜利、时代与史评',
      what: '推演至第 200 年按城市、疆域、人口、科技、国策、奇观、威望、文化、金库评总分；期间还按条件触发统治/一统/经济/文化胜利。时代分五段：开篇→启蒙→发展→争霸→终章（各 40 年），每时代两次危机、时代末做一次时代评定（君主特质+国家精神各三选一）。',
      why: '知道现在该干什么：顶栏「本年」与概览里的「本年要点」会提示当前最该做的三件事，「奇观目标」也会提示失落奇观；胜利后可以继续沙盒或重新开局。',
      how: '平时看顶栏目标与「国史」「纪事」页；终局或提前达成条件会弹功业评定，可「继续沙盒」；「纪事」里可随时提前评定。' }
  ];

  var C = {
  VERSION: '1.1.1',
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
