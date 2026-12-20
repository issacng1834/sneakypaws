import type { AdultForm, BreedId, CatStage } from './types';

export interface BreedInfo {
  id: BreedId;
  name: string;
  shortName: string;
  appearance: string;
  bonus: string;
}

export const BREED_LIST: BreedInfo[] = [
  { id: 'british_shorthair', name: '英國短毛貓（英短）', shortName: '英短', appearance: '圓頭發腮、藍灰毛＋銅金大眼', bonus: '觀察類功課獎勵加成 +35%' },
  { id: 'ragdoll', name: '布偶貓', shortName: '布偶', appearance: '長毛圍脖、海豹重點色面罩＋藍眼', bonus: '天生高魅力，串門討零食／偷食加成' },
  { id: 'orange_tabby', name: '港式大橘貓', shortName: '大橘', appearance: '橙白虎斑花紋、圓潤身形', bonus: '極度貪吃，食肉泥雙倍心情，體重極易上升' },
  { id: 'sphynx', name: '斯芬克斯無毛貓', shortName: '無毛貓', appearance: '粉嫩皺紋＋特大招風耳', bonus: '古靈精怪，功課較易觸發稀有道具' },
  { id: 'munchkin', name: '曼基康短腿貓', shortName: '短腿貓', appearance: '極短小短腿、行路搖擺', bonus: '靈活好動，公園搶魚乾反應加成' },
  { id: 'hk_stray', name: '香港唐貓（賓士／三花）', shortName: '香港唐貓', appearance: '黑白賓士或三色花紋', bonus: '體質強健不易生病，串門偷食成功率高' },
];

export const BREED_MAP: Record<BreedId, BreedInfo> = Object.fromEntries(
  BREED_LIST.map((b) => [b.id, b])
) as Record<BreedId, BreedInfo>;

export const STAGE_LABELS: Record<CatStage, string> = {
  egg: '貓蛋期 (0h)',
  kitten: '幼貓期 (1h+)',
  teen: '少年期 (12h+)',
  adult: '成年期 (36h+)',
};

export const ADULT_FORM_LABELS: Record<AdultForm, string> = {
  elegant: '標準優雅型',
  king: '戴皇冠傲嬌貓王',
  pancake: '攤平貓餅大肥貓',
};

export interface ItemCatalogEntry {
  id: string;
  name: string;
  icon: string;
  price: number;
  category: 'accessory' | 'furniture' | 'prank' | 'consumable';
  desc: string;
}

export const ITEM_INFO: Record<string, ItemCatalogEntry> = {
  sunglasses: { id: 'sunglasses', name: '黑超', icon: '🕶️', price: 60, category: 'accessory', desc: '氣場十足，功課金幣 +10%' },
  magnifier: { id: 'magnifier', name: '放大鏡', icon: '🔍', price: 60, category: 'accessory', desc: '觀察類功課學分 +20%' },
  bell: { id: 'bell', name: '小鈴鐺', icon: '🔔', price: 50, category: 'accessory', desc: '行路叮叮聲，減緩心情下跌' },
  detective_hat: { id: 'detective_hat', name: '偵探帽', icon: '🕵️', price: 110, category: 'accessory', desc: '功課更易執到稀有道具' },
  bowtie: { id: 'bowtie', name: '紳士領結', icon: '🎀', price: 110, category: 'accessory', desc: '學園乖寶寶，學分 +25%' },
  fish_charm: { id: 'fish_charm', name: '鹹魚掛飾', icon: '🐟', price: 120, category: 'accessory', desc: '好運加持，金幣 +30%' },
  crown_mini: { id: 'crown_mini', name: '迷你皇冠', icon: '👑', price: 180, category: 'accessory', desc: '貴族氣派，商店／扭蛋限定' },
  rwb_scarf: { id: 'rwb_scarf', name: '紅白藍領巾', icon: '🧣', price: 75, category: 'accessory', desc: '港味十足！公園人氣爆燈' },
  fish_headband: { id: 'fish_headband', name: '魚乾頭飾', icon: '🐠', price: 140, category: 'accessory', desc: '可愛度爆表，扭蛋限定' },
  star_glasses: { id: 'star_glasses', name: '星星眼鏡', icon: '⭐', price: 160, category: 'accessory', desc: '巨星登場，扭蛋限定' },

  cardboard_box: { id: 'cardboard_box', name: '快遞紙皮箱', icon: '📦', price: 70, category: 'furniture', desc: '點擊貓貓會鑽入去只露一對眼！' },
  cat_tree: { id: 'cat_tree', name: '豪華貓爬架', icon: '🪵', price: 150, category: 'furniture', desc: '貓屋豪華地標，點擊跳上去玩' },
  lucky_cat: { id: 'lucky_cat', name: '招財貓擺設', icon: '🐱', price: 140, category: 'furniture', desc: '金光閃閃好意頭' },
  retro_fan: { id: 'retro_fan', name: '復古風扇', icon: '🌀', price: 85, category: 'furniture', desc: '懷舊屋邨必備涼風' },
  neon_sign: { id: 'neon_sign', name: '港式霓虹燈牌', icon: '🏮', price: 200, category: 'furniture', desc: '夜晚亮起超型霓虹「喵」字燈' },

  prank_cucumber: { id: 'prank_cucumber', name: '整蠱青瓜', icon: '🥒', price: 35, category: 'prank', desc: '放喺好友背後嚇到佢隻貓彈起' },
  prank_catnip: { id: 'prank_catnip', name: '超強貓薄荷', icon: '🌿', price: 40, category: 'prank', desc: '令好友隻貓嗨翻打滾' },

  mystery_cookie_giant: { id: 'mystery_cookie_giant', name: '神秘巨化餅乾', icon: '🍪', price: 0, category: 'consumable', desc: '食完變巨無霸 30 分鐘（扭蛋限定）' },
  mystery_cookie_rainbow: { id: 'mystery_cookie_rainbow', name: '神秘幻彩餅乾', icon: '🌈', price: 0, category: 'consumable', desc: '食完發光變色 30 分鐘（扭蛋限定）' },
};

export const MATERIAL_INFO: Record<string, { code: string; name: string; icon: string; kind: string; desc: string }> = {
  fish_bone: { code: 'fish_bone', name: '脆炸魚骨', icon: '🦴', kind: 'material', desc: '海邊執到嘅香脆魚骨' },
  milk_tea_pearl: { code: 'milk_tea_pearl', name: '茶記黑糖珍珠', icon: '🧋', kind: 'material', desc: '茶餐廳門口執到嘅彈牙珍珠' },
  egg_tart_crumb: { code: 'egg_tart_crumb', name: '酥皮蛋撻碎', icon: '🥧', kind: 'material', desc: '新鮮出爐香氣撲鼻' },
  dried_scallop: { code: 'dried_scallop', name: '街市瑤柱碎', icon: '🐚', kind: 'material', desc: '鮮味滿分海味素材' },
  mystery_herb: { code: 'mystery_herb', name: '後巷神秘草', icon: '🌱', kind: 'material', desc: '唔知係貓薄荷定雜草' },
  shiny_bottlecap: { code: 'shiny_bottlecap', name: '閃亮汽水蓋', icon: '🪙', kind: 'material', desc: '貓貓最愛踢嘅古怪垃圾' },
  sock_single: { code: 'sock_single', name: '失蹤單隻襪', icon: '🧦', kind: 'material', desc: '點解永遠得返一隻？' },

  royal_seafood_feast: { code: 'royal_seafood_feast', name: '豪華海鮮拼盤', icon: '🦞', kind: 'dish', desc: '飽食 +45、心情 +30' },
  hk_afternoon_tea: { code: 'hk_afternoon_tea', name: '港式下午茶大餐', icon: '🍰', kind: 'dish', desc: '飽食 +35、心情 +35' },
  catnip_sashimi: { code: 'catnip_sashimi', name: '貓薄荷刺身', icon: '🍣', kind: 'dish', desc: '飽食 +30、心情 +40＋嗨翻 30 分鐘' },
  purple_dark_cuisine: { code: 'purple_dark_cuisine', name: '冒紫煙暗黑料理', icon: '🟣', kind: 'dark_dish', desc: '食完變身反色幽靈貓 30 分鐘！' },
};

export const HK_MAPS = [
  { id: 'estate_alley', name: '屋邨後巷', icon: '🏘️', desc: '易執神秘草、汽水蓋' },
  { id: 'promenade', name: '海濱長廊', icon: '🌊', desc: '盛產魚骨與瑤柱碎' },
  { id: 'cha_chaan_teng', name: '茶餐廳門口', icon: '☕', desc: '專執蛋撻碎、黑糖珍珠' },
  { id: 'wet_market', name: '街市魚檔', icon: '🐟', desc: '海味素材極豐富' },
];

export const PARK_FUNNY_PHRASES = [
  '今日食咗肉泥未呀喵？',
  '好想偷食隔離屋個雪櫃！',
  '鏟屎官做咩仲未去鏟屎？',
  '凌晨三點跑酷隊集合！',
  '邊個有魚乾？分半條嚟啦～',
  '本喵只係毛鬆，唔係肥！',
];
