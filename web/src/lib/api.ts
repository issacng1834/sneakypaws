import type {
  BreedId,
  Cat,
  DailyHomework,
  Expedition,
  FleaListing,
  GameStatePayload,
  Gang,
  GangMember,
  GiftBox,
  GuestbookEntry,
  InventoryItem,
  MaterialItem,
  MeowgramPost,
  ParkCat,
  ParkDuel,
  Player,
  RoomEvent,
} from './types';

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/$/, '');
const LOCAL_DB_KEY = 'sneakypaws_local_demo_v1';

export function isCloudMode(): boolean {
  return API_BASE.length > 0;
}

async function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });
  const data = (await res.json()) as T & { error?: string; is_locked?: boolean };
  if (res.status === 503 && data.is_locked) {
    const err = new Error(data.error || '系統維護鎖定中') as Error & { isLocked?: boolean };
    err.isLocked = true;
    throw err;
  }
  if (!res.ok) {
    throw new Error(data.error || '請求失敗');
  }
  return data;
}

// --- Local Demo Fallback (used only when NEXT_PUBLIC_API_URL is unset) ---
interface LocalStore {
  players: Record<string, Player>;
  cats: Record<string, Cat>;
  inventory: Record<string, InventoryItem[]>;
  homeworks: Record<string, DailyHomework[]>;
  guestbook: Record<string, GuestbookEntry[]>;
  pendingEvents: Record<string, RoomEvent[]>;
  duel: ParkDuel | null;
}

function getHkDate(now: number): string {
  return new Date(now + 8 * 3600 * 1000).toISOString().slice(0, 10);
}

function loadLocalStore(): LocalStore {
  const now = Date.now();
  const raw = typeof window !== 'undefined' ? window.localStorage.getItem(LOCAL_DB_KEY) : null;
  if (raw) {
    try {
      return JSON.parse(raw) as LocalStore;
    } catch {
      // reset below
    }
  }
  const hkDate = getHkDate(now);
  const npc1: Player = {
    academy_id: '888111',
    nickname: '旺角貓奴',
    coins: 240,
    credits: 135,
    last_active_at: now,
    park_phrase: '今日食咗肉泥未呀喵？',
    park_phrase_at: now,
    created_at: now - 40 * 3600 * 1000,
  };
  const npc2: Player = {
    academy_id: '666222',
    nickname: '銅鑼灣魚蛋',
    coins: 190,
    credits: 80,
    last_active_at: now,
    park_phrase: '本喵只係毛鬆，唔係肥！',
    park_phrase_at: now,
    created_at: now - 20 * 3600 * 1000,
  };
  const init: LocalStore = {
    players: { '888111': npc1, '666222': npc2 },
    cats: {
      '888111': {
        academy_id: '888111',
        name: '菠蘿包',
        breed: 'orange_tabby',
        variant: 'default',
        born_at: now - 40 * 3600 * 1000,
        stage: 'adult',
        adult_form: 'pancake',
        hunger: 76,
        mood: 90,
        hygiene: 82,
        weight: 6.9,
        poop_count: 2,
        is_sick: 0,
        churu_used_today: 0,
        churu_date: hkDate,
        last_poop_at: now - 3600 * 1000,
        last_settled_at: now,
        equipped_item: 'sunglasses',
      },
      '666222': {
        academy_id: '666222',
        name: '奶茶妹',
        breed: 'ragdoll',
        variant: 'default',
        born_at: now - 20 * 3600 * 1000,
        stage: 'teen',
        adult_form: 'elegant',
        hunger: 84,
        mood: 88,
        hygiene: 92,
        weight: 3.8,
        poop_count: 1,
        is_sick: 0,
        churu_used_today: 0,
        churu_date: hkDate,
        last_poop_at: now - 3600 * 1000,
        last_settled_at: now,
        equipped_item: 'bowtie',
      },
    },
    inventory: {},
    homeworks: {},
    guestbook: {
      '888111': [
        {
          id: 1,
          host_id: '888111',
          visitor_id: '666222',
          visitor_nickname: '銅鑼灣魚蛋',
          visitor_breed: 'ragdoll',
          action_type: 'help_scoop',
          message: '愛心幫手鏟走晒貓砂盆啲便便！做個好鄰居喵～',
          created_at: now - 600_000,
        },
      ],
    },
    pendingEvents: {},
    duel: null,
  };
  saveLocalStore(init);
  return init;
}

function saveLocalStore(store: LocalStore) {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(store));
  }
}

function ensureLocalHomeworks(store: LocalStore, academyId: string, now: number): DailyHomework[] {
  const hkDate = getHkDate(now);
  const existing = store.homeworks[academyId] || [];
  if (existing.length === 3 && existing[0].hk_date === hkDate) {
    // settle completed ones
    for (const hw of existing) {
      if (hw.status === 'in_progress' && hw.ends_at && now >= hw.ends_at) {
        hw.status = 'completed';
        hw.reward_coins = 40;
        hw.reward_credits = 20;
        hw.reward_item = 'detective_hat';
        const cat = store.cats[academyId];
        hw.diary_text = `${cat?.name || '貓貓'} 完成咗「${hw.title}」，仲順便執到【偵探帽】返嚟！`;
      }
    }
    return existing;
  }
  const fresh: DailyHomework[] = [
    {
      id: 101,
      academy_id: academyId,
      hk_date: hkDate,
      slot: 0,
      template_id: 'mirror_stare',
      title: '對住鏡子練習霸氣眼神（30分鐘）',
      category: 'observe',
      duration_sec: 1800,
      status: 'available',
      equipped_item: null,
      started_at: null,
      ends_at: null,
      diary_text: null,
      reward_coins: 0,
      reward_credits: 0,
      reward_item: null,
    },
    {
      id: 102,
      academy_id: academyId,
      hk_date: hkDate,
      slot: 1,
      template_id: 'invisible_monster',
      title: '巡邏屋企捉隱形怪獸（45分鐘）',
      category: 'patrol',
      duration_sec: 2700,
      status: 'available',
      equipped_item: null,
      started_at: null,
      ends_at: null,
      diary_text: null,
      reward_coins: 0,
      reward_credits: 0,
      reward_item: null,
    },
    {
      id: 103,
      academy_id: academyId,
      hk_date: hkDate,
      slot: 2,
      template_id: 'neighbor_gossip',
      title: '偷聽隔離屋講八卦（20分鐘）',
      category: 'gossip',
      duration_sec: 1200,
      status: 'available',
      equipped_item: null,
      started_at: null,
      ends_at: null,
      diary_text: null,
      reward_coins: 0,
      reward_credits: 0,
      reward_item: null,
    },
  ];
  store.homeworks[academyId] = fresh;
  return fresh;
}

function settleLocalCat(cat: Cat | null, player: Player, now: number): Cat | null {
  if (!cat) return null;
  const elapsedHours = Math.max(0, (now - cat.last_settled_at) / 3_600_000);
  const ageH = (now - cat.born_at) / 3_600_000;
  cat.stage = ageH < 1 ? 'egg' : ageH < 12 ? 'kitten' : ageH < 36 ? 'teen' : 'adult';
  if (cat.stage !== 'egg' && elapsedHours > 0.001) {
    cat.hunger = Math.max(0, Math.round((cat.hunger - elapsedHours * 6) * 10) / 10);
    cat.mood = Math.max(0, Math.round((cat.mood - elapsedHours * 4) * 10) / 10);
    cat.hygiene = Math.max(0, Math.round((cat.hygiene - elapsedHours * 3) * 10) / 10);
  }
  if (cat.stage === 'adult') {
    cat.adult_form = cat.weight >= 6.5 ? 'pancake' : player.credits >= 120 && cat.hygiene >= 70 ? 'king' : 'elegant';
  }
  cat.last_settled_at = now;
  return cat;
}

export const api = {
  async enter(nickname: string, academyId: string, invitedBy?: string): Promise<GameStatePayload> {
    if (isCloudMode()) {
      return fetchJson<GameStatePayload>('/api/auth/enter', {
        method: 'POST',
        body: JSON.stringify({ nickname, academyId, invitedBy }),
      });
    }
    const now = Date.now();
    const store = loadLocalStore();
    if (!store.players[academyId]) {
      store.players[academyId] = {
        academy_id: academyId,
        nickname,
        coins: 120,
        credits: 0,
        last_active_at: now,
        park_phrase: '',
        park_phrase_at: 0,
        created_at: now,
      };
      store.inventory[academyId] = [
        { academy_id: academyId, item_id: 'sunglasses', quantity: 1 },
        { academy_id: academyId, item_id: 'magnifier', quantity: 1 },
        { academy_id: academyId, item_id: 'bell', quantity: 1 },
      ];
    } else {
      store.players[academyId].nickname = nickname;
      store.players[academyId].last_active_at = now;
    }
    const player = store.players[academyId];
    const cat = settleLocalCat(store.cats[academyId] || null, player, now);
    const homeworks = ensureLocalHomeworks(store, academyId, now);
    saveLocalStore(store);
    return {
      serverTime: now,
      player,
      cat,
      inventory: store.inventory[academyId] || [],
      homeworks,
      pendingEvents: store.pendingEvents[academyId] || [],
      guestbook: store.guestbook[academyId] || [],
    };
  },

  async adopt(academyId: string, breed: BreedId, variant: string, catName: string): Promise<GameStatePayload> {
    if (isCloudMode()) {
      return fetchJson<GameStatePayload>('/api/cat/adopt', {
        method: 'POST',
        body: JSON.stringify({ academyId, breed, variant, catName }),
      });
    }
    const now = Date.now();
    const store = loadLocalStore();
    const cat: Cat = {
      academy_id: academyId,
      name: catName,
      breed,
      variant,
      born_at: now - 3600_000, // Demo starts ready as kitten if wanted? Actually keep 0h egg, user can watch it! Let's keep 0h egg.
      stage: 'egg',
      adult_form: 'elegant',
      hunger: 85,
      mood: 85,
      hygiene: 95,
      weight: 3.2,
      poop_count: 1,
      is_sick: 0,
      churu_used_today: 0,
      churu_date: getHkDate(now),
      last_poop_at: now,
      last_settled_at: now,
      equipped_item: null,
    };
    store.cats[academyId] = cat;
    const homeworks = ensureLocalHomeworks(store, academyId, now);
    saveLocalStore(store);
    return {
      serverTime: now,
      player: store.players[academyId],
      cat,
      inventory: store.inventory[academyId] || [],
      homeworks,
    };
  },

  async getState(academyId: string): Promise<GameStatePayload> {
    if (isCloudMode()) {
      return fetchJson<GameStatePayload>(`/api/state?academy_id=${encodeURIComponent(academyId)}`);
    }
    const now = Date.now();
    const store = loadLocalStore();
    const player = store.players[academyId];
    if (!player) throw new Error('請重新登入');
    player.last_active_at = now;
    const cat = settleLocalCat(store.cats[academyId] || null, player, now);
    const homeworks = ensureLocalHomeworks(store, academyId, now);
    // Keep NPCs fresh in demo
    if (store.players['888111']) store.players['888111'].last_active_at = now;
    if (store.players['666222']) store.players['666222'].last_active_at = now;
    saveLocalStore(store);
    return {
      serverTime: now,
      player,
      cat,
      inventory: store.inventory[academyId] || [],
      homeworks,
      pendingEvents: (store.pendingEvents[academyId] || []).filter(
        (e) => e.status === 'pending' && e.expires_at > now
      ),
      guestbook: store.guestbook[academyId] || [],
    };
  },

  async catAction(academyId: string, action: string, score?: number): Promise<GameStatePayload & { toast?: string }> {
    if (isCloudMode()) {
      return fetchJson<GameStatePayload & { toast?: string }>('/api/cat/action', {
        method: 'POST',
        body: JSON.stringify({ academyId, action, score }),
      });
    }
    const now = Date.now();
    const store = loadLocalStore();
    const player = store.players[academyId];
    const cat = store.cats[academyId];
    let toast = '';
    if (action === 'feed_kibble') {
      cat.hunger = Math.min(100, cat.hunger + 25);
      cat.mood = Math.min(100, cat.mood + 5);
      cat.weight = Math.round((cat.weight + (cat.breed === 'orange_tabby' ? 0.25 : 0.12)) * 100) / 100;
      toast = '餵咗「無穀物貓糧」，飽飽好滿足！';
    } else if (action === 'feed_churu') {
      if (cat.churu_used_today >= 2) throw new Error('今日已經食咗 2 條肉泥啦，聽日再食！');
      cat.churu_used_today += 1;
      cat.hunger = Math.min(100, cat.hunger + 15);
      cat.mood = Math.min(100, cat.mood + (cat.breed === 'orange_tabby' ? 40 : 20));
      cat.weight = Math.round((cat.weight + (cat.breed === 'orange_tabby' ? 0.45 : 0.18)) * 100) / 100;
      toast = cat.breed === 'orange_tabby' ? '大橘食肉泥雙倍開心！' : '食咗極品肉泥，心情大靚！';
    } else if (action === 'play_teaser') {
      const s = score || 3;
      cat.mood = Math.min(100, cat.mood + 10 + s * 2);
      cat.hunger = Math.max(0, cat.hunger - 4);
      player.coins += 5 + s * 2;
      player.credits += 3;
      toast = `玩逗貓棒撲撲樂命中 ${s} 次！賺到 ${5 + s * 2} 金幣！`;
    } else if (action === 'scoop_poop') {
      if (cat.poop_count <= 0) throw new Error('貓砂盆好乾淨，暫時無便便要鏟！');
      cat.poop_count = 0;
      cat.hygiene = Math.min(100, cat.hygiene + 22);
      cat.mood = Math.min(100, cat.mood + 8);
      player.coins += 6;
      toast = '鏟屎完成！貓砂盆香噴噴～';
    } else if (action === 'groom') {
      cat.hygiene = Math.min(100, cat.hygiene + 20);
      cat.mood = Math.min(100, cat.mood + 10);
      toast = cat.breed === 'sphynx' ? '幫無毛貓做完「溫水抹身護理」！' : '幫貓貓梳完毛，閃閃發亮！';
    } else if (action === 'cure') {
      if (player.coins < 20) throw new Error('金幣不足（需要 20 金幣）');
      player.coins -= 20;
      cat.is_sick = 0;
      cat.hygiene = Math.min(100, cat.hygiene + 20);
      toast = '睇完醫生精神晒！';
    }
    saveLocalStore(store);
    return {
      serverTime: now,
      toast,
      player,
      cat,
      inventory: store.inventory[academyId] || [],
      homeworks: ensureLocalHomeworks(store, academyId, now),
    };
  },

  async startHomework(academyId: string, homeworkId: number, equippedItem: string | null): Promise<GameStatePayload> {
    if (isCloudMode()) {
      return fetchJson<GameStatePayload>('/api/homework/start', {
        method: 'POST',
        body: JSON.stringify({ academyId, homeworkId, equippedItem }),
      });
    }
    const now = Date.now();
    const store = loadLocalStore();
    const hws = ensureLocalHomeworks(store, academyId, now);
    const hw = hws.find((h) => h.id === homeworkId);
    if (!hw) throw new Error('搵唔到功課');
    hw.status = 'in_progress';
    hw.equipped_item = equippedItem;
    hw.started_at = now;
    hw.ends_at = now + hw.duration_sec * 1000;
    if (store.cats[academyId]) store.cats[academyId].equipped_item = equippedItem;
    saveLocalStore(store);
    return {
      serverTime: now,
      player: store.players[academyId],
      cat: store.cats[academyId],
      inventory: store.inventory[academyId] || [],
      homeworks: hws,
    };
  },

  async claimHomework(academyId: string, homeworkId: number): Promise<GameStatePayload & { claimedHomework?: DailyHomework }> {
    if (isCloudMode()) {
      return fetchJson<GameStatePayload & { claimedHomework?: DailyHomework }>('/api/homework/claim', {
        method: 'POST',
        body: JSON.stringify({ academyId, homeworkId }),
      });
    }
    const now = Date.now();
    const store = loadLocalStore();
    const hws = ensureLocalHomeworks(store, academyId, now);
    const hw = hws.find((h) => h.id === homeworkId);
    if (!hw) throw new Error('搵唔到功課');
    hw.status = 'claimed';
    store.players[academyId].coins += hw.reward_coins;
    store.players[academyId].credits += hw.reward_credits;
    saveLocalStore(store);
    return {
      serverTime: now,
      claimedHomework: hw,
      player: store.players[academyId],
      cat: store.cats[academyId],
      inventory: store.inventory[academyId] || [],
      homeworks: hws,
    };
  },

  async visitRoom(academyId: string, targetId?: string): Promise<{
    serverTime: number;
    isOnline: boolean;
    hostPlayer: Player;
    hostCat: Cat;
    guestbook: GuestbookEntry[];
  }> {
    if (isCloudMode()) {
      const path = targetId
        ? `/api/visit/${encodeURIComponent(targetId)}?academy_id=${encodeURIComponent(academyId)}`
        : `/api/visit/random?academy_id=${encodeURIComponent(academyId)}`;
      return fetchJson(path);
    }
    const now = Date.now();
    const store = loadLocalStore();
    const id = targetId || (academyId === '888111' ? '666222' : '888111');
    const hostPlayer = store.players[id];
    const hostCat = store.cats[id];
    if (!hostPlayer || !hostCat) throw new Error('搵唔到呢位鄰居');
    return {
      serverTime: now,
      isOnline: now - hostPlayer.last_active_at <= 15_000,
      hostPlayer,
      hostCat,
      guestbook: store.guestbook[id] || [],
    };
  },

  async stealChuru(targetId: string, visitorId: string): Promise<{
    serverTime: number;
    mode: 'pending_catch' | 'resolved';
    eventId?: number;
    expiresAt?: number;
    outcome?: string;
    message: string;
  }> {
    if (isCloudMode()) {
      return fetchJson(`/api/visit/${encodeURIComponent(targetId)}/steal`, {
        method: 'POST',
        body: JSON.stringify({ visitorId }),
      });
    }
    const now = Date.now();
    const store = loadLocalStore();
    store.players[visitorId].coins += 12;
    saveLocalStore(store);
    return {
      serverTime: now,
      mode: 'resolved',
      outcome: 'succeeded',
      message: '偷食雪櫃肉泥成功！心情 +15，金幣 +12！（本機示範模式）',
    };
  },

  async checkEvent(eventId: number): Promise<{ serverTime: number; event: RoomEvent }> {
    return fetchJson(`/api/visit/event/${eventId}`);
  },

  async catchThief(eventId: number, hostId: string): Promise<{ serverTime: number; caught: boolean; message: string }> {
    if (isCloudMode()) {
      return fetchJson(`/api/visit/event/${eventId}/catch`, {
        method: 'POST',
        body: JSON.stringify({ hostId }),
      });
    }
    return { serverTime: Date.now(), caught: true, message: '當場抓包！嚇走咗偷食貓，獲得 15 金幣！' };
  },

  async helpScoop(targetId: string, visitorId: string): Promise<{ serverTime: number; message: string }> {
    if (isCloudMode()) {
      return fetchJson(`/api/visit/${encodeURIComponent(targetId)}/scoop`, {
        method: 'POST',
        body: JSON.stringify({ visitorId }),
      });
    }
    const store = loadLocalStore();
    if (store.cats[targetId]) store.cats[targetId].poop_count = 0;
    store.players[visitorId].coins += 10;
    store.players[visitorId].credits += 5;
    saveLocalStore(store);
    return { serverTime: Date.now(), message: '愛心幫手鏟屎完成！獲得 10 金幣同 5 學分！' };
  },

  async thankHelper(eventId: number, hostId: string): Promise<{ serverTime: number; message: string }> {
    if (isCloudMode()) {
      return fetchJson(`/api/visit/event/${eventId}/thank`, {
        method: 'POST',
        body: JSON.stringify({ hostId }),
      });
    }
    return { serverTime: Date.now(), message: '已向好鄰居派發心心感謝！' };
  },

  async getPark(academyId: string): Promise<{ serverTime: number; onlineCats: ParkCat[]; activeDuel: ParkDuel | null }> {
    if (isCloudMode()) {
      return fetchJson(`/api/park?academy_id=${encodeURIComponent(academyId)}`);
    }
    const now = Date.now();
    const store = loadLocalStore();
    const onlineCats: ParkCat[] = Object.values(store.players)
      .filter((p) => store.cats[p.academy_id] && now - p.last_active_at <= 60_000)
      .map((p) => {
        const c = store.cats[p.academy_id];
        return {
          academy_id: p.academy_id,
          nickname: p.nickname,
          park_phrase: p.park_phrase,
          park_phrase_at: p.park_phrase_at,
          last_active_at: p.last_active_at,
          cat_name: c.name,
          breed: c.breed,
          variant: c.variant,
          stage: c.stage,
          adult_form: c.adult_form,
          equipped_item: c.equipped_item,
        };
      });
    return { serverTime: now, onlineCats, activeDuel: store.duel };
  },

  async sendParkPhrase(academyId: string, phrase: string): Promise<{ serverTime: number; phrase: string }> {
    if (isCloudMode()) {
      return fetchJson('/api/park/phrase', {
        method: 'POST',
        body: JSON.stringify({ academyId, phrase }),
      });
    }
    const now = Date.now();
    const store = loadLocalStore();
    if (store.players[academyId]) {
      store.players[academyId].park_phrase = phrase;
      store.players[academyId].park_phrase_at = now;
      saveLocalStore(store);
    }
    return { serverTime: now, phrase };
  },

  async startParkDuel(academyId: string): Promise<{ serverTime: number; duel: ParkDuel }> {
    if (isCloudMode()) {
      return fetchJson('/api/park/duel/start', {
        method: 'POST',
        body: JSON.stringify({ academyId }),
      });
    }
    const now = Date.now();
    const store = loadLocalStore();
    const p = store.players[academyId];
    const c = store.cats[academyId];
    const duel: ParkDuel = {
      id: now,
      challenger_id: academyId,
      challenger_nickname: p.nickname,
      challenger_breed: c.breed,
      status: 'waiting',
      signal_at: now + 2200,
      expires_at: now + 7200,
      winner_id: null,
      winner_nickname: null,
      winner_reaction_ms: null,
      created_at: now,
    };
    store.duel = duel;
    saveLocalStore(store);
    return { serverTime: now, duel };
  },

  async tapParkDuel(academyId: string, duelId: number): Promise<{ serverTime: number; duel: ParkDuel }> {
    if (isCloudMode()) {
      return fetchJson('/api/park/duel/tap', {
        method: 'POST',
        body: JSON.stringify({ academyId, duelId }),
      });
    }
    const now = Date.now();
    const store = loadLocalStore();
    const duel = store.duel;
    if (!duel) throw new Error('對決已結束');
    if (now < duel.signal_at) throw new Error('未出魚乾就偷跑，犯規呀喵！');
    const c = store.cats[academyId];
    const rawMs = Math.max(60, now - duel.signal_at);
    const ms = Math.max(40, rawMs - (c.breed === 'munchkin' ? 60 : 0));
    duel.status = 'finished';
    duel.winner_id = academyId;
    duel.winner_nickname = store.players[academyId].nickname;
    duel.winner_reaction_ms = ms;
    store.players[academyId].coins += 25;
    saveLocalStore(store);
    return { serverTime: now, duel };
  },

  // --- v2 Extended APIs ---
  async buyShopItem(academyId: string, itemId: string): Promise<GameStatePayload & { toast?: string }> {
    return fetchJson('/api/shop/buy', {
      method: 'POST',
      body: JSON.stringify({ academyId, itemId }),
    });
  },

  async equipWardrobe(academyId: string, itemId: string, kind: 'accessory' | 'furniture'): Promise<GameStatePayload> {
    return fetchJson('/api/wardrobe/equip', {
      method: 'POST',
      body: JSON.stringify({ academyId, itemId, kind }),
    });
  },

  async spinGacha(academyId: string): Promise<GameStatePayload & { wonItem?: { id: string; name: string } }> {
    return fetchJson('/api/gacha/spin', {
      method: 'POST',
      body: JSON.stringify({ academyId }),
    });
  },

  async useConsumable(academyId: string, source: 'inventory' | 'material', code: string): Promise<GameStatePayload & { toast?: string }> {
    return fetchJson('/api/consumable/use', {
      method: 'POST',
      body: JSON.stringify({ academyId, source, code }),
    });
  },

  async savePhoto(academyId: string, caption: string): Promise<GameStatePayload & { toast?: string }> {
    return fetchJson('/api/photo/save', {
      method: 'POST',
      body: JSON.stringify({ academyId, caption }),
    });
  },

  async submitMinigame(academyId: string, game: 'push_cup' | 'swat_fur' | 'dream_runner', score: number): Promise<GameStatePayload & { toast?: string }> {
    return fetchJson('/api/minigame/submit', {
      method: 'POST',
      body: JSON.stringify({ academyId, game, score }),
    });
  },

  async invitePlaydate(hostId: string, friendId: string): Promise<{ serverTime: number; message: string }> {
    return fetchJson('/api/playdate/invite', {
      method: 'POST',
      body: JSON.stringify({ hostId, friendId }),
    });
  },

  async sendPrank(targetId: string, visitorId: string, prankId: 'prank_cucumber' | 'prank_catnip'): Promise<{ serverTime: number; message: string }> {
    return fetchJson(`/api/visit/${encodeURIComponent(targetId)}/prank`, {
      method: 'POST',
      body: JSON.stringify({ visitorId, prankId }),
    });
  },

  async dismissEvent(eventId: number): Promise<{ ok: boolean }> {
    return fetchJson(`/api/visit/event/${eventId}/dismiss`, { method: 'POST', body: '{}' });
  },

  async sendGift(senderId: string, recipientId: string, itemType: 'inventory' | 'material', itemCode: string, message: string): Promise<{ message: string }> {
    return fetchJson('/api/gift/send', {
      method: 'POST',
      body: JSON.stringify({ senderId, recipientId, itemType, itemCode, message }),
    });
  },

  async openGift(giftId: number, recipientId: string): Promise<{ gift: GiftBox; itemLabel: string }> {
    return fetchJson(`/api/gift/${giftId}/open`, {
      method: 'POST',
      body: JSON.stringify({ recipientId }),
    });
  },

  async startExpedition(academyId: string, mapId: string, partnerId?: string): Promise<{ expedition: Expedition }> {
    return fetchJson('/api/expedition/start', {
      method: 'POST',
      body: JSON.stringify({ academyId, mapId, partnerId }),
    });
  },

  async claimExpedition(academyId: string, expeditionId: number): Promise<{ logText: string; materials: MaterialItem[] }> {
    return fetchJson('/api/expedition/claim', {
      method: 'POST',
      body: JSON.stringify({ academyId, expeditionId }),
    });
  },

  async craftAlchemy(academyId: string, materials: string[]): Promise<{ resultDish: { code: string; name: string }; materials: MaterialItem[] }> {
    return fetchJson('/api/alchemy/craft', {
      method: 'POST',
      body: JSON.stringify({ academyId, materials }),
    });
  },

  async getMarket(): Promise<{ listings: FleaListing[] }> {
    return fetchJson('/api/market');
  },

  async listMarket(academyId: string, itemType: 'inventory' | 'material', itemCode: string, price: number): Promise<{ message: string }> {
    return fetchJson('/api/market/list', {
      method: 'POST',
      body: JSON.stringify({ academyId, itemType, itemCode, price }),
    });
  },

  async buyMarket(buyerId: string, listingId: number): Promise<{ message: string }> {
    return fetchJson('/api/market/buy', {
      method: 'POST',
      body: JSON.stringify({ buyerId, listingId }),
    });
  },

  async getGang(academyId: string): Promise<{ myGang: Gang | null; members: GangMember[]; topGangs: Gang[] }> {
    return fetchJson(`/api/gang?academy_id=${encodeURIComponent(academyId)}`);
  },

  async createGang(academyId: string, name: string): Promise<{ gangCode: string; message: string }> {
    return fetchJson('/api/gang/create', {
      method: 'POST',
      body: JSON.stringify({ academyId, name }),
    });
  },

  async joinGang(academyId: string, gangCode: string): Promise<{ message: string }> {
    return fetchJson('/api/gang/join', {
      method: 'POST',
      body: JSON.stringify({ academyId, gangCode }),
    });
  },

  async donateGang(academyId: string, amount: number): Promise<{ message: string }> {
    return fetchJson('/api/gang/donate', {
      method: 'POST',
      body: JSON.stringify({ academyId, amount }),
    });
  },

  async getMeowgram(): Promise<{ posts: MeowgramPost[] }> {
    return fetchJson('/api/meowgram');
  },

  async likeMeowgram(postId: number): Promise<{ ok: boolean }> {
    return fetchJson('/api/meowgram/like', {
      method: 'POST',
      body: JSON.stringify({ postId }),
    });
  },

  async commentMeowgram(postId: number, nickname: string, text: string): Promise<{ ok: boolean }> {
    return fetchJson('/api/meowgram/comment', {
      method: 'POST',
      body: JSON.stringify({ postId, nickname, text }),
    });
  },

  // --- v3 Viral, Newspaper, Checkin, Parcel & Admin Lock ---
  async getStatus(): Promise<{ ok: boolean; is_locked: boolean; serverTime: number }> {
    if (!isCloudMode()) return { ok: true, is_locked: false, serverTime: Date.now() };
    return fetchJson('/api/status');
  },

  async toggleAdminLock(password: string, is_locked?: boolean): Promise<{ ok: boolean; is_locked: boolean }> {
    return fetchJson('/api/admin/toggle', {
      method: 'POST',
      body: JSON.stringify({ password, is_locked }),
    });
  },

  async boostHelp(helpCode: string, helperId?: string): Promise<{ message: string }> {
    return fetchJson('/api/help/boost', {
      method: 'POST',
      body: JSON.stringify({ helpCode, helperId }),
    });
  },

  async getNewspaper(academyId: string): Promise<{ headlines: Array<{ tag: string; text: string; targetId?: string }> }> {
    return fetchJson(`/api/newspaper?academy_id=${encodeURIComponent(academyId)}`);
  },

  async checkin(academyId: string): Promise<GameStatePayload & { streak: number; message: string }> {
    return fetchJson('/api/checkin', {
      method: 'POST',
      body: JSON.stringify({ academyId }),
    });
  },

  async openParcel(academyId: string): Promise<GameStatePayload & { message: string }> {
    return fetchJson('/api/parcel/open', {
      method: 'POST',
      body: JSON.stringify({ academyId }),
    });
  },
};
