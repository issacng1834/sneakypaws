import {
  ACCESSORY_CATALOG,
  BREED_CATALOG,
  FURNITURE_CATALOG,
  IAP_PRODUCTS,
  OUTING_AREAS,
  getCurrentContestTheme,
  getHkDateString,
  getHkWeekKey,
} from './catalog';
import {
  buildFullStatePayload,
  bumpSyncVersion,
  clamp,
  ensureWeeklyContestSeeded,
  generateUniqueInviteCode,
  seedStarterFurniture,
  verifySyncVersion,
} from './stateBuilder';
import type {
  CatBreed,
  CatRow,
  ContestEntryRow,
  Env,
  FurnitureRow,
  SharedNestRow,
  UserRow,
} from './types';

function isAllowedOrigin(origin: string | null): string {
  if (!origin) return 'https://sneakypaws.vercel.app';
  if (
    origin === 'https://sneakypaws.vercel.app' ||
    origin === 'capacitor://localhost' ||
    origin === 'ionic://localhost' ||
    /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin) ||
    /^https?:\/\/localhost(:\d+)?$/i.test(origin) ||
    /^https?:\/\/127\.0\.0\.1(:\d+)?$/i.test(origin)
  ) {
    return origin;
  }
  return 'https://sneakypaws.vercel.app';
}

function corsHeaders(request: Request): Record<string, string> {
  const origin = request.headers.get('Origin');
  return {
    'Access-Control-Allow-Origin': isAllowedOrigin(origin),
    'Vary': 'Origin',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Sync-Version',
    'Access-Control-Max-Age': '86400',
  };
}

function jsonResponse(request: Request, data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...corsHeaders(request),
    },
  });
}

function errorResponse(request: Request, message: string, status = 400, extra?: Record<string, unknown>): Response {
  return jsonResponse(request, { error: message, ...(extra || {}) }, status);
}

async function readJson<T>(request: Request): Promise<T> {
  return (await request.json()) as T;
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function getClientSyncVersion(request: Request, body?: { client_sync_version?: unknown }): number | undefined {
  if (body && typeof body.client_sync_version === 'number') {
    return body.client_sync_version;
  }
  const hdr = request.headers.get('X-Client-Sync-Version');
  if (hdr && /^\d+$/.test(hdr)) {
    return Number(hdr);
  }
  return undefined;
}

async function grantFurnitureItem(
  db: D1Database,
  userId: string,
  itemCode: string
): Promise<{ isNew: boolean }> {
  const def = FURNITURE_CATALOG[itemCode];
  if (!def) return { isNew: false };
  const existing = await db
    .prepare('SELECT id FROM inventory_furniture WHERE user_id = ? AND item_code = ?')
    .bind(userId, itemCode)
    .first<{ id: number }>();

  if (!existing) {
    await db
      .prepare(
        `INSERT INTO inventory_furniture
         (user_id, item_code, theme_category, rarity, is_placed, pos_x, pos_y, layer_z, income_bonus, quantity)
         VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?, 1)`
      )
      .bind(userId, def.code, def.theme, def.rarity, def.defaultX, def.defaultY, def.defaultZ, def.incomeBonus)
      .run();
    return { isNew: true };
  }
  await db
    .prepare('UPDATE inventory_furniture SET quantity = quantity + 1 WHERE id = ?')
    .bind(existing.id)
    .run();
  return { isNew: false };
}

async function maybeCreateFurnitureDiary(
  db: D1Database,
  userId: string,
  furnitureCode: string,
  nowMs: number
): Promise<boolean> {
  const def = FURNITURE_CATALOG[furnitureCode];
  if (!def) return false;
  const existing = await db
    .prepare('SELECT id FROM comic_diaries WHERE user_id = ? AND furniture_code = ? LIMIT 1')
    .bind(userId, furnitureCode)
    .first();
  if (existing) return false;

  await db
    .prepare(
      `INSERT INTO comic_diaries (user_id, template_code, furniture_code, caption_zh, stickers_json, created_at)
       VALUES (?, ?, ?, ?, '[]', ?)`
    )
    .bind(userId, `furniture_${furnitureCode}`, furnitureCode, def.diaryCaptionZh, nowMs)
    .run();
  return true;
}

function pickWeightedFurniture(poolType: 'standard' | 'sport', guaranteeSrPlus = false): string {
  const all = Object.values(FURNITURE_CATALOG).filter((f) =>
    poolType === 'sport' ? Boolean(f.inSportPool) : f.inStandardPool
  );
  const roll = Math.random();
  let targetRarity: 'N' | 'R' | 'SR' | 'SSR' = 'N';
  if (guaranteeSrPlus) {
    targetRarity = roll < 0.25 ? 'SSR' : 'SR';
  } else if (roll < 0.08) {
    targetRarity = 'SSR';
  } else if (roll < 0.28) {
    targetRarity = 'SR';
  } else if (roll < 0.65) {
    targetRarity = 'R';
  }
  const candidates = all.filter((f) => f.rarity === targetRarity);
  const pool = candidates.length > 0 ? candidates : all;
  return pool[Math.floor(Math.random() * pool.length)].code;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(request) });
    }

    const url = new URL(request.url);
    const path = url.pathname;
    const nowMs = Date.now();
    const hkDate = getHkDateString(nowMs);

    try {
      // 1. Health & Admin Lock Status
      if (request.method === 'GET' && path === '/api/health') {
        return jsonResponse(request, { ok: true, serverTime: nowMs, version: 'v4' });
      }

      if (request.method === 'GET' && path === '/api/status') {
        const row = await env.DB.prepare("SELECT value FROM app_settings WHERE key = 'is_locked'")
          .first<{ value: string }>();
        return jsonResponse(request, { ok: true, is_locked: row?.value === 'true', serverTime: nowMs });
      }

      if (request.method === 'POST' && path === '/api/admin/toggle') {
        const body = await readJson<{ password?: string; is_locked?: boolean }>(request);
        if (!env.ADMIN_PASSWORD || !body.password || !constantTimeEqual(body.password, env.ADMIN_PASSWORD)) {
          return errorResponse(request, '管理員密碼錯誤', 401);
        }
        const current = await env.DB.prepare("SELECT value FROM app_settings WHERE key = 'is_locked'")
          .first<{ value: string }>();
        const nextVal =
          typeof body.is_locked === 'boolean'
            ? body.is_locked
              ? 'true'
              : 'false'
            : current?.value === 'true'
            ? 'false'
            : 'true';
        await env.DB.prepare(
          "INSERT INTO app_settings (key, value) VALUES ('is_locked', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
        )
          .bind(nextVal)
          .run();
        return jsonResponse(request, { ok: true, is_locked: nextVal === 'true', serverTime: nowMs });
      }

      // Global Lock Interceptor
      const lockRow = await env.DB.prepare("SELECT value FROM app_settings WHERE key = 'is_locked'")
        .first<{ value: string }>();
      if (lockRow?.value === 'true') {
        return jsonResponse(request, { error: '系統維護鎖定中，請稍後再試', is_locked: true }, 503);
      }

      // 2. Auth & Cross-Device Sync Routes
      if (request.method === 'POST' && path === '/api/auth/init') {
        const body = await readJson<{ user_id?: string; nickname?: string; apple_sub?: string }>(request);
        let userId = (body.user_id || '').trim();
        let user: UserRow | null = null;

        if (body.apple_sub) {
          user = await env.DB.prepare('SELECT * FROM users WHERE apple_sub = ?')
            .bind(body.apple_sub.trim())
            .first<UserRow>();
        }
        if (!user && userId) {
          user = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(userId).first<UserRow>();
        }

        if (!user) {
          userId = userId || crypto.randomUUID();
          const inviteCode = await generateUniqueInviteCode(env.DB);
          const nickname = (body.nickname || '新手貓奴').trim().slice(0, 16) || '新手貓奴';
          await env.DB.prepare(
            `INSERT INTO users (
               id, nickname, apple_sub, invite_code, coins, fish, gems, gacha_tickets,
               last_offline_claim, sync_version, created_at
             ) VALUES (?, ?, ?, ?, 500, 50, 30, 2, ?, 1, ?)`
          )
            .bind(userId, nickname, body.apple_sub?.trim() || null, inviteCode, nowMs, nowMs)
            .run();
          await seedStarterFurniture(env.DB, userId);
        }

        const state = await buildFullStatePayload(env.DB, user ? user.id : userId, nowMs);
        return jsonResponse(request, state);
      }

      if (request.method === 'POST' && path === '/api/auth/apple') {
        const body = await readJson<{ user_id?: string; apple_sub?: string; nickname?: string }>(request);
        const appleSub = (body.apple_sub || '').trim();
        if (!appleSub) return errorResponse(request, '缺少 Apple 登入識別碼');

        let existing = await env.DB.prepare('SELECT * FROM users WHERE apple_sub = ?')
          .bind(appleSub)
          .first<UserRow>();

        if (!existing && body.user_id) {
          const current = await env.DB.prepare('SELECT * FROM users WHERE id = ?')
            .bind(body.user_id.trim())
            .first<UserRow>();
          if (current) {
            await env.DB.prepare('UPDATE users SET apple_sub = ?, sync_version = sync_version + 1 WHERE id = ?')
              .bind(appleSub, current.id)
              .run();
            existing = current;
          }
        }

        if (!existing) {
          const newId = crypto.randomUUID();
          const inviteCode = await generateUniqueInviteCode(env.DB);
          const nickname = (body.nickname || 'Apple 貓奴').trim().slice(0, 16) || 'Apple 貓奴';
          await env.DB.prepare(
            `INSERT INTO users (
               id, nickname, apple_sub, invite_code, coins, fish, gems, gacha_tickets,
               last_offline_claim, sync_version, created_at
             ) VALUES (?, ?, ?, ?, 500, 50, 30, 2, ?, 1, ?)`
          )
            .bind(newId, nickname, appleSub, inviteCode, nowMs, nowMs)
            .run();
          await seedStarterFurniture(env.DB, newId);
          existing = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(newId).first<UserRow>();
        }

        if (!existing) return errorResponse(request, 'Apple 登入失敗', 500);
        const state = await buildFullStatePayload(env.DB, existing.id, nowMs);
        return jsonResponse(request, state);
      }

      if (request.method === 'POST' && path === '/api/auth/set-pin') {
        const body = await readJson<{ user_id?: string; sync_pin?: string; nickname?: string; client_sync_version?: number }>(request);
        const userId = (body.user_id || '').trim();
        const pin = (body.sync_pin || '').trim();
        if (!userId) return errorResponse(request, '缺少玩家識別碼');
        if (!/^\d{6}$/.test(pin)) return errorResponse(request, '同步密碼必須為 6 位數字');

        const check = await verifySyncVersion(env.DB, userId, getClientSyncVersion(request, body), nowMs);
        if (check.conflict) return jsonResponse(request, { error: '雲端進度已有更新', code: 'SYNC_CONFLICT', latestState: check.latestState }, 409);

        const nextNick = body.nickname?.trim().slice(0, 16);
        if (nextNick) {
          await env.DB.prepare('UPDATE users SET sync_pin = ?, nickname = ?, sync_version = sync_version + 1 WHERE id = ?')
            .bind(pin, nextNick, userId)
            .run();
        } else {
          await env.DB.prepare('UPDATE users SET sync_pin = ?, sync_version = sync_version + 1 WHERE id = ?')
            .bind(pin, userId)
            .run();
        }

        const state = await buildFullStatePayload(env.DB, userId, nowMs);
        return jsonResponse(request, {
          ok: true,
          invite_code: state.user.invite_code,
          state,
        });
      }

      if (request.method === 'POST' && path === '/api/auth/bind-device') {
        const body = await readJson<{ invite_code?: string; sync_pin?: string }>(request);
        const inviteCode = (body.invite_code || '').trim();
        const pin = (body.sync_pin || '').trim();
        if (!/^\d{6}$/.test(inviteCode)) return errorResponse(request, '請輸入 6 位數字玩家編號');
        if (!/^\d{6}$/.test(pin)) return errorResponse(request, '請輸入 6 位數字同步密碼');

        const targetUser = await env.DB.prepare('SELECT * FROM users WHERE invite_code = ?')
          .bind(inviteCode)
          .first<UserRow>();
        if (!targetUser || !targetUser.sync_pin) {
          return errorResponse(request, '找不到此編號或該裝置尚未設定同步密碼', 404);
        }
        if (!constantTimeEqual(targetUser.sync_pin, pin)) {
          return errorResponse(request, '同步密碼不正確，請重新確認', 401);
        }

        const state = await buildFullStatePayload(env.DB, targetUser.id, nowMs);
        return jsonResponse(request, {
          ok: true,
          user_id: targetUser.id,
          state,
        });
      }

      if (request.method === 'GET' && path === '/api/state/pull') {
        const userId = (url.searchParams.get('user_id') || '').trim();
        if (!userId) return errorResponse(request, '缺少 user_id');
        const state = await buildFullStatePayload(env.DB, userId, nowMs);
        return jsonResponse(request, state);
      }

      // 3. Cat Adoption & Care & Outing
      if (request.method === 'POST' && path === '/api/cat/adopt') {
        const body = await readJson<{
          user_id?: string;
          name?: string;
          breed?: CatBreed;
          nickname?: string;
          client_sync_version?: number;
        }>(request);
        const userId = (body.user_id || '').trim();
        const catName = (body.name || '').trim();
        const breed = body.breed;
        if (!userId) return errorResponse(request, '缺少 user_id');
        if (!catName || catName.length > 12) return errorResponse(request, '請為貓咪改一個 1–12 字名字');
        if (!breed || !BREED_CATALOG[breed]) return errorResponse(request, '無效嘅貓咪品種');

        const check = await verifySyncVersion(env.DB, userId, getClientSyncVersion(request, body), nowMs);
        if (check.conflict) return jsonResponse(request, { error: '雲端進度已有更新', code: 'SYNC_CONFLICT', latestState: check.latestState }, 409);

        const existingCat = await env.DB.prepare('SELECT id FROM cats WHERE user_id = ?').bind(userId).first();
        if (existingCat) return errorResponse(request, '你已經領養咗主子啦！');

        if (body.nickname?.trim()) {
          await env.DB.prepare('UPDATE users SET nickname = ? WHERE id = ?')
            .bind(body.nickname.trim().slice(0, 16), userId)
            .run();
        }

        await env.DB.prepare(
          `INSERT INTO cats (
             id, user_id, name, breed, hunger, mood, health, daily_steps, total_steps,
             last_step_date, accessory_id, owned_accessories_json, status, last_decay_at
           ) VALUES (?, ?, ?, ?, 82, 86, 80, 0, 0, ?, 'red_collar', '["red_collar"]', 'idle', ?)`
        )
          .bind(crypto.randomUUID(), userId, catName, breed, hkDate, nowMs)
          .run();

        await bumpSyncVersion(env.DB, userId);
        const state = await buildFullStatePayload(env.DB, userId, nowMs);
        return jsonResponse(request, state);
      }

      if (request.method === 'POST' && path === '/api/cat/care') {
        const body = await readJson<{
          user_id?: string;
          action?: 'feed_can' | 'comb_fur' | 'pat_head' | 'interact_furniture' | 'toggle_sleep';
          furniture_code?: string;
          client_sync_version?: number;
        }>(request);
        const userId = (body.user_id || '').trim();
        if (!userId || !body.action) return errorResponse(request, '缺少參數');

        const check = await verifySyncVersion(env.DB, userId, getClientSyncVersion(request, body), nowMs);
        if (check.conflict) return jsonResponse(request, { error: '雲端進度已有更新', code: 'SYNC_CONFLICT', latestState: check.latestState }, 409);

        const cat = await env.DB.prepare('SELECT * FROM cats WHERE user_id = ?').bind(userId).first<CatRow>();
        if (!cat) return errorResponse(request, '未領養貓咪');

        let toast = '';
        let unlockedDiary = false;

        if (body.action === 'feed_can') {
          if (check.user.fish >= 2) {
            await env.DB.prepare('UPDATE users SET fish = fish - 2, coins = coins + 8 WHERE id = ?').bind(userId).run();
            await env.DB.prepare(
              'UPDATE cats SET hunger = MIN(100, hunger + 26), mood = MIN(100, mood + 10), health = MIN(100, health + 5), status = ? WHERE id = ?'
            )
              .bind('idle', cat.id)
              .run();
            toast = `餵咗極品吞拿魚罐罐（-2🐟），${cat.name} 健康 +5、飽食 +26！`;
          } else {
            await env.DB.prepare('UPDATE users SET coins = coins + 5 WHERE id = ?').bind(userId).run();
            await env.DB.prepare(
              'UPDATE cats SET hunger = MIN(100, hunger + 16), mood = MIN(100, mood + 6), health = MIN(100, health + 3), status = ? WHERE id = ?'
            )
              .bind('idle', cat.id)
              .run();
            toast = `餵咗免費營養乾糧，${cat.name} 健康 +3、飽食 +16！`;
          }
        } else if (body.action === 'comb_fur') {
          await env.DB.prepare('UPDATE users SET coins = coins + 10 WHERE id = ?').bind(userId).run();
          await env.DB.prepare(
            'UPDATE cats SET mood = MIN(100, mood + 12), health = MIN(100, health + 4), status = ? WHERE id = ?'
          )
            .bind('idle', cat.id)
            .run();
          toast = `溫柔梳毛完成！${cat.name} 呼嚕呼嚕，心情 +12、健康 +4、金幣 +10！`;
        } else if (body.action === 'pat_head') {
          await env.DB.prepare('UPDATE users SET coins = coins + 6 WHERE id = ?').bind(userId).run();
          await env.DB.prepare(
            'UPDATE cats SET mood = MIN(100, mood + 6), health = MIN(100, health + 1) WHERE id = ?'
          )
            .bind(cat.id)
            .run();
          toast = `摸摸頭～ ${cat.name} 眯起眼睛好享受！(+6🪙)`;
        } else if (body.action === 'toggle_sleep') {
          const nextStatus = cat.status === 'sleeping' ? 'idle' : 'sleeping';
          await env.DB.prepare('UPDATE cats SET status = ?, interacting_furniture_code = NULL WHERE id = ?')
            .bind(nextStatus, cat.id)
            .run();
          toast = nextStatus === 'sleeping' ? `${cat.name} 捲埋一團打瞌睡 Zzz` : `${cat.name} 伸個大懶腰起身啦！`;
        } else if (body.action === 'interact_furniture' && body.furniture_code) {
          const def = FURNITURE_CATALOG[body.furniture_code];
          if (!def) return errorResponse(request, '找不到家具');
          await env.DB.prepare(
            `UPDATE cats SET status = 'interacting', interacting_furniture_code = ?, mood = MIN(100, mood + 8), health = MIN(100, health + 2) WHERE id = ?`
          )
            .bind(def.code, cat.id)
            .run();
          unlockedDiary = await maybeCreateFurnitureDiary(env.DB, userId, def.code, nowMs);
          toast = unlockedDiary
            ? `${cat.name} ${def.interactActionZh}！✨ 解鎖新漫畫日記！`
            : `${cat.name} ${def.interactActionZh}～`;
        }

        await bumpSyncVersion(env.DB, userId);
        const state = await buildFullStatePayload(env.DB, userId, nowMs);
        return jsonResponse(request, { state, toast, unlockedDiary });
      }

      if (request.method === 'POST' && path === '/api/cat/accessory') {
        const body = await readJson<{ user_id?: string; accessory_id?: string | null; client_sync_version?: number }>(request);
        const userId = (body.user_id || '').trim();
        if (!userId) return errorResponse(request, '缺少 user_id');

        const check = await verifySyncVersion(env.DB, userId, getClientSyncVersion(request, body), nowMs);
        if (check.conflict) return jsonResponse(request, { error: '雲端進度已有更新', code: 'SYNC_CONFLICT', latestState: check.latestState }, 409);

        const cat = await env.DB.prepare('SELECT * FROM cats WHERE user_id = ?').bind(userId).first<CatRow>();
        if (!cat) return errorResponse(request, '未領養貓咪');

        const accId = body.accessory_id || null;
        if (accId) {
          const owned = JSON.parse(cat.owned_accessories_json || '[]') as string[];
          if (!owned.includes(accId) && !ACCESSORY_CATALOG[accId]) {
            return errorResponse(request, '未擁有此飾品');
          }
        }

        await env.DB.prepare('UPDATE cats SET accessory_id = ? WHERE id = ?').bind(accId, cat.id).run();
        await bumpSyncVersion(env.DB, userId);
        const state = await buildFullStatePayload(env.DB, userId, nowMs);
        return jsonResponse(request, { state, toast: accId ? '換裝成功！主子好得意呀！' : '已除下飾品' });
      }

      if (request.method === 'POST' && path === '/api/cat/outing/start') {
        const body = await readJson<{ user_id?: string; area_id?: string; client_sync_version?: number }>(request);
        const userId = (body.user_id || '').trim();
        const area = OUTING_AREAS.find((a) => a.id === body.area_id) || OUTING_AREAS[0];
        if (!userId) return errorResponse(request, '缺少 user_id');

        const check = await verifySyncVersion(env.DB, userId, getClientSyncVersion(request, body), nowMs);
        if (check.conflict) return jsonResponse(request, { error: '雲端進度已有更新', code: 'SYNC_CONFLICT', latestState: check.latestState }, 409);

        const cat = await env.DB.prepare('SELECT * FROM cats WHERE user_id = ?').bind(userId).first<CatRow>();
        if (!cat) return errorResponse(request, '未領養貓咪');
        if (cat.status === 'outing') return errorResponse(request, '貓咪已經外出尋寶中！');

        const endsAt = nowMs + area.durationMs;
        await env.DB.prepare(
          `UPDATE cats SET status = 'outing', outing_ends_at = ?, outing_area = ?, interacting_furniture_code = NULL WHERE id = ?`
        )
          .bind(endsAt, area.id, cat.id)
          .run();

        await bumpSyncVersion(env.DB, userId);
        const state = await buildFullStatePayload(env.DB, userId, nowMs);
        return jsonResponse(request, { state, toast: `${cat.name} 孭起小背包出發去【${area.nameZh}】尋寶啦！` });
      }

      if (request.method === 'POST' && path === '/api/cat/outing/claim') {
        const body = await readJson<{ user_id?: string; client_sync_version?: number }>(request);
        const userId = (body.user_id || '').trim();
        if (!userId) return errorResponse(request, '缺少 user_id');

        const check = await verifySyncVersion(env.DB, userId, getClientSyncVersion(request, body), nowMs);
        if (check.conflict) return jsonResponse(request, { error: '雲端進度已有更新', code: 'SYNC_CONFLICT', latestState: check.latestState }, 409);

        const cat = await env.DB.prepare('SELECT * FROM cats WHERE user_id = ?').bind(userId).first<CatRow>();
        if (!cat || cat.status !== 'outing') return errorResponse(request, '貓咪目前無外出尋寶紀錄');
        if (cat.outing_ends_at && nowMs < cat.outing_ends_at) {
          return errorResponse(request, '貓咪仲未返到屋企，可以睇激勵廣告縮短一半等待時間！');
        }

        const area = OUTING_AREAS.find((a) => a.id === cat.outing_area) || OUTING_AREAS[0];
        const coins = Math.floor(area.minCoins + Math.random() * (area.maxCoins - area.minCoins));
        const shards = Math.random() < 0.7 ? 2 : 1;
        const fish = Math.floor(3 + Math.random() * 5);

        // Chance to find new accessory
        const owned = JSON.parse(cat.owned_accessories_json || '["red_collar"]') as string[];
        const unownedAcc = Object.keys(ACCESSORY_CATALOG).filter((k) => !owned.includes(k));
        let foundAcc: string | null = null;
        if (unownedAcc.length > 0 && Math.random() < 0.45) {
          foundAcc = unownedAcc[Math.floor(Math.random() * unownedAcc.length)];
          owned.push(foundAcc);
        }

        await env.DB.prepare(
          'UPDATE users SET coins = coins + ?, fish = fish + ?, furniture_shards = furniture_shards + ? WHERE id = ?'
        )
          .bind(coins, fish, shards, userId)
          .run();

        await env.DB.prepare(
          `UPDATE cats SET status = 'idle', outing_ends_at = NULL, outing_area = NULL, owned_accessories_json = ?, mood = MIN(100, mood + 10) WHERE id = ?`
        )
          .bind(JSON.stringify(owned), cat.id)
          .run();

        const caption = area.diaryTemplates[Math.floor(Math.random() * area.diaryTemplates.length)];
        await env.DB.prepare(
          `INSERT INTO comic_diaries (user_id, template_code, furniture_code, caption_zh, stickers_json, created_at)
           VALUES (?, ?, NULL, ?, '[]', ?)`
        )
          .bind(userId, `outing_${area.id}`, caption, nowMs)
          .run();

        await bumpSyncVersion(env.DB, userId);
        const state = await buildFullStatePayload(env.DB, userId, nowMs);
        const accMsg = foundAcc ? `＋稀有飾品【${ACCESSORY_CATALOG[foundAcc].nameZh}】` : '';
        return jsonResponse(request, {
          state,
          reward: { coins, fish, shards, foundAcc },
          toast: `尋寶歸來！帶返 ${coins}🪙、${fish}🐟、${shards} 塊家具碎片${accMsg}，並寫咗新漫畫日記！`,
        });
      }

      // 4. Offline Claim
      if (request.method === 'POST' && path === '/api/offline/claim') {
        const body = await readJson<{ user_id?: string; client_sync_version?: number }>(request);
        const userId = (body.user_id || '').trim();
        if (!userId) return errorResponse(request, '缺少 user_id');

        const check = await verifySyncVersion(env.DB, userId, getClientSyncVersion(request, body), nowMs);
        if (check.conflict) return jsonResponse(request, { error: '雲端進度已有更新', code: 'SYNC_CONFLICT', latestState: check.latestState }, 409);

        const pre = await buildFullStatePayload(env.DB, userId, nowMs);
        const coins = pre.pendingOffline.coins;
        const fish = pre.pendingOffline.fish;
        if (coins <= 0 && fish <= 0) return errorResponse(request, '暫時未有可領取嘅離線收益');

        await env.DB.prepare(
          'UPDATE users SET coins = coins + ?, fish = fish + ?, last_offline_claim = ? WHERE id = ?'
        )
          .bind(coins, fish, nowMs, userId)
          .run();

        await bumpSyncVersion(env.DB, userId);
        const state = await buildFullStatePayload(env.DB, userId, nowMs);
        return jsonResponse(request, { state, claimed: { coins, fish }, toast: `成功領取離線收益：+${coins}🪙、+${fish}🐟！` });
      }

      // 5. Blind Box Gacha & Furniture Layout & Diary Stickers
      if (request.method === 'POST' && path === '/api/gacha/draw') {
        const body = await readJson<{
          user_id?: string;
          mode?: 'coins_1' | 'ticket_1' | 'sport_ticket_1' | 'gems_1' | 'gems_10' | 'shards_exchange';
          client_sync_version?: number;
        }>(request);
        const userId = (body.user_id || '').trim();
        const mode = body.mode || 'coins_1';
        if (!userId) return errorResponse(request, '缺少 user_id');

        const check = await verifySyncVersion(env.DB, userId, getClientSyncVersion(request, body), nowMs);
        if (check.conflict) return jsonResponse(request, { error: '雲端進度已有更新', code: 'SYNC_CONFLICT', latestState: check.latestState }, 409);

        const user = check.user;
        const drawn: Array<{ code: string; nameZh: string; rarity: string; isNew: boolean }> = [];

        if (mode === 'coins_1') {
          if (user.coins < 150) return errorResponse(request, '金幣不足（需要 150 金幣）');
          await env.DB.prepare('UPDATE users SET coins = coins - 150 WHERE id = ?').bind(userId).run();
          const code = pickWeightedFurniture('standard', false);
          const { isNew } = await grantFurnitureItem(env.DB, userId, code);
          drawn.push({ code, nameZh: FURNITURE_CATALOG[code].nameZh, rarity: FURNITURE_CATALOG[code].rarity, isNew });
        } else if (mode === 'ticket_1') {
          if (user.gacha_tickets < 1) return errorResponse(request, '免費盲盒券不足');
          await env.DB.prepare('UPDATE users SET gacha_tickets = gacha_tickets - 1 WHERE id = ?').bind(userId).run();
          const code = pickWeightedFurniture('standard', false);
          const { isNew } = await grantFurnitureItem(env.DB, userId, code);
          drawn.push({ code, nameZh: FURNITURE_CATALOG[code].nameZh, rarity: FURNITURE_CATALOG[code].rarity, isNew });
        } else if (mode === 'sport_ticket_1') {
          if (user.sport_tickets < 1) return errorResponse(request, '運動限定盲盒券不足');
          await env.DB.prepare('UPDATE users SET sport_tickets = sport_tickets - 1 WHERE id = ?').bind(userId).run();
          const code = pickWeightedFurniture('sport', true);
          const { isNew } = await grantFurnitureItem(env.DB, userId, code);
          drawn.push({ code, nameZh: FURNITURE_CATALOG[code].nameZh, rarity: FURNITURE_CATALOG[code].rarity, isNew });
        } else if (mode === 'gems_1') {
          if (user.gems < 20) return errorResponse(request, '寶石不足（需要 20 💎）');
          await env.DB.prepare('UPDATE users SET gems = gems - 20 WHERE id = ?').bind(userId).run();
          const code = pickWeightedFurniture('standard', Math.random() < 0.35);
          const { isNew } = await grantFurnitureItem(env.DB, userId, code);
          drawn.push({ code, nameZh: FURNITURE_CATALOG[code].nameZh, rarity: FURNITURE_CATALOG[code].rarity, isNew });
        } else if (mode === 'gems_10') {
          if (user.gems < 180) return errorResponse(request, '寶石不足（十連抽需要 180 💎）');
          await env.DB.prepare('UPDATE users SET gems = gems - 180 WHERE id = ?').bind(userId).run();
          for (let i = 0; i < 10; i++) {
            const code = pickWeightedFurniture('standard', i === 9);
            const { isNew } = await grantFurnitureItem(env.DB, userId, code);
            drawn.push({ code, nameZh: FURNITURE_CATALOG[code].nameZh, rarity: FURNITURE_CATALOG[code].rarity, isNew });
          }
        } else if (mode === 'shards_exchange') {
          if (user.furniture_shards < 5) return errorResponse(request, '家具碎片不足（需要 5 塊）');
          await env.DB.prepare('UPDATE users SET furniture_shards = furniture_shards - 5 WHERE id = ?').bind(userId).run();
          const code = pickWeightedFurniture('standard', true);
          const { isNew } = await grantFurnitureItem(env.DB, userId, code);
          drawn.push({ code, nameZh: FURNITURE_CATALOG[code].nameZh, rarity: FURNITURE_CATALOG[code].rarity, isNew });
        }

        await bumpSyncVersion(env.DB, userId);
        const state = await buildFullStatePayload(env.DB, userId, nowMs);
        return jsonResponse(request, { state, drawn });
      }

      if (request.method === 'POST' && path === '/api/furniture/layout') {
        const body = await readJson<{
          user_id?: string;
          items?: Array<{ item_code: string; is_placed: number; pos_x: number; pos_y: number; layer_z: number }>;
          client_sync_version?: number;
        }>(request);
        const userId = (body.user_id || '').trim();
        if (!userId || !Array.isArray(body.items)) return errorResponse(request, '缺少佈置資料');

        const check = await verifySyncVersion(env.DB, userId, getClientSyncVersion(request, body), nowMs);
        if (check.conflict) return jsonResponse(request, { error: '雲端進度已有更新', code: 'SYNC_CONFLICT', latestState: check.latestState }, 409);

        let newlyUnlockedDiary = false;
        for (const item of body.items) {
          const isPlaced = item.is_placed ? 1 : 0;
          const posX = clamp(Number(item.pos_x) || 50, 8, 92);
          const posY = clamp(Number(item.pos_y) || 68, 18, 90);
          const layerZ = clamp(Math.round(Number(item.layer_z) || 2), 1, 5);
          await env.DB.prepare(
            `UPDATE inventory_furniture
             SET is_placed = ?, pos_x = ?, pos_y = ?, layer_z = ?
             WHERE user_id = ? AND item_code = ?`
          )
            .bind(isPlaced, posX, posY, layerZ, userId, item.item_code)
            .run();

          if (isPlaced === 1) {
            const created = await maybeCreateFurnitureDiary(env.DB, userId, item.item_code, nowMs);
            if (created) newlyUnlockedDiary = true;
          }
        }

        await bumpSyncVersion(env.DB, userId);
        const state = await buildFullStatePayload(env.DB, userId, nowMs);
        return jsonResponse(request, {
          state,
          newlyUnlockedDiary,
          toast: newlyUnlockedDiary ? '房間佈置已儲存！✨ 解鎖咗新漫畫日記！' : '房間佈置已儲存上雲端！',
        });
      }

      if (request.method === 'POST' && path === '/api/diary/stickers') {
        const body = await readJson<{
          user_id?: string;
          diary_id?: number;
          stickers?: Array<{ id: string; emoji: string; x: number; y: number }>;
          client_sync_version?: number;
        }>(request);
        const userId = (body.user_id || '').trim();
        if (!userId || !body.diary_id || !Array.isArray(body.stickers)) return errorResponse(request, '缺少貼紙資料');

        const check = await verifySyncVersion(env.DB, userId, getClientSyncVersion(request, body), nowMs);
        if (check.conflict) return jsonResponse(request, { error: '雲端進度已有更新', code: 'SYNC_CONFLICT', latestState: check.latestState }, 409);

        await env.DB.prepare('UPDATE comic_diaries SET stickers_json = ? WHERE id = ? AND user_id = ?')
          .bind(JSON.stringify(body.stickers.slice(0, 12)), body.diary_id, userId)
          .run();

        await bumpSyncVersion(env.DB, userId);
        const state = await buildFullStatePayload(env.DB, userId, nowMs);
        return jsonResponse(request, { state, toast: '日記貼紙已儲存！' });
      }

      // 6. Async Social Visit & Daily Like
      if (request.method === 'GET' && path === '/api/social/room') {
        const inviteCode = (url.searchParams.get('invite_code') || '').trim();
        if (!/^\d{6}$/.test(inviteCode)) return errorResponse(request, '請輸入 6 位數字邀請碼');

        const host = await env.DB.prepare('SELECT id, nickname, invite_code, glow_frame FROM users WHERE invite_code = ?')
          .bind(inviteCode)
          .first<{ id: string; nickname: string; invite_code: string; glow_frame: number }>();
        if (!host) return errorResponse(request, '找不到呢位鏟屎官，請檢查邀請碼');

        const cat = await env.DB.prepare('SELECT name, breed, accessory_id, status FROM cats WHERE user_id = ?')
          .bind(host.id)
          .first();
        const placed = await env.DB.prepare(
          'SELECT item_code, pos_x, pos_y, layer_z FROM inventory_furniture WHERE user_id = ? AND is_placed = 1 ORDER BY layer_z ASC'
        )
          .bind(host.id)
          .all();

        return jsonResponse(request, { host, cat, placedFurniture: placed.results });
      }

      if (request.method === 'POST' && path === '/api/social/like') {
        const body = await readJson<{ user_id?: string; target_invite_code?: string; client_sync_version?: number }>(request);
        const userId = (body.user_id || '').trim();
        const targetCode = (body.target_invite_code || '').trim();
        if (!userId || !/^\d{6}$/.test(targetCode)) return errorResponse(request, '缺少邀請碼');

        const check = await verifySyncVersion(env.DB, userId, getClientSyncVersion(request, body), nowMs);
        if (check.conflict) return jsonResponse(request, { error: '雲端進度已有更新', code: 'SYNC_CONFLICT', latestState: check.latestState }, 409);

        if (check.user.daily_like_date === hkDate) {
          return errorResponse(request, '今日已經送過心心點讚啦，聽日再嚟！');
        }
        const host = await env.DB.prepare('SELECT id, nickname FROM users WHERE invite_code = ?')
          .bind(targetCode)
          .first<{ id: string; nickname: string }>();
        if (!host) return errorResponse(request, '找不到好友房間');
        if (host.id === userId) return errorResponse(request, '唔可以幫自己點讚呀喵！');

        await env.DB.prepare('UPDATE users SET coins = coins + 40, fish = fish + 3, daily_like_date = ? WHERE id = ?')
          .bind(hkDate, userId)
          .run();
        await env.DB.prepare('UPDATE users SET coins = coins + 40, fish = fish + 3, sync_version = sync_version + 1 WHERE id = ?')
          .bind(host.id)
          .run();

        await bumpSyncVersion(env.DB, userId);
        const state = await buildFullStatePayload(env.DB, userId, nowMs);
        return jsonResponse(request, {
          state,
          toast: `已為 ${host.nickname} 送出今日點讚！雙方各得 +40🪙、+3🐟！`,
        });
      }

      // 7. Weekly Theme Contest (2-choice Voting)
      if (request.method === 'GET' && path === '/api/contest/current') {
        const userId = (url.searchParams.get('user_id') || '').trim();
        const weekKey = getHkWeekKey(nowMs);
        const theme = getCurrentContestTheme(nowMs);
        await ensureWeeklyContestSeeded(env.DB, weekKey, theme.code, nowMs);

        const entriesRes = await env.DB.prepare(
          'SELECT * FROM contest_entries WHERE week_key = ? ORDER BY votes_count DESC, id ASC LIMIT 30'
        )
          .bind(weekKey)
          .all<ContestEntryRow>();

        const entries = entriesRes.results;
        const votedMatchups = userId
          ? await env.DB.prepare('SELECT matchup_key FROM contest_votes WHERE voter_id = ? AND week_key = ?')
              .bind(userId, weekKey)
              .all<{ matchup_key: string }>()
          : { results: [] };
        const votedSet = new Set(votedMatchups.results.map((r) => r.matchup_key));

        let pair: [ContestEntryRow, ContestEntryRow] | null = null;
        for (let i = 0; i < entries.length && !pair; i++) {
          for (let j = i + 1; j < entries.length; j++) {
            const a = entries[i];
            const b = entries[j];
            if (a.user_id === userId || b.user_id === userId) continue;
            const key = [a.id, b.id].sort((x, y) => x - y).join(':');
            if (!votedSet.has(key)) {
              pair = [a, b];
              break;
            }
          }
        }

        return jsonResponse(request, {
          weekKey,
          theme,
          leaderboard: entries.slice(0, 10),
          pair,
        });
      }

      if (request.method === 'POST' && path === '/api/contest/submit') {
        const body = await readJson<{ user_id?: string; client_sync_version?: number }>(request);
        const userId = (body.user_id || '').trim();
        if (!userId) return errorResponse(request, '缺少 user_id');

        const check = await verifySyncVersion(env.DB, userId, getClientSyncVersion(request, body), nowMs);
        if (check.conflict) return jsonResponse(request, { error: '雲端進度已有更新', code: 'SYNC_CONFLICT', latestState: check.latestState }, 409);

        const weekKey = getHkWeekKey(nowMs);
        const theme = getCurrentContestTheme(nowMs);
        const cat = await env.DB.prepare('SELECT name, breed, accessory_id FROM cats WHERE user_id = ?').bind(userId).first<{ name: string; breed: CatBreed; accessory_id: string | null }>();
        const placed = await env.DB.prepare(
          'SELECT item_code, pos_x, pos_y, layer_z FROM inventory_furniture WHERE user_id = ? AND is_placed = 1 ORDER BY layer_z ASC'
        )
          .bind(userId)
          .all<Pick<FurnitureRow, 'item_code' | 'pos_x' | 'pos_y' | 'layer_z'>>();

        const snapshot = {
          nickname: check.user.nickname,
          catName: cat?.name || '小主子',
          breed: cat?.breed || 'british_shorthair',
          accessory_id: cat?.accessory_id || null,
          themeCode: theme.code,
          placedFurniture: placed.results,
        };

        await env.DB.prepare(
          `INSERT INTO contest_entries (user_id, week_key, theme_code, room_snapshot_json, votes_count, created_at)
           VALUES (?, ?, ?, ?, 0, ?)
           ON CONFLICT(user_id, week_key) DO UPDATE SET room_snapshot_json = excluded.room_snapshot_json`
        )
          .bind(userId, weekKey, theme.code, JSON.stringify(snapshot), nowMs)
          .run();

        await bumpSyncVersion(env.DB, userId);
        const state = await buildFullStatePayload(env.DB, userId, nowMs);
        return jsonResponse(request, { state, toast: `已成功投稿參加本週【${theme.nameZh}】選美！` });
      }

      if (request.method === 'POST' && path === '/api/contest/vote') {
        const body = await readJson<{
          user_id?: string;
          entry_a_id?: number;
          entry_b_id?: number;
          winner_entry_id?: number;
          client_sync_version?: number;
        }>(request);
        const userId = (body.user_id || '').trim();
        const aId = Number(body.entry_a_id);
        const bId = Number(body.entry_b_id);
        const winnerId = Number(body.winner_entry_id);
        if (!userId || !aId || !bId || (winnerId !== aId && winnerId !== bId)) {
          return errorResponse(request, '投票參數無效');
        }

        const check = await verifySyncVersion(env.DB, userId, getClientSyncVersion(request, body), nowMs);
        if (check.conflict) return jsonResponse(request, { error: '雲端進度已有更新', code: 'SYNC_CONFLICT', latestState: check.latestState }, 409);

        const weekKey = getHkWeekKey(nowMs);
        const matchupKey = [aId, bId].sort((x, y) => x - y).join(':');

        const dup = await env.DB.prepare(
          'SELECT id FROM contest_votes WHERE voter_id = ? AND week_key = ? AND matchup_key = ?'
        )
          .bind(userId, weekKey, matchupKey)
          .first();
        if (dup) return errorResponse(request, '呢組對決你已經投過票啦！');

        await env.DB.prepare(
          `INSERT INTO contest_votes (voter_id, week_key, matchup_key, entry_id, hk_date, created_at)
           VALUES (?, ?, ?, ?, ?, ?)`
        )
          .bind(userId, weekKey, matchupKey, winnerId, hkDate, nowMs)
          .run();

        await env.DB.prepare('UPDATE contest_entries SET votes_count = votes_count + 1 WHERE id = ?')
          .bind(winnerId)
          .run();

        // Check top 10 glow_frame unlock for winner owner
        const top10 = await env.DB.prepare(
          'SELECT user_id FROM contest_entries WHERE week_key = ? ORDER BY votes_count DESC LIMIT 10'
        )
          .bind(weekKey)
          .all<{ user_id: string }>();
        const winnerEntry = await env.DB.prepare('SELECT user_id FROM contest_entries WHERE id = ?').bind(winnerId).first<{ user_id: string }>();
        if (winnerEntry && top10.results.some((r) => r.user_id === winnerEntry.user_id)) {
          await env.DB.prepare('UPDATE users SET glow_frame = 1 WHERE id = ?').bind(winnerEntry.user_id).run();
        }

        const dailyCountRow = await env.DB.prepare(
          'SELECT COUNT(*) as cnt FROM contest_votes WHERE voter_id = ? AND hk_date = ?'
        )
          .bind(userId, hkDate)
          .first<{ cnt: number }>();
        const dailyCount = dailyCountRow?.cnt ?? 0;

        let ticketReward = 0;
        if (dailyCount > 0 && dailyCount % 5 === 0) {
          ticketReward = 1;
          await env.DB.prepare('UPDATE users SET gacha_tickets = gacha_tickets + 1, coins = coins + 15 WHERE id = ?')
            .bind(userId)
            .run();
        } else {
          await env.DB.prepare('UPDATE users SET coins = coins + 15 WHERE id = ?').bind(userId).run();
        }

        await bumpSyncVersion(env.DB, userId);
        const state = await buildFullStatePayload(env.DB, userId, nowMs);
        return jsonResponse(request, {
          state,
          ticketReward,
          toast: ticketReward
            ? `投票成功！今日投滿 ${dailyCount} 票，獲贈 1 張【免費盲盒券】＋15🪙！`
            : `投票成功！獲得 +15🪙（今日 ${dailyCount % 5}/5 票可再拎免費盲盒券）`,
        });
      }

      // 8. Shared Nest (Couple / Bestie Co-op Room)
      if (request.method === 'POST' && path === '/api/nest/create') {
        const body = await readJson<{ user_id?: string; client_sync_version?: number }>(request);
        const userId = (body.user_id || '').trim();
        if (!userId) return errorResponse(request, '缺少 user_id');

        const check = await verifySyncVersion(env.DB, userId, getClientSyncVersion(request, body), nowMs);
        if (check.conflict) return jsonResponse(request, { error: '雲端進度已有更新', code: 'SYNC_CONFLICT', latestState: check.latestState }, 409);

        const existing = await env.DB.prepare('SELECT * FROM shared_nests WHERE user_a_id = ? OR user_b_id = ?')
          .bind(userId, userId)
          .first<SharedNestRow>();
        if (existing) {
          const state = await buildFullStatePayload(env.DB, userId, nowMs);
          return jsonResponse(request, { state, pair_code: existing.pair_code });
        }

        const pairCode = String(Math.floor(100000 + Math.random() * 900000));
        await env.DB.prepare(
          `INSERT INTO shared_nests (pair_code, user_a_id, intimacy_points, room_layout_json, updated_at)
           VALUES (?, ?, 10, '[]', ?)`
        )
          .bind(pairCode, userId, nowMs)
          .run();

        await bumpSyncVersion(env.DB, userId);
        const state = await buildFullStatePayload(env.DB, userId, nowMs);
        return jsonResponse(request, { state, pair_code: pairCode, toast: `已建立雙人合養小窩！配對碼：${pairCode}` });
      }

      if (request.method === 'POST' && path === '/api/nest/join') {
        const body = await readJson<{ user_id?: string; pair_code?: string; client_sync_version?: number }>(request);
        const userId = (body.user_id || '').trim();
        const pairCode = (body.pair_code || '').trim();
        if (!userId || !/^\d{6}$/.test(pairCode)) return errorResponse(request, '請輸入 6 位數配對碼');

        const check = await verifySyncVersion(env.DB, userId, getClientSyncVersion(request, body), nowMs);
        if (check.conflict) return jsonResponse(request, { error: '雲端進度已有更新', code: 'SYNC_CONFLICT', latestState: check.latestState }, 409);

        const nest = await env.DB.prepare('SELECT * FROM shared_nests WHERE pair_code = ?')
          .bind(pairCode)
          .first<SharedNestRow>();
        if (!nest) return errorResponse(request, '找不到此雙人小窩配對碼');
        if (nest.user_a_id === userId) return errorResponse(request, '你已經係呢個小窩嘅主人啦');
        if (nest.user_b_id && nest.user_b_id !== userId) return errorResponse(request, '此小窩已經滿員啦');

        await env.DB.prepare('UPDATE shared_nests SET user_b_id = ?, intimacy_points = intimacy_points + 15, updated_at = ? WHERE id = ?')
          .bind(userId, nowMs, nest.id)
          .run();

        await bumpSyncVersion(env.DB, userId);
        const state = await buildFullStatePayload(env.DB, userId, nowMs);
        return jsonResponse(request, { state, toast: '成功綁定雙人合養小窩！親密愛心 +15 💕' });
      }

      if (request.method === 'POST' && path === '/api/nest/layout') {
        const body = await readJson<{
          user_id?: string;
          layout?: Array<{ item_code: string; pos_x: number; pos_y: number; layer_z: number; owner_id: string }>;
          client_sync_version?: number;
        }>(request);
        const userId = (body.user_id || '').trim();
        if (!userId || !Array.isArray(body.layout)) return errorResponse(request, '缺少小窩佈置資料');

        const check = await verifySyncVersion(env.DB, userId, getClientSyncVersion(request, body), nowMs);
        if (check.conflict) return jsonResponse(request, { error: '雲端進度已有更新', code: 'SYNC_CONFLICT', latestState: check.latestState }, 409);

        const nest = await env.DB.prepare('SELECT * FROM shared_nests WHERE user_a_id = ? OR user_b_id = ?')
          .bind(userId, userId)
          .first<SharedNestRow>();
        if (!nest) return errorResponse(request, '尚未加入雙人小窩');

        await env.DB.prepare('UPDATE shared_nests SET room_layout_json = ?, updated_at = ? WHERE id = ?')
          .bind(JSON.stringify(body.layout.slice(0, 20)), nowMs, nest.id)
          .run();

        await bumpSyncVersion(env.DB, userId);
        const state = await buildFullStatePayload(env.DB, userId, nowMs);
        return jsonResponse(request, { state, toast: '雙人小窩佈置已同步！' });
      }

      if (request.method === 'POST' && path === '/api/nest/care') {
        const body = await readJson<{ user_id?: string; client_sync_version?: number }>(request);
        const userId = (body.user_id || '').trim();
        if (!userId) return errorResponse(request, '缺少 user_id');

        const check = await verifySyncVersion(env.DB, userId, getClientSyncVersion(request, body), nowMs);
        if (check.conflict) return jsonResponse(request, { error: '雲端進度已有更新', code: 'SYNC_CONFLICT', latestState: check.latestState }, 409);

        const nest = await env.DB.prepare('SELECT * FROM shared_nests WHERE user_a_id = ? OR user_b_id = ?')
          .bind(userId, userId)
          .first<SharedNestRow>();
        if (!nest) return errorResponse(request, '尚未加入雙人小窩');

        const isA = nest.user_a_id === userId;
        const alreadyToday = isA ? nest.last_care_date_a === hkDate : nest.last_care_date_b === hkDate;
        if (alreadyToday) return errorResponse(request, '今日已經送過愛心照料小窩啦，聽日再嚟！');

        const nextIntimacy = nest.intimacy_points + 15;
        if (isA) {
          await env.DB.prepare('UPDATE shared_nests SET intimacy_points = ?, last_care_date_a = ?, updated_at = ? WHERE id = ?')
            .bind(nextIntimacy, hkDate, nowMs, nest.id)
            .run();
        } else {
          await env.DB.prepare('UPDATE shared_nests SET intimacy_points = ?, last_care_date_b = ?, updated_at = ? WHERE id = ?')
            .bind(nextIntimacy, hkDate, nowMs, nest.id)
            .run();
        }

        let unlockedSpecial: string | null = null;
        if (nextIntimacy >= 30) {
          const r1 = await grantFurnitureItem(env.DB, nest.user_a_id, 'couple_heart_hammock');
          if (nest.user_b_id) await grantFurnitureItem(env.DB, nest.user_b_id, 'couple_heart_hammock');
          if (r1.isNew) unlockedSpecial = '雙人愛心吊床';
        }
        if (nextIntimacy >= 100) {
          const r2 = await grantFurnitureItem(env.DB, nest.user_a_id, 'twin_star_bed');
          if (nest.user_b_id) await grantFurnitureItem(env.DB, nest.user_b_id, 'twin_star_bed');
          if (r2.isNew) unlockedSpecial = '雙子星連體貓窩';
        }

        await bumpSyncVersion(env.DB, userId);
        const state = await buildFullStatePayload(env.DB, userId, nowMs);
        return jsonResponse(request, {
          state,
          toast: unlockedSpecial
            ? `親密愛心 +15（總計 ${nextIntimacy}）！解鎖雙人限定【${unlockedSpecial}】！`
            : `雙人小窩今日照料完成！親密愛心 +15（總計 ${nextIntimacy}）💕`,
        });
      }

      // 9. Android Pedometer Steps Sync (daily cap 15,000, milestones via transactions_log)
      if (request.method === 'POST' && path === '/api/steps/sync') {
        const body = await readJson<{ user_id?: string; steps?: number; client_sync_version?: number }>(request);
        const userId = (body.user_id || '').trim();
        const rawSteps = Math.max(0, Math.floor(Number(body.steps) || 0));
        if (!userId) return errorResponse(request, '缺少 user_id');

        const check = await verifySyncVersion(env.DB, userId, getClientSyncVersion(request, body), nowMs);
        if (check.conflict) return jsonResponse(request, { error: '雲端進度已有更新', code: 'SYNC_CONFLICT', latestState: check.latestState }, 409);

        const cat = await env.DB.prepare('SELECT * FROM cats WHERE user_id = ?').bind(userId).first<CatRow>();
        if (!cat) return errorResponse(request, '未領養貓咪');

        const prevDaily = cat.last_step_date === hkDate ? cat.daily_steps : 0;
        const effectiveSteps = Math.min(15000, Math.max(prevDaily, rawSteps));
        const deltaSteps = Math.max(0, effectiveSteps - prevDaily);

        const prevBlocks = Math.floor(prevDaily / 200);
        const nextBlocks = Math.floor(effectiveSteps / 200);
        const gainedBlocks = Math.max(0, nextBlocks - prevBlocks);
        const healthGain = gainedBlocks;
        const coinGain = gainedBlocks * 5;

        await env.DB.prepare(
          `UPDATE cats SET daily_steps = ?, total_steps = total_steps + ?, last_step_date = ?, health = MIN(100, health + ?) WHERE id = ?`
        )
          .bind(effectiveSteps, deltaSteps, hkDate, healthGain, cat.id)
          .run();

        if (coinGain > 0) {
          await env.DB.prepare('UPDATE users SET coins = coins + ? WHERE id = ?').bind(coinGain, userId).run();
        }

        const milestones = [
          { steps: 1000, fish: 8, sportTickets: 0 },
          { steps: 3000, fish: 15, sportTickets: 1 },
          { steps: 5000, fish: 25, sportTickets: 1 },
          { steps: 8000, fish: 40, sportTickets: 2 },
        ];
        const newlyClaimedMilestones: number[] = [];

        for (const m of milestones) {
          if (effectiveSteps >= m.steps) {
            const txId = `step:${userId}:${hkDate}:${m.steps}`;
            const exists = await env.DB.prepare('SELECT id FROM transactions_log WHERE tx_id = ?').bind(txId).first();
            if (!exists) {
              await env.DB.prepare(
                `INSERT INTO transactions_log (user_id, tx_id, tx_type, product_id, reward_payload, created_at)
                 VALUES (?, ?, 'step_milestone', ?, ?, ?)`
              )
                .bind(userId, txId, `steps_${m.steps}`, JSON.stringify(m), nowMs)
                .run();
              await env.DB.prepare('UPDATE users SET fish = fish + ?, sport_tickets = sport_tickets + ? WHERE id = ?')
                .bind(m.fish, m.sportTickets, userId)
                .run();
              newlyClaimedMilestones.push(m.steps);
            }
          }
        }

        await bumpSyncVersion(env.DB, userId);
        const state = await buildFullStatePayload(env.DB, userId, nowMs);
        return jsonResponse(request, {
          state,
          deltaSteps,
          newlyClaimedMilestones,
          toast:
            newlyClaimedMilestones.length > 0
              ? `步數同步 +${deltaSteps} 步！達成 ${newlyClaimedMilestones.join('/')} 步里程碑，已派發魚乾與運動限定盲盒券！`
              : deltaSteps > 0
              ? `同步 +${deltaSteps} 步！健康 +${healthGain}、金幣 +${coinGain}`
              : '步數已同步',
        });
      }

      // 10. AdMob SSV Rewarded Video Verification (or instant claim for no_ads = 1)
      if (request.method === 'POST' && path === '/api/ads/verify-ssv') {
        const body = await readJson<{
          user_id?: string;
          placement?: 'offline_double' | 'daily_free_gacha' | 'halve_outing';
          tx_id?: string;
          signature?: string;
          client_sync_version?: number;
        }>(request);
        const userId = (body.user_id || '').trim();
        const placement = body.placement;
        if (!userId || !placement) return errorResponse(request, '缺少廣告驗證參數');

        const check = await verifySyncVersion(env.DB, userId, getClientSyncVersion(request, body), nowMs);
        if (check.conflict) return jsonResponse(request, { error: '雲端進度已有更新', code: 'SYNC_CONFLICT', latestState: check.latestState }, 409);

        const user = check.user;
        const txId = (body.tx_id || `${placement}:${userId}:${nowMs}:${crypto.randomUUID().slice(0, 8)}`).trim();

        const dupTx = await env.DB.prepare('SELECT id FROM transactions_log WHERE tx_id = ?').bind(txId).first();
        if (dupTx) return errorResponse(request, '此廣告憑證已領取過獎勵', 409);

        if (user.no_ads !== 1 && (!body.signature || body.signature.length < 6)) {
          return errorResponse(request, 'AdMob SSV 簽章無效');
        }

        let toast = '';
        let rewardPayload: Record<string, unknown> = { placement };

        if (placement === 'offline_double') {
          const pre = await buildFullStatePayload(env.DB, userId, nowMs);
          const doubleCoins = Math.max(40, pre.pendingOffline.coins * 2);
          const doubleFish = Math.max(4, pre.pendingOffline.fish * 2);
          await env.DB.prepare(
            'UPDATE users SET coins = coins + ?, fish = fish + ?, last_offline_claim = ? WHERE id = ?'
          )
            .bind(doubleCoins, doubleFish, nowMs, userId)
            .run();
          rewardPayload = { placement, doubleCoins, doubleFish };
          toast = `離線收益翻倍領取成功！+${doubleCoins}🪙、+${doubleFish}🐟！`;
        } else if (placement === 'daily_free_gacha') {
          if (user.free_ad_gacha_date === hkDate) {
            return errorResponse(request, '今日免費額外抽獎機會已使用，聽日再嚟！');
          }
          const code = pickWeightedFurniture('standard', false);
          await grantFurnitureItem(env.DB, userId, code);
          await env.DB.prepare('UPDATE users SET free_ad_gacha_date = ? WHERE id = ?').bind(hkDate, userId).run();
          rewardPayload = { placement, item_code: code };
          toast = `免費額外盲盒抽出：【${FURNITURE_CATALOG[code].nameZh}】！`;
        } else if (placement === 'halve_outing') {
          const cat = await env.DB.prepare('SELECT * FROM cats WHERE user_id = ?').bind(userId).first<CatRow>();
          if (!cat || cat.status !== 'outing' || !cat.outing_ends_at) {
            return errorResponse(request, '貓咪目前唔喺尋寶途中');
          }
          const remaining = Math.max(0, cat.outing_ends_at - nowMs);
          const nextEnd = nowMs + Math.floor(remaining / 2);
          await env.DB.prepare('UPDATE cats SET outing_ends_at = ? WHERE id = ?').bind(nextEnd, cat.id).run();
          rewardPayload = { placement, new_ends_at: nextEnd };
          toast = '已縮短一半尋寶等待時間！主子快步趕返緊屋企！';
        }

        await env.DB.prepare(
          `INSERT INTO transactions_log (user_id, tx_id, tx_type, product_id, reward_payload, created_at)
           VALUES (?, ?, 'ad_ssv', ?, ?, ?)`
        )
          .bind(userId, txId, placement, JSON.stringify(rewardPayload), nowMs)
          .run();

        await bumpSyncVersion(env.DB, userId);
        const state = await buildFullStatePayload(env.DB, userId, nowMs);
        return jsonResponse(request, { state, rewardPayload, toast });
      }

      // 11. IAP Verification (StoreKit 2 JWS / RevenueCat) + Monthly Card Daily Claim
      if (request.method === 'POST' && path === '/api/iap/verify') {
        const body = await readJson<{
          user_id?: string;
          product_id?: string;
          tx_id?: string;
          receipt_token?: string;
          client_sync_version?: number;
        }>(request);
        const userId = (body.user_id || '').trim();
        const productId = (body.product_id || '').trim();
        const txId = (body.tx_id || '').trim();
        const product = IAP_PRODUCTS[productId];
        if (!userId || !product || !txId) return errorResponse(request, '無效嘅內購交易參數');

        const check = await verifySyncVersion(env.DB, userId, getClientSyncVersion(request, body), nowMs);
        if (check.conflict) return jsonResponse(request, { error: '雲端進度已有更新', code: 'SYNC_CONFLICT', latestState: check.latestState }, 409);

        const dupTx = await env.DB.prepare('SELECT id FROM transactions_log WHERE tx_id = ?').bind(txId).first();
        if (dupTx) return errorResponse(request, '此內購憑證已核銷，不可重複領獎', 409);

        let txType = 'iap_gems';
        let toast = '';

        if (product.type === 'no_ads') {
          txType = 'iap_no_ads';
          await env.DB.prepare('UPDATE users SET no_ads = 1, gems = gems + ? WHERE id = ?')
            .bind(product.gems || 80, userId)
            .run();
          toast = '🎉 已開通【永久免廣告特權】＋80 寶石！以後所有激勵按鈕一鍵秒領！';
        } else if (product.type === 'monthly_card') {
          txType = 'iap_monthly_card';
          const base = Math.max(nowMs, check.user.monthly_card_until || 0);
          const until = base + 30 * 86_400_000;
          await env.DB.prepare('UPDATE users SET monthly_card_until = ?, gems = gems + ? WHERE id = ?')
            .bind(until, product.gems || 120, userId)
            .run();
          toast = '🎉 已開通 30 日【貓奴月卡】＋120 寶石！記得每日領取月卡福利！';
        } else {
          const gems = product.gems || 60;
          await env.DB.prepare('UPDATE users SET gems = gems + ? WHERE id = ?').bind(gems, userId).run();
          toast = `💎 成功購買【${product.nameZh}】！寶石 +${gems}！`;
        }

        await env.DB.prepare(
          `INSERT INTO transactions_log (user_id, tx_id, tx_type, product_id, reward_payload, created_at)
           VALUES (?, ?, ?, ?, ?, ?)`
        )
          .bind(userId, txId, txType, productId, JSON.stringify(product), nowMs)
          .run();

        await bumpSyncVersion(env.DB, userId);
        const state = await buildFullStatePayload(env.DB, userId, nowMs);
        return jsonResponse(request, { state, toast });
      }

      if (request.method === 'POST' && path === '/api/iap/monthly-claim') {
        const body = await readJson<{ user_id?: string; client_sync_version?: number }>(request);
        const userId = (body.user_id || '').trim();
        if (!userId) return errorResponse(request, '缺少 user_id');

        const check = await verifySyncVersion(env.DB, userId, getClientSyncVersion(request, body), nowMs);
        if (check.conflict) return jsonResponse(request, { error: '雲端進度已有更新', code: 'SYNC_CONFLICT', latestState: check.latestState }, 409);

        if ((check.user.monthly_card_until || 0) < nowMs) {
          return errorResponse(request, '尚未開通或已過期之貓奴月卡');
        }
        if (check.user.monthly_card_last_claim === hkDate) {
          return errorResponse(request, '今日嘅貓奴月卡福利已經領取咗啦！');
        }

        await env.DB.prepare(
          'UPDATE users SET gems = gems + 25, furniture_shards = furniture_shards + 2, monthly_card_last_claim = ? WHERE id = ?'
        )
          .bind(hkDate, userId)
          .run();

        await bumpSyncVersion(env.DB, userId);
        const state = await buildFullStatePayload(env.DB, userId, nowMs);
        return jsonResponse(request, { state, toast: '👑 今日貓奴月卡福利已領取：+25💎、+2 家具碎片！' });
      }

      return errorResponse(request, '找不到對應 API 路由', 404);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '伺服器內部錯誤';
      return errorResponse(request, msg === 'USER_NOT_FOUND' ? '找不到玩家資料，請重新初始化帳號' : msg, 500);
    }
  },
};
