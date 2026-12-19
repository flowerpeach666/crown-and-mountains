// 《王冠与山河》0.4 事件草稿：8 个朝堂与军国题材的新事件，可直接粘贴进 content.js 的 EVENTS 数组。

const DRAFT_EVENTS = [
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
