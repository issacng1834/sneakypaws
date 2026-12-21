import {
  CONTEST_THEMES,
  FURNITURE_CATALOG,
  STRAY_CATS_CATALOG,
  getCurrentContestTheme,
  getHkDateString,
  getHkWeekKey,
} from './catalog';
import type {
  CatRow,
  ComicDiaryRow,
  ContestEntryRow,
  Env,
  FurnitureRow,
  SafeUserPayload,
  SharedNestRow,
  StrayDexRow,
  UserRow,
} from './types';

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function toSafeUser(user: UserRow): SafeUserPayload {
  return {
    id: user.id,
    nickname: user.nickname,
    apple_sub: user.apple_sub,
    invite_code: user.invite_code,
    coins: user.coins,
    fish: user.fish,
    gems: user.gems,
    gacha_tickets: user.gacha_tickets,
    sport_tickets: user.sport_tickets,
    furniture_shards: user.furniture_shards,
    glow_frame: user.glow_frame,
    no_ads: user.no_ads,
    monthly_card_until: user.monthly_card_until,
    monthly_card_last_claim: user.monthly_card_last_claim,
    free_ad_gacha_date: user.free_ad_gacha_date,
    last_offline_claim: user.last_offline_claim,
    daily_like_date: user.daily_like_date,
    has_sync_pin: Boolean(user.sync_pin && user.sync_pin.length === 6),
    sync_version: user.sync_version,
    created_at: user.created_at,
  };
}

export async function generateUniqueInviteCode(db: D1Database): Promise<string> {
  for (let i = 0; i < 12; i++) {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    const existing = await db.prepare('SELECT id FROM users WHERE invite_code = ?').bind(code).first();
    if (!existing) return code;
  }
  return String(Date.now()).slice(-6);
}

export async function bumpSyncVersion(db: D1Database, userId: string): Promise<void> {
  await db.prepare('UPDATE users SET sync_version = sync_version + 1 WHERE id = ?').bind(userId).run();
}

export async function seedStarterFurniture(db: D1Database, userId: string): Promise<void> {
  const starters = ['cloud_bed', 'persian_rug'];
  for (const code of starters) {
    const def = FURNITURE_CATALOG[code];
    if (!def) continue;
    await db
      .prepare(
        `INSERT OR IGNORE INTO inventory_furniture
         (user_id, item_code, theme_category, rarity, is_placed, pos_x, pos_y, layer_z, income_bonus, quantity)
         VALUES (?, ?, ?, ?, 1, ?, ?, ?, ?, 1)`
      )
      .bind(userId, def.code, def.theme, def.rarity, def.defaultX, def.defaultY, def.defaultZ, def.incomeBonus)
      .run();
  }
}

export async function ensureWeeklyContestSeeded(
  db: D1Database,
  weekKey: string,
  themeCode: string,
  nowMs: number
): Promise<void> {
  const countRow = await db
    .prepare('SELECT COUNT(*) as cnt FROM contest_entries WHERE week_key = ?')
    .bind(weekKey)
    .first<{ cnt: number }>();

  if ((countRow?.cnt ?? 0) >= 4) return;

  const npcSeeds = [
    {
      id: 'npc_contest_1',
      nick: '旺角奶茶控',
      code: '900001',
      catName: '凍奶茶',
      breed: 'orange_tabby',
      items: ['milk_tea_table', 'hk_booth_sofa', 'hk_neon_sign', 'rwb_trunk'],
      votes: 18,
    },
    {
      id: 'npc_contest_2',
      nick: '京都櫻花屋',
      code: '900002',
      catName: '麻糬',
      breed: 'ragdoll',
      items: ['kotatsu_table', 'mandarin_basket', 'sakura_bonsai', 'lucky_maneki'],
      votes: 22,
    },
    {
      id: 'npc_contest_3',
      nick: '大澳夜歸人',
      code: '900003',
      catName: '魚蛋',
      breed: 'calico',
      items: ['ramen_counter', 'lantern_string', 'fishing_bucket', 'lucky_maneki'],
      votes: 15,
    },
    {
      id: 'npc_contest_4',
      nick: '維港慢跑會',
      code: '900004',
      catName: '閃電',
      breed: 'british_shorthair',
      items: ['giant_cat_wheel', 'mini_dumbbell_rack', 'champion_trophy_cabinet', 'persian_rug'],
      votes: 14,
    },
  ];

  for (const npc of npcSeeds) {
    await db
      .prepare(
        `INSERT OR IGNORE INTO users (id, nickname, invite_code, last_offline_claim, created_at)
         VALUES (?, ?, ?, ?, ?)`
      )
      .bind(npc.id, npc.nick, npc.code, nowMs, nowMs)
      .run();

    const snapshot = {
      nickname: npc.nick,
      catName: npc.catName,
      breed: npc.breed,
      themeCode,
      placedFurniture: npc.items
        .map((code) => FURNITURE_CATALOG[code])
        .filter(Boolean)
        .map((d) => ({
          item_code: d.code,
          pos_x: d.defaultX,
          pos_y: d.defaultY,
          layer_z: d.defaultZ,
        })),
    };

    await db
      .prepare(
        `INSERT OR IGNORE INTO contest_entries (user_id, week_key, theme_code, room_snapshot_json, votes_count, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .bind(npc.id, weekKey, themeCode, JSON.stringify(snapshot), npc.votes, nowMs)
      .run();
  }
}

export async function checkAndRecordStrayResonance(
  db: D1Database,
  userId: string,
  placedCodes: Set<string>,
  nowMs: number
): Promise<{
  activeStrayVisitor: {
    stray_code: string;
    nameZh: string;
    titleZh: string;
    mementoNameZh: string;
    mementoUnlocked: boolean;
  } | null;
}> {
  const matched = STRAY_CATS_CATALOG.filter((s) =>
    s.requiredFurniture.every((req) => placedCodes.has(req))
  );
  if (matched.length === 0) {
    return { activeStrayVisitor: null };
  }

  // Pick one deterministically per 15-minute window
  const slot = Math.floor(nowMs / (15 * 60_000));
  const picked = matched[slot % matched.length];

  const existing = await db
    .prepare('SELECT * FROM stray_cats_dex WHERE user_id = ? AND stray_code = ?')
    .bind(userId, picked.code)
    .first<StrayDexRow>();

  let mementoUnlocked = Boolean(existing?.memento_unlocked);

  if (!existing) {
    await db
      .prepare(
        `INSERT INTO stray_cats_dex (user_id, stray_code, visit_count, memento_unlocked, last_visited_at)
         VALUES (?, ?, 1, 0, ?)`
      )
      .bind(userId, picked.code, nowMs)
      .run();
  } else if (nowMs - existing.last_visited_at >= 10 * 60_000) {
    const nextCount = existing.visit_count + 1;
    mementoUnlocked = existing.memento_unlocked === 1 || nextCount >= 2;
    await db
      .prepare(
        `UPDATE stray_cats_dex
         SET visit_count = ?, memento_unlocked = ?, last_visited_at = ?
         WHERE id = ?`
      )
      .bind(nextCount, mementoUnlocked ? 1 : 0, nowMs, existing.id)
      .run();
  }

  return {
    activeStrayVisitor: {
      stray_code: picked.code,
      nameZh: picked.nameZh,
      titleZh: picked.titleZh,
      mementoNameZh: picked.mementoNameZh,
      mementoUnlocked,
    },
  };
}

export async function buildFullStatePayload(
  db: D1Database,
  userId: string,
  nowMs: number = Date.now()
) {
  const user = await db.prepare('SELECT * FROM users WHERE id = ?').bind(userId).first<UserRow>();
  if (!user) {
    throw new Error('USER_NOT_FOUND');
  }

  let cat = await db.prepare('SELECT * FROM cats WHERE user_id = ?').bind(userId).first<CatRow>();
  const hkDate = getHkDateString(nowMs);

  if (cat) {
    const decayBase = cat.last_decay_at > 0 ? cat.last_decay_at : nowMs;
    const elapsedHours = Math.max(0, (nowMs - decayBase) / 3_600_000);
    let hunger = cat.hunger;
    let mood = cat.mood;
    let dailySteps = cat.daily_steps;
    let lastStepDate = cat.last_step_date;
    let status = cat.status;

    if (elapsedHours > 0.02) {
      hunger = Math.round(clamp(hunger - elapsedHours * 3.5, 10, 100));
      mood = Math.round(clamp(mood - elapsedHours * 2.5, 15, 100));
    }
    // Never penalize health for inactivity or zero steps!
    if (lastStepDate !== hkDate) {
      dailySteps = 0;
      lastStepDate = hkDate;
    }

    if (status === 'outing' && cat.outing_ends_at && nowMs >= cat.outing_ends_at) {
      // keep status as 'outing' so user sees ready-to-claim badge
    }

    if (
      hunger !== cat.hunger ||
      mood !== cat.mood ||
      dailySteps !== cat.daily_steps ||
      lastStepDate !== cat.last_step_date ||
      elapsedHours > 0.02
    ) {
      await db
        .prepare(
          `UPDATE cats
           SET hunger = ?, mood = ?, daily_steps = ?, last_step_date = ?, last_decay_at = ?
           WHERE id = ?`
        )
        .bind(hunger, mood, dailySteps, lastStepDate, nowMs, cat.id)
        .run();
      cat = { ...cat, hunger, mood, daily_steps: dailySteps, last_step_date: lastStepDate, last_decay_at: nowMs };
    }
  }

  const furnitureRes = await db
    .prepare('SELECT * FROM inventory_furniture WHERE user_id = ? ORDER BY layer_z ASC, id ASC')
    .bind(userId)
    .all<FurnitureRow>();
  const furniture = furnitureRes.results;

  const placedCodes = new Set(furniture.filter((f) => f.is_placed === 1).map((f) => f.item_code));
  const { activeStrayVisitor } = await checkAndRecordStrayResonance(db, userId, placedCodes, nowMs);

  const strayRes = await db
    .prepare('SELECT * FROM stray_cats_dex WHERE user_id = ? ORDER BY last_visited_at DESC')
    .bind(userId)
    .all<StrayDexRow>();

  const diaryRes = await db
    .prepare('SELECT * FROM comic_diaries WHERE user_id = ? ORDER BY created_at DESC LIMIT 30')
    .bind(userId)
    .all<ComicDiaryRow>();

  // Shared nest lookup
  const nest = await db
    .prepare('SELECT * FROM shared_nests WHERE user_a_id = ? OR user_b_id = ? LIMIT 1')
    .bind(userId, userId)
    .first<SharedNestRow>();

  let sharedNestPayload = null;
  if (nest) {
    const partnerId = nest.user_a_id === userId ? nest.user_b_id : nest.user_a_id;
    let partnerInfo = null;
    if (partnerId) {
      const pUser = await db.prepare('SELECT id, nickname, invite_code FROM users WHERE id = ?').bind(partnerId).first<{ id: string; nickname: string; invite_code: string }>();
      const pCat = await db.prepare('SELECT name, breed, accessory_id, status FROM cats WHERE user_id = ?').bind(partnerId).first<{ name: string; breed: string; accessory_id: string | null; status: string }>();
      if (pUser) {
        partnerInfo = {
          user_id: pUser.id,
          nickname: pUser.nickname,
          invite_code: pUser.invite_code,
          cat: pCat || null,
        };
      }
    }
    sharedNestPayload = {
      ...nest,
      partner: partnerInfo,
    };
  }

  // Offline earnings preview (max 12 hours)
  const offlineMs = Math.min(12 * 3_600_000, Math.max(0, nowMs - user.last_offline_claim));
  const offlineMinutes = Math.floor(offlineMs / 60_000);
  const furnitureBonusPct = furniture
    .filter((f) => f.is_placed === 1)
    .reduce((sum, f) => sum + (f.income_bonus || 0), 0);
  const moodMultiplier = cat ? 0.8 + (cat.mood / 100) * 0.4 : 1;
  const vitalityAura = Boolean(cat && cat.health >= 80);
  const auraMultiplier = vitalityAura ? 1.25 : 1.0;
  const rateMultiplier = (1 + furnitureBonusPct / 100) * moodMultiplier * auraMultiplier;

  const pendingCoins = offlineMinutes >= 2 ? Math.floor(offlineMinutes * 1.4 * rateMultiplier) : 0;
  const pendingFish = offlineMinutes >= 10 ? Math.floor((offlineMinutes / 15) * rateMultiplier) : 0;

  const weekKey = getHkWeekKey(nowMs);
  const theme = getCurrentContestTheme(nowMs);
  const myContestEntry = await db
    .prepare('SELECT * FROM contest_entries WHERE user_id = ? AND week_key = ?')
    .bind(userId, weekKey)
    .first<ContestEntryRow>();

  const dailyVotesRow = await db
    .prepare('SELECT COUNT(*) as cnt FROM contest_votes WHERE voter_id = ? AND hk_date = ?')
    .bind(userId, hkDate)
    .first<{ cnt: number }>();

  return {
    serverTime: nowMs,
    hkDate,
    user: toSafeUser(user),
    cat,
    furniture,
    strayDex: strayRes.results,
    activeStrayVisitor,
    diaries: diaryRes.results,
    sharedNest: sharedNestPayload,
    pendingOffline: {
      minutes: offlineMinutes,
      coins: pendingCoins,
      fish: pendingFish,
      furnitureBonusPct,
      vitalityAura,
    },
    contestInfo: {
      weekKey,
      theme,
      hasSubmitted: Boolean(myContestEntry),
      myVotes: myContestEntry?.votes_count ?? 0,
      dailyVotesCount: dailyVotesRow?.cnt ?? 0,
    },
  };
}

export async function verifySyncVersion(
  db: D1Database,
  userId: string,
  clientSyncVersion: unknown,
  nowMs: number
): Promise<{ conflict: true; latestState: Awaited<ReturnType<typeof buildFullStatePayload>> } | { conflict: false; user: UserRow }> {
  const user = await db.prepare('SELECT * FROM users WHERE id = ?').bind(userId).first<UserRow>();
  if (!user) {
    throw new Error('USER_NOT_FOUND');
  }
  if (typeof clientSyncVersion === 'number' && clientSyncVersion < user.sync_version) {
    const latestState = await buildFullStatePayload(db, userId, nowMs);
    return { conflict: true, latestState };
  }
  return { conflict: false, user };
}

export function getThemeCatalogSummary() {
  return CONTEST_THEMES;
}
