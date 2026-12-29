'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  isLatinSpanish,
  isCastilianSpanish,
  classifyLanguage,
  filterLatinStreams,
} = require('../src/shared/language');

test('strict Latino filter accepts only explicit Latin American audio labels', () => {
  for (const label of [
    'Latino',
    'Español Latino',
    'Audio: Latino',
    'Latino HD',
    'mx.png',
    'es-419',
    'es-MX',
    'Español (México)',
    'Doblaje latinoamericano',
    'esla dub',
    'Lat',
  ]) {
    assert.equal(isLatinSpanish(label), true, label);
  }
});

test('strict Latino filter rejects Castellano, generic Spanish, subtitles and other languages', () => {
  for (const label of [
    'Castellano',
    'Español de España',
    'es-ES',
    'es.png',
    'Spanish',
    'Español',
    'es',
    'Subtitulado',
    'VOSE',
    'English',
    'Inglés',
    'Hindi dub',
    '',
    null,
  ]) {
    assert.equal(isLatinSpanish(label), false, String(label));
  }
  assert.equal(isCastilianSpanish('Español Castellano'), true);
});

test('language classification distinguishes strict Latino from unverified Spanish', () => {
  assert.equal(classifyLanguage('es-419'), 'latino');
  assert.equal(classifyLanguage('Castellano'), 'castellano');
  assert.equal(classifyLanguage('Spanish'), 'spanish-unverified');
  assert.equal(classifyLanguage('Español'), 'spanish-unverified');
  assert.equal(classifyLanguage('Subtitulado'), 'subtitulado');
  assert.equal(classifyLanguage('English'), 'other');
});

test('filterLatinStreams keeps only explicitly labeled Latino audio', () => {
  const streams = [
    { title: 'a', language: 'Audio: Latino' },
    { title: 'b', lang: 'es-419' },
    { title: 'c', language: 'Audio: Castellano' },
    { title: 'd', language: 'Spanish' },
    { title: 'e', language: 'Subtitulado' },
    { title: 'f' },
  ];
  assert.deepEqual(filterLatinStreams(streams).map((stream) => stream.title), ['a', 'b']);
});
