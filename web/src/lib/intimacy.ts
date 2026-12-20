'use client';

export type IntimacyActionId = 'intimacy_knead' | 'intimacy_belly' | 'intimacy_spin';

export interface IntimacyInfo {
  level: number;
  title: string;
  xp: number;
  currentLevelMinXp: number;
  nextLevelXp: number;
  progressPct: number;
  unlockedActions: IntimacyActionId[];
}

const STORAGE_PREFIX = 'sneakypaws_intimacy_v1_';

const LEVEL_THRESHOLDS: Array<{ level: number; xp: number; title: string }> = [
  { level: 1, xp: 0, title: '初次見面' },
  { level: 2, xp: 50, title: '信任夥伴' },
  { level: 3, xp: 130, title: '貼心主子' },
  { level: 4, xp: 250, title: '靈魂伴侶' },
  { level: 5, xp: 430, title: '命定貓皇' },
];

export const INTIMACY_ACTION_META: Record<
  IntimacyActionId,
  { label: string; icon: string; minLevel: number; desc: string }
> = {
  intimacy_knead: {
    label: '踩奶撒嬌',
    icon: '🐾',
    minLevel: 2,
    desc: 'Lv.2 解鎖：雙爪交替踩奶',
  },
  intimacy_belly: {
    label: '翻肚求摸',
    icon: '💖',
    minLevel: 3,
    desc: 'Lv.3 解鎖：露肚肚撒嬌打滾',
  },
  intimacy_spin: {
    label: '轉圈撒嬌',
    icon: '✨',
    minLevel: 4,
    desc: 'Lv.4 解鎖：開心原地轉圈圈',
  },
};

function readLocalBonusXp(academyId: string): number {
  if (typeof window === 'undefined' || !academyId) return 0;
  const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${academyId}`);
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 0;
}

export function computeIntimacyInfo(totalXp: number): IntimacyInfo {
  const xp = Math.max(0, Math.floor(totalXp));

  let level = 1;
  let title = LEVEL_THRESHOLDS[0].title;
  let currentLevelMinXp = 0;
  let nextLevelXp = LEVEL_THRESHOLDS[1].xp;

  if (xp >= LEVEL_THRESHOLDS[LEVEL_THRESHOLDS.length - 1].xp) {
    const baseXp = LEVEL_THRESHOLDS[LEVEL_THRESHOLDS.length - 1].xp;
    const extraLevels = Math.floor((xp - baseXp) / 180);
    level = 5 + extraLevels;
    title = '命定貓皇';
    currentLevelMinXp = baseXp + extraLevels * 180;
    nextLevelXp = currentLevelMinXp + 180;
  } else {
    for (let i = LEVEL_THRESHOLDS.length - 1; i >= 0; i--) {
      if (xp >= LEVEL_THRESHOLDS[i].xp) {
        level = LEVEL_THRESHOLDS[i].level;
        title = LEVEL_THRESHOLDS[i].title;
        currentLevelMinXp = LEVEL_THRESHOLDS[i].xp;
        nextLevelXp = LEVEL_THRESHOLDS[i + 1]?.xp ?? currentLevelMinXp + 180;
        break;
      }
    }
  }

  const span = Math.max(1, nextLevelXp - currentLevelMinXp);
  const progressPct = Math.min(100, Math.max(0, Math.round(((xp - currentLevelMinXp) / span) * 100)));

  const unlockedActions: IntimacyActionId[] = [];
  if (level >= 2) unlockedActions.push('intimacy_knead');
  if (level >= 3) unlockedActions.push('intimacy_belly');
  if (level >= 4) unlockedActions.push('intimacy_spin');

  return {
    level,
    title,
    xp,
    currentLevelMinXp,
    nextLevelXp,
    progressPct,
    unlockedActions,
  };
}

export function getIntimacyInfo(academyId: string, credits: number): IntimacyInfo {
  const localXp = readLocalBonusXp(academyId);
  const baseXp = Math.max(0, Math.floor((credits || 0) * 2));
  return computeIntimacyInfo(baseXp + localXp);
}

export function addIntimacyXp(
  academyId: string,
  delta: number,
  credits: number
): { prev: IntimacyInfo; next: IntimacyInfo; leveledUp: boolean } {
  const prev = getIntimacyInfo(academyId, credits);
  const localXp = readLocalBonusXp(academyId);
  const updatedLocal = Math.max(0, localXp + Math.max(0, Math.floor(delta)));
  if (typeof window !== 'undefined' && academyId) {
    window.localStorage.setItem(`${STORAGE_PREFIX}${academyId}`, String(updatedLocal));
  }
  const next = getIntimacyInfo(academyId, credits);
  return {
    prev,
    next,
    leveledUp: next.level > prev.level,
  };
}
