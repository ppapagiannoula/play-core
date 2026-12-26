import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import WebSocket from 'ws';
import { startBridge } from '../../bridge/server.mjs';

const ROOT = fileURLToPath(new URL('../../dist/play-core/browser/', import.meta.url));
const CHROME = process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SHOTS = process.env.SHOTS_DIR;
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test('user flows', { timeout: 180_000 }, async (t) => {
  const server = createServer(async (req, res) => {
    const path = normalize(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html';
    try { const body = await readFile(join(ROOT, path)); res.writeHead(200, { 'Content-Type': TYPES[extname(path)] ?? 'application/octet-stream' }).end(body); }
    catch { res.writeHead(404).end(); }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const bridge = await startBridge({ port: 8787, host: '127.0.0.1', origins: [base] });
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-first-run'] });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && m.location().url?.startsWith(base)) errors.push(m.text()); });
  await page.setViewport({ width: 1366, height: 820 });

  const shot = async (name) => SHOTS && page.screenshot({ path: join(SHOTS, `${name}.png`) });
  const click = async (selector) => { await page.waitForSelector(selector, { visible: true }); await page.click(selector); };
  const clickText = async (text) => click(`::-p-xpath(//*[self::button or self::a][normalize-space(.)="${text}"])`);
  const text = (selector) => page.$eval(selector, (el) => el.textContent.replace(/\s+/g, ' ').trim());
  const go = async (hash) => { await page.evaluate((h) => { location.hash = h; }, hash); await sleep(250); };
  const card = () => page.evaluate(() => JSON.parse(localStorage.getItem('playcore.save')));

  try {
    await t.test('standby, boot and home', async () => {
      await page.goto(base);
      await page.waitForSelector('.standby canvas');
      await sleep(1500);
      await shot('01-standby');
      await clickText('Power on');
      await page.waitForSelector('.boot');
      await sleep(2200);
      await shot('02-boot');
      await page.waitForSelector('.os', { timeout: 6000 });
      await sleep(800);
      await shot('03-home');
    });

    await t.test('library search, filters and favourites', async () => {
      await click('.os-menu a[aria-label="Library"]');
      await page.waitForFunction(() => /of 312 titles/.test(document.querySelector('h1')?.textContent ?? ''));
      await shot('04-library');
      await page.type('input[type=search]', 'pong');
      await page.waitForFunction(() => document.querySelectorAll('.rows li').length >= 1);
      await clickText('Installed');
      assert.equal(await page.$$eval('.rows li', (l) => l.length), 1);
      await click('.star');
      assert.deepEqual((await card()).favourites, ['pong']);
      await clickText('Favourites');
      assert.equal(await page.$$eval('.rows li', (l) => l.length), 1);
      await page.type('input[type=search]', 'zzz');
      await clickText('Clear filters');
    });

    await t.test('snake: play, pause, suspend, resume, game over', async () => {
      await go('#/game/snake');
      await shot('05-detail');
      await clickText('Start');
      await page.waitForSelector('canvas[aria-label="Snake 2000 play field"]');
      await sleep(400);
      await shot('06-playing');
      await page.keyboard.press('p');
      await page.waitForFunction(() => [...document.querySelectorAll('button')].some((b) => b.textContent.trim() === 'Resume'));
      await clickText('Save and quit');
      await page.waitForFunction(() => location.hash === '#/game/snake');
      assert.ok((await card()).records.snake.suspend);
      await click('::-p-xpath(//a[starts-with(normalize-space(.),"Resume")])');
      await page.waitForSelector('canvas[aria-label="Snake 2000 play field"]');
      await clickText('Resume');
      await page.waitForFunction(() => /Game over/.test(document.querySelector('.sr-only')?.textContent ?? ''), { timeout: 10_000 });
      assert.equal((await card()).records.snake.suspend, undefined);
      await shot('07-game-over');
      await clickText('Restart');
      await clickText('Quit');
    });

    await t.test('pong and block breaker launch and respond to keys', async () => {
      for (const [id, title, key] of [['pong', 'Pong Club', 'ArrowUp'], ['breakout', 'Block Breaker', 'ArrowLeft']]) {
        await go(`#/play/${id}`);
        const selector = `canvas[aria-label="${title} play field"]`;
        await page.waitForSelector(selector);
        const before = await page.$eval(selector, (c) => c.toDataURL());
        await page.keyboard.down(key);
        await sleep(600);
        await page.keyboard.up(key);
        assert.notEqual(await page.$eval(selector, (c) => c.toDataURL()), before, id);
        await shot(`08-${id}`);
        await page.keyboard.press('Escape'); // pause
        await page.keyboard.press('Escape'); // leave
        await page.waitForFunction((h) => location.hash === h, {}, `#/game/${id}`);
      }
    });

    await t.test('memory card: export text, delete, format, import rejection', async () => {
      await go('#/memory');
      await shot('09-memory');
      const count = () => page.$$eval('.saves > li:not(.empty)', (l) => l.length);
      const before = await count();
      assert.ok(before >= 3);
      await clickText('Delete');
      await clickText('Press again to confirm');
      assert.equal(await count(), before - 1);
      const upload = await page.$('input[type=file]');
      const { writeFile, mkdtemp } = await import('node:fs/promises');
      const { tmpdir } = await import('node:os');
      const bad = join(await mkdtemp(join(tmpdir(), 'pc-')), 'bad.json');
      await writeFile(bad, '{"nope":true}');
      await upload.uploadFile(bad);
      await page.waitForFunction(() => document.body.textContent.includes('Nothing changed'));
      assert.equal(await count(), before - 1);
      await clickText('Format card');
      await clickText('Press again to confirm');
      assert.equal(await count(), 0);
    });

    await t.test('meteor run, trophies, themes and shelf view', async () => {
      await go('#/play/meteor');
      await page.waitForSelector('canvas[aria-label="Meteor Run play field"]');
      await sleep(1500);
      await shot('18-meteor');
      await go('#/trophies');
      assert.equal(await page.$$eval('.trophies li', (l) => l.length), 10);
      await shot('19-trophies');
      await go('#/settings');
      await click('.swatches button[aria-label=emerald]');
      assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'emerald');
      await shot('20-theme');
      await click('.swatches button[aria-label=cobalt]');
      await go('#/library');
      await clickText('List');
      assert.equal(await page.$$eval('.rows.grid', (l) => l.length), 0);
      await shot('21-list');
      await clickText('Shelf');
      assert.equal(await page.$$eval('.rows.grid', (l) => l.length), 1);
    });

    await t.test('console dropdowns, backgrounds, carousel and secret code', async () => {
      await go('#/library');
      await click('.select-trigger[aria-label^="Genre"]');
      await page.waitForSelector('.select-list [aria-selected=true]:focus');
      await sleep(500);
      await shot('22-dropdown');
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('Enter');
      await page.waitForSelector('.select-trigger[aria-label="Genre: Action"]');
      await click('.select-trigger[aria-label^="Sort"]');
      await page.keyboard.press('Escape');
      assert.equal(await page.$('.select-list'), null);
      for (const name of ['Star warp', 'Cube void', 'Neon horizon']) {
        await go('#/settings');
        await click('.select-trigger[aria-label^="Background"]');
        await clickText(name);
        await sleep(400);
        await shot(`23-${name.replace(' ', '-')}`);
      }
      await go('#/');
      await click('[aria-label="Next disc"]');
      await sleep(700);
      assert.equal(await text('.ring li.front a > span'), 'Pong Club');
      await shot('24-carousel');
      for (const key of ['Up', 'Up', 'Down', 'Down', 'Left', 'Right', 'Left', 'Right']) await page.keyboard.press(`Arrow${key}`);
      await page.waitForFunction(() => document.documentElement.dataset.theme === 'gold');
      await go('#/settings');
      await click('.swatches button[aria-label=cobalt]');
    });

    await t.test('settings persist and diagnostics pass', async () => {
      await go('#/settings');
      await click('input[role=switch]');
      await shot('10-settings');
      assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('playcore.settings')).sound), false);
      await go('#/system');
      await clickText('Run self-test');
      assert.equal(await page.$$eval('.checks li', (l) => l.length), 5);
      assert.equal(await page.$$eval('.checks li.fail', (l) => l.length), 0);
      await shot('11-system');
    });

    await t.test('phone link: pair, approve, launch and steer from the phone', async () => {
      await go('#/link');
      await click('input[role=switch]');
      await page.waitForSelector('[data-testid=pair-code]');
      const code = await text('[data-testid=pair-code]');
      const phone = new WebSocket('ws://127.0.0.1:8787/controller');
      const seen = [];
      phone.on('message', (m) => seen.push(JSON.parse(String(m))));
      await new Promise((r) => phone.once('open', r));
      const send = (type, f) => phone.send(JSON.stringify({ v: 1, type, ...f }));
      send('pair.hello', { code, deviceName: 'E2E phone' });
      await page.waitForSelector('[role=alertdialog]');
      await shot('12-link-request');
      await clickText('Allow');
      await sleep(600);
      assert.ok(seen.some((m) => m.type === 'pair.ok'));
      assert.equal(seen.find((m) => m.type === 'catalog').games.length, 312);
      send('command', { name: 'launch', gameId: 'snake' });
      await page.waitForSelector('canvas[aria-label="Snake 2000 play field"]');
      send('input', { action: 'up', pressed: true });
      send('command', { name: 'pause' });
      await sleep(600);
      assert.equal(seen.filter((m) => m.type === 'status').at(-1).game.state, 'paused');
      send('command', { name: 'power', on: false });
      await page.waitForSelector('.standby');
      phone.close();
      await clickText('Power on');
      await page.waitForSelector('.os', { timeout: 6000 });
    });

    await t.test('online title loads in a sandboxed frame; unknown ids are honest', async () => {
      await go('#/play/ua-orbit-brake');
      await page.waitForSelector('iframe');
      assert.equal(await page.$eval('iframe', (f) => f.src), 'https://www.uploadarcade.com/embed/orbit-brake');
      await sleep(5000);
      await shot('13-online');
      await go('#/game/nope');
      await page.waitForFunction(() => document.body.textContent.includes('Title not found'));
    });

    const fake = (body) => ({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(body) });
    let failDeals = true;
    const intercept = (request) => {
      const url = request.url();
      if (url.startsWith('https://opentdb.com/')) return request.respond(fake({ response_code: 0, results: Array.from({ length: 2 }, (_, i) => ({ question: `Question%20${i}`, correct_answer: 'Yes', incorrect_answers: ['No', 'Maybe', 'Never'], difficulty: 'easy' })) }));
      if (url.startsWith('https://www.freetogame.com/api/')) return request.respond(fake([{ id: 1, title: 'Sample Quest', genre: 'RPG', short_description: 'x', game_url: 'https://www.freetogame.com/open/sample', thumbnail: '' }]));
      if (url.startsWith('https://www.cheapshark.com/api/')) return failDeals ? request.respond({ status: 500, headers: { 'Access-Control-Allow-Origin': '*' }, body: '' }) : request.respond(fake([{ dealID: 'abc', title: 'Cheap One', salePrice: '1', normalPrice: '9' }]));
      return request.continue();
    };

    await t.test('trivia round scores and saves; discover lists, fails and retries', async () => {
      assert.deepEqual(errors.filter((e) => !e.includes('WebGL')), []);
      await page.setRequestInterception(true);
      page.on('request', intercept);
      await go('#/play/trivia');
      for (let i = 0; i < 2; i++) {
        await click('::-p-xpath(//div[@class="answers"]/button[normalize-space(.)="Yes"])');
        await click('[data-testid=next]');
      }
      await page.waitForFunction(() => document.body.textContent.includes('Round complete: 20 of 20'));
      assert.equal((await card()).records.trivia.best, 20);
      await go('#/discover');
      await page.waitForFunction(() => document.body.textContent.includes('Sample Quest'));
      await clickText('PC deals');
      await page.waitForSelector('[role=alert]');
      failDeals = false;
      await clickText('Retry');
      await page.waitForFunction(() => document.body.textContent.includes('Cheap One'));
      await shot('17-discover');
      page.off('request', intercept);
      await page.setRequestInterception(false);
      errors.length = 0; // the forced 500 is expected
    });

    await t.test('phone layout and reduced motion', async () => {
      await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
      await page.setViewport({ width: 390, height: 780, isMobile: true, hasTouch: true });
      for (const [name, hash] of [['14-m-home', '#/'], ['15-m-library', '#/library'], ['16-m-discover', '#/discover'], ['16-m-play', '#/play/snake']]) {
        await go(hash);
        await sleep(900);
        const overflow = await page.evaluate(() => { const s = document.querySelector('.os-screen'); return s.scrollWidth - s.clientWidth; });
        assert.ok(overflow <= 0, `${hash} overflows by ${overflow}px`);
        await shot(name);
      }
      assert.ok(await page.$eval('.touchpad', (el) => getComputedStyle(el).display !== 'none'));
    });

    await t.test('without WebGL the hardware buttons still work', async () => {
      const plain = await browser.newPage();
      await plain.evaluateOnNewDocument(() => {
        const original = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (type, ...rest) { return String(type).startsWith('webgl') ? null : original.call(this, type, ...rest); };
        sessionStorage.clear();
      });
      await plain.goto(base);
      await plain.waitForFunction(() => document.body.textContent.includes('3D view unavailable'));
      await plain.click('.hardware-keys button');
      await plain.waitForSelector('.os', { timeout: 6000 });
      await plain.close();
    });

    assert.deepEqual(errors.filter((e) => !e.includes('WebGL')), []);
  } finally {
    await browser.close();
    await bridge.close();
    server.close();
  }
});
