#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { spawn, spawnSync } = require('child_process');
const { validateStream, DEFAULT_TIMEOUT_MS: PROBE_TIMEOUT_MS } = require('./validate-stream');

const ROOT = path.resolve(__dirname, '..');
const MANIFEST_PATH = path.join(ROOT, 'manifest.json');
const README_PATH = path.join(ROOT, 'README.md');
const PROVIDERS_DIR = path.join(ROOT, 'providers');

const DEFAULT_TIMEOUT_MS = 20000;
const DEFAULT_TOTAL_MS = 20000;
const CONCURRENCY = 4;
const STREAM_CONCURRENCY = 6;

const TARGETS = {
  general: [
    { label: 'movie', args: [872585, 'movie', 0, 0] }, // Oppenheimer
    { label: 'tv', args: [1396, 'tv', 1, 1] }, // Breaking Bad S1E1
  ],
  anime: [
    { label: 'anime-movie', args: [916224, 'movie', 0, 0] }, // Suzume
    { label: 'anime-tv', args: [95479, 'tv', 1, 1] }, // Jujutsu Kaisen S1E1
  ],
  donghua: [
    { label: 'donghua-tv', args: [123542, 'tv', 1, 1] }, // Link Click S1E1
    { label: 'donghua-tv2', args: [112398, 'tv', 1, 1] }, // Heaven Official's Blessing S1E1
  ],
  dorama: [
    { label: 'drama-tv', args: [93405, 'tv', 1, 1] }, // Squid Game S1E1
    { label: 'drama-movie', args: [496243, 'movie', 0, 0] }, // Parasite
  ],
  documentary: [
    { label: 'doc-tv', args: [83880, 'tv', 1, 1] }, // Our Planet S1E1
    { label: 'doc-movie', args: [515042, 'movie', 0, 0] }, // Free Solo
  ],
  cartoons: [
    { label: 'cartoon-tv', args: [60625, 'tv', 1, 1] }, // Rick and Morty S1E1
    { label: 'cartoon-movie', args: [354912, 'movie', 0, 0] }, // Coco
  ],
  archive: [
    { label: 'archive-movie', args: [800, 'movie', 0, 0] }, // Los olvidados (1950)
  ],
};

const TARGET_PROFILES = {
  animeav1: 'anime',
  animeflvone: 'anime',
  animegratis: 'anime',
  henaojara: 'anime',
  internetarchive: 'archive',
  tioanime: 'anime',
  jkanime: 'anime',
  animed23: 'anime',
  animeflv: 'anime',
  animejl: 'anime',
  animeyt: 'anime',
  katanime: 'anime',
  latanime: 'anime',
  monoschinos: 'anime',
  donghualife: 'donghua',
  mundodonghua: 'donghua',
  reydonghua: 'donghua',
  tiodonghua: 'donghua',
  danimados: 'cartoons',
  lacartoons: 'cartoons',
  doramasflix: 'dorama',
  doramasmp4: 'dorama',
  doramasyt: 'dorama',
  dramachino: 'dorama',
  onetouchtv: 'dorama',
  pandrama: 'dorama',
  areadocumental: 'documentary',
  documaniatv: 'documentary',
};

function targetsFor(entry) {
  const profile = TARGETS[TARGET_PROFILES[entry.id] || 'general'];
  const types = Array.isArray(entry.supportedTypes) ? entry.supportedTypes : ['movie', 'tv'];
  const filtered = profile.filter((target) => types.includes(target.args[1]));
  for (const type of types) {
    if (filtered.some((target) => target.args[1] === type)) continue;
    const fallback = TARGETS.general.find((target) => target.args[1] === type);
    if (fallback) filtered.push(fallback);
  }
  return filtered.length ? filtered : profile;
}

function parseArgs(argv) {
  const opts = {
    prune: false,
    force: false,
    verbose: false,
    timeoutMs: DEFAULT_TIMEOUT_MS,
    totalMs: DEFAULT_TOTAL_MS,
    provider: null,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--prune') opts.prune = true;
    else if (arg === '--force') opts.force = true;
    else if (arg === '--verbose') opts.verbose = true;
    else if (arg === '--timeout') {
      const value = Number(argv[++i]);
      if (!Number.isFinite(value) || value <= 0) throw new Error('--timeout requires a positive number of milliseconds');
      opts.timeoutMs = value;
    } else if (arg === '--total-timeout') {
      const value = Number(argv[++i]);
      if (!Number.isFinite(value) || value <= 0) throw new Error('--total-timeout requires a positive number of milliseconds');
      opts.totalMs = value;
    } else if (arg === '--provider') {
      opts.provider = argv[++i];
      if (!opts.provider) throw new Error('--provider requires a provider id');
    } else {
      throw new Error(`Unknown option: ${arg}`);
    }
  }
  return opts;
}

function truncate(text, max = 300) {
  const s = String(text || '').replace(/\s+/g, ' ').trim();
  return s.length > max ? `${s.slice(0, max - 3)}...` : s;
}

function runWorker(payload) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [__filename, '--worker'], {
      cwd: ROOT,
      env: { ...process.env, PROVIDER_TEST_PAYLOAD: JSON.stringify(payload) },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    let timedOut = false;
    const killMs = (payload.timeoutMs + 45000) * payload.targets.length + 5000;
    const timer = setTimeout(() => {
      timedOut = true;
      try { child.kill('SIGKILL'); } catch (_) {}
    }, killMs);

    child.stdout.on('data', (chunk) => { stdout += chunk; });
    child.stderr.on('data', (chunk) => { stderr += chunk; });
    child.on('error', (err) => {
      clearTimeout(timer);
      resolve({ ok: false, hardTimeout: false, error: `spawn failed: ${err.message}` });
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      const marker = stdout.lastIndexOf('__RESULT__');
      if (marker !== -1) {
        try {
          return resolve(JSON.parse(stdout.slice(marker + '__RESULT__'.length)));
        } catch (_) {}
      }
      resolve({
        ok: false,
        hardTimeout: timedOut,
        error: timedOut ? `provider process exceeded ${killMs}ms` : truncate(stderr || stdout || `process exited with code ${code}`),
      });
    });
  });
}

async function testProvider(entry, opts) {
  return runWorker({
    id: entry.id,
    filename: entry.filename,
    targets: targetsFor(entry),
    timeoutMs: opts.timeoutMs,
    totalMs: opts.totalMs,
  });
}

async function mapLimit(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;
  async function worker() {
    while (true) {
      const index = next++;
      if (index >= items.length) return;
      results[index] = await fn(items[index], index);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

function formatResult(entry, result) {
  if (result.error && !result.targets) {
    return `FAIL      ${entry.id.padEnd(12)} ${truncate(result.error)}`;
  }
  if (result.loadError) {
    return `FAIL      ${entry.id.padEnd(12)} load error: ${truncate(result.loadError)}`;
  }
  const parts = (result.targets || []).map((t) => {
    if (t.timeout) return `${t.label}=timeout >${t.timeoutMs}ms`;
    if (t.error && !t.total) return `${t.label}=error: ${truncate(t.error, 120)}`;
    const playable = `${t.valid}/${t.total} playable`;
    const lookup = t.lookupMs != null ? `lookup ${(t.lookupMs / 1000).toFixed(1)}s` : '';
    const first = t.firstPlayableMs != null ? `first ${(t.firstPlayableMs / 1000).toFixed(1)}s` : '';
    const timing = [lookup, first].filter(Boolean).join(', ');
    return `${t.label}=${playable}${timing ? ` (${timing})` : ''}${t.error ? ` · ${truncate(t.error, 80)}` : ''}`;
  });
  const totalMs = Math.max(0, ...(result.targets || []).map((t) => t.firstPlayableMs || t.lookupMs || t.ms || 0));
  const status = result.ok ? 'PASS      ' : 'FAIL      ';
  return `${status}${entry.id.padEnd(12)} ${(totalMs / 1000).toFixed(1)}s  ${parts.join(', ')}`;
}

function updateReadme(manifest) {
  if (!fs.existsSync(README_PATH)) return;
  let readme = fs.readFileSync(README_PATH, 'utf8');
  const rows = manifest.scrapers.map((p) => `| ${p.name} | \`${p.id}\` | ${p.supportedTypes.join(', ')} |`).join('\n');
  const table = `\`manifest.json\` lists **${manifest.scrapers.length}** providers:\n\n| Provider | ID | Types |\n| --- | --- | --- |\n${rows}`;
  const pattern = /`manifest\.json` lists \*\*\d+\*\* providers:[\s\S]*?(?=\n\n>|\n\n##|$)/;
  if (pattern.test(readme)) readme = readme.replace(pattern, table);
  fs.writeFileSync(README_PATH, readme);
}

function pruneProviders(manifest, results) {
  const failed = results.filter((r) => !r.result.ok).map((r) => r.entry);
  if (failed.length === 0) return [];
  const failedIds = new Set(failed.map((p) => p.id));
  manifest.scrapers = manifest.scrapers.filter((p) => !failedIds.has(p.id));
  fs.writeFileSync(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`);
  for (const provider of failed) {
    if (provider.filename && provider.filename.startsWith('providers/')) {
      const filePath = path.join(ROOT, provider.filename);
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    }
    const sourcePath = path.join(ROOT, 'src', 'providers', `${provider.id}.js`);
    if (fs.existsSync(sourcePath)) fs.unlinkSync(sourcePath);
  }
  updateReadme(manifest);
  return failed;
}

async function workerMain() {
  const payload = JSON.parse(process.env.PROVIDER_TEST_PAYLOAD || '{}');
  const logs = [];
  const write = (...args) => {
    if (logs.length < 80) logs.push(args.map((a) => (typeof a === 'string' ? a : String(a))).join(' '));
  };
  console.log = write;
  console.warn = write;
  console.error = write;
  console.info = write;

  globalThis.SCRAPER_SETTINGS = {
    timeoutMs: payload.timeoutMs,
    onlyLatinSpanish: true,
  };

  let mod;
  try {
    mod = require(path.join(ROOT, payload.filename));
  } catch (err) {
    process.stdout.write(`__RESULT__${JSON.stringify({ ok: false, loadError: err && err.message ? err.message : String(err), logs })}`);
    process.exit(0);
  }
  if (!mod || typeof mod.getStreams !== 'function') {
    process.stdout.write(`__RESULT__${JSON.stringify({ ok: false, loadError: 'getStreams is not exported', logs })}`);
    process.exit(0);
  }
  if (mod.getStreams.__BUDGET_WRAPPED__ !== true) {
    process.stdout.write(`__RESULT__${JSON.stringify({ ok: false, loadError: 'getStreams is missing the hard deadline wrapper', logs })}`);
    process.exit(0);
  }

  const targets = [];
  for (const target of payload.targets) {
    const started = Date.now();
    let timer;
    const timeoutPromise = new Promise((resolve) => {
      timer = setTimeout(() => resolve({ __timeout: true }), payload.timeoutMs);
    });
    let outcome;
    try {
      const call = Promise.resolve().then(() => mod.getStreams(...target.args));
      outcome = await Promise.race([
        call.then((value) => ({ value })),
        timeoutPromise.then((v) => v),
      ]);
    } catch (err) {
      outcome = { error: err && err.message ? err.message : String(err) };
    } finally {
      clearTimeout(timer);
    }

    const lookupMs = Date.now() - started;
    if (outcome && outcome.__timeout) {
      targets.push({
        label: target.label, type: target.args[1], ok: false, timeout: true, timeoutMs: payload.timeoutMs,
        lookupMs, ms: lookupMs, totalMs: 0,
      });
    } else if (outcome && outcome.error) {
      targets.push({
        label: target.label, type: target.args[1], ok: false, error: outcome.error,
        lookupMs, ms: lookupMs, totalMs: 0,
      });
    } else if (!Array.isArray(outcome && outcome.value)) {
      targets.push({
        label: target.label, type: target.args[1], ok: false, error: 'non-array result',
        lookupMs, ms: lookupMs, totalMs: 0,
      });
    } else {
      const streams = outcome.value;
      const checks = new Array(streams.length);
      let firstPlayableMs = null;
      await mapLimit(streams, STREAM_CONCURRENCY, async (stream, index) => {
        // The first-playable gate applies to the first playable stream. Secondary streams
        // get the normal probe timeout so a valid slow mirror is not marked
        // invalid just because the provider returned several streams.
        const check = await validateStream(stream, { timeoutMs: PROBE_TIMEOUT_MS });
        checks[index] = check;
        if (check.ok && firstPlayableMs == null) firstPlayableMs = Date.now() - started;
      });
      const invalid = [];
      const details = [];
      for (let i = 0; i < streams.length; i++) {
        const stream = streams[i];
        const check = checks[i] || { ok: false, error: 'validation missing' };
        const item = {
          ok: check.ok,
          url: truncate(stream && stream.url, 240),
          title: truncate(stream && (stream.title || stream.name), 100),
          kind: check.kind || '',
          duration: check.duration != null ? Math.round(check.duration) : null,
          bytes: check.bytes || 0,
          ms: check.ms || 0,
          error: check.error || '',
        };
        details.push(item);
        if (!check.ok) invalid.push({ url: item.url, title: item.title, error: item.error });
      }
      const valid = checks.filter((check) => check && check.ok).length;
      const allValid = valid === streams.length;
      const withinSpeed = firstPlayableMs != null && firstPlayableMs <= payload.totalMs;
      let error = '';
      if (valid === 0) error = 'no playable streams';
      else if (!allValid) error = `${invalid.length} invalid stream(s)`;
      else if (!withinSpeed) error = `first playable >${payload.totalMs}ms`;
      targets.push({
        label: target.label,
        type: target.args[1],
        ok: valid > 0 && allValid && withinSpeed,
        count: valid,
        valid,
        total: streams.length,
        lookupMs,
        ms: lookupMs,
        firstPlayableMs,
        totalMs: firstPlayableMs || 0,
        invalid,
        streams: details,
        error,
      });
    }
  }

  const declaredTypes = [...new Set(payload.targets.map((target) => target.args[1]))];
  const healthy = declaredTypes.every((type) => targets.some((target) => target.type === type && target.ok));
  const result = {
    ok: targets.length > 0 && healthy,
    targets,
    logs,
  };
  process.stdout.write(`__RESULT__${JSON.stringify(result)}`);
  process.exit(0);
}

async function main() {
  if (process.argv[2] === '--worker') return workerMain();

  const probe = spawnSync('ffprobe', ['-version'], { stdio: 'ignore' });
  if (probe.error || probe.status !== 0) {
    throw new Error('ffprobe is required to verify providers (install ffmpeg)');
  }

  const opts = parseArgs(process.argv.slice(2));
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  let entries = manifest.scrapers;
  if (opts.provider) {
    const wanted = new Set(opts.provider.split(',').map((s) => s.trim()).filter(Boolean));
    entries = entries.filter((p) => wanted.has(p.id));
    if (entries.length === 0) throw new Error(`Provider not found in manifest: ${opts.provider}`);
  }

  console.log(`Testing ${entries.length} provider(s), lookup <=${opts.timeoutMs}ms, first playable <=${opts.totalMs}ms...\n`);
  const results = await mapLimit(entries, CONCURRENCY, async (entry) => ({
    entry,
    result: await testProvider(entry, opts),
  }));

  for (const { entry, result } of results) {
    console.log(formatResult(entry, result));
    if (opts.verbose && result.targets) {
      for (const target of result.targets) {
        for (const stream of target.streams || []) {
          const meta = [stream.kind, stream.duration != null ? `${stream.duration}s` : '', stream.bytes ? `${Math.round(stream.bytes / 1024 / 1024)}MB` : '']
            .filter(Boolean).join(' ');
          const line = `${target.label} ${stream.ok ? 'OK ' : 'BAD'} ${meta}${stream.error ? ` · ${stream.error}` : ''} · ${stream.url}`;
          console.log(`    | ${truncate(line, 300)}`);
        }
        for (const bad of target.invalid || []) {
          if (!(target.streams || []).length) console.log(`    | ${target.label} invalid: ${bad.error} ${bad.url}`);
        }
      }
    }
    if (opts.verbose && result.logs && result.logs.length) {
      for (const line of result.logs.slice(-10)) console.log(`    | ${line}`);
    }
  }

  const failed = results.filter((r) => !r.result.ok).map((r) => r.entry);
  const passed = results.length - failed.length;
  console.log(`\n${passed} healthy, ${failed.length} failing.`);

  if (opts.prune && failed.length > 0) {
    if (failed.length === results.length && results.length > 1 && !opts.force) {
      console.error('Refusing to prune every tested provider (looks like a network/outage issue). Re-run with --force to override.');
      process.exitCode = 1;
      return;
    }
    const removed = pruneProviders(manifest, results);
    console.log(`Removed: ${removed.map((p) => p.id).join(', ')}`);
  } else if (!opts.prune && failed.length > 0) {
    console.log('Provider verification failed. Fix the providers or run with --prune to remove them.');
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err && err.message ? err.message : String(err));
  process.exit(1);
});
