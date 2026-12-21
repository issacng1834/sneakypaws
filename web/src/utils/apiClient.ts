import type { CatBreed, ContestEntry, DiarySticker, GameStatePayload } from '@/lib/types';

export const WORKER_BASE_URL = (
  process.env.NEXT_PUBLIC_WORKER_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  'https://sneakypaws-api.hiutungissac.workers.dev'
).replace(/\/$/, '');

export const USER_ID_STORAGE_KEY = 'sneakypaws_user_id_v4';
export const CACHED_STATE_KEY = 'sneakypaws_cached_state_v4';

let currentSyncVersion = 1;
let conflictListener: ((latest: GameStatePayload, message: string) => void) | null = null;
let lockListener: (() => void) | null = null;

export function setTrackedSyncVersion(version: number) {
  if (typeof version === 'number' && version > 0) {
    currentSyncVersion = version;
  }
}

export function getTrackedSyncVersion(): number {
  return currentSyncVersion;
}

export function registerSyncConflictHandler(fn: (latest: GameStatePayload, message: string) => void) {
  conflictListener = fn;
}

export function registerSystemLockHandler(fn: () => void) {
  lockListener = fn;
}

export function saveCachedState(state: GameStatePayload) {
  setTrackedSyncVersion(state.user.sync_version);
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(USER_ID_STORAGE_KEY, state.user.id);
    try {
      window.localStorage.setItem(CACHED_STATE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota errors
    }
  }
}

export function loadCachedState(): GameStatePayload | null {
  if (typeof window === 'undefined') return null;
  const raw = window.localStorage.getItem(CACHED_STATE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as GameStatePayload;
    if (parsed?.user?.sync_version) {
      setTrackedSyncVersion(parsed.user.sync_version);
    }
    return parsed;
  } catch {
    return null;
  }
}

export function getStoredUserId(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(USER_ID_STORAGE_KEY);
}

async function requestWorker<T>(path: string, init?: RequestInit, injectSyncVersion = false): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Client-Sync-Version': String(currentSyncVersion),
    ...(init?.headers as Record<string, string> | undefined),
  };

  let body = init?.body;
  if (injectSyncVersion && typeof body === 'string') {
    try {
      const parsed = JSON.parse(body) as Record<string, unknown>;
      parsed.client_sync_version = currentSyncVersion;
      body = JSON.stringify(parsed);
    } catch {
      // keep original body
    }
  }

  const res = await fetch(`${WORKER_BASE_URL}${path}`, {
    ...init,
    body,
    headers,
  });

  const data = (await res.json()) as T & {
    error?: string;
    is_locked?: boolean;
    code?: string;
    latestState?: GameStatePayload;
  };

  if (res.status === 503 && data.is_locked) {
    if (lockListener) lockListener();
    const err = new Error(data.error || '系統維護鎖定中') as Error & { isLocked?: boolean };
    err.isLocked = true;
    throw err;
  }

  if (res.status === 409 && data.code === 'SYNC_CONFLICT' && data.latestState) {
    saveCachedState(data.latestState);
    if (conflictListener) {
      conflictListener(
        data.latestState,
        '☁️ 偵測到另一部裝置有新進度，已自動同步最新雲端房間！'
      );
    }
    throw new Error(data.error || '雲端進度已同步更新，請再試一次');
  }

  if (!res.ok) {
    throw new Error(data.error || '雲端連線失敗');
  }

  return data;
}

export const apiClient = {
  async getStatus(): Promise<{ ok: boolean; is_locked: boolean; serverTime: number }> {
    return requestWorker('/api/status');
  },

  async toggleAdminLock(password: string, is_locked?: boolean): Promise<{ ok: boolean; is_locked: boolean }> {
    return requestWorker('/api/admin/toggle', {
      method: 'POST',
      body: JSON.stringify({ password, is_locked }),
    });
  },

  async authInit(userId?: string | null, nickname?: string, appleSub?: string): Promise<GameStatePayload> {
    const state = await requestWorker<GameStatePayload>('/api/auth/init', {
      method: 'POST',
      body: JSON.stringify({ user_id: userId || undefined, nickname, apple_sub: appleSub }),
    });
    saveCachedState(state);
    return state;
  },

  async authApple(userId: string | null, appleSub: string, nickname?: string): Promise<GameStatePayload> {
    const state = await requestWorker<GameStatePayload>('/api/auth/apple', {
      method: 'POST',
      body: JSON.stringify({ user_id: userId || undefined, apple_sub: appleSub, nickname }),
    });
    saveCachedState(state);
    return state;
  },

  async setSyncPin(
    userId: string,
    syncPin: string,
    nickname?: string
  ): Promise<{ ok: boolean; invite_code: string; state: GameStatePayload }> {
    const res = await requestWorker<{ ok: boolean; invite_code: string; state: GameStatePayload }>(
      '/api/auth/set-pin',
      {
        method: 'POST',
        body: JSON.stringify({ user_id: userId, sync_pin: syncPin, nickname }),
      },
      true
    );
    saveCachedState(res.state);
    return res;
  },

  async bindDevice(
    inviteCode: string,
    syncPin: string
  ): Promise<{ ok: boolean; user_id: string; state: GameStatePayload }> {
    const res = await requestWorker<{ ok: boolean; user_id: string; state: GameStatePayload }>('/api/auth/bind-device', {
      method: 'POST',
      body: JSON.stringify({ invite_code: inviteCode, sync_pin: syncPin }),
    });
    saveCachedState(res.state);
    return res;
  },

  async pullState(userId: string): Promise<GameStatePayload> {
    const state = await requestWorker<GameStatePayload>(`/api/state/pull?user_id=${encodeURIComponent(userId)}`);
    saveCachedState(state);
    return state;
  },

  async adoptCat(userId: string, name: string, breed: CatBreed, nickname?: string): Promise<GameStatePayload> {
    const state = await requestWorker<GameStatePayload>(
      '/api/cat/adopt',
      {
        method: 'POST',
        body: JSON.stringify({ user_id: userId, name, breed, nickname }),
      },
      true
    );
    saveCachedState(state);
    return state;
  },

  async careCat(
    userId: string,
    action: 'feed_can' | 'comb_fur' | 'pat_head' | 'interact_furniture' | 'toggle_sleep',
    furnitureCode?: string
  ): Promise<{ state: GameStatePayload; toast: string; unlockedDiary?: boolean }> {
    const res = await requestWorker<{ state: GameStatePayload; toast: string; unlockedDiary?: boolean }>(
      '/api/cat/care',
      {
        method: 'POST',
        body: JSON.stringify({ user_id: userId, action, furniture_code: furnitureCode }),
      },
      true
    );
    saveCachedState(res.state);
    return res;
  },

  async equipAccessory(
    userId: string,
    accessoryId: string | null
  ): Promise<{ state: GameStatePayload; toast: string }> {
    const res = await requestWorker<{ state: GameStatePayload; toast: string }>(
      '/api/cat/accessory',
      {
        method: 'POST',
        body: JSON.stringify({ user_id: userId, accessory_id: accessoryId }),
      },
      true
    );
    saveCachedState(res.state);
    return res;
  },

  async startOuting(userId: string, areaId: string): Promise<{ state: GameStatePayload; toast: string }> {
    const res = await requestWorker<{ state: GameStatePayload; toast: string }>(
      '/api/cat/outing/start',
      {
        method: 'POST',
        body: JSON.stringify({ user_id: userId, area_id: areaId }),
      },
      true
    );
    saveCachedState(res.state);
    return res;
  },

  async claimOuting(userId: string): Promise<{ state: GameStatePayload; toast: string }> {
    const res = await requestWorker<{ state: GameStatePayload; toast: string }>(
      '/api/cat/outing/claim',
      {
        method: 'POST',
        body: JSON.stringify({ user_id: userId }),
      },
      true
    );
    saveCachedState(res.state);
    return res;
  },

  async claimOffline(userId: string): Promise<{ state: GameStatePayload; toast: string }> {
    const res = await requestWorker<{ state: GameStatePayload; toast: string }>(
      '/api/offline/claim',
      {
        method: 'POST',
        body: JSON.stringify({ user_id: userId }),
      },
      true
    );
    saveCachedState(res.state);
    return res;
  },

  async drawGacha(
    userId: string,
    mode: 'coins_1' | 'ticket_1' | 'sport_ticket_1' | 'gems_1' | 'gems_10' | 'shards_exchange'
  ): Promise<{
    state: GameStatePayload;
    drawn: Array<{ code: string; nameZh: string; rarity: string; isNew: boolean }>;
  }> {
    const res = await requestWorker<{
      state: GameStatePayload;
      drawn: Array<{ code: string; nameZh: string; rarity: string; isNew: boolean }>;
    }>(
      '/api/gacha/draw',
      {
        method: 'POST',
        body: JSON.stringify({ user_id: userId, mode }),
      },
      true
    );
    saveCachedState(res.state);
    return res;
  },

  async saveFurnitureLayout(
    userId: string,
    items: Array<{ item_code: string; is_placed: number; pos_x: number; pos_y: number; layer_z: number }>
  ): Promise<{ state: GameStatePayload; toast: string; newlyUnlockedDiary?: boolean }> {
    const res = await requestWorker<{ state: GameStatePayload; toast: string; newlyUnlockedDiary?: boolean }>(
      '/api/furniture/layout',
      {
        method: 'POST',
        body: JSON.stringify({ user_id: userId, items }),
      },
      true
    );
    saveCachedState(res.state);
    return res;
  },

  async saveDiaryStickers(
    userId: string,
    diaryId: number,
    stickers: DiarySticker[]
  ): Promise<{ state: GameStatePayload; toast: string }> {
    const res = await requestWorker<{ state: GameStatePayload; toast: string }>(
      '/api/diary/stickers',
      {
        method: 'POST',
        body: JSON.stringify({ user_id: userId, diary_id: diaryId, stickers }),
      },
      true
    );
    saveCachedState(res.state);
    return res;
  },

  async visitSocialRoom(inviteCode: string): Promise<{
    host: { id: string; nickname: string; invite_code: string; glow_frame: number };
    cat: { name: string; breed: CatBreed; accessory_id: string | null; status: string } | null;
    placedFurniture: Array<{ item_code: string; pos_x: number; pos_y: number; layer_z: number }>;
  }> {
    return requestWorker(`/api/social/room?invite_code=${encodeURIComponent(inviteCode)}`);
  },

  async likeSocialRoom(userId: string, targetInviteCode: string): Promise<{ state: GameStatePayload; toast: string }> {
    const res = await requestWorker<{ state: GameStatePayload; toast: string }>(
      '/api/social/like',
      {
        method: 'POST',
        body: JSON.stringify({ user_id: userId, target_invite_code: targetInviteCode }),
      },
      true
    );
    saveCachedState(res.state);
    return res;
  },

  async getContestCurrent(userId: string): Promise<{
    weekKey: string;
    theme: { code: string; nameZh: string; descZh: string };
    leaderboard: ContestEntry[];
    pair: [ContestEntry, ContestEntry] | null;
  }> {
    return requestWorker(`/api/contest/current?user_id=${encodeURIComponent(userId)}`);
  },

  async submitContest(userId: string): Promise<{ state: GameStatePayload; toast: string }> {
    const res = await requestWorker<{ state: GameStatePayload; toast: string }>(
      '/api/contest/submit',
      {
        method: 'POST',
        body: JSON.stringify({ user_id: userId }),
      },
      true
    );
    saveCachedState(res.state);
    return res;
  },

  async voteContest(
    userId: string,
    entryAId: number,
    entryBId: number,
    winnerEntryId: number
  ): Promise<{ state: GameStatePayload; ticketReward: number; toast: string }> {
    const res = await requestWorker<{ state: GameStatePayload; ticketReward: number; toast: string }>(
      '/api/contest/vote',
      {
        method: 'POST',
        body: JSON.stringify({
          user_id: userId,
          entry_a_id: entryAId,
          entry_b_id: entryBId,
          winner_entry_id: winnerEntryId,
        }),
      },
      true
    );
    saveCachedState(res.state);
    return res;
  },

  async createNest(userId: string): Promise<{ state: GameStatePayload; pair_code: string; toast?: string }> {
    const res = await requestWorker<{ state: GameStatePayload; pair_code: string; toast?: string }>(
      '/api/nest/create',
      {
        method: 'POST',
        body: JSON.stringify({ user_id: userId }),
      },
      true
    );
    saveCachedState(res.state);
    return res;
  },

  async joinNest(userId: string, pairCode: string): Promise<{ state: GameStatePayload; toast: string }> {
    const res = await requestWorker<{ state: GameStatePayload; toast: string }>(
      '/api/nest/join',
      {
        method: 'POST',
        body: JSON.stringify({ user_id: userId, pair_code: pairCode }),
      },
      true
    );
    saveCachedState(res.state);
    return res;
  },

  async saveNestLayout(
    userId: string,
    layout: Array<{ item_code: string; pos_x: number; pos_y: number; layer_z: number; owner_id: string }>
  ): Promise<{ state: GameStatePayload; toast: string }> {
    const res = await requestWorker<{ state: GameStatePayload; toast: string }>(
      '/api/nest/layout',
      {
        method: 'POST',
        body: JSON.stringify({ user_id: userId, layout }),
      },
      true
    );
    saveCachedState(res.state);
    return res;
  },

  async careNest(userId: string): Promise<{ state: GameStatePayload; toast: string }> {
    const res = await requestWorker<{ state: GameStatePayload; toast: string }>(
      '/api/nest/care',
      {
        method: 'POST',
        body: JSON.stringify({ user_id: userId }),
      },
      true
    );
    saveCachedState(res.state);
    return res;
  },

  async syncSteps(userId: string, steps: number): Promise<{ state: GameStatePayload; toast: string }> {
    const res = await requestWorker<{ state: GameStatePayload; toast: string }>(
      '/api/steps/sync',
      {
        method: 'POST',
        body: JSON.stringify({ user_id: userId, steps }),
      },
      true
    );
    saveCachedState(res.state);
    return res;
  },

  async verifyAdSsv(
    userId: string,
    placement: 'offline_double' | 'daily_free_gacha' | 'halve_outing',
    txId: string,
    signature: string
  ): Promise<{ state: GameStatePayload; toast: string }> {
    const res = await requestWorker<{ state: GameStatePayload; toast: string }>(
      '/api/ads/verify-ssv',
      {
        method: 'POST',
        body: JSON.stringify({ user_id: userId, placement, tx_id: txId, signature }),
      },
      true
    );
    saveCachedState(res.state);
    return res;
  },

  async verifyIap(
    userId: string,
    productId: string,
    txId: string,
    receiptToken: string
  ): Promise<{ state: GameStatePayload; toast: string }> {
    const res = await requestWorker<{ state: GameStatePayload; toast: string }>(
      '/api/iap/verify',
      {
        method: 'POST',
        body: JSON.stringify({ user_id: userId, product_id: productId, tx_id: txId, receipt_token: receiptToken }),
      },
      true
    );
    saveCachedState(res.state);
    return res;
  },

  async claimMonthlyCard(userId: string): Promise<{ state: GameStatePayload; toast: string }> {
    const res = await requestWorker<{ state: GameStatePayload; toast: string }>(
      '/api/iap/monthly-claim',
      {
        method: 'POST',
        body: JSON.stringify({ user_id: userId }),
      },
      true
    );
    saveCachedState(res.state);
    return res;
  },
};
