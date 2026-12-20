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
  invited_by?: string | null;
  invite_count?: number;
  invite_title?: string | null;
  login_streak?: number;
  last_checkin_date?: string;
  last_parcel_date?: string;
}

export interface PhotoEntry {
  id: number;
  caption: string;
  breed: BreedId;
  stage: CatStage;
  createdAt: number;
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
  equipped_furniture?: string;
  active_effect?: string | null;
  effect_expires_at?: number;
  mbti?: string;
  photo_album?: string;
}

export interface InventoryItem {
  id?: number;
  academy_id: string;
  item_id: string;
  quantity: number;
}

export interface MaterialItem {
  id?: number;
  academy_id: string;
  material_code: string;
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
  event_type: 'steal_churu' | 'help_scoop' | 'thank_heart' | 'prank_cucumber' | 'prank_catnip';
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

export interface Playdate {
  id: number;
  host_id: string;
  guest_id: string;
  guest_nickname: string;
  guest_cat_name: string;
  guest_breed: BreedId;
  guest_variant: string;
  guest_stage: CatStage;
  guest_adult_form: AdultForm;
  guest_equipped_item: string | null;
  started_at: number;
  expires_at: number;
}

export interface GiftBox {
  id: number;
  sender_id: string;
  sender_nickname: string;
  recipient_id: string;
  item_type: 'inventory' | 'material';
  item_code: string;
  message: string;
  status: 'unopened' | 'opened';
  created_at: number;
}

export interface Expedition {
  id: number;
  academy_id: string;
  map_id: string;
  partner_id: string | null;
  partner_name: string | null;
  status: 'in_progress' | 'completed' | 'claimed';
  started_at: number;
  ends_at: number;
  loot_json: string | null;
  log_text: string | null;
}

export interface FleaListing {
  id: number;
  seller_room_id: string;
  seller_nickname: string;
  item_type: 'inventory' | 'material';
  item_code: string;
  price: number;
  status: string;
  created_at: number;
}

export interface Gang {
  gang_code: string;
  name: string;
  leader_id: string;
  total_credits: number;
  base_coins: number;
  unlocked_bg: string;
  weekly_title: string;
  created_at: number;
}

export interface GangMember {
  gang_code: string;
  academy_id: string;
  nickname: string;
  contributed_coins: number;
  contributed_credits: number;
  joined_at: number;
}

export interface MeowgramPost {
  id: number;
  academy_id: string;
  nickname: string;
  cat_name: string;
  breed: BreedId;
  mbti: string;
  hk_date: string;
  content: string;
  likes_count: number;
  comments_json: string;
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
  active_effect?: string | null;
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
  materials?: MaterialItem[];
  homeworks: DailyHomework[];
  pendingEvents?: RoomEvent[];
  recentEvents?: RoomEvent[];
  guestbook?: GuestbookEntry[];
  activePlaydate?: Playdate | null;
  unopenedGifts?: GiftBox[];
  activeExpedition?: Expedition | null;
  showOfflineNewspaper?: boolean;
}

export interface NewspaperHeadline {
  tag: string;
  text: string;
  targetId?: string;
}
