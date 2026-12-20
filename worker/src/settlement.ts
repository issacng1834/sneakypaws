import { HK_MAPS, HOMEWORK_POOL, ITEMS, MATERIALS, computeMbti, generateHomeworkDiary, generateMeowgramPost } from './gameData';
import type { AdultForm, CatRow, CatStage, DailyHomeworkRow, ExpeditionRow, PlayerRow, RoomEventRow } from './types';

export function getHkDateString(nowMs: number): string {
  const hkMs = nowMs + 8 * 3600 * 1000;
  return new Date(hkMs).toISOString().slice(0, 10);
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function computeStage(bornAt: number, nowMs: number): CatStage {
  const ageHours = Math.max(0, (nowMs - bornAt) / 3_600_000);
  if (ageHours < 1) return 'egg';
  if (ageHours < 12) return 'kitten';
  if (ageHours < 36) return 'teen';
  return 'adult';
}

export function computeAdultForm(cat: CatRow, player: PlayerRow): AdultForm {
  if (cat.weight >= 6.5) return 'pancake';
  if (player.credits >= 120 && cat.hygiene >= 70) return 'king';
  return 'elegant';
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function pickDailyTemplates(academyId: string, hkDate: string) {
  const seed = hashSeed(`${academyId}:${hkDate}`);
  const pool = [...HOMEWORK_POOL];
  const picked = [];
  let s = seed;
  for (let i = 0; i < 3 && pool.length > 0; i++) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const idx = s % pool.length;
    picked.push(pool.splice(idx, 1)[0]);
  }
  return picked;
}

export async function ensureDailyHomeworks(
  db: D1Database,
  academyId: string,
  hkDate: string
): Promise<DailyHomeworkRow[]> {
  const existing = await db
    .prepare('SELECT * FROM daily_homeworks WHERE academy_id = ? AND hk_date = ? ORDER BY slot ASC')
    .bind(academyId, hkDate)
    .all<DailyHomeworkRow>();

  if (existing.results.length >= 3) {
    return existing.results;
  }

  const templates = pickDailyTemplates(academyId, hkDate);
  for (let slot = 0; slot < templates.length; slot++) {
    const t = templates[slot];
    await db
      .prepare(
        `INSERT OR IGNORE INTO daily_homeworks
         (academy_id, hk_date, slot, template_id, title, category, duration_sec, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'available')`
      )
      .bind(academyId, hkDate, slot, t.id, t.title, t.category, t.durationSec)
      .run();
  }

  const refreshed = await db
    .prepare('SELECT * FROM daily_homeworks WHERE academy_id = ? AND hk_date = ? ORDER BY slot ASC')
    .bind(academyId, hkDate)
    .all<DailyHomeworkRow>();
  return refreshed.results;
}

export async function settlePlayerState(
  db: D1Database,
  academyId: string,
  nowMs: number = Date.now()
): Promise<{
  player: PlayerRow;
  cat: CatRow | null;
  homeworks: DailyHomeworkRow[];
}> {
  const player = await db
    .prepare('SELECT * FROM players WHERE academy_id = ?')
    .bind(academyId)
    .first<PlayerRow>();

  if (!player) {
    throw new Error('PLAYER_NOT_FOUND');
  }

  // 1. Settle expired pending steal_churu events targeting this host
  const expiredSteals = await db
    .prepare(
      `SELECT * FROM room_events
       WHERE host_id = ? AND event_type = 'steal_churu' AND status = 'pending' AND expires_at <= ?`
    )
    .bind(academyId, nowMs)
    .all<RoomEventRow>();

  for (const ev of expiredSteals.results) {
    await db
      .prepare(
        `UPDATE room_events
         SET status = 'succeeded', resolved_at = ?, message = ?
         WHERE id = ? AND status = 'pending'`
      )
      .bind(nowMs, `${ev.visitor_nickname} 嘅 ${ev.visitor_cat_name} 趁你唔覺偷食咗雪櫃肉泥！`, ev.id)
      .run();

    await db
      .prepare('UPDATE players SET coins = MAX(0, coins - 10) WHERE academy_id = ?')
      .bind(academyId)
      .run();

    await db
      .prepare('UPDATE cats SET mood = MAX(0, mood - 6) WHERE academy_id = ?')
      .bind(academyId)
      .run();

    await db
      .prepare(
        `INSERT INTO guestbook (host_id, visitor_id, visitor_nickname, visitor_breed, action_type, message, created_at)
         VALUES (?, ?, ?, ?, 'steal_success', ?, ?)`
      )
      .bind(
        academyId,
        ev.visitor_id,
        ev.visitor_nickname,
        ev.visitor_breed,
        `偷偷打開雪櫃食咗一條肉泥（順手拎走 10 金幣零食費），多謝款待喵～`,
        nowMs
      )
      .run();
  }

  const freshPlayer =
    (await db.prepare('SELECT * FROM players WHERE academy_id = ?').bind(academyId).first<PlayerRow>()) ||
    player;

  let cat = await db.prepare('SELECT * FROM cats WHERE academy_id = ?').bind(academyId).first<CatRow>();
  const hkDate = getHkDateString(nowMs);

  if (cat) {
    const elapsedMs = Math.max(0, nowMs - cat.last_settled_at);
    const elapsedHours = elapsedMs / 3_600_000;

    let hunger = cat.hunger;
    let mood = cat.mood;
    let hygiene = cat.hygiene;
    let poopCount = cat.poop_count;
    let lastPoopAt = cat.last_poop_at;
    let isSick = cat.is_sick;

    // Eggs don't decay hunger or poop until hatched
    const newStage = computeStage(cat.born_at, nowMs);
    if (newStage !== 'egg' && elapsedHours > 0.001) {
      hunger = clamp(hunger - elapsedHours * 6.0, 0, 100);
      const bellMitigation = cat.equipped_item === 'bell' ? 0.8 : 1.0;
      mood = clamp(mood - elapsedHours * 4.0 * bellMitigation, 0, 100);

      const poopPenalty = poopCount * 1.5;
      hygiene = clamp(hygiene - elapsedHours * (3.0 + poopPenalty), 0, 100);

      // Generate poops roughly every 3 hours (10_800_000 ms)
      const poopIntervalMs = 3 * 3600 * 1000;
      const sinceLastPoop = Math.max(0, nowMs - lastPoopAt);
      if (sinceLastPoop >= poopIntervalMs && poopCount < 5) {
        const addedPoops = Math.min(5 - poopCount, Math.floor(sinceLastPoop / poopIntervalMs));
        poopCount += addedPoops;
        lastPoopAt += addedPoops * poopIntervalMs;
      }

      // Sickness check (HK stray has strong resistance)
      const strayResist = cat.breed === 'hk_stray';
      if ((hygiene < 18 || hunger < 10) && !strayResist) {
        isSick = 1;
      } else if (hygiene < 8 && hunger < 5 && strayResist) {
        isSick = 1;
      }
    }

    let churuUsed = cat.churu_used_today;
    let churuDate = cat.churu_date;
    if (churuDate !== hkDate) {
      churuUsed = 0;
      churuDate = hkDate;
    }

    let adultForm = cat.adult_form;
    if (newStage === 'adult') {
      adultForm = computeAdultForm(
        { ...cat, hygiene, weight: cat.weight },
        freshPlayer
      );
    }

    let activeEffect = cat.active_effect;
    let effectExpiresAt = cat.effect_expires_at || 0;
    if (activeEffect && effectExpiresAt <= nowMs) {
      activeEffect = null;
      effectExpiresAt = 0;
    }

    const mbti = computeMbti({ ...cat, mood, hygiene }, freshPlayer);

    await db
      .prepare(
        `UPDATE cats
         SET stage = ?, adult_form = ?, hunger = ?, mood = ?, hygiene = ?,
             poop_count = ?, is_sick = ?, churu_used_today = ?, churu_date = ?,
             last_poop_at = ?, last_settled_at = ?, active_effect = ?, effect_expires_at = ?, mbti = ?
         WHERE academy_id = ?`
      )
      .bind(
        newStage,
        adultForm,
        Math.round(hunger * 10) / 10,
        Math.round(mood * 10) / 10,
        Math.round(hygiene * 10) / 10,
        poopCount,
        isSick,
        churuUsed,
        churuDate,
        lastPoopAt,
        nowMs,
        activeEffect,
        effectExpiresAt,
        mbti,
        academyId
      )
      .run();

    cat = await db.prepare('SELECT * FROM cats WHERE academy_id = ?').bind(academyId).first<CatRow>();
  }

  // 2. Ensure today's 3 daily homeworks & auto-complete finished ones
  let homeworks = await ensureDailyHomeworks(db, academyId, hkDate);
  if (cat) {
    const activePlaydate = await db
      .prepare('SELECT id FROM playdates WHERE (host_id = ? OR guest_id = ?) AND expires_at > ? LIMIT 1')
      .bind(academyId, academyId, nowMs)
      .first();

    for (const hw of homeworks) {
      if (hw.status === 'in_progress' && hw.ends_at !== null && nowMs >= hw.ends_at) {
        const template = HOMEWORK_POOL.find((t) => t.id === hw.template_id);
        let coins = template?.baseCoins ?? 30;
        let credits = template?.baseCredits ?? 15;

        // Breed bonuses
        if (cat.breed === 'british_shorthair' && hw.category === 'observe') {
          coins = Math.round(coins * 1.35);
          credits = Math.round(credits * 1.35);
        }

        // Equipment bonuses
        if (hw.equipped_item === 'sunglasses') coins = Math.round(coins * 1.1);
        if (hw.equipped_item === 'magnifier' && hw.category === 'observe') credits = Math.round(credits * 1.2);
        if (hw.equipped_item === 'bowtie') credits = Math.round(credits * 1.25);
        if (hw.equipped_item === 'fish_charm') coins = Math.round(coins * 1.3);

        // Co-op playdate +30% coin bonus
        if (activePlaydate) {
          coins = Math.round(coins * 1.3);
        }

        // Rare item drop chance
        const rareChance =
          (cat.breed === 'sphynx' ? 0.45 : 0.2) +
          (hw.equipped_item === 'detective_hat' ? 0.2 : 0);
        const roll = ((hashSeed(`${academyId}:${hw.id}:${hw.ends_at}`) % 100) / 100);
        let rewardItem: string | null = null;
        if (roll < rareChance) {
          const itemKeys = Object.keys(ITEMS).filter((k) => ITEMS[k].category === 'accessory');
          const pickIdx = hashSeed(`${hw.id}:${cat.breed}`) % itemKeys.length;
          rewardItem = itemKeys[pickIdx];
        }

        const diary = generateHomeworkDiary(
          cat.name,
          cat.breed,
          hw.title,
          hw.equipped_item,
          rewardItem
        );

        await db
          .prepare(
            `UPDATE daily_homeworks
             SET status = 'completed', diary_text = ?, reward_coins = ?, reward_credits = ?, reward_item = ?
             WHERE id = ? AND status = 'in_progress'`
          )
          .bind(diary, coins, credits, rewardItem, hw.id)
          .run();
      }
    }
    homeworks = await ensureDailyHomeworks(db, academyId, hkDate);

    // 3. Auto-complete finished expeditions
    const finishedExps = await db
      .prepare("SELECT * FROM expeditions WHERE academy_id = ? AND status = 'in_progress' AND ends_at <= ?")
      .bind(academyId, nowMs)
      .all<ExpeditionRow>();

    for (const exp of finishedExps.results) {
      const map = HK_MAPS[exp.map_id] || HK_MAPS.estate_alley;
      const pool = map.pool;
      const idx1 = hashSeed(`${exp.id}:${exp.started_at}:1`) % pool.length;
      const idx2 = hashSeed(`${exp.id}:${exp.ends_at}:2`) % pool.length;
      const loot = [pool[idx1], pool[idx2]];
      const names = loot.map((c) => MATERIALS[c]?.name || c).join('、');
      const partnerText = exp.partner_name ? `同好友 ${exp.partner_name} 一齊` : '獨自';
      const logText = `${cat.name} ${partnerText}去「${map.name}」探險返嚟，執到【${names}】！`;

      await db
        .prepare("UPDATE expeditions SET status = 'completed', loot_json = ?, log_text = ? WHERE id = ?")
        .bind(JSON.stringify(loot), logText, exp.id)
        .run();
    }

    // 4. Ensure daily MeowGram auto-post
    await db
      .prepare(
        `INSERT OR IGNORE INTO meowgram_posts (academy_id, nickname, cat_name, breed, mbti, hk_date, content, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        academyId,
        freshPlayer.nickname,
        cat.name,
        cat.breed,
        cat.mbti || 'INTJ',
        hkDate,
        generateMeowgramPost(cat, cat.mbti || 'INTJ'),
        nowMs
      )
      .run();
  }

  return { player: freshPlayer, cat, homeworks };
}
