import type { CatBreed, Rarity, ThemeCategory } from './types';

export const BREED_CATALOG: Record<
  CatBreed,
  {
    nameZh: string;
    descZh: string;
    bodyColor: string;
    secondaryColor: string;
    earInner: string;
    eyeColor: string;
    pattern: 'solid' | 'bicolor' | 'calico' | 'tabby' | 'tuxedo';
  }
> = {
  british_shorthair: {
    nameZh: '藍灰色英短',
    descZh: '圓碌碌面珠墩，最鍾意喺暖桌打瞌睡',
    bodyColor: '#8d99ae',
    secondaryColor: '#b8c2d1',
    earInner: '#f4acb7',
    eyeColor: '#f4a261',
    pattern: 'solid',
  },
  ragdoll: {
    nameZh: '海豹重點色布偶',
    descZh: '藍寶石眼睛溫柔黏人，最愛梳毛呼嚕',
    bodyColor: '#f8f1e7',
    secondaryColor: '#6d594d',
    earInner: '#e8b4b8',
    eyeColor: '#3a86ff',
    pattern: 'bicolor',
  },
  calico: {
    nameZh: '幸運三花貓',
    descZh: '活潑好奇，尋寶眼光特別準！',
    bodyColor: '#fff8ef',
    secondaryColor: '#e76f51',
    earInner: '#f4acb7',
    eyeColor: '#2a9d8f',
    pattern: 'calico',
  },
  orange_tabby: {
    nameZh: '港式大橘貓',
    descZh: '茶餐廳常客，食罐罐永遠唔會嫌多',
    bodyColor: '#f4a261',
    secondaryColor: '#ffe8d6',
    earInner: '#f4acb7',
    eyeColor: '#e76f51',
    pattern: 'tabby',
  },
  tuxedo: {
    nameZh: '紳士賓士貓',
    descZh: '着住禮服咁款，成日扮打工仔巡邏',
    bodyColor: '#2b2d42',
    secondaryColor: '#edf2f4',
    earInner: '#e8b4b8',
    eyeColor: '#ffd166',
    pattern: 'tuxedo',
  },
};

export interface FurnitureDef {
  code: string;
  nameZh: string;
  theme: ThemeCategory;
  rarity: Rarity;
  incomeBonus: number;
  interactActionZh: string;
}

export const FURNITURE_CATALOG: Record<string, FurnitureDef> = {
  cloud_bed: { code: 'cloud_bed', nameZh: '軟綿綿雲朵貓窩', theme: 'cozy_wood', rarity: 'N', incomeBonus: 3, interactActionZh: '捲成一團喺雲朵貓窩發美夢' },
  persian_rug: { code: 'persian_rug', nameZh: '焦糖編織圓地氈', theme: 'cozy_wood', rarity: 'N', incomeBonus: 2, interactActionZh: '喺地氈上面碌嚟碌去曬肚皮' },
  cat_tree_3tier: { code: 'cat_tree_3tier', nameZh: '三層實木貓爬架', theme: 'cozy_wood', rarity: 'SR', incomeBonus: 9, interactActionZh: '一口氣跳上最高層貓爬架俯視全屋' },
  kotatsu_table: { code: 'kotatsu_table', nameZh: '和風暖桌', theme: 'sakura_washitsu', rarity: 'SR', incomeBonus: 10, interactActionZh: '鑽入暖桌被窩淨係露個頭出嚟' },
  mandarin_basket: { code: 'mandarin_basket', nameZh: '甜蜜柑竹籃', theme: 'sakura_washitsu', rarity: 'N', incomeBonus: 4, interactActionZh: '對住竹籃入面粒柑好奇聞嚟聞去' },
  lucky_maneki: { code: 'lucky_maneki', nameZh: '開運金招財貓', theme: 'sakura_washitsu', rarity: 'R', incomeBonus: 7, interactActionZh: '對住招財貓一齊舉起肉球招財' },
  sakura_bonsai: { code: 'sakura_bonsai', nameZh: '粉櫻盆景', theme: 'sakura_washitsu', rarity: 'R', incomeBonus: 6, interactActionZh: '伸手撥落幾片飄落嘅櫻花花瓣' },
  milk_tea_table: { code: 'milk_tea_table', nameZh: '冰室絲襪奶茶枱', theme: 'hk_cafe', rarity: 'SR', incomeBonus: 10, interactActionZh: '坐上冰室卡位等緊杯熱奶茶少甜' },
  hk_booth_sofa: { code: 'hk_booth_sofa', nameZh: '懷舊綠色卡位梳化', theme: 'hk_cafe', rarity: 'R', incomeBonus: 7, interactActionZh: '舒舒服服癱喺綠色卡位嘆下午茶' },
  hk_neon_sign: { code: 'hk_neon_sign', nameZh: '「喵記冰室」霓虹燈牌', theme: 'hk_cafe', rarity: 'SSR', incomeBonus: 14, interactActionZh: '喺閃耀霓虹燈牌下擺出港產片主角甫士' },
  rwb_trunk: { code: 'rwb_trunk', nameZh: '紅白藍帆布儲物箱', theme: 'hk_cafe', rarity: 'N', incomeBonus: 4, interactActionZh: '跳入紅白藍袋入面扮神秘包裹' },
  fishing_bucket: { code: 'fishing_bucket', nameZh: '海濱魚乾小木桶', theme: 'midnight_diner', rarity: 'R', incomeBonus: 6, interactActionZh: '趴喺木桶邊數緊入面有幾多條魚乾' },
  ramen_counter: { code: 'ramen_counter', nameZh: '深夜食堂拉麵吧枱', theme: 'midnight_diner', rarity: 'SSR', incomeBonus: 15, interactActionZh: '企上高腳凳扮深夜拉麵店長' },
  lantern_string: { code: 'lantern_string', nameZh: '和風紅燈籠掛飾', theme: 'midnight_diner', rarity: 'R', incomeBonus: 6, interactActionZh: '仰望暖黃紅燈籠發呆' },
  giant_cat_wheel: { code: 'giant_cat_wheel', nameZh: '巨型貓咪跑輪', theme: 'sport_gym', rarity: 'SSR', incomeBonus: 14, interactActionZh: '衝上巨型跑輪瘋狂奔跑減肥' },
  mini_dumbbell_rack: { code: 'mini_dumbbell_rack', nameZh: '迷你啞鈴架', theme: 'sport_gym', rarity: 'R', incomeBonus: 7, interactActionZh: '用前爪推郁迷你啞鈴練肉球肌力' },
  champion_trophy_cabinet: { code: 'champion_trophy_cabinet', nameZh: '冠軍獎盃櫃', theme: 'sport_gym', rarity: 'SR', incomeBonus: 11, interactActionZh: '對住金色獎盃抹呀抹照鏡' },
  couple_heart_hammock: { code: 'couple_heart_hammock', nameZh: '雙人愛心吊床', theme: 'couple_limited', rarity: 'SR', incomeBonus: 12, interactActionZh: '喺愛心吊床上面左右搖曳等好友一齊訓' },
  twin_star_bed: { code: 'twin_star_bed', nameZh: '雙子星連體貓窩', theme: 'couple_limited', rarity: 'SSR', incomeBonus: 16, interactActionZh: '縮入雙子星軟墊同拍檔頭貼頭' },
};

export const ACCESSORY_CATALOG: Record<string, { code: string; nameZh: string; rarity: Rarity; emoji: string }> = {
  red_collar: { code: 'red_collar', nameZh: '紅鈴鐺項圈', rarity: 'N', emoji: '🔔' },
  strawberry_beanie: { code: 'strawberry_beanie', nameZh: '士多啤梨毛冷帽', rarity: 'R', emoji: '🍓' },
  beret_hat: { code: 'beret_hat', nameZh: '奶茶畫家帽', rarity: 'R', emoji: '🎨' },
  sakura_scarf: { code: 'sakura_scarf', nameZh: '櫻花領巾', rarity: 'R', emoji: '🌸' },
  sport_headband: { code: 'sport_headband', nameZh: '運動活力頭帶', rarity: 'SR', emoji: '🏃' },
  retro_sunglasses: { code: 'retro_sunglasses', nameZh: '港產復古墨鏡', rarity: 'SR', emoji: '🕶️' },
  lucky_bell: { code: 'lucky_bell', nameZh: '開運金鈴', rarity: 'SR', emoji: '🪙' },
  fortune_cape: { code: 'fortune_cape', nameZh: '招財小披風', rarity: 'SSR', emoji: '🧣' },
};

export const STRAY_CATS_CATALOG = [
  {
    code: 'stray_kotatsu',
    nameZh: '暖桌蜜柑大叔貓',
    titleZh: '和室長老',
    requiredFurniture: ['kotatsu_table', 'mandarin_basket', 'lucky_maneki'],
    clueZh: '擺齊【和風暖桌】＋【甜蜜柑竹籃】＋【開運金招財貓】',
    mementoNameZh: '剝好皮嘅甜蜜柑',
    mementoDescZh: '大叔貓親手留低嘅多汁蜜柑，帶住淡淡冬日暖意。',
  },
  {
    code: 'stray_fisher',
    nameZh: '戴草帽嘅釣魚貓',
    titleZh: '大澳浪子',
    requiredFurniture: ['fishing_bucket', 'rwb_trunk'],
    clueZh: '擺齊【海濱魚乾小木桶】＋【紅白藍帆布儲物箱】',
    mementoNameZh: '大澳鹹魚木雕護符',
    mementoDescZh: '散發住海風味道嘅精緻小木雕，帶來滿滿魚乾好運。',
  },
  {
    code: 'stray_salaryman',
    nameZh: '着西裝拎公事包嘅社畜貓',
    titleZh: '中環加班王',
    requiredFurniture: ['hk_booth_sofa', 'milk_tea_table'],
    clueZh: '擺齊【懷舊綠色卡位梳化】＋【冰室絲襪奶茶枱】',
    mementoNameZh: '永不加班八達通套',
    mementoDescZh: '社畜貓羨慕你屋企太舒服而贈送嘅幸運卡套。',
  },
  {
    code: 'stray_milktea',
    nameZh: '茶餐廳奶茶貓',
    titleZh: '水吧師傅',
    requiredFurniture: ['milk_tea_table', 'hk_neon_sign'],
    clueZh: '擺齊【冰室絲襪奶茶枱】＋【「喵記冰室」霓虹燈牌】',
    mementoNameZh: '迷你黑白淡奶罐',
    mementoDescZh: '港式茶記靈魂象徵，搖一搖好似仲有奶香。',
  },
  {
    code: 'stray_ramen',
    nameZh: '深夜拉麵師傅貓',
    titleZh: '屋台大將',
    requiredFurniture: ['ramen_counter', 'lucky_maneki'],
    clueZh: '擺齊【深夜食堂拉麵吧枱】＋【開運金招財貓】',
    mementoNameZh: '秘製豚骨湯杓',
    mementoDescZh: '刻住肉球印記嘅小木杓，夜深肚餓時睇到都覺得暖。',
  },
  {
    code: 'stray_athlete',
    nameZh: '海濱馬拉松健將貓',
    titleZh: '維港飛毛腿',
    requiredFurniture: ['giant_cat_wheel', 'champion_trophy_cabinet'],
    clueZh: '擺齊【巨型貓咪跑輪】＋【冠軍獎盃櫃】',
    mementoNameZh: '純金貓肉球獎牌',
    mementoDescZh: '閃閃發亮嘅跑步紀念獎牌，上面寫住「今日都要元氣滿滿」。',
  },
];

export const OUTING_AREAS = [
  { id: 'victoria_promenade', nameZh: '維港海濱長廊', durationLabel: '2 小時', rewardLabel: '90–150🪙・飾品機率' },
  { id: 'mongkok_market', nameZh: '旺角雀仔街夜市', durationLabel: '3 小時', rewardLabel: '130–220🪙・碎片＋魚乾' },
  { id: 'tai_o_village', nameZh: '大澳棚屋漁村', durationLabel: '4 小時', rewardLabel: '180–300🪙・高機率稀有飾品' },
];

export const IAP_PRODUCTS = [
  { id: 'com.sneakypaws.noads', nameZh: '永久免廣告特權', descZh: '即時送 80💎！以後離線翻倍、免費抽獎與加速尋寶免播廣告一鍵秒領', priceUsd: 'USD 3.99', badge: '終身超值' },
  { id: 'com.sneakypaws.monthly_card', nameZh: '貓奴月卡（30日）', descZh: '開通即送 120💎，每日再領 25💎 ＋ 2 家具碎片', priceUsd: 'USD 4.99', badge: '每日派鑽' },
  { id: 'com.sneakypaws.gems_60', nameZh: '閃亮寶石小袋（60💎）', descZh: '輕鬆體驗寶石家具盲盒', priceUsd: 'USD 0.99', badge: '入門首選' },
  { id: 'com.sneakypaws.gems_330', nameZh: '豪華寶石禮盒（330💎）', descZh: '足夠一次十連抽＋保底 SR/SSR', priceUsd: 'USD 4.99', badge: '十連必備' },
  { id: 'com.sneakypaws.gems_1090', nameZh: '皇室貓奴寶庫（1090💎）', descZh: '海量寶石橫掃全套主題盲盒', priceUsd: 'USD 14.99', badge: '最抵之選' },
];

export const RARITY_BADGE: Record<Rarity, { label: string; color: string }> = {
  N: { label: 'N 普通', color: 'bg-stone-200 text-stone-700' },
  R: { label: 'R 精緻', color: 'bg-sky-100 text-sky-700' },
  SR: { label: 'SR 稀有', color: 'bg-purple-100 text-purple-700' },
  SSR: { label: 'SSR 傳說', color: 'bg-amber-100 text-amber-800' },
};
