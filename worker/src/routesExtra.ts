import { GACHA_POOL, HK_MAPS, ITEMS, MATERIALS } from './gameData';
import { clamp, getHkDateString, settlePlayerState } from './settlement';
import type {
  Env,
  ExpeditionRow,
  FleaMarketRow,
  GangMemberRow,
  GangRow,
  GiftBoxRow,
  InventoryRow,
  MaterialRow,
  MeowgramPostRow,
  PlayerRow,
} from './types';

function isValidAcademyId(id: string): boolean {
  return /^\d{6}$/.test(id);
}

export async function handleExtraRoutes(
  request: Request,
  env: Env,
  path: string,
  url: URL,
  nowMs: number,
  jsonResponse: (data: unknown, env: Env, status?: number) => Response,
  errorResponse: (message: string, env: Env, status?: number) => Response
): Promise<Response | null> {
  const readJson = async <T>() => (await request.json()) as T;

  // 1. Shop Buy
  if (request.method === 'POST' && path === '/api/shop/buy') {
    const body = await readJson<{ academyId?: string; itemId?: string }>();
    const academyId = (body.academyId || '').trim();
    const itemId = (body.itemId || '').trim();
    const item = ITEMS[itemId];
    if (!isValidAcademyId(academyId) || !item || item.price <= 0) {
      return errorResponse('商品無效', env);
    }

    const player = await env.DB.prepare('SELECT * FROM players WHERE academy_id = ?')
      .bind(academyId)
      .first<PlayerRow>();
    if (!player) return errorResponse('玩家不存在', env, 404);
    if (player.coins < item.price) {
      return errorResponse(`金幣不足（需要 ${item.price} 🪙）`, env);
    }

    await env.DB.prepare('UPDATE players SET coins = coins - ? WHERE academy_id = ?')
      .bind(item.price, academyId)
      .run();
    await env.DB.prepare(
      `INSERT INTO inventory (academy_id, item_id, quantity) VALUES (?, ?, 1)
       ON CONFLICT(academy_id, item_id) DO UPDATE SET quantity = quantity + 1`
    )
      .bind(academyId, itemId)
      .run();

    const state = await settlePlayerState(env.DB, academyId, nowMs);
    const inv = await env.DB.prepare('SELECT * FROM inventory WHERE academy_id = ?')
      .bind(academyId)
      .all<InventoryRow>();
    return jsonResponse({ serverTime: nowMs, toast: `購買【${item.name}】成功！`, inventory: inv.results, ...state }, env);
  }

  // 2. Wardrobe / Furniture Equip
  if (request.method === 'POST' && path === '/api/wardrobe/equip') {
    const body = await readJson<{ academyId?: string; itemId?: string; kind?: 'accessory' | 'furniture' }>();
    const academyId = (body.academyId || '').trim();
    const itemId = (body.itemId || '').trim();
    const kind = body.kind || 'accessory';

    if (!isValidAcademyId(academyId)) return errorResponse('學園編號無效', env);
    const state = await settlePlayerState(env.DB, academyId, nowMs);
    if (!state.cat) return errorResponse('未領養貓咪', env);

    if (kind === 'accessory') {
      const nextItem = itemId === '' ? null : itemId;
      if (nextItem) {
        const own = await env.DB.prepare('SELECT quantity FROM inventory WHERE academy_id = ? AND item_id = ?')
          .bind(academyId, nextItem)
          .first<{ quantity: number }>();
        if (!own || own.quantity <= 0) return errorResponse('未擁有該飾物', env);
      }
      await env.DB.prepare('UPDATE cats SET equipped_item = ? WHERE academy_id = ?')
        .bind(nextItem, academyId)
        .run();
    } else {
      const own = await env.DB.prepare('SELECT quantity FROM inventory WHERE academy_id = ? AND item_id = ?')
        .bind(academyId, itemId)
        .first<{ quantity: number }>();
      if (!own || own.quantity <= 0) return errorResponse('未擁有該傢俬', env);

      let current: string[] = [];
      try {
        current = JSON.parse(state.cat.equipped_furniture || '[]') as string[];
      } catch {
        current = [];
      }
      if (current.includes(itemId)) {
        current = current.filter((x) => x !== itemId);
      } else {
        current = [...current, itemId];
      }
      await env.DB.prepare('UPDATE cats SET equipped_furniture = ? WHERE academy_id = ?')
        .bind(JSON.stringify(current), academyId)
        .run();
    }

    const updated = await settlePlayerState(env.DB, academyId, nowMs);
    return jsonResponse({ serverTime: nowMs, ...updated }, env);
  }

  // 3. Street Corner Gacha (50 coins)
  if (request.method === 'POST' && path === '/api/gacha/spin') {
    const body = await readJson<{ academyId?: string }>();
    const academyId = (body.academyId || '').trim();
    if (!isValidAcademyId(academyId)) return errorResponse('學園編號無效', env);

    const player = await env.DB.prepare('SELECT * FROM players WHERE academy_id = ?')
      .bind(academyId)
      .first<PlayerRow>();
    if (!player) return errorResponse('玩家不存在', env, 404);
    if (player.coins < 50) return errorResponse('街角扭蛋機每次需要 50 金幣！', env);

    const pickedId = GACHA_POOL[(nowMs + player.coins) % GACHA_POOL.length];
    const item = ITEMS[pickedId];

    await env.DB.prepare('UPDATE players SET coins = coins - 50 WHERE academy_id = ?')
      .bind(academyId)
      .run();
    await env.DB.prepare(
      `INSERT INTO inventory (academy_id, item_id, quantity) VALUES (?, ?, 1)
       ON CONFLICT(academy_id, item_id) DO UPDATE SET quantity = quantity + 1`
    )
      .bind(academyId, pickedId)
      .run();

    const state = await settlePlayerState(env.DB, academyId, nowMs);
    const inv = await env.DB.prepare('SELECT * FROM inventory WHERE academy_id = ?')
      .bind(academyId)
      .all<InventoryRow>();
    return jsonResponse(
      {
        serverTime: nowMs,
        wonItem: item,
        inventory: inv.results,
        ...state,
      },
      env
    );
  }

  // 4. Use Consumable (Mystery Cookie or Alchemy Dish)
  if (request.method === 'POST' && path === '/api/consumable/use') {
    const body = await readJson<{ academyId?: string; source?: 'inventory' | 'material'; code?: string }>();
    const academyId = (body.academyId || '').trim();
    const source = body.source || 'inventory';
    const code = (body.code || '').trim();

    if (!isValidAcademyId(academyId)) return errorResponse('學園編號無效', env);
    const state = await settlePlayerState(env.DB, academyId, nowMs);
    if (!state.cat) return errorResponse('未領養貓咪', env);

    let hungerAdd = 20;
    let moodAdd = 20;
    let effect: string | null = null;
    let label = code;

    if (source === 'inventory') {
      const own = await env.DB.prepare('SELECT quantity FROM inventory WHERE academy_id = ? AND item_id = ?')
        .bind(academyId, code)
        .first<{ quantity: number }>();
      if (!own || own.quantity <= 0) return errorResponse('背包無呢件消耗品', env);

      await env.DB.prepare('UPDATE inventory SET quantity = quantity - 1 WHERE academy_id = ? AND item_id = ?')
        .bind(academyId, code)
        .run();
      await env.DB.prepare('DELETE FROM inventory WHERE academy_id = ? AND quantity <= 0').bind(academyId).run();

      if (code === 'mystery_cookie_giant') effect = 'giant';
      else if (code === 'mystery_cookie_rainbow') effect = 'rainbow';
      label = ITEMS[code]?.name || code;
    } else {
      const own = await env.DB.prepare('SELECT quantity FROM inventory_materials WHERE academy_id = ? AND material_code = ?')
        .bind(academyId, code)
        .first<{ quantity: number }>();
      if (!own || own.quantity <= 0) return errorResponse('無呢份料理', env);

      await env.DB.prepare('UPDATE inventory_materials SET quantity = quantity - 1 WHERE academy_id = ? AND material_code = ?')
        .bind(academyId, code)
        .run();
      await env.DB.prepare('DELETE FROM inventory_materials WHERE academy_id = ? AND quantity <= 0').bind(academyId).run();

      const mat = MATERIALS[code];
      label = mat?.name || code;
      if (code === 'royal_seafood_feast') {
        hungerAdd = 45;
        moodAdd = 30;
      } else if (code === 'hk_afternoon_tea') {
        hungerAdd = 35;
        moodAdd = 35;
      } else if (code === 'catnip_sashimi') {
        hungerAdd = 30;
        moodAdd = 40;
        effect = 'catnip_high';
      } else if (code === 'purple_dark_cuisine') {
        hungerAdd = 15;
        moodAdd = 10;
        effect = 'ghost';
      }
    }

    const expiresAt = effect ? nowMs + 30 * 60 * 1000 : state.cat.effect_expires_at;
    await env.DB.prepare(
      `UPDATE cats SET hunger = ?, mood = ?, active_effect = COALESCE(?, active_effect), effect_expires_at = ? WHERE academy_id = ?`
    )
      .bind(
        clamp(state.cat.hunger + hungerAdd, 0, 100),
        clamp(state.cat.mood + moodAdd, 0, 100),
        effect,
        expiresAt,
        academyId
      )
      .run();

    const updated = await settlePlayerState(env.DB, academyId, nowMs);
    const inv = await env.DB.prepare('SELECT * FROM inventory WHERE academy_id = ?').bind(academyId).all<InventoryRow>();
    const mats = await env.DB.prepare('SELECT * FROM inventory_materials WHERE academy_id = ?').bind(academyId).all<MaterialRow>();

    return jsonResponse(
      {
        serverTime: nowMs,
        toast: `貓貓食咗【${label}】！${effect ? '觸發 30 分鐘搞笑變身！' : ''}`,
        inventory: inv.results,
        materials: mats.results,
        ...updated,
      },
      env
    );
  }

  // 5. Save Photo Album Snapshot
  if (request.method === 'POST' && path === '/api/photo/save') {
    const body = await readJson<{ academyId?: string; caption?: string }>();
    const academyId = (body.academyId || '').trim();
    const caption = (body.caption || '神秘瞬間').trim().slice(0, 40);
    if (!isValidAcademyId(academyId)) return errorResponse('學園編號無效', env);

    const state = await settlePlayerState(env.DB, academyId, nowMs);
    if (!state.cat) return errorResponse('未領養貓咪', env);

    let album: Array<{ id: number; caption: string; breed: string; stage: string; createdAt: number }> = [];
    try {
      album = JSON.parse(state.cat.photo_album || '[]');
    } catch {
      album = [];
    }
    album = [{ id: nowMs, caption, breed: state.cat.breed, stage: state.cat.stage, createdAt: nowMs }, ...album].slice(0, 12);

    await env.DB.prepare('UPDATE cats SET photo_album = ? WHERE academy_id = ?')
      .bind(JSON.stringify(album), academyId)
      .run();

    const updated = await settlePlayerState(env.DB, academyId, nowMs);
    return jsonResponse({ serverTime: nowMs, toast: '📸 已影相留念並存入貓咪成長相簿！', ...updated }, env);
  }

  // 6. New Mini-games Submit (push_cup, swat_fur, dream_runner)
  if (request.method === 'POST' && path === '/api/minigame/submit') {
    const body = await readJson<{ academyId?: string; game?: string; score?: number }>();
    const academyId = (body.academyId || '').trim();
    const game = body.game || '';
    const score = Math.max(0, Math.min(50, Math.round(Number(body.score || 0))));
    if (!isValidAcademyId(academyId)) return errorResponse('學園編號無效', env);

    const state = await settlePlayerState(env.DB, academyId, nowMs);
    if (!state.cat) return errorResponse('未領養貓咪', env);

    const coins = 8 + score * 2;
    const moodGain = 8 + Math.min(20, score);
    await env.DB.prepare('UPDATE players SET coins = coins + ?, credits = credits + 3 WHERE academy_id = ?')
      .bind(coins, academyId)
      .run();
    await env.DB.prepare('UPDATE cats SET mood = ? WHERE academy_id = ?')
      .bind(clamp(state.cat.mood + moodGain, 0, 100), academyId)
      .run();

    const names: Record<string, string> = {
      push_cup: '貓爪推杯落檯',
      swat_fur: '極速拍走浮毛',
      dream_runner: '發夢跑酷',
    };
    const updated = await settlePlayerState(env.DB, academyId, nowMs);
    return jsonResponse(
      {
        serverTime: nowMs,
        toast: `🎮 完成「${names[game] || '小遊戲'}」得分 ${score}！獲得 ${coins} 金幣同 3 學分！`,
        ...updated,
      },
      env
    );
  }

  // 7. Co-op Playdate Invite (2 hours)
  if (request.method === 'POST' && path === '/api/playdate/invite') {
    const body = await readJson<{ hostId?: string; friendId?: string }>();
    const hostId = (body.hostId || '').trim();
    const friendId = (body.friendId || '').trim();
    if (!isValidAcademyId(hostId) || !isValidAcademyId(friendId) || hostId === friendId) {
      return errorResponse('請輸入有效嘅好友 6 位數編號', env);
    }

    const friendState = await settlePlayerState(env.DB, friendId, nowMs);
    if (!friendState.cat) return errorResponse('對方仲未領養貓咪', env, 404);

    const expiresAt = nowMs + 2 * 3600 * 1000;
    await env.DB.prepare('DELETE FROM playdates WHERE host_id = ?').bind(hostId).run();
    await env.DB.prepare(
      `INSERT INTO playdates
       (host_id, guest_id, guest_nickname, guest_cat_name, guest_breed, guest_variant, guest_stage, guest_adult_form, guest_equipped_item, started_at, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        hostId,
        friendId,
        friendState.player.nickname,
        friendState.cat.name,
        friendState.cat.breed,
        friendState.cat.variant,
        friendState.cat.stage,
        friendState.cat.adult_form,
        friendState.cat.equipped_item,
        nowMs,
        expiresAt
      )
      .run();

    return jsonResponse(
      {
        serverTime: nowMs,
        message: `🤝 成功邀請 ${friendState.player.nickname} 嘅 ${friendState.cat.name} 嚟寄宿玩耍 2 小時！期間雙方功課金幣 +30%！`,
      },
      env
    );
  }

  // 8. Prank Friend Room (prank_cucumber / prank_catnip)
  const prankMatch = path.match(/^\/api\/visit\/(\d{6})\/prank$/);
  if (request.method === 'POST' && prankMatch) {
    const targetId = prankMatch[1];
    const body = await readJson<{ visitorId?: string; prankId?: 'prank_cucumber' | 'prank_catnip' }>();
    const visitorId = (body.visitorId || '').trim();
    const prankId = body.prankId || 'prank_cucumber';
    if (!isValidAcademyId(visitorId) || visitorId === targetId) return errorResponse('唔可以整蠱自己', env);

    const own = await env.DB.prepare('SELECT quantity FROM inventory WHERE academy_id = ? AND item_id = ?')
      .bind(visitorId, prankId)
      .first<{ quantity: number }>();
    if (!own || own.quantity <= 0) {
      return errorResponse(`背包未有【${ITEMS[prankId]?.name || prankId}】，請先去商店購買！`, env);
    }

    const visitorState = await settlePlayerState(env.DB, visitorId, nowMs);
    if (!visitorState.cat) return errorResponse('請先領養貓咪', env);

    await env.DB.prepare('UPDATE inventory SET quantity = quantity - 1 WHERE academy_id = ? AND item_id = ?')
      .bind(visitorId, prankId)
      .run();
    await env.DB.prepare('DELETE FROM inventory WHERE academy_id = ? AND quantity <= 0').bind(visitorId).run();

    const msg =
      prankId === 'prank_cucumber'
        ? `${visitorState.player.nickname} 偷偷放咗條青瓜喺你隻貓背後！`
        : `${visitorState.player.nickname} 向你房間投擲咗超強貓薄荷！`;

    await env.DB.prepare(
      `INSERT INTO room_events (host_id, visitor_id, visitor_nickname, visitor_breed, visitor_cat_name, event_type, status, created_at, expires_at, message)
       VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?)`
    )
      .bind(
        targetId,
        visitorId,
        visitorState.player.nickname,
        visitorState.cat.breed,
        visitorState.cat.name,
        prankId,
        nowMs,
        nowMs + 24 * 3600 * 1000,
        msg
      )
      .run();

    await env.DB.prepare(
      `INSERT INTO guestbook (host_id, visitor_id, visitor_nickname, visitor_breed, action_type, message, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(targetId, visitorId, visitorState.player.nickname, visitorState.cat.breed, prankId, msg, nowMs)
      .run();

    return jsonResponse({ serverTime: nowMs, message: `😜 整蠱成功！已將【${ITEMS[prankId].name}】放入對方房間！` }, env);
  }

  // 9. Dismiss Prank Event
  const dismissMatch = path.match(/^\/api\/visit\/event\/(\d+)\/dismiss$/);
  if (request.method === 'POST' && dismissMatch) {
    const eventId = Number(dismissMatch[1]);
    await env.DB.prepare("UPDATE room_events SET status = 'acknowledged', resolved_at = ? WHERE id = ?")
      .bind(nowMs, eventId)
      .run();
    return jsonResponse({ serverTime: nowMs, ok: true }, env);
  }

  // 10. Gift Box Send & Open
  if (request.method === 'POST' && path === '/api/gift/send') {
    const body = await readJson<{
      senderId?: string;
      recipientId?: string;
      itemType?: 'inventory' | 'material';
      itemCode?: string;
      message?: string;
    }>();
    const senderId = (body.senderId || '').trim();
    const recipientId = (body.recipientId || '').trim();
    const itemType = body.itemType || 'inventory';
    const itemCode = (body.itemCode || '').trim();
    const message = (body.message || '送份小禮物畀你隻貓！').trim().slice(0, 60);

    if (!isValidAcademyId(senderId) || !isValidAcademyId(recipientId) || senderId === recipientId) {
      return errorResponse('請輸入有效嘅收禮人學園編號', env);
    }

    const sender = await env.DB.prepare('SELECT * FROM players WHERE academy_id = ?').bind(senderId).first<PlayerRow>();
    const recipient = await env.DB.prepare('SELECT * FROM players WHERE academy_id = ?').bind(recipientId).first<PlayerRow>();
    if (!sender || !recipient) return errorResponse('搵唔到玩家資料', env, 404);

    if (itemType === 'inventory') {
      const own = await env.DB.prepare('SELECT quantity FROM inventory WHERE academy_id = ? AND item_id = ?')
        .bind(senderId, itemCode)
        .first<{ quantity: number }>();
      if (!own || own.quantity <= 0) return errorResponse('背包無該物品', env);
      await env.DB.prepare('UPDATE inventory SET quantity = quantity - 1 WHERE academy_id = ? AND item_id = ?')
        .bind(senderId, itemCode)
        .run();
      await env.DB.prepare('DELETE FROM inventory WHERE academy_id = ? AND quantity <= 0').bind(senderId).run();
    } else {
      const own = await env.DB.prepare('SELECT quantity FROM inventory_materials WHERE academy_id = ? AND material_code = ?')
        .bind(senderId, itemCode)
        .first<{ quantity: number }>();
      if (!own || own.quantity <= 0) return errorResponse('無該素材／料理', env);
      await env.DB.prepare('UPDATE inventory_materials SET quantity = quantity - 1 WHERE academy_id = ? AND material_code = ?')
        .bind(senderId, itemCode)
        .run();
      await env.DB.prepare('DELETE FROM inventory_materials WHERE academy_id = ? AND quantity <= 0').bind(senderId).run();
    }

    await env.DB.prepare(
      `INSERT INTO gift_boxes (sender_id, sender_nickname, recipient_id, item_type, item_code, message, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'unopened', ?)`
    )
      .bind(senderId, sender.nickname, recipientId, itemType, itemCode, message, nowMs)
      .run();

    return jsonResponse({ serverTime: nowMs, message: `🎁 已將禮物盒寄去 ${recipient.nickname} 嘅房間！` }, env);
  }

  const openGiftMatch = path.match(/^\/api\/gift\/(\d+)\/open$/);
  if (request.method === 'POST' && openGiftMatch) {
    const giftId = Number(openGiftMatch[1]);
    const body = await readJson<{ recipientId?: string }>();
    const recipientId = (body.recipientId || '').trim();

    const gift = await env.DB.prepare("SELECT * FROM gift_boxes WHERE id = ? AND recipient_id = ? AND status = 'unopened'")
      .bind(giftId, recipientId)
      .first<GiftBoxRow>();
    if (!gift) return errorResponse('搵唔到禮物盒或已拆開', env, 404);

    await env.DB.prepare("UPDATE gift_boxes SET status = 'opened' WHERE id = ?").bind(giftId).run();

    if (gift.item_type === 'inventory') {
      await env.DB.prepare(
        `INSERT INTO inventory (academy_id, item_id, quantity) VALUES (?, ?, 1)
         ON CONFLICT(academy_id, item_id) DO UPDATE SET quantity = quantity + 1`
      )
        .bind(recipientId, gift.item_code)
        .run();
    } else {
      await env.DB.prepare(
        `INSERT INTO inventory_materials (academy_id, material_code, quantity) VALUES (?, ?, 1)
         ON CONFLICT(academy_id, material_code) DO UPDATE SET quantity = quantity + 1`
      )
        .bind(recipientId, gift.item_code)
        .run();
    }

    const label = ITEMS[gift.item_code]?.name || MATERIALS[gift.item_code]?.name || gift.item_code;
    return jsonResponse({ serverTime: nowMs, gift, itemLabel: label }, env);
  }

  // 11. HK Map Expedition Start & Claim
  if (request.method === 'POST' && path === '/api/expedition/start') {
    const body = await readJson<{ academyId?: string; mapId?: string; partnerId?: string }>();
    const academyId = (body.academyId || '').trim();
    const mapId = (body.mapId || '').trim();
    const partnerId = (body.partnerId || '').trim();
    const map = HK_MAPS[mapId];
    if (!isValidAcademyId(academyId) || !map) return errorResponse('無效探險地圖', env);

    const active = await env.DB.prepare("SELECT id FROM expeditions WHERE academy_id = ? AND status IN ('in_progress', 'completed')")
      .bind(academyId)
      .first();
    if (active) return errorResponse('已有探險進行中或待領取戰利品！', env);

    let partnerName: string | null = null;
    let durationSec = map.durationSec;
    if (isValidAcademyId(partnerId) && partnerId !== academyId) {
      const p = await env.DB.prepare('SELECT nickname FROM players WHERE academy_id = ?').bind(partnerId).first<{ nickname: string }>();
      if (p) {
        partnerName = p.nickname;
        durationSec = Math.round(durationSec * 0.7);
      }
    }

    await env.DB.prepare(
      `INSERT INTO expeditions (academy_id, map_id, partner_id, partner_name, status, started_at, ends_at)
       VALUES (?, ?, ?, ?, 'in_progress', ?, ?)`
    )
      .bind(academyId, mapId, partnerName ? partnerId : null, partnerName, nowMs, nowMs + durationSec * 1000)
      .run();

    const exp = await env.DB.prepare("SELECT * FROM expeditions WHERE academy_id = ? AND status = 'in_progress' ORDER BY id DESC LIMIT 1")
      .bind(academyId)
      .first<ExpeditionRow>();
    return jsonResponse({ serverTime: nowMs, expedition: exp }, env);
  }

  if (request.method === 'POST' && path === '/api/expedition/claim') {
    const body = await readJson<{ academyId?: string; expeditionId?: number }>();
    const academyId = (body.academyId || '').trim();
    const expId = Number(body.expeditionId);

    const exp = await env.DB.prepare("SELECT * FROM expeditions WHERE id = ? AND academy_id = ? AND status = 'completed'")
      .bind(expId, academyId)
      .first<ExpeditionRow>();
    if (!exp) return errorResponse('探險未完成或已領取', env);

    const loot = JSON.parse(exp.loot_json || '[]') as string[];
    for (const code of loot) {
      await env.DB.prepare(
        `INSERT INTO inventory_materials (academy_id, material_code, quantity) VALUES (?, ?, 1)
         ON CONFLICT(academy_id, material_code) DO UPDATE SET quantity = quantity + 1`
      )
        .bind(academyId, code)
        .run();
    }

    await env.DB.prepare("UPDATE expeditions SET status = 'claimed' WHERE id = ?").bind(expId).run();
    const mats = await env.DB.prepare('SELECT * FROM inventory_materials WHERE academy_id = ?').bind(academyId).all<MaterialRow>();
    return jsonResponse({ serverTime: nowMs, logText: exp.log_text, materials: mats.results }, env);
  }

  // 12. Alchemy Crafting
  if (request.method === 'POST' && path === '/api/alchemy/craft') {
    const body = await readJson<{ academyId?: string; materials?: string[] }>();
    const academyId = (body.academyId || '').trim();
    const input = body.materials || [];
    if (!isValidAcademyId(academyId) || input.length < 2 || input.length > 3) {
      return errorResponse('請放入 2 至 3 件素材進行煉金！', env);
    }

    // Count required quantities
    const counts: Record<string, number> = {};
    for (const c of input) counts[c] = (counts[c] || 0) + 1;

    for (const [code, needed] of Object.entries(counts)) {
      const own = await env.DB.prepare('SELECT quantity FROM inventory_materials WHERE academy_id = ? AND material_code = ?')
        .bind(academyId, code)
        .first<{ quantity: number }>();
      if (!own || own.quantity < needed) {
        return errorResponse(`素材【${MATERIALS[code]?.name || code}】數量不足！`, env);
      }
    }

    for (const [code, needed] of Object.entries(counts)) {
      await env.DB.prepare('UPDATE inventory_materials SET quantity = quantity - ? WHERE academy_id = ? AND material_code = ?')
        .bind(needed, academyId, code)
        .run();
    }
    await env.DB.prepare('DELETE FROM inventory_materials WHERE academy_id = ? AND quantity <= 0').bind(academyId).run();

    const sorted = [...input].sort().join('+');
    let resultCode = 'purple_dark_cuisine';
    if (sorted.includes('dried_scallop') && sorted.includes('fish_bone')) {
      resultCode = 'royal_seafood_feast';
    } else if (sorted.includes('egg_tart_crumb') && sorted.includes('milk_tea_pearl')) {
      resultCode = 'hk_afternoon_tea';
    } else if (sorted.includes('mystery_herb') && sorted.includes('fish_bone')) {
      resultCode = 'catnip_sashimi';
    }

    await env.DB.prepare(
      `INSERT INTO inventory_materials (academy_id, material_code, quantity) VALUES (?, ?, 1)
       ON CONFLICT(academy_id, material_code) DO UPDATE SET quantity = quantity + 1`
    )
      .bind(academyId, resultCode)
      .run();

    const mats = await env.DB.prepare('SELECT * FROM inventory_materials WHERE academy_id = ?').bind(academyId).all<MaterialRow>();
    return jsonResponse({ serverTime: nowMs, resultDish: MATERIALS[resultCode], materials: mats.results }, env);
  }

  // 13. Flea Market (黑市交易所)
  if (request.method === 'GET' && path === '/api/market') {
    const listings = await env.DB.prepare("SELECT * FROM flea_market WHERE status = 'listed' ORDER BY created_at DESC LIMIT 40")
      .all<FleaMarketRow>();
    return jsonResponse({ serverTime: nowMs, listings: listings.results }, env);
  }

  if (request.method === 'POST' && path === '/api/market/list') {
    const body = await readJson<{
      academyId?: string;
      itemType?: 'inventory' | 'material';
      itemCode?: string;
      price?: number;
    }>();
    const academyId = (body.academyId || '').trim();
    const itemType = body.itemType || 'inventory';
    const itemCode = (body.itemCode || '').trim();
    const price = Math.max(10, Math.min(5000, Math.round(Number(body.price || 50))));

    const player = await env.DB.prepare('SELECT nickname FROM players WHERE academy_id = ?').bind(academyId).first<{ nickname: string }>();
    if (!player) return errorResponse('玩家不存在', env, 404);

    if (itemType === 'inventory') {
      const own = await env.DB.prepare('SELECT quantity FROM inventory WHERE academy_id = ? AND item_id = ?')
        .bind(academyId, itemCode)
        .first<{ quantity: number }>();
      if (!own || own.quantity <= 0) return errorResponse('背包無該物品', env);
      await env.DB.prepare('UPDATE inventory SET quantity = quantity - 1 WHERE academy_id = ? AND item_id = ?')
        .bind(academyId, itemCode)
        .run();
      await env.DB.prepare('DELETE FROM inventory WHERE academy_id = ? AND quantity <= 0').bind(academyId).run();
    } else {
      const own = await env.DB.prepare('SELECT quantity FROM inventory_materials WHERE academy_id = ? AND material_code = ?')
        .bind(academyId, itemCode)
        .first<{ quantity: number }>();
      if (!own || own.quantity <= 0) return errorResponse('無該素材', env);
      await env.DB.prepare('UPDATE inventory_materials SET quantity = quantity - 1 WHERE academy_id = ? AND material_code = ?')
        .bind(academyId, itemCode)
        .run();
      await env.DB.prepare('DELETE FROM inventory_materials WHERE academy_id = ? AND quantity <= 0').bind(academyId).run();
    }

    await env.DB.prepare(
      `INSERT INTO flea_market (seller_room_id, seller_nickname, item_type, item_code, price, status, created_at)
       VALUES (?, ?, ?, ?, ?, 'listed', ?)`
    )
      .bind(academyId, player.nickname, itemType, itemCode, price, nowMs)
      .run();

    return jsonResponse({ serverTime: nowMs, message: '🏷️ 已成功上架至貓砂盆黑市！' }, env);
  }

  if (request.method === 'POST' && path === '/api/market/buy') {
    const body = await readJson<{ buyerId?: string; listingId?: number }>();
    const buyerId = (body.buyerId || '').trim();
    const listingId = Number(body.listingId);

    const listing = await env.DB.prepare("SELECT * FROM flea_market WHERE id = ? AND status = 'listed'")
      .bind(listingId)
      .first<FleaMarketRow>();
    if (!listing) return errorResponse('商品已經被買走或下架啦！', env, 404);
    if (listing.seller_room_id === buyerId) return errorResponse('唔可以買自己放售嘅貨品！', env);

    const buyer = await env.DB.prepare('SELECT coins FROM players WHERE academy_id = ?').bind(buyerId).first<{ coins: number }>();
    if (!buyer || buyer.coins < listing.price) return errorResponse('金幣不足！', env);

    // Atomic lock check
    const lockRes = await env.DB.prepare(
      "UPDATE flea_market SET status = 'sold', buyer_room_id = ? WHERE id = ? AND status = 'listed'"
    )
      .bind(buyerId, listingId)
      .run();
    if (!lockRes.meta.changes) return errorResponse('手慢一步，商品剛被搶購！', env);

    await env.DB.prepare('UPDATE players SET coins = coins - ? WHERE academy_id = ?').bind(listing.price, buyerId).run();
    await env.DB.prepare('UPDATE players SET coins = coins + ? WHERE academy_id = ?').bind(listing.price, listing.seller_room_id).run();

    if (listing.item_type === 'inventory') {
      await env.DB.prepare(
        `INSERT INTO inventory (academy_id, item_id, quantity) VALUES (?, ?, 1)
         ON CONFLICT(academy_id, item_id) DO UPDATE SET quantity = quantity + 1`
      )
        .bind(buyerId, listing.item_code)
        .run();
    } else {
      await env.DB.prepare(
        `INSERT INTO inventory_materials (academy_id, material_code, quantity) VALUES (?, ?, 1)
         ON CONFLICT(academy_id, material_code) DO UPDATE SET quantity = quantity + 1`
      )
        .bind(buyerId, listing.item_code)
        .run();
    }

    return jsonResponse({ serverTime: nowMs, message: '🛒 購買成功！貨品已放入你背包！' }, env);
  }

  // 14. Meow Gangs (5-player max)
  if (request.method === 'GET' && path === '/api/gang') {
    const academyId = (url.searchParams.get('academy_id') || '').trim();
    const membership = await env.DB.prepare('SELECT * FROM gang_members WHERE academy_id = ?')
      .bind(academyId)
      .first<GangMemberRow>();

    let myGang: GangRow | null = null;
    let members: GangMemberRow[] = [];
    if (membership) {
      myGang = await env.DB.prepare('SELECT * FROM gangs WHERE gang_code = ?').bind(membership.gang_code).first<GangRow>();
      const mRes = await env.DB.prepare(
        'SELECT * FROM gang_members WHERE gang_code = ? ORDER BY contributed_coins DESC, contributed_credits DESC'
      )
        .bind(membership.gang_code)
        .all<GangMemberRow>();
      members = mRes.results;
    }

    const topGangs = await env.DB.prepare('SELECT * FROM gangs ORDER BY total_credits DESC LIMIT 10').all<GangRow>();
    return jsonResponse({ serverTime: nowMs, myGang, members, topGangs: topGangs.results }, env);
  }

  if (request.method === 'POST' && path === '/api/gang/create') {
    const body = await readJson<{ academyId?: string; name?: string }>();
    const academyId = (body.academyId || '').trim();
    const name = (body.name || '').trim().slice(0, 14);
    if (!isValidAcademyId(academyId) || !name) return errorResponse('請輸入幫派名稱', env);

    const existing = await env.DB.prepare('SELECT gang_code FROM gang_members WHERE academy_id = ?').bind(academyId).first();
    if (existing) return errorResponse('你已經屬於一個幫派啦！', env);

    const player = await env.DB.prepare('SELECT * FROM players WHERE academy_id = ?').bind(academyId).first<PlayerRow>();
    if (!player) return errorResponse('玩家不存在', env);

    const gangCode = `G${(nowMs % 90000) + 10000}`;
    await env.DB.prepare(
      `INSERT INTO gangs (gang_code, name, leader_id, total_credits, base_coins, unlocked_bg, weekly_title, created_at)
       VALUES (?, ?, ?, ?, 0, 'alley_base', '街坊新興勢力', ?)`
    )
      .bind(gangCode, name, academyId, player.credits, nowMs)
      .run();

    await env.DB.prepare(
      `INSERT INTO gang_members (gang_code, academy_id, nickname, contributed_coins, contributed_credits, joined_at)
       VALUES (?, ?, ?, 0, ?, ?)`
    )
      .bind(gangCode, academyId, player.nickname, player.credits, nowMs)
      .run();

    return jsonResponse({ serverTime: nowMs, gangCode, message: `🏴 建立幫派【${name}】成功！代碼：${gangCode}` }, env);
  }

  if (request.method === 'POST' && path === '/api/gang/join') {
    const body = await readJson<{ academyId?: string; gangCode?: string }>();
    const academyId = (body.academyId || '').trim();
    const gangCode = (body.gangCode || '').trim().toUpperCase();
    if (!isValidAcademyId(academyId) || !gangCode) return errorResponse('請輸入有效幫派代碼', env);

    const existing = await env.DB.prepare('SELECT gang_code FROM gang_members WHERE academy_id = ?').bind(academyId).first();
    if (existing) return errorResponse('你已經加入咗幫派！', env);

    const gang = await env.DB.prepare('SELECT * FROM gangs WHERE gang_code = ?').bind(gangCode).first<GangRow>();
    if (!gang) return errorResponse('搵唔到該幫派代碼', env, 404);

    const countRow = await env.DB.prepare('SELECT COUNT(*) as cnt FROM gang_members WHERE gang_code = ?')
      .bind(gangCode)
      .first<{ cnt: number }>();
    if ((countRow?.cnt || 0) >= 5) return errorResponse('該幫派已滿 5 人！', env);

    const player = await env.DB.prepare('SELECT * FROM players WHERE academy_id = ?').bind(academyId).first<PlayerRow>();
    if (!player) return errorResponse('玩家不存在', env);

    await env.DB.prepare(
      `INSERT INTO gang_members (gang_code, academy_id, nickname, contributed_coins, contributed_credits, joined_at)
       VALUES (?, ?, ?, 0, ?, ?)`
    )
      .bind(gangCode, academyId, player.nickname, player.credits, nowMs)
      .run();
    await env.DB.prepare('UPDATE gangs SET total_credits = total_credits + ? WHERE gang_code = ?')
      .bind(player.credits, gangCode)
      .run();

    return jsonResponse({ serverTime: nowMs, message: `🤝 成功加入【${gang.name}】！` }, env);
  }

  if (request.method === 'POST' && path === '/api/gang/donate') {
    const body = await readJson<{ academyId?: string; amount?: number }>();
    const academyId = (body.academyId || '').trim();
    const amount = Math.max(10, Math.min(200, Math.round(Number(body.amount || 30))));

    const mem = await env.DB.prepare('SELECT * FROM gang_members WHERE academy_id = ?').bind(academyId).first<GangMemberRow>();
    if (!mem) return errorResponse('你未加入任何幫派', env);

    const player = await env.DB.prepare('SELECT coins FROM players WHERE academy_id = ?').bind(academyId).first<{ coins: number }>();
    if (!player || player.coins < amount) return errorResponse('金幣不足！', env);

    await env.DB.prepare('UPDATE players SET coins = coins - ? WHERE academy_id = ?').bind(amount, academyId).run();
    await env.DB.prepare('UPDATE gang_members SET contributed_coins = contributed_coins + ? WHERE academy_id = ?')
      .bind(amount, academyId)
      .run();

    const gang = await env.DB.prepare('SELECT * FROM gangs WHERE gang_code = ?').bind(mem.gang_code).first<GangRow>();
    const nextCoins = (gang?.base_coins || 0) + amount;
    const nextBg = nextCoins >= 300 ? 'penthouse_neon' : nextCoins >= 100 ? 'rooftop_garden' : 'alley_base';
    const nextTitle = nextCoins >= 300 ? '九龍塘貓王霸主' : nextCoins >= 100 ? '街坊金牌巡邏隊' : '街坊新興勢力';

    await env.DB.prepare('UPDATE gangs SET base_coins = ?, unlocked_bg = ?, weekly_title = ? WHERE gang_code = ?')
      .bind(nextCoins, nextBg, nextTitle, mem.gang_code)
      .run();

    return jsonResponse({ serverTime: nowMs, message: `🪙 已捐獻 ${amount} 金幣給幫派共同基地！` }, env);
  }

  // 15. MeowGram Social Feed
  if (request.method === 'GET' && path === '/api/meowgram') {
    const posts = await env.DB.prepare('SELECT * FROM meowgram_posts ORDER BY created_at DESC LIMIT 20')
      .all<MeowgramPostRow>();
    return jsonResponse({ serverTime: nowMs, posts: posts.results }, env);
  }

  if (request.method === 'POST' && path === '/api/meowgram/like') {
    const body = await readJson<{ postId?: number }>();
    await env.DB.prepare('UPDATE meowgram_posts SET likes_count = likes_count + 1 WHERE id = ?')
      .bind(Number(body.postId))
      .run();
    return jsonResponse({ serverTime: nowMs, ok: true }, env);
  }

  if (request.method === 'POST' && path === '/api/meowgram/comment') {
    const body = await readJson<{ postId?: number; nickname?: string; text?: string }>();
    const postId = Number(body.postId);
    const nickname = (body.nickname || '街坊貓').trim().slice(0, 16);
    const text = (body.text || '').trim().slice(0, 40);
    if (!text) return errorResponse('請輸入留言', env);

    const post = await env.DB.prepare('SELECT comments_json FROM meowgram_posts WHERE id = ?')
      .bind(postId)
      .first<{ comments_json: string }>();
    if (!post) return errorResponse('找不到貼文', env, 404);

    let comments: Array<{ nickname: string; text: string }> = [];
    try {
      comments = JSON.parse(post.comments_json || '[]');
    } catch {
      comments = [];
    }
    comments = [...comments, { nickname, text }].slice(-8);

    await env.DB.prepare('UPDATE meowgram_posts SET comments_json = ? WHERE id = ?')
      .bind(JSON.stringify(comments), postId)
      .run();
    return jsonResponse({ serverTime: nowMs, ok: true }, env);
  }

  // 16. Help Boost (-30% remaining time for homework or expedition)
  if (request.method === 'POST' && path === '/api/help/boost') {
    const body = await readJson<{ helpCode?: string; helperId?: string }>();
    const helpCode = (body.helpCode || '').trim();
    const helperId = (body.helperId || 'guest').trim();
    const match = helpCode.match(/^(hw|exp)_(\d+)$/);
    if (!match) return errorResponse('無效嘅求助加速代碼', env);

    const targetType = match[1];
    const targetId = Number(match[2]);

    const dup = await env.DB.prepare(
      'SELECT id FROM help_boosts WHERE target_type = ? AND target_id = ? AND helper_id = ?'
    )
      .bind(targetType, targetId, helperId)
      .first();
    if (dup) return errorResponse('你已經幫佢加過速啦！', env);

    let ownerId = '';
    if (targetType === 'hw') {
      const hw = await env.DB.prepare("SELECT * FROM daily_homeworks WHERE id = ? AND status = 'in_progress'")
        .bind(targetId)
        .first<{ academy_id: string; ends_at: number }>();
      if (!hw) return errorResponse('該功課已經完成或唔存在', env);
      ownerId = hw.academy_id;
      const remain = Math.max(0, hw.ends_at - nowMs);
      const nextEnds = nowMs + Math.round(remain * 0.7);
      await env.DB.prepare('UPDATE daily_homeworks SET ends_at = ? WHERE id = ?')
        .bind(nextEnds, targetId)
        .run();
    } else {
      const exp = await env.DB.prepare("SELECT * FROM expeditions WHERE id = ? AND status = 'in_progress'")
        .bind(targetId)
        .first<{ academy_id: string; ends_at: number }>();
      if (!exp) return errorResponse('該探險已經完成或唔存在', env);
      ownerId = exp.academy_id;
      const remain = Math.max(0, exp.ends_at - nowMs);
      const nextEnds = nowMs + Math.round(remain * 0.7);
      await env.DB.prepare('UPDATE expeditions SET ends_at = ? WHERE id = ?')
        .bind(nextEnds, targetId)
        .run();
    }

    await env.DB.prepare(
      'INSERT INTO help_boosts (target_type, target_id, helper_id, created_at) VALUES (?, ?, ?, ?)'
    )
      .bind(targetType, targetId, helperId, nowMs)
      .run();

    // Grant helper free churu reset + 30 coins if logged in
    if (isValidAcademyId(helperId) && helperId !== ownerId) {
      await env.DB.prepare('UPDATE players SET coins = coins + 30 WHERE academy_id = ?')
        .bind(helperId)
        .run();
      await env.DB.prepare('UPDATE cats SET churu_used_today = MAX(0, churu_used_today - 1) WHERE academy_id = ?')
        .bind(helperId)
        .run();
    }

    return jsonResponse({
      serverTime: nowMs,
      message: '⚡ 打氣加速成功！對方剩餘時間縮短 30%，你亦獲得免費肉泥額度＋30 金幣！',
    }, env);
  }

  // 17. Offline Welcome Back Newspaper
  if (request.method === 'GET' && path === '/api/newspaper') {
    const academyId = (url.searchParams.get('academy_id') || '').trim();
    if (!isValidAcademyId(academyId)) return errorResponse('學園編號無效', env);

    const events = await env.DB.prepare(
      'SELECT * FROM room_events WHERE host_id = ? ORDER BY created_at DESC LIMIT 5'
    )
      .bind(academyId)
      .all<{ id: number; visitor_id: string; visitor_nickname: string; event_type: string; message: string; created_at: number }>();

    const sold = await env.DB.prepare(
      "SELECT * FROM flea_market WHERE seller_room_id = ? AND status = 'sold' ORDER BY created_at DESC LIMIT 3"
    )
      .bind(academyId)
      .all<{ item_code: string; price: number }>();

    const headlines: Array<{ tag: string; text: string; targetId?: string }> = [];
    for (const ev of events.results) {
      headlines.push({
        tag: ev.event_type === 'steal_churu' ? '🚨 肉泥失竊' : ev.event_type.startsWith('prank') ? '😜 街坊整蠱' : '💖 好鄰居',
        text: ev.message,
        targetId: ev.visitor_id,
      });
    }
    for (const s of sold.results) {
      const label = ITEMS[s.item_code]?.name || MATERIALS[s.item_code]?.name || s.item_code;
      headlines.push({
        tag: '💰 黑市捷報',
        text: `你寄賣嘅【${label}】已成功售出，賺取 ${s.price} 金幣！`,
      });
    }
    if (headlines.length === 0) {
      headlines.push({ tag: '📰 今日平靜', text: '屋企附近風平浪靜，貓咪乖乖等緊你餵食！' });
    }

    return jsonResponse({ serverTime: nowMs, headlines }, env);
  }

  // 18. 7-Day Continuous Check-in
  if (request.method === 'POST' && path === '/api/checkin') {
    const body = await readJson<{ academyId?: string }>();
    const academyId = (body.academyId || '').trim();
    if (!isValidAcademyId(academyId)) return errorResponse('學園編號無效', env);

    const player = await env.DB.prepare('SELECT * FROM players WHERE academy_id = ?')
      .bind(academyId)
      .first<PlayerRow>();
    if (!player) return errorResponse('玩家不存在', env, 404);

    const hkToday = getHkDateString(nowMs);
    const hkYesterday = getHkDateString(nowMs - 86_400_000);
    if (player.last_checkin_date === hkToday) {
      return errorResponse('今日已經簽咗到啦，聽日再嚟！', env);
    }

    let nextStreak = player.last_checkin_date === hkYesterday ? (player.login_streak || 0) + 1 : 1;
    if (nextStreak > 7) nextStreak = 1;

    const coinRewards = [30, 50, 70, 90, 120, 150, 250];
    const coins = coinRewards[nextStreak - 1] || 50;

    await env.DB.prepare(
      'UPDATE players SET coins = coins + ?, login_streak = ?, last_checkin_date = ? WHERE academy_id = ?'
    )
      .bind(coins, nextStreak, hkToday, academyId)
      .run();

    let bonusItem = '';
    if (nextStreak === 7) {
      const rewardCode = nowMs % 2 === 0 ? 'fish_headband' : 'mystery_cookie_giant';
      bonusItem = ITEMS[rewardCode].name;
      await env.DB.prepare(
        `INSERT INTO inventory (academy_id, item_id, quantity) VALUES (?, ?, 1)
         ON CONFLICT(academy_id, item_id) DO UPDATE SET quantity = quantity + 1`
      )
        .bind(academyId, rewardCode)
        .run();
    } else if (nextStreak % 2 === 0) {
      await env.DB.prepare('UPDATE cats SET churu_used_today = MAX(0, churu_used_today - 1) WHERE academy_id = ?')
        .bind(academyId)
        .run();
      bonusItem = '免費肉泥額度 +1';
    }

    const updated = await settlePlayerState(env.DB, academyId, nowMs);
    return jsonResponse({
      serverTime: nowMs,
      streak: nextStreak,
      message: `📅 第 ${nextStreak} 日簽到成功！獲得 ${coins} 金幣${bonusItem ? ` ＋ 【${bonusItem}】` : ''}！`,
      ...updated,
    }, env);
  }

  // 19. Daily 08:00+ Glowing Mystery Parcel at Doorstep
  if (request.method === 'POST' && path === '/api/parcel/open') {
    const body = await readJson<{ academyId?: string }>();
    const academyId = (body.academyId || '').trim();
    if (!isValidAcademyId(academyId)) return errorResponse('學園編號無效', env);

    const hkMs = nowMs + 8 * 3600 * 1000;
    const hkHour = new Date(hkMs).getUTCHours();
    if (hkHour < 8) {
      return errorResponse('街坊神秘紙皮箱每日朝早 8 點先送到門口！', env);
    }

    const player = await env.DB.prepare('SELECT * FROM players WHERE academy_id = ?')
      .bind(academyId)
      .first<PlayerRow>();
    if (!player) return errorResponse('玩家不存在', env, 404);

    const hkToday = getHkDateString(nowMs);
    if (player.last_parcel_date === hkToday) {
      return errorResponse('今日門口個神秘紙皮箱已經拆過啦！', env);
    }

    await env.DB.prepare('UPDATE players SET last_parcel_date = ? WHERE academy_id = ?')
      .bind(hkToday, academyId)
      .run();

    const roll = nowMs % 3;
    let rewardMsg = '';
    if (roll === 0) {
      const matKeys = ['dried_scallop', 'milk_tea_pearl', 'mystery_herb'];
      const code = matKeys[nowMs % matKeys.length];
      await env.DB.prepare(
        `INSERT INTO inventory_materials (academy_id, material_code, quantity) VALUES (?, ?, 1)
         ON CONFLICT(academy_id, material_code) DO UPDATE SET quantity = quantity + 1`
      )
        .bind(academyId, code)
        .run();
      rewardMsg = `📦 拆開街坊神秘紙皮箱：入面有稀有素材【${MATERIALS[code].name}】！`;
    } else if (roll === 1) {
      const prankCode = nowMs % 2 === 0 ? 'prank_cucumber' : 'prank_catnip';
      await env.DB.prepare(
        `INSERT INTO inventory (academy_id, item_id, quantity) VALUES (?, ?, 1)
         ON CONFLICT(academy_id, item_id) DO UPDATE SET quantity = quantity + 1`
      )
        .bind(academyId, prankCode)
        .run();
      rewardMsg = `📦 拆開神秘紙皮箱：執到免費整蠱道具【${ITEMS[prankCode].name}】！`;
    } else {
      await env.DB.prepare('UPDATE players SET coins = coins + 45 WHERE academy_id = ?')
        .bind(academyId)
        .run();
      rewardMsg = '📦 紙皮箱入面有張搞笑紙條：「隔離屋隻貓覺得你今日好型」＋ 45 金幣！';
    }

    const updated = await settlePlayerState(env.DB, academyId, nowMs);
    return jsonResponse({ serverTime: nowMs, message: rewardMsg, ...updated }, env);
  }

  return null;
}
