export interface SavedAccount {
  nickname: string;
  academyId: string;
  updatedAt: number;
}

const SAVED_ACCOUNTS_KEY = 'sneakypaws_saved_accounts_v1';
const COOKIE_KEY = 'sneakypaws_last_account';

export function saveAccountToDevice(nickname: string, academyId: string): void {
  if (typeof window === 'undefined') return;

  const entry: SavedAccount = {
    nickname: nickname.trim(),
    academyId: academyId.trim(),
    updatedAt: Date.now(),
  };

  try {
    const existing = getSavedAccounts().filter((a) => a.academyId !== entry.academyId);
    const updated = [entry, ...existing].slice(0, 5);
    window.localStorage.setItem(SAVED_ACCOUNTS_KEY, JSON.stringify(updated));
  } catch {
    // ignore storage quota errors
  }

  try {
    const encoded = encodeURIComponent(JSON.stringify(entry));
    document.cookie = `${COOKIE_KEY}=${encoded}; max-age=31536000; path=/; SameSite=Lax`;
  } catch {
    // ignore cookie errors
  }
}

export function getSavedAccounts(): SavedAccount[] {
  if (typeof window === 'undefined') return [];

  let list: SavedAccount[] = [];
  try {
    const raw = window.localStorage.getItem(SAVED_ACCOUNTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SavedAccount[];
      if (Array.isArray(parsed)) {
        list = parsed.filter((a) => a && a.academyId && a.nickname);
      }
    }
  } catch {
    // ignore parse error
  }

  if (list.length === 0) {
    try {
      const match = document.cookie
        .split('; ')
        .find((row) => row.startsWith(`${COOKIE_KEY}=`));
      if (match) {
        const val = decodeURIComponent(match.split('=').slice(1).join('='));
        const parsed = JSON.parse(val) as SavedAccount;
        if (parsed?.academyId && parsed?.nickname) {
          list = [parsed];
        }
      }
    } catch {
      // ignore cookie parse error
    }
  }

  return list;
}

export function downloadAccountPass(nickname: string, academyId: string): void {
  if (typeof window === 'undefined') return;
  const content = [
    '🐾 SneakyPaws 鬼祟肉球 — 學園編號備份卡',
    '====================================',
    `鏟屎官暱稱：${nickname}`,
    `6 位數學園編號：${academyId}`,
    `遊玩網址：https://sneakypaws.vercel.app`,
    '------------------------------------',
    '提示：就算換咗手機或清除瀏覽器紀錄，只要輸入以上 6 位數編號即可載入原本隻貓！',
  ].join('\n');

  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `SneakyPaws-學園編號-${academyId}.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
