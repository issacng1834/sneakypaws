import type { AdultForm, BreedId, CatStage } from './types';

export interface BreedInfo {
  id: BreedId;
  name: string;
  shortName: string;
  appearance: string;
  bonus: string;
}

export const BREED_LIST: BreedInfo[] = [
  {
    id: 'british_shorthair',
    name: '英國短毛貓（英短）',
    shortName: '英短',
    appearance: '圓頭發腮、藍灰毛＋銅金大眼',
    bonus: '觀察類功課獎勵加成 +35%',
  },
  {
    id: 'ragdoll',
    name: '布偶貓',
    shortName: '布偶',
    appearance: '長毛圍脖、海豹重點色面罩＋藍眼',
    bonus: '天生高魅力，串門討零食／偷食加成',
  },
  {
    id: 'orange_tabby',
    name: '港式大橘貓',
    shortName: '大橘',
    appearance: '橙白虎斑花紋、圓潤身形',
    bonus: '極度貪吃，食肉泥雙倍心情，體重極易上升',
  },
  {
    id: 'sphynx',
    name: '斯芬克斯無毛貓',
    shortName: '無毛貓',
    appearance: '粉嫩皺紋＋特大招風耳',
    bonus: '古靈精怪，功課較易觸發稀有道具',
  },
  {
    id: 'munchkin',
    name: '曼基康短腿貓',
    shortName: '短腿貓',
    appearance: '極短小短腿、行路搖擺',
    bonus: '靈活好動，公園搶魚乾反應加成',
  },
  {
    id: 'hk_stray',
    name: '香港唐貓（賓士／三花）',
    shortName: '香港唐貓',
    appearance: '黑白賓士或三色花紋',
    bonus: '體質強健不易生病，串門偷食成功率高',
  },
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

export const ITEM_INFO: Record<string, { name: string; icon: string; desc: string }> = {
  sunglasses: { name: '黑超', icon: '🕶️', desc: '氣場十足，功課金幣 +10%' },
  magnifier: { name: '放大鏡', icon: '🔍', desc: '觀察類功課學分 +20%' },
  bell: { name: '小鈴鐺', icon: '🔔', desc: '行路叮叮聲，減緩心情下跌' },
  detective_hat: { name: '偵探帽', icon: '🕵️', desc: '功課更易執到稀有道具' },
  bowtie: { name: '紳士領結', icon: '🎀', desc: '學園乖寶寶，學分 +25%' },
  fish_charm: { name: '鹹魚掛飾', icon: '🐟', desc: '好運加持，金幣 +30%' },
};

export const PARK_FUNNY_PHRASES = [
  '今日食咗肉泥未呀喵？',
  '好想偷食隔離屋個雪櫃！',
  '鏟屎官做咩仲未去鏟屎？',
  '凌晨三點跑酷隊集合！',
  '邊個有魚乾？分半條嚟啦～',
  '本喵只係毛鬆，唔係肥！',
];
