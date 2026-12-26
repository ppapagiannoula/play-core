/** Validation for the public game APIs. Listings only: none of them provides playable files. */
export type SourceId = 'freetogame' | 'gamerpower' | 'cheapshark';

export interface Find {
  id: string;
  title: string;
  detail: string;
  tag: string;
  image: string;
  url: string;
}

export interface Question { text: string; answers: string[]; correct: string; difficulty: string }

export const SOURCES: Record<SourceId, { name: string; label: string; endpoint: string; home: string }> = {
  freetogame: { name: 'FreeToGame', label: 'Free to play', endpoint: 'https://www.freetogame.com/api/games?platform=browser', home: 'https://www.freetogame.com/' },
  gamerpower: { name: 'GamerPower', label: 'Giveaways', endpoint: 'https://www.gamerpower.com/api/giveaways?type=game', home: 'https://www.gamerpower.com/' },
  cheapshark: { name: 'CheapShark', label: 'PC deals', endpoint: 'https://www.cheapshark.com/api/1.0/deals?pageSize=40', home: 'https://www.cheapshark.com/' },
};

export const TRIVIA_ENDPOINT = 'https://opentdb.com/api.php?amount=10&category=15&type=multiple&encode=url3986';

const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const text = (v: unknown, max = 200): string => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');

/** Accepts only https URLs on the given host, without credentials or a custom port. */
export function onHost(value: unknown, host: string): string {
  if (typeof value !== 'string') return '';
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.hostname === host && !url.username && !url.password && !url.port ? url.href : '';
  } catch {
    return '';
  }
}

function rows(payload: unknown, map: (row: Record<string, unknown>) => Find | null): Find[] {
  if (!Array.isArray(payload)) throw new Error('Unexpected response format');
  return payload.filter(isRecord).map(map).filter((f): f is Find => !!f && !!f.title && !!f.url);
}

export const PARSERS: Record<SourceId, (payload: unknown) => Find[]> = {
  freetogame: (payload) => rows(payload, (r) => ({
    id: String(r['id']), title: text(r['title'], 100), tag: text(r['genre'], 30), detail: text(r['short_description']),
    image: onHost(r['thumbnail'], 'www.freetogame.com'),
    url: onHost(r['game_url'], 'www.freetogame.com'),
  })),
  // GamerPower answers with an object, not a list, when nothing is active.
  gamerpower: (payload) => (isRecord(payload) && payload['status'] === 0 ? [] : rows(payload, (r) => ({
    id: String(r['id']), title: text(r['title'], 120), tag: text(r['worth'], 20), detail: text(r['platforms'], 100),
    image: onHost(r['thumbnail'], 'www.gamerpower.com'),
    url: onHost(r['open_giveaway_url'], 'www.gamerpower.com'),
  }))),
  cheapshark: (payload) => rows(payload, (r) => {
    const sale = Number(r['salePrice']);
    const normal = Number(r['normalPrice']);
    const deal = text(r['dealID'], 200);
    if (!deal || !Number.isFinite(sale) || !Number.isFinite(normal)) return null;
    return {
      id: deal, title: text(r['title'], 120), tag: `$${sale.toFixed(2)}`, detail: `Was $${normal.toFixed(2)}`, image: '',
      // dealID arrives already percent-encoded.
      url: /^[A-Za-z0-9%]+$/.test(deal) ? `https://www.cheapshark.com/redirect?dealID=${deal}` : '',
    };
  }),
};

export class TriviaError extends Error {}

/** Parses an Open Trivia DB response requested with encode=url3986. */
export function parseTrivia(payload: unknown, random: () => number = Math.random): Question[] {
  if (!isRecord(payload)) throw new TriviaError('Unexpected response format.');
  if (payload['response_code'] === 5) throw new TriviaError('Open Trivia DB allows one request every five seconds. Try again shortly.');
  if (payload['response_code'] !== 0 || !Array.isArray(payload['results'])) throw new TriviaError('Open Trivia DB returned no questions.');
  const decode = (v: unknown): string => {
    try { return typeof v === 'string' ? decodeURIComponent(v).trim() : ''; } catch { return ''; }
  };
  const questions = payload['results'].filter(isRecord).map((r) => {
    const correct = decode(r['correct_answer']);
    const wrong = Array.isArray(r['incorrect_answers']) ? r['incorrect_answers'].map(decode).filter(Boolean) : [];
    const answers = [correct, ...wrong];
    for (let i = answers.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [answers[i], answers[j]] = [answers[j], answers[i]];
    }
    return { text: decode(r['question']), correct, answers, difficulty: decode(r['difficulty']) };
  }).filter((q) => q.text && q.correct && q.answers.length > 1);
  if (!questions.length) throw new TriviaError('Open Trivia DB returned no usable questions.');
  return questions;
}
