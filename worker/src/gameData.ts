import type { BreedId, CatRow, PlayerRow } from './types';

export interface BreedMeta {
  id: BreedId;
  name: string;
  shortName: string;
  traitTitle: string;
  bonusDesc: string;
}

export const BREEDS: Record<BreedId, BreedMeta> = {
  british_shorthair: {
    id: 'british_shorthair',
    name: '英國短毛貓（英短）',
    shortName: '英短',
    traitTitle: '圓頭發腮・銅金大眼',
    bonusDesc: '觀察類功課獎勵 +35%',
  },
  ragdoll: {
    id: 'ragdoll',
    name: '布偶貓',
    shortName: '布偶',
    traitTitle: '長毛圍脖・海豹重點色',
    bonusDesc: '天生高魅力，串門討零食／偷食加成',
  },
  orange_tabby: {
    id: 'orange_tabby',
    name: '港式大橘貓',
    shortName: '大橘',
    traitTitle: '橙白虎斑・十橘九胖',
    bonusDesc: '極度貪吃，食肉泥雙倍心情，體重極易上升',
  },
  sphynx: {
    id: 'sphynx',
    name: '斯芬克斯無毛貓',
    shortName: '無毛貓',
    traitTitle: '粉嫩皺紋・特大招風耳',
    bonusDesc: '古靈精怪，功課較易觸發稀有道具',
  },
  munchkin: {
    id: 'munchkin',
    name: '曼基康短腿貓',
    shortName: '短腿貓',
    traitTitle: '極短小短腿・行路搖擺',
    bonusDesc: '靈活好動，公園搶魚乾反應 -60ms 加成',
  },
  hk_stray: {
    id: 'hk_stray',
    name: '香港唐貓',
    shortName: '香港唐貓',
    traitTitle: '賓士／三花・街頭智慧',
    bonusDesc: '體質強健不易生病，串門偷食成功率高',
  },
};

export interface ItemMeta {
  id: string;
  name: string;
  rarity: 'common' | 'rare' | 'gacha';
  price: number;
  category: 'accessory' | 'furniture' | 'prank' | 'consumable';
  bonusText: string;
}

export const ITEMS: Record<string, ItemMeta> = {
  // Accessories
  sunglasses: { id: 'sunglasses', name: '黑超', rarity: 'common', price: 60, category: 'accessory', bonusText: '氣場 +15%，功課金幣 +10%' },
  magnifier: { id: 'magnifier', name: '放大鏡', rarity: 'common', price: 60, category: 'accessory', bonusText: '觀察類功課學分 +20%' },
  bell: { id: 'bell', name: '小鈴鐺', rarity: 'common', price: 50, category: 'accessory', bonusText: '賣萌必備，心情消耗減緩' },
  detective_hat: { id: 'detective_hat', name: '偵探帽', rarity: 'rare', price: 110, category: 'accessory', bonusText: '功課稀有道具機率提升' },
  bowtie: { id: 'bowtie', name: '紳士領結', rarity: 'rare', price: 110, category: 'accessory', bonusText: '全功課學分 +25%' },
  fish_charm: { id: 'fish_charm', name: '鹹魚掛飾', rarity: 'rare', price: 120, category: 'accessory', bonusText: '氣運加持，金幣獎勵 +30%' },
  crown_mini: { id: 'crown_mini', name: '迷你皇冠', rarity: 'gacha', price: 180, category: 'accessory', bonusText: '貴族氣派，扭蛋／商店限定' },
  rwb_scarf: { id: 'rwb_scarf', name: '紅白藍領巾', rarity: 'common', price: 75, category: 'accessory', bonusText: '港味十足！公園人氣 +100%' },
  fish_headband: { id: 'fish_headband', name: '魚乾頭飾', rarity: 'gacha', price: 140, category: 'accessory', bonusText: '望梅止渴，可愛度爆表' },
  star_glasses: { id: 'star_glasses', name: '星星眼鏡', rarity: 'gacha', price: 160, category: 'accessory', bonusText: '巨星登場，扭蛋限定' },

  // Furniture
  cardboard_box: { id: 'cardboard_box', name: '快遞紙皮箱', rarity: 'common', price: 70, category: 'furniture', bonusText: '點擊貓咪會鑽入去只露一對眼！' },
  cat_tree: { id: 'cat_tree', name: '豪華貓爬架', rarity: 'rare', price: 150, category: 'furniture', bonusText: '貓屋豪華地標，點擊跳上去玩' },
  lucky_cat: { id: 'lucky_cat', name: '招財貓擺設', rarity: 'rare', price: 140, category: 'furniture', bonusText: '金光閃閃好意頭' },
  retro_fan: { id: 'retro_fan', name: '復古風扇', rarity: 'common', price: 85, category: 'furniture', bonusText: '懷舊屋邨必備涼風' },
  neon_sign: { id: 'neon_sign', name: '港式霓虹燈牌', rarity: 'gacha', price: 200, category: 'furniture', bonusText: '夜晚亮起超型霓虹「喵」字燈' },

  // Pranks
  prank_cucumber: { id: 'prank_cucumber', name: '整蠱青瓜', rarity: 'common', price: 35, category: 'prank', bonusText: '偷偷放喺好友背後嚇到佢隻貓彈起' },
  prank_catnip: { id: 'prank_catnip', name: '超強貓薄荷', rarity: 'common', price: 40, category: 'prank', bonusText: '令好友隻貓進入嗨翻打滾狀態' },

  // Mystery Cookies (Consumables)
  mystery_cookie_giant: { id: 'mystery_cookie_giant', name: '神秘巨化餅乾', rarity: 'gacha', price: 0, category: 'consumable', bonusText: '食完變身巨無霸貓 30 分鐘' },
  mystery_cookie_rainbow: { id: 'mystery_cookie_rainbow', name: '神秘幻彩餅乾', rarity: 'gacha', price: 0, category: 'consumable', bonusText: '食完發光變色 30 分鐘' },
};

export const STARTER_ITEMS = ['sunglasses', 'magnifier', 'bell'];

export const GACHA_POOL = [
  'crown_mini',
  'fish_headband',
  'star_glasses',
  'neon_sign',
  'cat_tree',
  'mystery_cookie_giant',
  'mystery_cookie_rainbow',
  'rwb_scarf',
];

export interface MaterialMeta {
  code: string;
  name: string;
  kind: 'material' | 'dish' | 'dark_dish';
  effect?: string;
  desc: string;
}

export const MATERIALS: Record<string, MaterialMeta> = {
  fish_bone: { code: 'fish_bone', name: '脆炸魚骨', kind: 'material', desc: '海邊執到嘅香脆魚骨' },
  milk_tea_pearl: { code: 'milk_tea_pearl', name: '茶記黑糖珍珠', kind: 'material', desc: '茶餐廳門口執返嚟嘅彈牙珍珠' },
  egg_tart_crumb: { code: 'egg_tart_crumb', name: '酥皮蛋撻碎', kind: 'material', desc: '新鮮出爐香氣撲鼻' },
  dried_scallop: { code: 'dried_scallop', name: '街市瑤柱碎', kind: 'material', desc: '鮮味滿分嘅海味素材' },
  mystery_herb: { code: 'mystery_herb', name: '後巷神秘草', kind: 'material', desc: '唔知係貓薄荷定雜草…' },
  shiny_bottlecap: { code: 'shiny_bottlecap', name: '閃亮汽水蓋', kind: 'material', desc: '貓貓最愛踢嘅古怪垃圾' },
  sock_single: { code: 'sock_single', name: '失蹤嘅單隻襪', kind: 'material', desc: '點解永遠得返一隻？' },

  // Alchemy dishes
  royal_seafood_feast: { code: 'royal_seafood_feast', name: '豪華海鮮拼盤', kind: 'dish', desc: '飽食 +45、心情 +30' },
  hk_afternoon_tea: { code: 'hk_afternoon_tea', name: '港式下午茶大餐', kind: 'dish', desc: '飽食 +35、心情 +35' },
  catnip_sashimi: { code: 'catnip_sashimi', name: '貓薄荷刺身', kind: 'dish', effect: 'catnip_high', desc: '飽食 +30、心情 +40＋嗨翻 30 分鐘' },
  purple_dark_cuisine: { code: 'purple_dark_cuisine', name: '冒紫煙暗黑料理', kind: 'dark_dish', effect: 'ghost', desc: '食完變身「反色幽靈貓」30 分鐘！' },
};

export interface HkMapMeta {
  id: string;
  name: string;
  durationSec: number;
  pool: string[];
  desc: string;
}

export const HK_MAPS: Record<string, HkMapMeta> = {
  estate_alley: {
    id: 'estate_alley',
    name: '屋邨後巷',
    durationSec: 900,
    pool: ['mystery_herb', 'shiny_bottlecap', 'sock_single', 'fish_bone'],
    desc: '尋寶好去處，易執到神秘草同汽水蓋',
  },
  promenade: {
    id: 'promenade',
    name: '海濱長廊',
    durationSec: 900,
    pool: ['fish_bone', 'dried_scallop', 'shiny_bottlecap'],
    desc: '吹住海風散步，盛產魚骨與瑤柱碎',
  },
  cha_chaan_teng: {
    id: 'cha_chaan_teng',
    name: '茶餐廳門口',
    durationSec: 900,
    pool: ['milk_tea_pearl', 'egg_tart_crumb', 'mystery_herb'],
    desc: '香味四溢，專執蛋撻碎同珍珠',
  },
  wet_market: {
    id: 'wet_market',
    name: '街市魚檔',
    durationSec: 900,
    pool: ['dried_scallop', 'fish_bone', 'egg_tart_crumb'],
    desc: '魚檔阿姐最錫貓，海味素材極豐富',
  },
};

export interface HomeworkTemplate {
  id: string;
  title: string;
  category: 'observe' | 'patrol' | 'gossip' | 'fitness' | 'art';
  durationSec: number;
  baseCoins: number;
  baseCredits: number;
}

export const HOMEWORK_POOL: HomeworkTemplate[] = [
  { id: 'mirror_stare', title: '對住鏡子練習霸氣眼神（30分鐘）', category: 'observe', durationSec: 1800, baseCoins: 35, baseCredits: 18 },
  { id: 'invisible_monster', title: '巡邏屋企捉隱形怪獸（45分鐘）', category: 'patrol', durationSec: 2700, baseCoins: 50, baseCredits: 25 },
  { id: 'neighbor_gossip', title: '偷聽隔離屋講八卦（20分鐘）', category: 'gossip', durationSec: 1200, baseCoins: 28, baseCredits: 15 },
  { id: 'pigeon_watch', title: '喺窗台數樓下有幾多隻白鴿（25分鐘）', category: 'observe', durationSec: 1500, baseCoins: 32, baseCredits: 16 },
  { id: 'cardboard_fort', title: '研究快遞紙皮箱嘅建築力學（30分鐘）', category: 'art', durationSec: 1800, baseCoins: 36, baseCredits: 19 },
  { id: 'midnight_sprint', title: '模擬凌晨三點客廳跑酷熱身（15分鐘）', category: 'fitness', durationSec: 900, baseCoins: 24, baseCredits: 12 },
  { id: 'red_dot_theory', title: '撰寫《紅點點去咗邊》學術論文（40分鐘）', category: 'observe', durationSec: 2400, baseCoins: 46, baseCredits: 24 },
  { id: 'sofa_camouflage', title: '練習同梳化咕𠱸融為一體（20分鐘）', category: 'art', durationSec: 1200, baseCoins: 28, baseCredits: 15 },
];

export function generateHomeworkDiary(
  catName: string,
  breed: BreedId,
  templateTitle: string,
  equippedItem: string | null,
  rewardItem: string | null
): string {
  const itemLabel = equippedItem && ITEMS[equippedItem] ? ITEMS[equippedItem].name : '空手（肉球）';
  const breedFlavor: Record<BreedId, string> = {
    british_shorthair: `${catName} 圓碌碌嘅腮幫子配埋銅金大眼，望實目標成粒鐘都唔眨眼，氣勢震懾全場！`,
    ragdoll: `${catName} 甩住飄逸長毛圍脖行過，路人見到對藍眼睛即刻心心眼！`,
    orange_tabby: `${catName} 做做下功課突然聞到茶餐廳蛋撻香，掃埋半包零食先返嚟！`,
    sphynx: `${catName} 豎起對特大招風耳收聽四方八面嘅情報，喺轉角位執到好嘢！`,
    munchkin: `${catName} 踩住超短小短腿「噠噠噠」搖擺衝刺，靈活度滿分！`,
    hk_stray: `${catName} 發揮香港街頭老江湖本色，左閃右避穩陣完成任務！`,
  };
  const foundText =
    rewardItem && ITEMS[rewardItem]
      ? ` 臨返屋企前仲順便執到【${ITEMS[rewardItem].name}】！`
      : '';
  return `今日帶住【${itemLabel}】出門做「${templateTitle}」。${breedFlavor[breed]}${foundText}`;
}

export function computeMbti(cat: CatRow, player: PlayerRow): string {
  const eOrI = cat.mood >= 70 || cat.breed === 'ragdoll' || cat.breed === 'munchkin' ? 'E' : 'I';
  const nOrS = cat.breed === 'sphynx' || cat.breed === 'british_shorthair' ? 'N' : 'S';
  const fOrT = player.credits >= 80 ? 'T' : 'F';
  const jOrP = cat.hygiene >= 75 ? 'J' : 'P';
  return `${eOrI}${nOrS}${fOrT}${jOrP}`;
}

export function generateMeowgramPost(cat: CatRow, mbti: string): string {
  const lines = [
    `今日個奴才居然準時放糧，本 ${mbti} 主子勉為其難畀個 85 分啦。`,
    `喺窗邊望住隻白鴿發咗半個鐘呆，突然領悟到宇宙嘅盡頭係肉泥。 #${mbti}`,
    `提醒各位街坊：凌晨三點跑酷隊照常操練，歡迎帶埋紙皮箱入場！`,
    `今日照鏡覺得自己又靚咗，唔怪得連隔離屋隻貓都成日偷望我。`,
    `體重去到 ${cat.weight.toFixed(1)}kg 絕對係毛鬆，絕對唔係因為食太多！`,
  ];
  const idx = (cat.name.length + Math.round(cat.mood)) % lines.length;
  return lines[idx];
}
