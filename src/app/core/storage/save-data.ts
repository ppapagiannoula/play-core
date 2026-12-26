export const SAVE_KEY = 'playcore.save';
export const LEGACY_SCORES_KEY = 'playcore-best-scores';
export const SAVE_VERSION = 2;
const RECENT_LIMIT = 8;

export interface Suspend { score: number; savedAt: number; state: unknown }
export interface GameRecord { best: number; plays: number; lastPlayedAt: number; seconds: number; suspend?: Suspend }
export interface SaveData {
  version: typeof SAVE_VERSION;
  records: Record<string, GameRecord>;
  favourites: string[];
  recent: string[];
}

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const emptySave = (): SaveData => ({ version: SAVE_VERSION, records: {}, favourites: [], recent: [] });

const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const count = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);
const isId = (v: unknown): v is string => typeof v === 'string' && /^[a-z0-9-]{1,90}$/.test(v) && v !== 'constructor' && v !== 'prototype';
const ids = (v: unknown, max: number): string[] => (Array.isArray(v) ? [...new Set(v.filter(isId))].slice(0, max) : []);

export function parseSave(raw: unknown): SaveData | null {
  if (!isRecord(raw) || raw['version'] !== SAVE_VERSION || !isRecord(raw['records'])) return null;
  const records: Record<string, GameRecord> = {};
  for (const [id, value] of Object.entries(raw['records'])) {
    if (!isId(id) || !isRecord(value)) continue;
    const record: GameRecord = { best: count(value['best']), plays: count(value['plays']), lastPlayedAt: count(value['lastPlayedAt']), seconds: count(value['seconds']) };
    const suspend = value['suspend'];
    if (isRecord(suspend) && isRecord(suspend['state'])) record.suspend = { score: count(suspend['score']), savedAt: count(suspend['savedAt']), state: suspend['state'] };
    records[id] = record;
  }
  return { version: SAVE_VERSION, records, favourites: ids(raw['favourites'], 500), recent: ids(raw['recent'], RECENT_LIMIT) };
}

function migrateLegacy(raw: string | null): SaveData {
  const save = emptySave();
  if (!raw) return save;
  try {
    const scores: unknown = JSON.parse(raw);
    if (isRecord(scores)) for (const [id, best] of Object.entries(scores)) if (isId(id) && count(best)) save.records[id] = { best: count(best), plays: 0, lastPlayedAt: 0, seconds: 0 };
  } catch { /* unreadable legacy data is ignored and left in place */ }
  return save;
}

export interface LoadResult { data: SaveData; warning: string; writable: boolean }

export function loadSave(store: KeyValueStore | null): LoadResult {
  if (!store) return { data: emptySave(), warning: 'Browser storage is unavailable. Progress lasts until this tab closes.', writable: false };
  try {
    const raw = store.getItem(SAVE_KEY);
    if (raw === null) return { data: migrateLegacy(store.getItem(LEGACY_SCORES_KEY)), warning: '', writable: true };
    let json: unknown;
    try { json = JSON.parse(raw); } catch { json = undefined; }
    if (isRecord(json) && typeof json['version'] === 'number' && json['version'] > SAVE_VERSION) {
      return { data: emptySave(), warning: 'This card was written by a newer system version. It will not be overwritten.', writable: false };
    }
    const data = parseSave(json);
    if (data) return { data, warning: '', writable: true };
    store.setItem(`${SAVE_KEY}.corrupt`, raw);
    return { data: emptySave(), warning: 'The memory card was unreadable. A copy was kept and a new card started.', writable: true };
  } catch {
    return { data: emptySave(), warning: 'Browser storage is blocked. Progress lasts until this tab closes.', writable: false };
  }
}

const record = (data: SaveData, id: string): GameRecord => data.records[id] ?? { best: 0, plays: 0, lastPlayedAt: 0, seconds: 0 };
const withRecord = (data: SaveData, id: string, next: GameRecord): SaveData => ({ ...data, records: { ...data.records, [id]: next } });

export const recordPlay = (data: SaveData, id: string, now: number): SaveData => ({
  ...withRecord(data, id, { ...record(data, id), plays: record(data, id).plays + 1, lastPlayedAt: now }),
  recent: [id, ...data.recent.filter((other) => other !== id)].slice(0, RECENT_LIMIT),
});
export const recordTime = (data: SaveData, id: string, seconds: number): SaveData =>
  count(seconds) ? withRecord(data, id, { ...record(data, id), seconds: record(data, id).seconds + count(seconds) }) : data;
export const recordScore = (data: SaveData, id: string, score: number): SaveData =>
  count(score) > record(data, id).best ? withRecord(data, id, { ...record(data, id), best: count(score) }) : data;
export const setSuspend = (data: SaveData, id: string, suspend: Suspend | undefined): SaveData => {
  const { suspend: _old, ...rest } = record(data, id);
  return withRecord(data, id, suspend ? { ...rest, suspend } : rest);
};
export const toggleFavourite = (data: SaveData, id: string): SaveData => ({
  ...data,
  favourites: data.favourites.includes(id) ? data.favourites.filter((other) => other !== id) : [...data.favourites, id],
});
export function deleteRecord(data: SaveData, id: string): SaveData {
  const { [id]: _gone, ...records } = data.records;
  return { ...data, records, recent: data.recent.filter((other) => other !== id) };
}
