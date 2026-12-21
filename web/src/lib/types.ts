export type CatBreed = 'british_shorthair' | 'ragdoll' | 'calico' | 'orange_tabby' | 'tuxedo';
export type CatStatus = 'idle' | 'sleeping' | 'outing' | 'interacting';
export type Rarity = 'N' | 'R' | 'SR' | 'SSR';
export type ThemeCategory = 'cozy_wood' | 'sakura_washitsu' | 'hk_cafe' | 'midnight_diner' | 'sport_gym' | 'couple_limited';

export interface UserState {
  id: string;
  nickname: string;
  apple_sub: string | null;
  invite_code: string;
  coins: number;
  fish: number;
  gems: number;
  gacha_tickets: number;
  sport_tickets: number;
  furniture_shards: number;
  glow_frame: number;
  no_ads: number;
  monthly_card_until: number;
  monthly_card_last_claim: string;
  free_ad_gacha_date: string;
  last_offline_claim: number;
  daily_like_date: string;
  has_sync_pin: boolean;
  sync_version: number;
  created_at: number;
}

export interface CatState {
  id: string;
  user_id: string;
  name: string;
  breed: CatBreed;
  hunger: number;
  mood: number;
  health: number;
  daily_steps: number;
  total_steps: number;
  last_step_date: string;
  accessory_id: string | null;
  owned_accessories_json: string;
  status: CatStatus;
  interacting_furniture_code: string | null;
  outing_ends_at: number | null;
  outing_area: string | null;
  last_decay_at: number;
}

export interface FurnitureItem {
  id: number;
  user_id: string;
  item_code: string;
  theme_category: ThemeCategory;
  rarity: Rarity;
  is_placed: number;
  pos_x: number;
  pos_y: number;
  layer_z: number;
  income_bonus: number;
  quantity: number;
}

export interface StrayDexEntry {
  id: number;
  user_id: string;
  stray_code: string;
  visit_count: number;
  memento_unlocked: number;
  last_visited_at: number;
}

export interface ActiveStrayVisitor {
  stray_code: string;
  nameZh: string;
  titleZh: string;
  mementoNameZh: string;
  mementoUnlocked: boolean;
}

export interface DiarySticker {
  id: string;
  emoji: string;
  x: number;
  y: number;
}

export interface ComicDiary {
  id: number;
  user_id: string;
  template_code: string;
  furniture_code: string | null;
  caption_zh: string;
  stickers_json: string;
  created_at: number;
}

export interface SharedNest {
  id: number;
  pair_code: string;
  user_a_id: string;
  user_b_id: string | null;
  intimacy_points: number;
  room_layout_json: string;
  last_care_date_a: string;
  last_care_date_b: string;
  updated_at: number;
  partner: {
    user_id: string;
    nickname: string;
    invite_code: string;
    cat: {
      name: string;
      breed: CatBreed;
      accessory_id: string | null;
      status: string;
    } | null;
  } | null;
}

export interface ContestEntry {
  id: number;
  user_id: string;
  week_key: string;
  theme_code: string;
  room_snapshot_json: string;
  votes_count: number;
  created_at: number;
}

export interface GameStatePayload {
  serverTime: number;
  hkDate: string;
  user: UserState;
  cat: CatState | null;
  furniture: FurnitureItem[];
  strayDex: StrayDexEntry[];
  activeStrayVisitor: ActiveStrayVisitor | null;
  diaries: ComicDiary[];
  sharedNest: SharedNest | null;
  pendingOffline: {
    minutes: number;
    coins: number;
    fish: number;
    furnitureBonusPct: number;
    vitalityAura: boolean;
  };
  contestInfo: {
    weekKey: string;
    theme: { code: string; nameZh: string; descZh: string };
    hasSubmitted: boolean;
    myVotes: number;
    dailyVotesCount: number;
  };
}
