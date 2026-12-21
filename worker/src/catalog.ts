import type { CatBreed, Rarity, ThemeCategory } from './types';

export const BREED_CATALOG: Record<CatBreed, { nameZh: string; descZh: string }> = {
  british_shorthair: { nameZh: '藍灰色英短', descZh: '圓碌碌面珠墩，最鍾意喺暖桌打瞌睡' },
  ragdoll: { nameZh: '海豹重點色布偶', descZh: '藍寶石眼睛溫柔黏人，最愛梳毛呼嚕' },
  calico: { nameZh: '幸運三花貓', descZh: '活潑好奇，尋寶眼光特別準！' },
  orange_tabby: { nameZh: '港式大橘貓', descZh: '茶餐廳常客，食罐罐永遠唔會嫌多' },
  tuxedo: { nameZh: '紳士賓士貓', descZh: '着住禮服咁款，成日扮打工仔巡邏' },
};

export interface FurnitureDef {
  code: string;
  nameZh: string;
  theme: ThemeCategory;
  rarity: Rarity;
  defaultX: number;
  defaultY: number;
  defaultZ: number;
  incomeBonus: number;
  interactActionZh: string;
  diaryCaptionZh: string;
  inStandardPool: boolean;
  inSportPool?: boolean;
}

export const FURNITURE_CATALOG: Record<string, FurnitureDef> = {
  cloud_bed: {
    code: 'cloud_bed',
    nameZh: '軟綿綿雲朵貓窩',
    theme: 'cozy_wood',
    rarity: 'N',
    defaultX: 28,
    defaultY: 72,
    defaultZ: 2,
    incomeBonus: 3,
    interactActionZh: '捲成一團喺雲朵貓窩發美夢',
    diaryCaptionZh: '「呢張雲朵床軟到好似踩住棉花糖，今日決定唔起身住啦喵～」',
    inStandardPool: true,
  },
  persian_rug: {
    code: 'persian_rug',
    nameZh: '焦糖編織圓地氈',
    theme: 'cozy_wood',
    rarity: 'N',
    defaultX: 50,
    defaultY: 78,
    defaultZ: 1,
    incomeBonus: 2,
    interactActionZh: '喺地氈上面碌嚟碌去曬肚皮',
    diaryCaptionZh: '「地氈暖笠笠，啱晒本喵攤平變一張貓餅！」',
    inStandardPool: true,
  },
  cat_tree_3tier: {
    code: 'cat_tree_3tier',
    nameZh: '三層實木貓爬架',
    theme: 'cozy_wood',
    rarity: 'SR',
    defaultX: 78,
    defaultY: 56,
    defaultZ: 2,
    incomeBonus: 9,
    interactActionZh: '一口氣跳上最高層貓爬架俯視全屋',
    diaryCaptionZh: '「企喺三層貓爬架頂樓，成間屋都係本喵嘅領土！」',
    inStandardPool: true,
  },
  kotatsu_table: {
    code: 'kotatsu_table',
    nameZh: '和風暖桌',
    theme: 'sakura_washitsu',
    rarity: 'SR',
    defaultX: 50,
    defaultY: 66,
    defaultZ: 2,
    incomeBonus: 10,
    interactActionZh: '鑽入暖桌被窩淨係露個頭出嚟',
    diaryCaptionZh: '「暖桌係人類最偉大發明，鑽入去之後個靈魂已經融化咗…」',
    inStandardPool: true,
  },
  mandarin_basket: {
    code: 'mandarin_basket',
    nameZh: '甜蜜柑竹籃',
    theme: 'sakura_washitsu',
    rarity: 'N',
    defaultX: 38,
    defaultY: 72,
    defaultZ: 3,
    incomeBonus: 4,
    interactActionZh: '對住竹籃入面粒柑好奇聞嚟聞去',
    diaryCaptionZh: '「啲柑香噴噴但唔食得？等本喵幫手睇住佢哋啦！」',
    inStandardPool: true,
  },
  lucky_maneki: {
    code: 'lucky_maneki',
    nameZh: '開運金招財貓',
    theme: 'sakura_washitsu',
    rarity: 'R',
    defaultX: 65,
    defaultY: 58,
    defaultZ: 3,
    incomeBonus: 7,
    interactActionZh: '對住招財貓一齊舉起肉球招財',
    diaryCaptionZh: '「左舉右舉一齊招財！今日屋企個金幣碗應該會滿瀉！」',
    inStandardPool: true,
  },
  sakura_bonsai: {
    code: 'sakura_bonsai',
    nameZh: '粉櫻盆景',
    theme: 'sakura_washitsu',
    rarity: 'R',
    defaultX: 20,
    defaultY: 56,
    defaultZ: 2,
    incomeBonus: 6,
    interactActionZh: '伸手撥落幾片飄落嘅櫻花花瓣',
    diaryCaptionZh: '「有粉紅花瓣跌落鼻尖，忍唔住打咗個優雅嘅乞嗤～」',
    inStandardPool: true,
  },
  milk_tea_table: {
    code: 'milk_tea_table',
    nameZh: '冰室絲襪奶茶枱',
    theme: 'hk_cafe',
    rarity: 'SR',
    defaultX: 52,
    defaultY: 68,
    defaultZ: 2,
    incomeBonus: 10,
    interactActionZh: '坐上冰室卡位等緊杯熱奶茶少甜',
    diaryCaptionZh: '「夥計唔該，凍奶茶走甜加多舊菠蘿油，貓糧算落鏟屎官帳！」',
    inStandardPool: true,
  },
  hk_booth_sofa: {
    code: 'hk_booth_sofa',
    nameZh: '懷舊綠色卡位梳化',
    theme: 'hk_cafe',
    rarity: 'R',
    defaultX: 26,
    defaultY: 64,
    defaultZ: 2,
    incomeBonus: 7,
    interactActionZh: '舒舒服服癱喺綠色卡位嘆下午茶',
    diaryCaptionZh: '「卡位軟淋淋最啱打邊爐…唔係，最啱訓個靚覺！」',
    inStandardPool: true,
  },
  hk_neon_sign: {
    code: 'hk_neon_sign',
    nameZh: '「喵記冰室」霓虹燈牌',
    theme: 'hk_cafe',
    rarity: 'SSR',
    defaultX: 50,
    defaultY: 24,
    defaultZ: 1,
    incomeBonus: 14,
    interactActionZh: '喺閃耀霓虹燈牌下擺出港產片主角甫士',
    diaryCaptionZh: '「霓虹燈映住本喵啲鬍鬚，成條旺角最型就係我！」',
    inStandardPool: true,
  },
  rwb_trunk: {
    code: 'rwb_trunk',
    nameZh: '紅白藍帆布儲物箱',
    theme: 'hk_cafe',
    rarity: 'N',
    defaultX: 82,
    defaultY: 70,
    defaultZ: 2,
    incomeBonus: 4,
    interactActionZh: '跳入紅白藍袋入面扮神秘包裹',
    diaryCaptionZh: '「只要有紅白藍袋，邊度都係本喵嘅頭等艙！」',
    inStandardPool: true,
  },
  fishing_bucket: {
    code: 'fishing_bucket',
    nameZh: '海濱魚乾小木桶',
    theme: 'midnight_diner',
    rarity: 'R',
    defaultX: 18,
    defaultY: 74,
    defaultZ: 3,
    incomeBonus: 6,
    interactActionZh: '趴喺木桶邊數緊入面有幾多條魚乾',
    diaryCaptionZh: '「一條、兩條、三條…唔小心舔咗一啖桶邊都好香呀！」',
    inStandardPool: true,
  },
  ramen_counter: {
    code: 'ramen_counter',
    nameZh: '深夜食堂拉麵吧枱',
    theme: 'midnight_diner',
    rarity: 'SSR',
    defaultX: 56,
    defaultY: 63,
    defaultZ: 2,
    incomeBonus: 15,
    interactActionZh: '企上高腳凳扮深夜拉麵店長',
    diaryCaptionZh: '「歡迎光臨！今晚特備貓薄荷豚骨拉麵，限時免費加底！」',
    inStandardPool: true,
  },
  lantern_string: {
    code: 'lantern_string',
    nameZh: '和風紅燈籠掛飾',
    theme: 'midnight_diner',
    rarity: 'R',
    defaultX: 25,
    defaultY: 22,
    defaultZ: 3,
    incomeBonus: 6,
    interactActionZh: '仰望暖黃紅燈籠發呆',
    diaryCaptionZh: '「夜媽媽開住盞燈籠，成間屋好似日劇深夜食堂咁溫馨～」',
    inStandardPool: true,
  },
  giant_cat_wheel: {
    code: 'giant_cat_wheel',
    nameZh: '巨型貓咪跑輪',
    theme: 'sport_gym',
    rarity: 'SSR',
    defaultX: 74,
    defaultY: 62,
    defaultZ: 2,
    incomeBonus: 14,
    interactActionZh: '衝上巨型跑輪瘋狂奔跑減肥',
    diaryCaptionZh: '「跑輪轉到好似風火輪咁！今日一定瘦咗 0.01 克！」',
    inStandardPool: true,
    inSportPool: true,
  },
  mini_dumbbell_rack: {
    code: 'mini_dumbbell_rack',
    nameZh: '迷你啞鈴架',
    theme: 'sport_gym',
    rarity: 'R',
    defaultX: 34,
    defaultY: 74,
    defaultZ: 3,
    incomeBonus: 7,
    interactActionZh: '用前爪推郁迷你啞鈴練肉球肌力',
    diaryCaptionZh: '「舉起呢粒 50 克魚仔啞鈴，本喵距離大隻貓又近一步！」',
    inStandardPool: false,
    inSportPool: true,
  },
  champion_trophy_cabinet: {
    code: 'champion_trophy_cabinet',
    nameZh: '冠軍獎盃櫃',
    theme: 'sport_gym',
    rarity: 'SR',
    defaultX: 20,
    defaultY: 54,
    defaultZ: 2,
    incomeBonus: 11,
    interactActionZh: '對住金色獎盃抹呀抹照鏡',
    diaryCaptionZh: '「個獎盃反光映出本喵咁靚仔，忍唔住對住佢舔毛！」',
    inStandardPool: false,
    inSportPool: true,
  },
  couple_heart_hammock: {
    code: 'couple_heart_hammock',
    nameZh: '雙人愛心吊床',
    theme: 'couple_limited',
    rarity: 'SR',
    defaultX: 50,
    defaultY: 60,
    defaultZ: 2,
    incomeBonus: 12,
    interactActionZh: '喺愛心吊床上面左右搖曳等好友一齊訓',
    diaryCaptionZh: '「呢張愛心吊床有兩個位，快啲叫隔離隻貓過嚟一齊呼嚕！」',
    inStandardPool: false,
  },
  twin_star_bed: {
    code: 'twin_star_bed',
    nameZh: '雙子星連體貓窩',
    theme: 'couple_limited',
    rarity: 'SSR',
    defaultX: 50,
    defaultY: 70,
    defaultZ: 2,
    incomeBonus: 16,
    interactActionZh: '縮入雙子星軟墊同拍檔頭貼頭',
    diaryCaptionZh: '「兩隻貓黐埋一齊訓暖笠笠，幸福感爆燈呀喵！」',
    inStandardPool: false,
  },
};

export interface AccessoryDef {
  code: string;
  nameZh: string;
  rarity: Rarity;
}

export const ACCESSORY_CATALOG: Record<string, AccessoryDef> = {
  red_collar: { code: 'red_collar', nameZh: '紅鈴鐺項圈', rarity: 'N' },
  strawberry_beanie: { code: 'strawberry_beanie', nameZh: '士多啤梨毛冷帽', rarity: 'R' },
  beret_hat: { code: 'beret_hat', nameZh: '奶茶畫家帽', rarity: 'R' },
  sakura_scarf: { code: 'sakura_scarf', nameZh: '櫻花領巾', rarity: 'R' },
  sport_headband: { code: 'sport_headband', nameZh: '運動活力頭帶', rarity: 'SR' },
  retro_sunglasses: { code: 'retro_sunglasses', nameZh: '港產復古墨鏡', rarity: 'SR' },
  lucky_bell: { code: 'lucky_bell', nameZh: '開運金鈴', rarity: 'SR' },
  fortune_cape: { code: 'fortune_cape', nameZh: '招財小披風', rarity: 'SSR' },
};

export interface StrayCatDef {
  code: string;
  nameZh: string;
  titleZh: string;
  requiredFurniture: string[];
  clueZh: string;
  mementoNameZh: string;
  mementoDescZh: string;
}

export const STRAY_CATS_CATALOG: StrayCatDef[] = [
  {
    code: 'stray_kotatsu',
    nameZh: '暖桌蜜柑大叔貓',
    titleZh: '和室長老',
    requiredFurniture: ['kotatsu_table', 'mandarin_basket', 'lucky_maneki'],
    clueZh: '擺齊【和風暖桌】＋【甜蜜柑竹籃】＋【開運金招財貓】就會現身！',
    mementoNameZh: '剝好皮嘅甜蜜柑',
    mementoDescZh: '大叔貓親手留低嘅多汁蜜柑，帶住淡淡冬日暖意。',
  },
  {
    code: 'stray_fisher',
    nameZh: '戴草帽嘅釣魚貓',
    titleZh: '大澳浪子',
    requiredFurniture: ['fishing_bucket', 'rwb_trunk'],
    clueZh: '擺齊【海濱魚乾小木桶】＋【紅白藍帆布儲物箱】就會上岸拜訪！',
    mementoNameZh: '大澳鹹魚木雕護符',
    mementoDescZh: '散發住海風味道嘅精緻小木雕，據說會帶來滿滿魚乾好運。',
  },
  {
    code: 'stray_salaryman',
    nameZh: '着西裝拎公事包嘅社畜貓',
    titleZh: '中環加班王',
    requiredFurniture: ['hk_booth_sofa', 'milk_tea_table'],
    clueZh: '擺齊【懷舊綠色卡位梳化】＋【冰室絲襪奶茶枱】吸引佢嚟蛇王！',
    mementoNameZh: '永不加班八達通套',
    mementoDescZh: '社畜貓羨慕你屋企太舒服而贈送嘅幸運卡套。',
  },
  {
    code: 'stray_milktea',
    nameZh: '茶餐廳奶茶貓',
    titleZh: '水吧師傅',
    requiredFurniture: ['milk_tea_table', 'hk_neon_sign'],
    clueZh: '擺齊【冰室絲襪奶茶枱】＋【「喵記冰室」霓虹燈牌】就會嚟撞茶！',
    mementoNameZh: '迷你黑白淡奶罐',
    mementoDescZh: '港式茶記靈魂象徵，搖一搖好似仲有奶香。',
  },
  {
    code: 'stray_ramen',
    nameZh: '深夜拉麵師傅貓',
    titleZh: '屋台大將',
    requiredFurniture: ['ramen_counter', 'lucky_maneki'],
    clueZh: '擺齊【深夜食堂拉麵吧枱】＋【開運金招財貓】就會開檔！',
    mementoNameZh: '秘製豚骨湯杓',
    mementoDescZh: '刻住肉球印記嘅小木杓，夜深肚餓時睇到都覺得暖。',
  },
  {
    code: 'stray_athlete',
    nameZh: '海濱馬拉松健將貓',
    titleZh: '維港飛毛腿',
    requiredFurniture: ['giant_cat_wheel', 'champion_trophy_cabinet'],
    clueZh: '擺齊【巨型貓咪跑輪】＋【冠軍獎盃櫃】就會嚟切磋跑速！',
    mementoNameZh: '純金貓肉球獎牌',
    mementoDescZh: '閃閃發亮嘅跑步紀念獎牌，上面寫住「今日都要元氣滿滿」。',
  },
];

export const OUTING_AREAS = [
  {
    id: 'victoria_promenade',
    nameZh: '維港海濱長廊',
    durationMs: 2 * 3600 * 1000,
    minCoins: 90,
    maxCoins: 150,
    diaryTemplates: [
      '去維港吹海風睇天星小輪，仲遇到隻好客海鷗請我食餅乾碎！',
      '喺海濱長廊追住自己條影跑咗三個圈，路人都話我可愛到犯規～',
    ],
  },
  {
    id: 'mongkok_market',
    nameZh: '旺角雀仔街夜市',
    durationMs: 3 * 3600 * 1000,
    minCoins: 130,
    maxCoins: 220,
    diaryTemplates: [
      '喺霓虹燈牌下面巡邏，老闆話我幫手趕走咗隻飛蛾，賞咗袋魚乾！',
      '逛夜市見到好多靚靚燈籠，返到屋企仲念念不忘～',
    ],
  },
  {
    id: 'tai_o_village',
    nameZh: '大澳棚屋漁村',
    durationMs: 4 * 3600 * 1000,
    minCoins: 180,
    maxCoins: 300,
    diaryTemplates: [
      '沿住棚屋木橋散步，成條村嘅鹹魚香差啲令本喵唔想返屋企！',
      '坐喺碼頭等日落，順便執到閃令令嘅家具碎片返嚟送俾你！',
    ],
  },
];

export const CONTEST_THEMES = [
  { code: 'midnight_diner', nameZh: '雨夜深夜食堂', descZh: '暖黃燈籠配拉麵吧枱，治癒每一個夜歸靈魂' },
  { code: 'sakura_washitsu', nameZh: '櫻花和室', descZh: '粉嫩櫻花配和風暖桌，打造夢幻貓咪茶室' },
  { code: 'hk_cafe', nameZh: '懷舊港式冰室', descZh: '卡位梳化、絲襪奶茶與閃耀霓虹燈牌' },
  { code: 'sport_gym', nameZh: '活力貓咪運動房', descZh: '巨型跑輪配獎盃櫃，展現元氣滿滿生活態度' },
];

export const IAP_PRODUCTS: Record<string, { nameZh: string; priceUsd: string; type: 'no_ads' | 'monthly_card' | 'gems'; gems?: number }> = {
  'com.sneakypaws.noads': {
    nameZh: '永久免廣告特權',
    priceUsd: 'USD 3.99',
    type: 'no_ads',
    gems: 80,
  },
  'com.sneakypaws.monthly_card': {
    nameZh: '貓奴月卡（30日尊享）',
    priceUsd: 'USD 4.99',
    type: 'monthly_card',
    gems: 120,
  },
  'com.sneakypaws.gems_60': {
    nameZh: '閃亮寶石小袋（60💎）',
    priceUsd: 'USD 0.99',
    type: 'gems',
    gems: 60,
  },
  'com.sneakypaws.gems_330': {
    nameZh: '豪華寶石禮盒（330💎）',
    priceUsd: 'USD 4.99',
    type: 'gems',
    gems: 330,
  },
  'com.sneakypaws.gems_1090': {
    nameZh: '皇室貓奴寶庫（1090💎）',
    priceUsd: 'USD 14.99',
    type: 'gems',
    gems: 1090,
  },
};

export function getHkDateString(nowMs: number): string {
  return new Date(nowMs + 8 * 3600 * 1000).toISOString().slice(0, 10);
}

export function getHkWeekKey(nowMs: number): string {
  const hk = new Date(nowMs + 8 * 3600 * 1000);
  const startOfYear = new Date(Date.UTC(hk.getUTCFullYear(), 0, 1));
  const diffDays = Math.floor((hk.getTime() - startOfYear.getTime()) / 86_400_000);
  const weekNum = Math.floor(diffDays / 7) + 1;
  return `${hk.getUTCFullYear()}-W${String(weekNum).padStart(2, '0')}`;
}

export function getCurrentContestTheme(nowMs: number) {
  const hk = new Date(nowMs + 8 * 3600 * 1000);
  const weekIdx = Math.floor(hk.getTime() / (7 * 86_400_000));
  return CONTEST_THEMES[weekIdx % CONTEST_THEMES.length];
}
