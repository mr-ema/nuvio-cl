'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { wrapBudget, createBudget } = require('../src/shared/budget');
const { normalizeTitle, seasonOf, stripSeason, withSourceName } = require('../src/shared/titles');
const { createAnimeEmbeds } = require('../src/shared/anime-embeds');
const { createLegacyCore } = require('../src/shared/legacy-core');

test('wrapBudget enforces the return contract and marks the wrapper', async () => {
  const original = async () => [{ url: 'https://example.com/video.m3u8' }];
  const wrapped = wrapBudget(original);
  assert.equal(wrapped.__BUDGET_WRAPPED__, true);
  assert.deepEqual(await wrapped(), [{ url: 'https://example.com/video.m3u8' }]);
  assert.equal(wrapBudget(wrapped), wrapped);

  const invalid = wrapBudget(async () => 'not-an-array');
  assert.deepEqual(await invalid(), []);
  const failing = wrapBudget(async () => { throw new Error('boom'); });
  assert.deepEqual(await failing(), []);
});

test('wrapBudget returns an empty list after the deadline', async () => {
  const previous = globalThis.SCRAPER_SETTINGS;
  globalThis.SCRAPER_SETTINGS = { timeoutMs: 30 };
  try {
    const wrapped = wrapBudget(() => new Promise(() => {}));
    const started = Date.now();
    assert.deepEqual(await wrapped(), []);
    assert.ok(Date.now() - started < 1000);
  } finally {
    globalThis.SCRAPER_SETTINGS = previous;
  }
});

test('createBudget keeps the legacy timing helpers', async () => {
  const budget = createBudget();
  assert.equal(typeof budget.RELOJ, 'boolean');
  assert.ok(budget.PRESUPUESTO > 0);
  assert.ok(budget.CIERRE >= budget.PRESUPUESTO);
  assert.equal(await budget.conLimite(Promise.resolve('ok'), 100, null), 'ok');
  assert.equal(await budget.conLimite(Promise.reject(new Error('x')), 100, 'fallback'), 'fallback');
  budget.reiniciar();
  assert.ok(budget.transcurrido() >= 0);
});

test('shared title helpers normalize names and seasons', () => {
  assert.equal(normalizeTitle('  Âcción: Niño  '), 'accion nino');
  assert.equal(seasonOf('Serie 2da Temporada'), 2);
  assert.equal(seasonOf('Show Season 3'), 3);
  assert.equal(seasonOf('Show'), 0);
  assert.equal(stripSeason('Serie 2da Temporada').trim(), 'Serie');
  assert.equal(withSourceName('Provider', 'Voe'), 'Provider (Voe)');
  assert.equal(withSourceName('Provider', ''), 'Provider');
});

test('anime embed helpers resolve URLs and infer quality', () => {
  const embeds = createAnimeEmbeds({ UA: 'test-agent', BASE_URL: 'https://example.com' });
  assert.equal(embeds.getOrigin('https://example.com/a?b=1'), 'https://example.com');
  assert.equal(embeds.resolveUrl('/embed/1', 'https://example.com/a/b'), 'https://example.com/embed/1');
  assert.equal(embeds.inferQuality('https://vimeos.example.com/_,h,n,.urlset/master.m3u8'), '720p');
  assert.equal(embeds.inferQuality('https://cdn.example.com/video_1080p.mp4'), '1080p');
  assert.equal(embeds.inferQuality(''), 'HD');
});

test('legacy core exposes helpers for every provider profile', () => {
  for (const profile of ['standard', 'donghua', 'lowBudget']) {
    const core = createLegacyCore({ profile });
    assert.equal(typeof core.getStreams, 'undefined');
    assert.equal(core.origen('https://example.com/a'), 'https://example.com');
    assert.equal(core.dominio('https://www.example.com/a'), 'www.example.com');
    assert.equal(core.entidades('&amp;&ntilde;&#39;'), "&ñ'");
    assert.equal(core.absoluta('/x', 'https://example.com/a/b'), 'https://example.com/x');
    assert.equal(core.limpiarHtml('<b>Hola</b> mundo'), 'Hola mundo');
    assert.equal(core.etiquetaAltura(1080), '1080p');
    assert.equal(core.calidadTexto('Full HD 720p'), '720p');
    assert.equal(core.desempacar("eval(function(p,a,c,k,e,d){return p}('0 1',2,2,'hola|mundo'.split('|')))"), 'hola mundo');
    assert.equal(core.parecido('El Señor de los Anillos', 'Senor de los Anillos'), 1);
  }
});

test('legacy core limitar resets state and returns an array', async () => {
  const core = createLegacyCore({ profile: 'lowBudget' });
  const lookup = core.limitar(async (value) => [value]);
  assert.deepEqual(await lookup('ok'), ['ok']);
});
