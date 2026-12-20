import type { BreedId } from './types';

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
  rarity: 'common' | 'rare';
  bonusText: string;
}

export const ITEMS: Record<string, ItemMeta> = {
  sunglasses: { id: 'sunglasses', name: '黑超', rarity: 'common', bonusText: '氣場 +15%，功課金幣 +10%' },
  magnifier: { id: 'magnifier', name: '放大鏡', rarity: 'common', bonusText: '觀察類功課學分 +20%' },
  bell: { id: 'bell', name: '小鈴鐺', rarity: 'common', bonusText: '賣萌必備，心情消耗減緩' },
  detective_hat: { id: 'detective_hat', name: '偵探帽', rarity: 'rare', bonusText: '功課稀有道具機率提升' },
  bowtie: { id: 'bowtie', name: '紳士領結', rarity: 'rare', bonusText: '全功課學分 +25%' },
  fish_charm: { id: 'fish_charm', name: '鹹魚掛飾', rarity: 'rare', bonusText: '氣運加持，金幣獎勵 +30%' },
};

export const STARTER_ITEMS = ['sunglasses', 'magnifier', 'bell'];

export interface HomeworkTemplate {
  id: string;
  title: string;
  category: 'observe' | 'patrol' | 'gossip' | 'fitness' | 'art';
  durationSec: number;
  baseCoins: number;
  baseCredits: number;
}

export const HOMEWORK_POOL: HomeworkTemplate[] = [
  {
    id: 'mirror_stare',
    title: '對住鏡子練習霸氣眼神（30分鐘）',
    category: 'observe',
    durationSec: 1800,
    baseCoins: 35,
    baseCredits: 18,
  },
  {
    id: 'invisible_monster',
    title: '巡邏屋企捉隱形怪獸（45分鐘）',
    category: 'patrol',
    durationSec: 2700,
    baseCoins: 50,
    baseCredits: 25,
  },
  {
    id: 'neighbor_gossip',
    title: '偷聽隔離屋講八卦（20分鐘）',
    category: 'gossip',
    durationSec: 1200,
    baseCoins: 28,
    baseCredits: 15,
  },
  {
    id: 'pigeon_watch',
    title: '喺窗台數樓下有幾多隻白鴿（25分鐘）',
    category: 'observe',
    durationSec: 1500,
    baseCoins: 32,
    baseCredits: 16,
  },
  {
    id: 'cardboard_fort',
    title: '研究快遞紙皮箱嘅建築力學（30分鐘）',
    category: 'art',
    durationSec: 1800,
    baseCoins: 36,
    baseCredits: 19,
  },
  {
    id: 'midnight_sprint',
    title: '模擬凌晨三點客廳跑酷熱身（15分鐘）',
    category: 'fitness',
    durationSec: 900,
    baseCoins: 24,
    baseCredits: 12,
  },
  {
    id: 'red_dot_theory',
    title: '撰寫《紅點點去咗邊》學術論文（40分鐘）',
    category: 'observe',
    durationSec: 2400,
    baseCoins: 46,
    baseCredits: 24,
  },
  {
    id: 'sofa_camouflage',
    title: '練習同梳化咕𠱸融為一體（20分鐘）',
    category: 'art',
    durationSec: 1200,
    baseCoins: 28,
    baseCredits: 15,
  },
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
    british_shorthair: `${catName} 圓碌碌嘅腮幫子配埋一雙銅金大眼，望實目標成粒鐘都唔眨眼，氣勢震懾全場！`,
    ragdoll: `${catName} 甩住一身飄逸長毛圍脖行過，路人見到佢對藍眼睛即刻心心眼，仲差啲想送多條魚乾！`,
    orange_tabby: `${catName} 做做下功課突然聞到茶餐廳蛋撻香，順便掃埋半包零食先心滿意足返嚟，肚腩又圓咗少少。`,
    sphynx: `${catName} 豎起對特大招風耳收聽四方八面嘅情報，古靈精怪咁喺轉角位執到好嘢返屋企！`,
    munchkin: `${catName} 踩住超短小短腿「噠噠噠」搖擺衝刺，雖然步幅細但轉彎靈活度滿分！`,
    hk_stray: `${catName} 發揮香港街頭老江湖本色，左閃右避避開晒啲麻煩，穩穩陣陣完成任務！`,
  };
  const foundText =
    rewardItem && ITEMS[rewardItem]
      ? ` 臨返屋企前仲順便執到【${ITEMS[rewardItem].name}】！`
      : '';
  return `今日帶住【${itemLabel}】出門做「${templateTitle}」。${breedFlavor[breed]}${foundText}`;
}
