import { BREEDS, ITEMS, STARTER_ITEMS } from './gameData';
import { handleExtraRoutes } from './routesExtra';
import { clamp, getHkDateString, settlePlayerState } from './settlement';
import type {
  BreedId,
  CatRow,
  Env,
  ExpeditionRow,
  GiftBoxRow,
  GuestbookRow,
  InventoryRow,
  MaterialRow,
  ParkDuelRow,
  PlaydateRow,
  PlayerRow,
  RoomEventRow,
} from './types';

function corsHeaders(env: Env): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': env.CORS_ORIGIN || '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
  };
}

function jsonResponse(data: unknown, env: Env, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...corsHeaders(env),
    },
  });
}

function errorResponse(message: string, env: Env, status = 400): Response {
  return jsonResponse({ error: message }, env, status);
}

async function readJson<T>(request: Request): Promise<T> {
  return (await request.json()) as T;
}

function isValidAcademyId(id: string): boolean {
  return /^\d{6}$/.test(id);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(env) });
    }

    const url = new URL(request.url);
    const path = url.pathname;
    const nowMs = Date.now();

    try {
      // Health check
      if (request.method === 'GET' && path === '/api/health') {
        return jsonResponse({ ok: true, serverTime: nowMs }, env);
      }

      // Global Status & Admin Lock Toggle
      if (request.method === 'GET' && path === '/api/status') {
        const row = await env.DB.prepare("SELECT value FROM app_settings WHERE key = 'is_locked'")
          .first<{ value: string }>();
        return jsonResponse({ ok: true, is_locked: row?.value === 'true', serverTime: nowMs }, env);
      }

      if (request.method === 'POST' && path === '/api/admin/toggle') {
        const body = await readJson<{ password?: string; is_locked?: boolean }>(request);
        if (!env.ADMIN_PASSWORD || body.password !== env.ADMIN_PASSWORD) {
          return errorResponse('管理員密碼錯誤', env, 401);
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
        return jsonResponse({ ok: true, is_locked: nextVal === 'true', serverTime: nowMs }, env);
      }

      // Global Lock Interceptor
      const lockRow = await env.DB.prepare("SELECT value FROM app_settings WHERE key = 'is_locked'")
        .first<{ value: string }>();
      if (lockRow?.value === 'true') {
        return jsonResponse({ error: '系統維護鎖定中', is_locked: true }, env, 503);
      }

      // 1. Auth Enter (Login or Register by Nickname + 6-digit Academy ID)
      if (request.method === 'POST' && path === '/api/auth/enter') {
        const body = await readJson<{ nickname?: string; academyId?: string; invitedBy?: string }>(request);
        const academyId = (body.academyId || '').trim();
        const nickname = (body.nickname || '').trim();
        const invitedBy = (body.invitedBy || '').trim();

        if (!isValidAcademyId(academyId)) {
          return errorResponse('請輸入 6 位數字學園編號！', env);
        }
        if (!nickname || nickname.length > 16) {
          return errorResponse('請輸入 1 至 16 字嘅鏟屎官暱稱！', env);
        }

        const existing = await env.DB.prepare('SELECT * FROM players WHERE academy_id = ?')
          .bind(academyId)
          .first<PlayerRow>();

        if (!existing) {
          const validInviter = isValidAcademyId(invitedBy) && invitedBy !== academyId ? invitedBy : null;
          await env.DB.prepare(
            `INSERT INTO players (academy_id, nickname, coins, credits, last_active_at, created_at, invited_by)
             VALUES (?, ?, 120, 0, ?, ?, ?)`
          )
            .bind(academyId, nickname, nowMs, nowMs, validInviter)
            .run();

          for (const itemId of STARTER_ITEMS) {
            await env.DB.prepare(
              'INSERT OR IGNORE INTO inventory (academy_id, item_id, quantity) VALUES (?, ?, 1)'
            )
              .bind(academyId, itemId)
              .run();
          }
        } else {
          await env.DB.prepare(
            'UPDATE players SET nickname = ?, last_active_at = ? WHERE academy_id = ?'
          )
            .bind(nickname, nowMs, academyId)
            .run();
        }

        const state = await settlePlayerState(env.DB, academyId, nowMs);
        const inv = await env.DB.prepare('SELECT * FROM inventory WHERE academy_id = ?')
          .bind(academyId)
          .all<InventoryRow>();

        return jsonResponse(
          {
            serverTime: nowMs,
            player: state.player,
            cat: state.cat,
            inventory: inv.results,
            homeworks: state.homeworks,
          },
          env
        );
      }

      // 2. Adopt Cat
      if (request.method === 'POST' && path === '/api/cat/adopt') {
        const body = await readJson<{
          academyId?: string;
          breed?: BreedId;
          variant?: string;
          catName?: string;
        }>(request);
        const academyId = (body.academyId || '').trim();
        const breed = body.breed;
        const catName = (body.catName || '').trim();
        const variant = (body.variant || 'default').trim();

        if (!isValidAcademyId(academyId)) {
          return errorResponse('學園編號無效', env);
        }
        if (!breed || !BREEDS[breed]) {
          return errorResponse('請選擇有效嘅貓咪品種', env);
        }
        if (!catName || catName.length > 12) {
          return errorResponse('請為貓咪改一個 1 至 12 字嘅名字', env);
        }

        const existingCat = await env.DB.prepare('SELECT academy_id FROM cats WHERE academy_id = ?')
          .bind(academyId)
          .first();
        if (existingCat) {
          return errorResponse('你已經領養咗貓咪啦！', env);
        }

        const hkDate = getHkDateString(nowMs);
        await env.DB.prepare(
          `INSERT INTO cats (
             academy_id, name, breed, variant, born_at, stage, adult_form,
             hunger, mood, hygiene, weight, poop_count, is_sick,
             churu_used_today, churu_date, last_poop_at, last_settled_at, equipped_item
           ) VALUES (?, ?, ?, ?, ?, 'egg', 'elegant', 85, 85, 95, 3.2, 0, 0, 0, ?, ?, ?, NULL)`
        )
          .bind(academyId, catName, breed, variant, nowMs, hkDate, nowMs, nowMs)
          .run();

        const state = await settlePlayerState(env.DB, academyId, nowMs);

        // Process viral invite bonus if invited_by is set
        if (state.player.invited_by && isValidAcademyId(state.player.invited_by)) {
          const inviter = await env.DB.prepare('SELECT * FROM players WHERE academy_id = ?')
            .bind(state.player.invited_by)
            .first<PlayerRow>();
          if (inviter) {
            // Reward invitee (+300 coins + rwb_scarf)
            await env.DB.prepare('UPDATE players SET coins = coins + 300 WHERE academy_id = ?')
              .bind(academyId)
              .run();
            await env.DB.prepare(
              `INSERT INTO inventory (academy_id, item_id, quantity) VALUES (?, 'rwb_scarf', 1)
               ON CONFLICT(academy_id, item_id) DO UPDATE SET quantity = quantity + 1`
            )
              .bind(academyId)
              .run();

            // Reward inviter (+300 coins, increment invite_count, milestone unlocks)
            const nextCount = (inviter.invite_count || 0) + 1;
            const newTitle = nextCount >= 3 ? '街坊拉客貓王' : inviter.invite_title || null;
            await env.DB.prepare(
              'UPDATE players SET coins = coins + 300, invite_count = ?, invite_title = ? WHERE academy_id = ?'
            )
              .bind(nextCount, newTitle, inviter.academy_id)
              .run();

            if (nextCount >= 5) {
              await env.DB.prepare(
                `INSERT OR IGNORE INTO inventory (academy_id, item_id, quantity) VALUES (?, 'neon_sign', 1)`
              )
                .bind(inviter.academy_id)
                .run();
            }

            await env.DB.prepare(
              `INSERT INTO guestbook (host_id, visitor_id, visitor_nickname, visitor_breed, action_type, message, created_at)
               VALUES (?, ?, ?, ?, 'invite_join', ?, ?)`
            )
              .bind(
                inviter.academy_id,
                academyId,
                state.player.nickname,
                breed,
                `接受咗你嘅邀請領養 ${catName}！雙方齊齊拎咗 300 金幣獎勵！`,
                nowMs
              )
              .run();
          }
        }

        const refreshed = await settlePlayerState(env.DB, academyId, nowMs);
        const inv = await env.DB.prepare('SELECT * FROM inventory WHERE academy_id = ?')
          .bind(academyId)
          .all<InventoryRow>();
        return jsonResponse({ serverTime: nowMs, inventory: inv.results, ...refreshed }, env);
      }

      // 3. Get Full State + Heartbeat
      if (request.method === 'GET' && path === '/api/state') {
        const academyId = (url.searchParams.get('academy_id') || '').trim();
        if (!isValidAcademyId(academyId)) {
          return errorResponse('學園編號無效', env);
        }

        const prevPlayer = await env.DB.prepare('SELECT last_active_at FROM players WHERE academy_id = ?')
          .bind(academyId)
          .first<{ last_active_at: number }>();
        const showOfflineNewspaper = prevPlayer ? nowMs - prevPlayer.last_active_at >= 2 * 3600 * 1000 : false;

        await env.DB.prepare('UPDATE players SET last_active_at = ? WHERE academy_id = ?')
          .bind(nowMs, academyId)
          .run();

        const state = await settlePlayerState(env.DB, academyId, nowMs);
        const inv = await env.DB.prepare('SELECT * FROM inventory WHERE academy_id = ?')
          .bind(academyId)
          .all<InventoryRow>();

        const pendingEvents = await env.DB.prepare(
          `SELECT * FROM room_events
           WHERE host_id = ? AND status = 'pending' AND expires_at > ?
           ORDER BY created_at DESC LIMIT 5`
        )
          .bind(academyId, nowMs)
          .all<RoomEventRow>();

        const recentEvents = await env.DB.prepare(
          `SELECT * FROM room_events
           WHERE host_id = ? AND status IN ('caught', 'succeeded')
           ORDER BY created_at DESC LIMIT 5`
        )
          .bind(academyId)
          .all<RoomEventRow>();

        const guestbook = await env.DB.prepare(
          'SELECT * FROM guestbook WHERE host_id = ? ORDER BY created_at DESC LIMIT 20'
        )
          .bind(academyId)
          .all<GuestbookRow>();

        const materials = await env.DB.prepare('SELECT * FROM inventory_materials WHERE academy_id = ?')
          .bind(academyId)
          .all<MaterialRow>();

        const activePlaydate = await env.DB.prepare(
          'SELECT * FROM playdates WHERE host_id = ? AND expires_at > ? ORDER BY id DESC LIMIT 1'
        )
          .bind(academyId, nowMs)
          .first<PlaydateRow>();

        const unopenedGifts = await env.DB.prepare(
          "SELECT * FROM gift_boxes WHERE recipient_id = ? AND status = 'unopened' ORDER BY created_at DESC LIMIT 10"
        )
          .bind(academyId)
          .all<GiftBoxRow>();

        const activeExpedition = await env.DB.prepare(
          "SELECT * FROM expeditions WHERE academy_id = ? AND status IN ('in_progress', 'completed') ORDER BY id DESC LIMIT 1"
        )
          .bind(academyId)
          .first<ExpeditionRow>();

        return jsonResponse(
          {
            serverTime: nowMs,
            player: state.player,
            cat: state.cat,
            inventory: inv.results,
            materials: materials.results,
            homeworks: state.homeworks,
            pendingEvents: pendingEvents.results,
            recentEvents: recentEvents.results,
            guestbook: guestbook.results,
            activePlaydate: activePlaydate || null,
            unopenedGifts: unopenedGifts.results,
            activeExpedition: activeExpedition || null,
            showOfflineNewspaper,
          },
          env
        );
      }

      // 4. Cat Care Actions
      if (request.method === 'POST' && path === '/api/cat/action') {
        const body = await readJson<{
          academyId?: string;
          action?: string;
          score?: number;
        }>(request);
        const academyId = (body.academyId || '').trim();
        const action = body.action || '';

        if (!isValidAcademyId(academyId)) {
          return errorResponse('學園編號無效', env);
        }

        const state = await settlePlayerState(env.DB, academyId, nowMs);
        const cat = state.cat;
        if (!cat) {
          return errorResponse('未領養貓咪', env);
        }

        let hunger = cat.hunger;
        let mood = cat.mood;
        let hygiene = cat.hygiene;
        let weight = cat.weight;
        let poopCount = cat.poop_count;
        let isSick = cat.is_sick;
        let churuUsed = cat.churu_used_today;
        let coinsDelta = 0;
        let creditsDelta = 0;
        let toast = '';

        if (action === 'feed_kibble') {
          hunger = clamp(hunger + 25, 0, 100);
          mood = clamp(mood + 5, 0, 100);
          const weightGain = cat.breed === 'orange_tabby' ? 0.25 : 0.12;
          weight = Math.round((weight + weightGain) * 100) / 100;
          toast = '餵咗「無穀物貓糧」，飽飽好滿足！';
        } else if (action === 'pet') {
          mood = clamp(mood + 2, 0, 100);
          toast = '摸摸主子，呼嚕呼嚕好開心 (+2心情)！';
        } else if (action === 'feed_churu') {
          if (churuUsed >= 2) {
            return errorResponse('今日已經食咗 2 條肉泥啦，聽日再食！', env);
          }
          churuUsed += 1;
          hunger = clamp(hunger + 15, 0, 100);
          const moodGain = cat.breed === 'orange_tabby' ? 40 : 20;
          const weightGain = cat.breed === 'orange_tabby' ? 0.45 : 0.18;
          mood = clamp(mood + moodGain, 0, 100);
          weight = Math.round((weight + weightGain) * 100) / 100;
          toast =
            cat.breed === 'orange_tabby'
              ? '大橘食肉泥雙倍開心！小心變成大肥貓餅～'
              : '食咗極品肉泥，心情大靚！';
        } else if (action === 'play_teaser') {
          const score = Math.max(0, Math.min(20, Number(body.score || 3)));
          mood = clamp(mood + 10 + score * 2, 0, 100);
          hunger = clamp(hunger - 4, 0, 100);
          weight = Math.max(2.0, Math.round((weight - 0.1) * 100) / 100);
          coinsDelta = 5 + score * 2;
          creditsDelta = 3;
          toast = `玩逗貓棒撲撲樂命中 ${score} 次！賺到 ${coinsDelta} 金幣！`;
        } else if (action === 'scoop_poop') {
          if (poopCount <= 0) {
            return errorResponse('貓砂盆好乾淨，暫時無便便要鏟！', env);
          }
          poopCount = 0;
          hygiene = clamp(hygiene + 22, 0, 100);
          mood = clamp(mood + 8, 0, 100);
          coinsDelta = 6;
          toast = '鏟屎完成！貓砂盆香噴噴～';
        } else if (action === 'groom') {
          hygiene = clamp(hygiene + 20, 0, 100);
          mood = clamp(mood + 10, 0, 100);
          toast =
            cat.breed === 'sphynx'
              ? '幫無毛貓做完「溫水抹身護理」，皮膚滑溜溜！'
              : '幫貓貓梳完毛，毛色閃閃發亮！';
        } else if (action === 'cure') {
          if (state.player.coins < 20) {
            return errorResponse('金幣不足（需要 20 金幣睇獸醫）', env);
          }
          coinsDelta = -20;
          isSick = 0;
          hygiene = clamp(hygiene + 20, 0, 100);
          mood = clamp(mood + 15, 0, 100);
          toast = '睇完貓咪醫生食咗藥，精神晒！';
        } else {
          return errorResponse('未知嘅護理指令', env);
        }

        await env.DB.prepare(
          `UPDATE cats
           SET hunger = ?, mood = ?, hygiene = ?, weight = ?, poop_count = ?, is_sick = ?, churu_used_today = ?
           WHERE academy_id = ?`
        )
          .bind(hunger, mood, hygiene, weight, poopCount, isSick, churuUsed, academyId)
          .run();

        await env.DB.prepare(
          `UPDATE players
           SET coins = MAX(0, coins + ?), credits = credits + ?, last_active_at = ?
           WHERE academy_id = ?`
        )
          .bind(coinsDelta, creditsDelta, nowMs, academyId)
          .run();

        const updated = await settlePlayerState(env.DB, academyId, nowMs);
        return jsonResponse({ serverTime: nowMs, toast, ...updated }, env);
      }

      // 5. Start Homework
      if (request.method === 'POST' && path === '/api/homework/start') {
        const body = await readJson<{
          academyId?: string;
          homeworkId?: number;
          equippedItem?: string | null;
        }>(request);
        const academyId = (body.academyId || '').trim();
        const homeworkId = Number(body.homeworkId);
        const equippedItem = body.equippedItem || null;

        if (!isValidAcademyId(academyId)) return errorResponse('學園編號無效', env);

        const state = await settlePlayerState(env.DB, academyId, nowMs);
        if (!state.cat) return errorResponse('未領養貓咪', env);
        if (state.cat.stage === 'egg') {
          return errorResponse('貓蛋仲未孵化，1 小時後先可以出門做功課！', env);
        }

        const activeHw = state.homeworks.find((h) => h.status === 'in_progress');
        if (activeHw) {
          return errorResponse('貓咪已經出咗門做緊功課啦！', env);
        }

        const targetHw = state.homeworks.find((h) => h.id === homeworkId && h.status === 'available');
        if (!targetHw) {
          return errorResponse('搵唔到呢份功課或已經做完', env);
        }

        if (equippedItem) {
          const own = await env.DB.prepare(
            'SELECT quantity FROM inventory WHERE academy_id = ? AND item_id = ?'
          )
            .bind(academyId, equippedItem)
            .first<{ quantity: number }>();
          if (!own || own.quantity <= 0) {
            return errorResponse('你未擁有呢件隨身道具', env);
          }
        }

        const endsAt = nowMs + targetHw.duration_sec * 1000;
        await env.DB.prepare(
          `UPDATE daily_homeworks
           SET status = 'in_progress', equipped_item = ?, started_at = ?, ends_at = ?
           WHERE id = ? AND academy_id = ?`
        )
          .bind(equippedItem, nowMs, endsAt, homeworkId, academyId)
          .run();

        await env.DB.prepare('UPDATE cats SET equipped_item = ? WHERE academy_id = ?')
          .bind(equippedItem, academyId)
          .run();

        const updated = await settlePlayerState(env.DB, academyId, nowMs);
        return jsonResponse({ serverTime: nowMs, ...updated }, env);
      }

      // 6. Claim Homework Reward
      if (request.method === 'POST' && path === '/api/homework/claim') {
        const body = await readJson<{ academyId?: string; homeworkId?: number }>(request);
        const academyId = (body.academyId || '').trim();
        const homeworkId = Number(body.homeworkId);

        if (!isValidAcademyId(academyId)) return errorResponse('學園編號無效', env);

        const state = await settlePlayerState(env.DB, academyId, nowMs);
        const hw = state.homeworks.find((h) => h.id === homeworkId && h.status === 'completed');
        if (!hw) {
          return errorResponse('功課未完成或已經領取獎勵', env);
        }

        await env.DB.prepare(
          "UPDATE daily_homeworks SET status = 'claimed' WHERE id = ? AND academy_id = ?"
        )
          .bind(hw.id, academyId)
          .run();

        await env.DB.prepare(
          'UPDATE players SET coins = coins + ?, credits = credits + ? WHERE academy_id = ?'
        )
          .bind(hw.reward_coins, hw.reward_credits, academyId)
          .run();

        if (hw.reward_item && ITEMS[hw.reward_item]) {
          await env.DB.prepare(
            `INSERT INTO inventory (academy_id, item_id, quantity) VALUES (?, ?, 1)
             ON CONFLICT(academy_id, item_id) DO UPDATE SET quantity = quantity + 1`
          )
            .bind(academyId, hw.reward_item)
            .run();
        }

        const updated = await settlePlayerState(env.DB, academyId, nowMs);
        const inv = await env.DB.prepare('SELECT * FROM inventory WHERE academy_id = ?')
          .bind(academyId)
          .all<InventoryRow>();

        return jsonResponse(
          {
            serverTime: nowMs,
            claimedHomework: hw,
            inventory: inv.results,
            ...updated,
          },
          env
        );
      }

      // 7. Visit Random Room
      if (request.method === 'GET' && path === '/api/visit/random') {
        const academyId = (url.searchParams.get('academy_id') || '').trim();
        const candidate = await env.DB.prepare(
          `SELECT p.academy_id FROM players p
           JOIN cats c ON c.academy_id = p.academy_id
           WHERE p.academy_id != ?
           ORDER BY p.last_active_at DESC, RANDOM()
           LIMIT 1`
        )
          .bind(academyId)
          .first<{ academy_id: string }>();

        if (!candidate) {
          return errorResponse('暫時未有其他鄰居可以串門，叫朋友一齊加入啦！', env, 404);
        }

        const targetState = await settlePlayerState(env.DB, candidate.academy_id, nowMs);
        const guestbook = await env.DB.prepare(
          'SELECT * FROM guestbook WHERE host_id = ? ORDER BY created_at DESC LIMIT 15'
        )
          .bind(candidate.academy_id)
          .all<GuestbookRow>();

        const isOnline = nowMs - targetState.player.last_active_at <= 15_000;
        return jsonResponse(
          {
            serverTime: nowMs,
            isOnline,
            hostPlayer: targetState.player,
            hostCat: targetState.cat,
            guestbook: guestbook.results,
          },
          env
        );
      }

      // 8. Visit Specific Room
      const visitMatch = path.match(/^\/api\/visit\/(\d{6})$/);
      if (request.method === 'GET' && visitMatch) {
        const targetId = visitMatch[1];
        const targetPlayer = await env.DB.prepare('SELECT * FROM players WHERE academy_id = ?')
          .bind(targetId)
          .first<PlayerRow>();
        if (!targetPlayer) {
          return errorResponse('搵唔到呢位學園編號嘅鄰居', env, 404);
        }
        const targetState = await settlePlayerState(env.DB, targetId, nowMs);
        if (!targetState.cat) {
          return errorResponse('對方仲未領養貓咪', env, 404);
        }
        const guestbook = await env.DB.prepare(
          'SELECT * FROM guestbook WHERE host_id = ? ORDER BY created_at DESC LIMIT 15'
        )
          .bind(targetId)
          .all<GuestbookRow>();

        const isOnline = nowMs - targetState.player.last_active_at <= 15_000;
        return jsonResponse(
          {
            serverTime: nowMs,
            isOnline,
            hostPlayer: targetState.player,
            hostCat: targetState.cat,
            guestbook: guestbook.results,
          },
          env
        );
      }

      // 9. Steal Churu (8-second catch window if host online <= 15s)
      const stealMatch = path.match(/^\/api\/visit\/(\d{6})\/steal$/);
      if (request.method === 'POST' && stealMatch) {
        const targetId = stealMatch[1];
        const body = await readJson<{ visitorId?: string }>(request);
        const visitorId = (body.visitorId || '').trim();

        if (!isValidAcademyId(visitorId) || visitorId === targetId) {
          return errorResponse('唔可以偷自己雪櫃啲肉泥喎！', env);
        }

        const visitorState = await settlePlayerState(env.DB, visitorId, nowMs);
        const hostState = await settlePlayerState(env.DB, targetId, nowMs);
        if (!visitorState.cat || !hostState.cat) {
          return errorResponse('雙方都要先領養貓咪', env);
        }

        const hostOnline = nowMs - hostState.player.last_active_at <= 15_000;
        if (hostOnline) {
          const expiresAt = nowMs + 8000;
          const res = await env.DB.prepare(
            `INSERT INTO room_events
             (host_id, visitor_id, visitor_nickname, visitor_breed, visitor_cat_name, event_type, status, created_at, expires_at, message)
             VALUES (?, ?, ?, ?, ?, 'steal_churu', 'pending', ?, ?, ?)`
          )
            .bind(
              targetId,
              visitorId,
              visitorState.player.nickname,
              visitorState.cat.breed,
              visitorState.cat.name,
              nowMs,
              expiresAt,
              `${visitorState.player.nickname} 嘅 ${visitorState.cat.name} 鬼鬼祟祟打開你個雪櫃想偷食肉泥！`
            )
            .run();

          return jsonResponse(
            {
              serverTime: nowMs,
              mode: 'pending_catch',
              eventId: res.meta.last_row_id,
              expiresAt,
              message: '屋主喺屋企！你有 8 秒時間祈禱佢無發現你偷食雪櫃肉泥…',
            },
            env
          );
        }

        // Host offline: resolve immediately with breed bonus
        const successRate =
          visitorState.cat.breed === 'ragdoll' || visitorState.cat.breed === 'hk_stray'
            ? 0.85
            : 0.65;
        const roll = ((nowMs % 100) / 100);
        if (roll <= successRate) {
          await env.DB.prepare('UPDATE players SET coins = coins + 12 WHERE academy_id = ?')
            .bind(visitorId)
            .run();
          await env.DB.prepare(
            'UPDATE cats SET mood = MIN(100, mood + 15) WHERE academy_id = ?'
          )
            .bind(visitorId)
            .run();
          await env.DB.prepare(
            `INSERT INTO guestbook (host_id, visitor_id, visitor_nickname, visitor_breed, action_type, message, created_at)
             VALUES (?, ?, ?, ?, 'steal_success', ?, ?)`
          )
            .bind(
              targetId,
              visitorId,
              visitorState.player.nickname,
              visitorState.cat.breed,
              `趁屋主唔喺屋企，成功偷食雪櫃肉泥並帶走 12 金幣！`,
              nowMs
            )
            .run();

          return jsonResponse(
            {
              serverTime: nowMs,
              mode: 'resolved',
              outcome: 'succeeded',
              message: '屋主唔喺屋企，偷食肉泥大成功！心情 +15，金幣 +12！',
            },
            env
          );
        } else {
          await env.DB.prepare(
            `INSERT INTO guestbook (host_id, visitor_id, visitor_nickname, visitor_breed, action_type, message, created_at)
             VALUES (?, ?, ?, ?, 'steal_failed', ?, ?)`
          )
            .bind(
              targetId,
              visitorId,
              visitorState.player.nickname,
              visitorState.cat.breed,
              `想偷開雪櫃食肉泥但雪櫃門太緊打唔開，空手而回！`,
              nowMs
            )
            .run();

          return jsonResponse(
            {
              serverTime: nowMs,
              mode: 'resolved',
              outcome: 'failed',
              message: '雪櫃門黐實咗打唔開，偷食失敗！',
            },
            env
          );
        }
      }

      // 10. Host Catches Thief within 8 seconds
      const catchMatch = path.match(/^\/api\/visit\/event\/(\d+)\/catch$/);
      if (request.method === 'POST' && catchMatch) {
        const eventId = Number(catchMatch[1]);
        const body = await readJson<{ hostId?: string }>(request);
        const hostId = (body.hostId || '').trim();

        const ev = await env.DB.prepare('SELECT * FROM room_events WHERE id = ? AND host_id = ?')
          .bind(eventId, hostId)
          .first<RoomEventRow>();

        if (!ev) return errorResponse('搵唔到該事件', env, 404);
        if (ev.status !== 'pending' || nowMs > ev.expires_at) {
          return errorResponse('太遲啦，賊仔貓已經食完閃咗人！', env);
        }

        await env.DB.prepare(
          `UPDATE room_events
           SET status = 'caught', resolved_at = ?, message = ?
           WHERE id = ?`
        )
          .bind(nowMs, `當場抓包！大喝一聲嚇走咗 ${ev.visitor_nickname} 嘅 ${ev.visitor_cat_name}！`, eventId)
          .run();

        await env.DB.prepare('UPDATE players SET coins = coins + 15 WHERE academy_id = ?')
          .bind(hostId)
          .run();

        await env.DB.prepare(
          `INSERT INTO guestbook (host_id, visitor_id, visitor_nickname, visitor_breed, action_type, message, created_at)
           VALUES (?, ?, ?, ?, 'steal_caught', ?, ?)`
        )
          .bind(
            hostId,
            ev.visitor_id,
            ev.visitor_nickname,
            ev.visitor_breed,
            `想偷食肉泥但被屋主當場抓包大喝嚇走，好瘀呀喵！`,
            nowMs
          )
          .run();

        return jsonResponse(
          {
            serverTime: nowMs,
            caught: true,
            message: `成功抓包！大喝嚇走咗 ${ev.visitor_cat_name}，保衛雪櫃獲得 15 金幣！`,
          },
          env
        );
      }

      // 11. Check Event Status (for visitor polling 8s steal result)
      const eventStatusMatch = path.match(/^\/api\/visit\/event\/(\d+)$/);
      if (request.method === 'GET' && eventStatusMatch) {
        const eventId = Number(eventStatusMatch[1]);
        const ev = await env.DB.prepare('SELECT * FROM room_events WHERE id = ?')
          .bind(eventId)
          .first<RoomEventRow>();
        if (!ev) return errorResponse('事件不存在', env, 404);

        if (ev.status === 'pending' && nowMs >= ev.expires_at) {
          await settlePlayerState(env.DB, ev.host_id, nowMs);
          await env.DB.prepare('UPDATE players SET coins = coins + 10 WHERE academy_id = ?')
            .bind(ev.visitor_id)
            .run();
          await env.DB.prepare('UPDATE cats SET mood = MIN(100, mood + 15) WHERE academy_id = ?')
            .bind(ev.visitor_id)
            .run();
          const refreshed = await env.DB.prepare('SELECT * FROM room_events WHERE id = ?')
            .bind(eventId)
            .first<RoomEventRow>();
          return jsonResponse({ serverTime: nowMs, event: refreshed }, env);
        }

        return jsonResponse({ serverTime: nowMs, event: ev }, env);
      }

      // 12. Visitor Helps Scoop Poop
      const scoopMatch = path.match(/^\/api\/visit\/(\d{6})\/scoop$/);
      if (request.method === 'POST' && scoopMatch) {
        const targetId = scoopMatch[1];
        const body = await readJson<{ visitorId?: string }>(request);
        const visitorId = (body.visitorId || '').trim();

        if (!isValidAcademyId(visitorId) || visitorId === targetId) {
          return errorResponse('無效訪客', env);
        }

        const visitorState = await settlePlayerState(env.DB, visitorId, nowMs);
        const hostState = await settlePlayerState(env.DB, targetId, nowMs);
        if (!visitorState.cat || !hostState.cat) {
          return errorResponse('雙方都要先領養貓咪', env);
        }

        await env.DB.prepare(
          'UPDATE cats SET poop_count = 0, hygiene = MIN(100, hygiene + 18) WHERE academy_id = ?'
        )
          .bind(targetId)
          .run();

        await env.DB.prepare('UPDATE players SET coins = coins + 10, credits = credits + 5 WHERE academy_id = ?')
          .bind(visitorId)
          .run();

        await env.DB.prepare(
          `INSERT INTO room_events
           (host_id, visitor_id, visitor_nickname, visitor_breed, visitor_cat_name, event_type, status, created_at, expires_at, message)
           VALUES (?, ?, ?, ?, ?, 'help_scoop', 'pending', ?, ?, ?)`
        )
          .bind(
            targetId,
            visitorId,
            visitorState.player.nickname,
            visitorState.cat.breed,
            visitorState.cat.name,
            nowMs,
            nowMs + 300_000,
            `${visitorState.player.nickname} 幫你愛心鏟屎，貓砂盆乾淨晒！`
          )
          .run();

        await env.DB.prepare(
          `INSERT INTO guestbook (host_id, visitor_id, visitor_nickname, visitor_breed, action_type, message, created_at)
           VALUES (?, ?, ?, ?, 'help_scoop', ?, ?)`
        )
          .bind(
            targetId,
            visitorId,
            visitorState.player.nickname,
            visitorState.cat.breed,
            `愛心幫手鏟走晒貓砂盆啲便便！做個好鄰居喵～`,
            nowMs
          )
          .run();

        return jsonResponse(
          {
            serverTime: nowMs,
            message: '愛心幫手鏟屎完成！獲得 10 金幣同 5 學分！',
          },
          env
        );
      }

      // 13. Host Thanks Helper with Heart
      const thankMatch = path.match(/^\/api\/visit\/event\/(\d+)\/thank$/);
      if (request.method === 'POST' && thankMatch) {
        const eventId = Number(thankMatch[1]);
        const body = await readJson<{ hostId?: string }>(request);
        const hostId = (body.hostId || '').trim();

        const ev = await env.DB.prepare('SELECT * FROM room_events WHERE id = ? AND host_id = ?')
          .bind(eventId, hostId)
          .first<RoomEventRow>();
        if (!ev) return errorResponse('事件不存在', env, 404);

        await env.DB.prepare(
          `UPDATE room_events SET status = 'acknowledged', resolved_at = ? WHERE id = ?`
        )
          .bind(nowMs, eventId)
          .run();

        await env.DB.prepare('UPDATE players SET coins = coins + 5 WHERE academy_id = ?')
          .bind(ev.visitor_id)
          .run();

        await env.DB.prepare(
          `INSERT INTO guestbook (host_id, visitor_id, visitor_nickname, visitor_breed, action_type, message, created_at)
           VALUES (?, ?, ?, ?, 'thank_heart', ?, ?)`
        )
          .bind(
            hostId,
            ev.visitor_id,
            ev.visitor_nickname,
            ev.visitor_breed,
            `屋主派咗一粒大心心感謝你幫手鏟屎！（送贈 5 金幣）`,
            nowMs
          )
          .run();

        return jsonResponse({ serverTime: nowMs, message: '已向好鄰居派發心心感謝！' }, env);
      }

      // 14. Central Park Online Cats & Duels
      if (request.method === 'GET' && path === '/api/park') {
        const academyId = (url.searchParams.get('academy_id') || '').trim();
        if (isValidAcademyId(academyId)) {
          await env.DB.prepare('UPDATE players SET last_active_at = ? WHERE academy_id = ?')
            .bind(nowMs, academyId)
            .run();
        }

        const onlineCutoff = nowMs - 15_000;
        const onlinePlayers = await env.DB.prepare(
          `SELECT p.academy_id, p.nickname, p.park_phrase, p.park_phrase_at, p.last_active_at,
                  c.name as cat_name, c.breed, c.variant, c.stage, c.adult_form, c.equipped_item, c.active_effect
           FROM players p
           JOIN cats c ON c.academy_id = p.academy_id
           WHERE p.last_active_at >= ?
           ORDER BY p.last_active_at DESC
           LIMIT 24`
        )
          .bind(onlineCutoff)
          .all();

        const activeDuel = await env.DB.prepare(
          `SELECT * FROM park_duels
           WHERE expires_at > ? OR (status = 'finished' AND created_at > ?)
           ORDER BY created_at DESC LIMIT 1`
        )
          .bind(nowMs, nowMs - 12_000)
          .first<ParkDuelRow>();

        return jsonResponse(
          {
            serverTime: nowMs,
            onlineCats: onlinePlayers.results,
            activeDuel: activeDuel || null,
          },
          env
        );
      }

      // 15. Send Central Park Funny Phrase
      if (request.method === 'POST' && path === '/api/park/phrase') {
        const body = await readJson<{ academyId?: string; phrase?: string }>(request);
        const academyId = (body.academyId || '').trim();
        const phrase = (body.phrase || '').trim().slice(0, 30);

        if (!isValidAcademyId(academyId) || !phrase) {
          return errorResponse('請選擇搞笑短語', env);
        }

        await env.DB.prepare(
          'UPDATE players SET park_phrase = ?, park_phrase_at = ?, last_active_at = ? WHERE academy_id = ?'
        )
          .bind(phrase, nowMs, nowMs, academyId)
          .run();

        return jsonResponse({ serverTime: nowMs, phrase }, env);
      }

      // 16. Start 5-second Fish-Snatch Duel in Central Park
      if (request.method === 'POST' && path === '/api/park/duel/start') {
        const body = await readJson<{ academyId?: string }>(request);
        const academyId = (body.academyId || '').trim();
        if (!isValidAcademyId(academyId)) return errorResponse('學園編號無效', env);

        const player = await env.DB.prepare('SELECT * FROM players WHERE academy_id = ?')
          .bind(academyId)
          .first<PlayerRow>();
        const cat = await env.DB.prepare('SELECT * FROM cats WHERE academy_id = ?')
          .bind(academyId)
          .first<CatRow>();
        if (!player || !cat) return errorResponse('未領養貓咪', env);

        const delayMs = 2000 + (nowMs % 1500);
        const signalAt = nowMs + delayMs;
        const expiresAt = signalAt + 5000;

        const res = await env.DB.prepare(
          `INSERT INTO park_duels
           (challenger_id, challenger_nickname, challenger_breed, status, signal_at, expires_at, created_at)
           VALUES (?, ?, ?, 'waiting', ?, ?, ?)`
        )
          .bind(academyId, player.nickname, cat.breed, signalAt, expiresAt, nowMs)
          .run();

        const duel = await env.DB.prepare('SELECT * FROM park_duels WHERE id = ?')
          .bind(res.meta.last_row_id)
          .first<ParkDuelRow>();

        return jsonResponse({ serverTime: nowMs, duel }, env);
      }

      // 17. Tap in Fish-Snatch Duel
      if (request.method === 'POST' && path === '/api/park/duel/tap') {
        const body = await readJson<{ academyId?: string; duelId?: number }>(request);
        const academyId = (body.academyId || '').trim();
        const duelId = Number(body.duelId);

        const duel = await env.DB.prepare('SELECT * FROM park_duels WHERE id = ?')
          .bind(duelId)
          .first<ParkDuelRow>();
        if (!duel) return errorResponse('對決已結束', env, 404);
        if (duel.status === 'finished') {
          return jsonResponse({ serverTime: nowMs, duel, alreadyFinished: true }, env);
        }
        if (nowMs < duel.signal_at) {
          return errorResponse('未出魚乾就偷跑，犯規呀喵！', env);
        }
        if (nowMs > duel.expires_at) {
          return errorResponse('超過 5 秒限時啦！', env);
        }

        const player = await env.DB.prepare('SELECT * FROM players WHERE academy_id = ?')
          .bind(academyId)
          .first<PlayerRow>();
        const cat = await env.DB.prepare('SELECT * FROM cats WHERE academy_id = ?')
          .bind(academyId)
          .first<CatRow>();
        if (!player || !cat) return errorResponse('玩家資料無效', env);

        const rawReaction = Math.max(50, nowMs - duel.signal_at);
        const munchkinBonus = cat.breed === 'munchkin' ? 60 : 0;
        const effectiveReaction = Math.max(40, rawReaction - munchkinBonus);

        await env.DB.prepare(
          `UPDATE park_duels
           SET status = 'finished', winner_id = ?, winner_nickname = ?, winner_reaction_ms = ?
           WHERE id = ? AND status = 'waiting'`
        )
          .bind(academyId, player.nickname, effectiveReaction, duelId)
          .run();

        await env.DB.prepare('UPDATE players SET coins = coins + 25 WHERE academy_id = ?')
          .bind(academyId)
          .run();

        const updatedDuel = await env.DB.prepare('SELECT * FROM park_duels WHERE id = ?')
          .bind(duelId)
          .first<ParkDuelRow>();

        return jsonResponse({ serverTime: nowMs, duel: updatedDuel }, env);
      }

      const extra = await handleExtraRoutes(
        request,
        env,
        path,
        url,
        nowMs,
        jsonResponse,
        errorResponse
      );
      if (extra) return extra;

      return errorResponse('API 路徑不存在', env, 404);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '伺服器錯誤';
      return errorResponse(msg, env, 500);
    }
  },
};
