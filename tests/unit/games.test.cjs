const test = require('node:test');
const assert = require('node:assert/strict');
const { SnakeGame } = require('../../out-tsc/test/games/snake');
const { PongGame } = require('../../out-tsc/test/games/pong');
const { BreakoutGame } = require('../../out-tsc/test/games/breakout');
const { createGame } = require('../../out-tsc/test/games/registry');
const { GameSession } = require('../../out-tsc/test/games/session');

const run = (game, ms) => { for (let t = 0; t < ms; t += 1000 / 60) game.step(1000 / 60); };

test('snake eats, grows, scores and dies at the wall', () => {
  const game = new SnakeGame(() => 0);
  game.food = { x: 9, y: 6 };
  run(game, 140);
  assert.equal(game.score, 10);
  assert.equal(game.body.length, 4);
  run(game, 5000);
  assert.equal(game.over, true);
});

test('snake cannot reverse, and queues a quick corner', () => {
  const game = new SnakeGame();
  game.input('left', true);
  run(game, 140);
  assert.deepEqual(game.body[0], { x: 9, y: 6 });
  game.input('up', true);
  game.input('left', true);
  run(game, 250);
  assert.deepEqual(game.body[0], { x: 8, y: 5 });
});

test('pong: an idle player concedes and the match ends at eleven', () => {
  const game = new PongGame(() => 0.9);
  game.input('up', true);
  run(game, 180_000);
  assert.equal(game.over, true);
  assert.equal(Math.max(game.playerScore, game.cpuScore), 11);
  assert.equal(game.cpuScore, 11);
});

test('breakout breaks bricks, loses lives and clears a wave', () => {
  const game = new BreakoutGame(() => 0.9);
  game.bricks = game.bricks.map((_, i) => i === 0);
  game.step(800);
  game.ball = { x: 57, y: 70, vx: 0, vy: -4 };
  run(game, 50);
  assert.equal(game.score, 105);
  assert.equal(game.wave, 2);
  game.paddleX = 45;
  for (let i = 0; i < 3; i++) { game.step(800); game.ball = { x: 500, y: 409, vx: 0, vy: 4 }; run(game, 40); }
  assert.equal(game.over, true);
});

test('every engine round-trips a suspended state and rejects junk', () => {
  for (const id of ['snake', 'pong', 'breakout']) {
    const game = createGame(id);
    run(game, 500);
    const copy = createGame(id);
    assert.equal(copy.restore(JSON.parse(JSON.stringify(game.serialize()))), true, id);
    assert.deepEqual(copy.serialize(), game.serialize());
    for (const junk of [null, {}, { score: 'x' }, { body: [{ x: 99, y: 0 }] }]) assert.equal(createGame(id).restore(junk), false, id);
  }
});

test('session lifecycle: init, start, pause, resume, restart, stop, dispose', () => {
  const frames = [];
  globalThis.requestAnimationFrame = (cb) => frames.push(cb);
  globalThis.cancelAnimationFrame = () => {};
  const ctx = new Proxy({}, { get: (t, k) => t[k] ?? (() => {}), set: (t, k, v) => ((t[k] = v), true) });
  const canvas = { width: 0, height: 0, clientWidth: 300, getContext: () => ctx };
  const states = [];
  const scores = [];
  const session = new GameSession(canvas, new SnakeGame(), { score: (s) => scores.push(s), state: (s) => states.push(s) });
  session.init();
  assert.equal(canvas.width, 300);
  assert.equal(canvas.height, 200);
  session.input('up', true); // ignored before start
  session.start();
  frames.shift()(performance.now() + 100);
  session.pause();
  session.resume();
  session.restart();
  session.stop();
  session.dispose();
  assert.deepEqual(states, ['running', 'paused', 'running', 'ready', 'running', 'stopped']);
  assert.ok(scores.length >= 1);
});
