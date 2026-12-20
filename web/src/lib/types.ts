export type BreedId =
  | 'british_shorthair'
  | 'ragdoll'
  | 'orange_tabby'
  | 'sphynx'
  | 'munchkin'
  | 'hk_stray';

export type CatStage = 'egg' | 'kitten' | 'teen' | 'adult';
export type AdultForm = 'elegant' | 'king' | 'pancake';
export type CatExpression = 'breathing' | 'happy' | 'hungry' | 'sleeping';

export interface Player {
  academy_id: string;
  nickname: string;
  coins: number;
  credits: number;
  last_active_at: number;
  park_phrase: string;
  park_phrase_at: number;
  created_at: number;
}

export interface Cat {
  academy_id: string;
  name: string;
  breed: BreedId;
  variant: string;
  born_at: number;
  stage: CatStage;
  adult_form: AdultForm;
  hunger: number;
  mood: number;
  hygiene: number;
  weight: number;
  poop_count: number;
  is_sick: number;
  churu_used_today: number;
  churu_date: string;
  last_poop_at: number;
  last_settled_at: number;
  equipped_item: string | null;
}

export interface InventoryItem {
  id?: number;
  academy_id: string;
  item_id: string;
  quantity: number;
}

export interface DailyHomework {
  id: number;
  academy_id: string;
  hk_date: string;
  slot: number;
  template_id: string;
  title: string;
  category: string;
  duration_sec: number;
  status: 'available' | 'in_progress' | 'completed' | 'claimed';
  equipped_item: string | null;
  started_at: number | null;
  ends_at: number | null;
  diary_text: string | null;
  reward_coins: number;
  reward_credits: number;
  reward_item: string | null;
}

export interface RoomEvent {
  id: number;
  host_id: string;
  visitor_id: string;
  visitor_nickname: string;
  visitor_breed: BreedId;
  visitor_cat_name: string;
  event_type: 'steal_churu' | 'help_scoop' | 'thank_heart';
  status: 'pending' | 'caught' | 'succeeded' | 'acknowledged';
  created_at: number;
  expires_at: number;
  resolved_at: number | null;
  message: string;
}

export interface GuestbookEntry {
  id: number;
  host_id: string;
  visitor_id: string;
  visitor_nickname: string;
  visitor_breed: BreedId;
  action_type: string;
  message: string;
  created_at: number;
}

export interface ParkCat {
  academy_id: string;
  nickname: string;
  park_phrase: string;
  park_phrase_at: number;
  last_active_at: number;
  cat_name: string;
  breed: BreedId;
  variant: string;
  stage: CatStage;
  adult_form: AdultForm;
  equipped_item: string | null;
}

export interface ParkDuel {
  id: number;
  challenger_id: string;
  challenger_nickname: string;
  challenger_breed: BreedId;
  status: 'waiting' | 'finished';
  signal_at: number;
  expires_at: number;
  winner_id: string | null;
  winner_nickname: string | null;
  winner_reaction_ms: number | null;
  created_at: number;
}

export interface GameStatePayload {
  serverTime: number;
  player: Player;
  cat: Cat | null;
  inventory: InventoryItem[];
  homeworks: DailyHomework[];
  pendingEvents?: RoomEvent[];
  recentEvents?: RoomEvent[];
  guestbook?: GuestbookEntry[];
}
