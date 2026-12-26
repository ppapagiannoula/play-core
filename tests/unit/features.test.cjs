const test = require('node:test');
const assert = require('node:assert/strict');
const save = require('../../out-tsc/test/core/storage/save-data');
const { trophies, duration } = require('../../out-tsc/test/core/trophies');
const { sortGames } = require('../../out-tsc/test/features/library.filter');
const { createGame } = require('../../out-tsc/test/games/registry');

test('play time accumulates and old cards without it still load', () => {
  let data = save.recordTime(save.emptySave(), 'snake', 90);
  data = save.recordTime(data, 'snake', 30);
  assert.equal(data.records.snake.seconds, 120);
  assert.equal(save.recordTime(data, 'snake', 0), data);
  assert.equal(save.parseSave({ version: 2, records: { pong: { best: 3 } } }).records.pong.seconds, 0);
  assert.equal(duration(3900), '1h 5m');
});

test('trophies unlock from the memory card', () => {
  const locked = (data) => trophies(data).filter((t) => t.unlocked).map((t) => t.id);
  assert.deepEqual(locked(save.emptySave()), []);
  const data = save.recordScore(save.recordPlay(save.emptySave(), 'snake', 1), 'snake', 100);
  assert.deepEqual(locked(data), ['first-boot', 'snake']);
});

test('library sorting does not mutate the catalogue', () => {
  const games = [{ id: 'b', title: 'B' }, { id: 'a', title: 'A' }];
  assert.deepEqual(sortGames(games, 'title', {}).map((g) => g.id), ['a', 'b']);
  assert.deepEqual(sortGames(games, 'played', { a: { plays: 2, lastPlayedAt: 0 } }).map((g) => g.id), ['a', 'b']);
  assert.equal(games[0].id, 'b');
});

test('meteor run: collisions cost hull, cores score, shield protects', () => {
  const game = createGame('meteor');
  game.bodies = [{ ...game.ship, r: 14, vy: 0, core: true }];
  game.step(1);
  assert.equal(game.score, 25);
  game.bodies = [{ ...game.ship, r: 14, vy: 0, core: false }];
  game.step(1);
  assert.equal(game.lives, 2);
  game.bodies = [{ ...game.ship, r: 14, vy: 0, core: false }];
  game.step(1);
  assert.equal(game.lives, 2);
});
