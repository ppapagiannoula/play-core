const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const save = require('../../out-tsc/test/core/storage/save-data');
const { parseSettings, DEFAULT_SETTINGS } = require('../../out-tsc/test/core/storage/settings');
const { isAllowedEmbedUrl } = require('../../out-tsc/test/core/catalog/providers');
const { parsePlayKovoSnapshot } = require('../../out-tsc/test/core/catalog/playkovo');
const { BUILTIN_GAMES } = require('../../out-tsc/test/core/catalog/builtin');
const { UPLOAD_ARCADE_GAMES } = require('../../out-tsc/test/core/catalog/upload-arcade');
const { parseBridgeMessage } = require('../../out-tsc/test/core/remote/protocol');
const { keyToAction, padActions } = require('../../out-tsc/test/core/input/keymap');
const { filterGames } = require('../../out-tsc/test/features/library.filter');

const memory = (entries = {}) => {
  const map = new Map(Object.entries(entries));
  return { map, getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v), removeItem: (k) => map.delete(k) };
};

test('legacy high scores migrate into the v2 card', () => {
  const { data } = save.loadSave(memory({ [save.LEGACY_SCORES_KEY]: '{"snake":120,"pong":"junk"}' }));
  assert.equal(data.records.snake.best, 120);
  assert.equal(data.records.pong, undefined);
});

test('corrupt cards are backed up; newer cards are never overwritten', () => {
  const store = memory({ [save.SAVE_KEY]: '{nope' });
  const corrupt = save.loadSave(store);
  assert.match(corrupt.warning, /unreadable/);
  assert.equal(store.map.get(`${save.SAVE_KEY}.corrupt`), '{nope');
  assert.equal(save.loadSave(memory({ [save.SAVE_KEY]: '{"version":99}' })).writable, false);
  assert.equal(save.loadSave(null).writable, false);
  assert.equal(save.loadSave({ getItem() { throw new Error('blocked'); } }).writable, false);
});

test('card updates: scores, plays, favourites, suspend and delete', () => {
  let data = save.emptySave();
  data = save.recordPlay(data, 'snake', 5);
  data = save.recordScore(data, 'snake', 50);
  data = save.recordScore(data, 'snake', 10);
  data = save.toggleFavourite(data, 'snake');
  data = save.setSuspend(data, 'snake', { score: 50, savedAt: 6, state: { a: 1 } });
  assert.deepEqual(save.parseSave(JSON.parse(JSON.stringify(data))), data);
  assert.equal(data.records.snake.best, 50);
  assert.equal(save.setSuspend(data, 'snake', undefined).records.snake.suspend, undefined);
  assert.deepEqual(save.deleteRecord(data, 'snake').records, {});
  assert.equal(save.parseSave({ version: 2, records: { '<x>': {} } }).records['<x>'], undefined);
});

test('settings reject invalid values', () => {
  assert.deepEqual(parseSettings(null), DEFAULT_SETTINGS);
  const parsed = parseSettings({ volume: 900, motion: 'warp', sound: 'no' });
  assert.equal(parsed.volume, 100);
  assert.equal(parsed.motion, 'system');
  assert.equal(parsed.sound, true);
});

test('only allowlisted embed URLs pass', () => {
  assert.equal(isAllowedEmbedUrl('https://www.uploadarcade.com/embed/orbit-brake', 'uploadarcade'), true);
  for (const url of [
    'http://www.uploadarcade.com/embed/a', 'https://www.uploadarcade.com.evil.test/embed/a', 'https://evil.test/embed/a',
    'https://www.uploadarcade.com/embed/../x', 'https://www.uploadarcade.com/embed/a?x=1', 'https://user@www.uploadarcade.com/embed/a',
    'javascript:alert(1)', 'https://playkovo.com/embed/a',
  ]) assert.equal(isAllowedEmbedUrl(url, 'uploadarcade'), false, url);
});

test('PlayKovo parser drops bad rows and builds its own URLs', () => {
  const { games } = parsePlayKovoSnapshot({ syncedAt: 'x', games: [
    { slug: 'good-one', title: 'Good', genre: 'arcade', embedUrl: 'https://evil.test' },
    { slug: 'good-one', title: 'Duplicate' }, { slug: '../bad', title: 'Bad' }, { slug: 'no-title' }, null, 7,
  ] });
  assert.equal(games.length, 1);
  assert.equal(games[0].launch.url, 'https://playkovo.com/embed/good-one');
  assert.throws(() => parsePlayKovoSnapshot({ games: 'no' }));
});

test('the shipped snapshot parses completely', () => {
  const raw = JSON.parse(fs.readFileSync(path.join(__dirname, '../../src/assets/catalog/playkovo.json')));
  assert.equal(parsePlayKovoSnapshot(raw).games.length, raw.games.length);
});

test('the Android offline seed matches the console catalogue', () => {
  const seed = JSON.parse(fs.readFileSync(path.join(__dirname, '../../android/app/src/main/assets/catalog.json')));
  assert.deepEqual(seed.map((g) => g.id), [...BUILTIN_GAMES, ...UPLOAD_ARCADE_GAMES].map((g) => g.id));
});

test('bridge messages are validated', () => {
  assert.ok(parseBridgeMessage('{"v":1,"type":"input","action":"up","pressed":true,"deviceId":"a"}'));
  for (const bad of ['x', '{"v":2,"type":"input"}', '{"v":1,"type":"input","action":"fire","pressed":true,"deviceId":"a"}', '{"v":1,"type":"command","name":"format"}', 'null'])
    assert.equal(parseBridgeMessage(bad), null, bad);
});

test('keyboard and gamepad map to actions', () => {
  assert.equal(keyToAction('ArrowUp'), 'up');
  assert.equal(keyToAction('Escape'), 'back');
  assert.equal(keyToAction('q'), undefined);
  const buttons = Array.from({ length: 16 }, (_, i) => ({ pressed: i === 0 }));
  assert.deepEqual([...padActions({ buttons, axes: [-0.9, 0] })].sort(), ['confirm', 'left']);
});

test('library filters combine', () => {
  const games = [...BUILTIN_GAMES, ...UPLOAD_ARCADE_GAMES];
  assert.equal(filterGames(games, '', 'installed', '', []).length, 3);
  assert.equal(filterGames(games, '', 'online', '', []).length, 14);
  assert.equal(filterGames(games, 'snake', 'all', '', [])[0].id, 'snake');
  assert.deepEqual(filterGames(games, '', 'favourites', '', ['pong']).map((g) => g.id), ['pong']);
  assert.equal(filterGames(games, 'snake', 'all', 'Sports', []).length, 0);
});

const { PARSERS, parseTrivia, onHost } = require('../../out-tsc/test/core/discovery/parsers');

test('discovery listings only keep links on the source host', () => {
  assert.equal(onHost('https://www.freetogame.com.evil.test/x', 'www.freetogame.com'), '');
  assert.equal(onHost('javascript:alert(1)', 'www.freetogame.com'), '');
  const free = PARSERS.freetogame([{ id: 1, title: 'A', game_url: 'https://www.freetogame.com/open/a', thumbnail: 'https://evil.test/x.jpg' }, { id: 2, title: 'B', game_url: 'https://evil.test' }, null]);
  assert.equal(free.length, 1);
  assert.equal(free[0].image, '');
  assert.deepEqual(PARSERS.gamerpower({ status: 0 }), []);
  const deals = PARSERS.cheapshark([{ dealID: 'ab%3D', title: 'C', salePrice: '1', normalPrice: '5' }, { dealID: 'x&y', title: 'D', salePrice: '1', normalPrice: '5' }]);
  assert.deepEqual(deals.map((d) => d.url), ['https://www.cheapshark.com/redirect?dealID=ab%3D']);
  assert.throws(() => PARSERS.freetogame({}));
});

test('trivia is decoded, keeps the right answer, and reports the rate limit', () => {
  const [q] = parseTrivia({ response_code: 0, results: [{ question: 'Who%3F', correct_answer: 'A%20B', incorrect_answers: ['C', 'D'], difficulty: 'easy' }] });
  assert.equal(q.text, 'Who?');
  assert.equal(q.correct, 'A B');
  assert.deepEqual([...q.answers].sort(), ['A B', 'C', 'D']);
  assert.throws(() => parseTrivia({ response_code: 5 }), /five seconds/);
  assert.throws(() => parseTrivia({ response_code: 0, results: [] }));
});
