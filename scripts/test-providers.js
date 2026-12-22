#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const MANIFEST_PATH = path.join(ROOT, 'manifest.json');
const README_PATH = path.join(ROOT, 'README.md');
const PROVIDERS_DIR = path.join(ROOT, 'providers');

const DEFAULT_TIMEOUT_MS = 12000;
const CONCURRENCY = 4;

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
};

const TARGET_PROFILES = {
  animeav1: 'anime',
  henaojara: 'anime',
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

function targetsFor(id) {
  return TARGETS[TARGET_PROFILES[id] || 'general'];
}

function parseArgs(argv) {
  const opts = { prune: false, force: false, verbose: false, timeoutMs: DEFAULT_TIMEOUT_MS, provider: null };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--prune') opts.prune = true;
    else if (arg === '--force') opts.force = true;
    else if (arg === '--verbose') opts.verbose = true;
    else if (arg === '--timeout') {
      const value = Number(argv[++i]);
      if (!Number.isFinite(value) || value <= 0) throw new Error('--timeout requires a positive number of milliseconds');
      opts.timeoutMs = value;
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
    const killMs = payload.timeoutMs * payload.targets.length + 5000;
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
    targets: targetsFor(entry.id),
    timeoutMs: opts.timeoutMs,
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
    if (t.error) return `${t.label}=error: ${truncate(t.error, 120)}`;
    if (!t.ok) return `${t.label}=0 streams`;
    return `${t.label}=${t.count} stream${t.count === 1 ? '' : 's'} (${(t.ms / 1000).toFixed(1)}s)`;
  });
  const totalMs = (result.targets || []).reduce((sum, t) => sum + (t.ms || 0), 0);
  const status = result.ok ? (result.degraded ? 'DEGRADED  ' : 'PASS      ') : 'FAIL      ';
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

    const ms = Date.now() - started;
    if (outcome && outcome.__timeout) {
      targets.push({ label: target.label, ok: false, timeout: true, timeoutMs: payload.timeoutMs, ms });
    } else if (outcome && outcome.error) {
      targets.push({ label: target.label, ok: false, error: outcome.error, ms });
    } else if (!Array.isArray(outcome && outcome.value)) {
      targets.push({ label: target.label, ok: false, error: 'non-array result', ms });
    } else {
      const count = outcome.value.length;
      targets.push({ label: target.label, ok: count > 0, count, ms });
    }
  }

  const passed = targets.filter((t) => t.ok).length;
  const result = {
    ok: passed > 0,
    degraded: passed > 0 && passed < targets.length,
    targets,
    logs,
  };
  process.stdout.write(`__RESULT__${JSON.stringify(result)}`);
  process.exit(0);
}

async function main() {
  if (process.argv[2] === '--worker') return workerMain();

  const opts = parseArgs(process.argv.slice(2));
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  let entries = manifest.scrapers;
  if (opts.provider) {
    const wanted = new Set(opts.provider.split(',').map((s) => s.trim()).filter(Boolean));
    entries = entries.filter((p) => wanted.has(p.id));
    if (entries.length === 0) throw new Error(`Provider not found in manifest: ${opts.provider}`);
  }

  console.log(`Testing ${entries.length} provider(s), timeout ${opts.timeoutMs}ms per target...\n`);
  const results = await mapLimit(entries, CONCURRENCY, async (entry) => ({
    entry,
    result: await testProvider(entry, opts),
  }));

  for (const { entry, result } of results) {
    console.log(formatResult(entry, result));
    if (opts.verbose && result.logs && result.logs.length) {
      for (const line of result.logs.slice(-10)) console.log(`    | ${line}`);
    }
  }

  const failed = results.filter((r) => !r.result.ok).map((r) => r.entry);
  const passed = results.length - failed.length;
  console.log(`\n${passed} working, ${failed.length} failing.`);

  if (opts.prune && failed.length > 0) {
    if (failed.length === results.length && results.length > 1 && !opts.force) {
      console.error('Refusing to prune every tested provider (looks like a network/outage issue). Re-run with --force to override.');
      process.exitCode = 1;
      return;
    }
    const removed = pruneProviders(manifest, results);
    console.log(`Removed: ${removed.map((p) => p.id).join(', ')}`);
  } else if (!opts.prune && failed.length > 0) {
    console.log('Run with --prune to remove failing providers.');
  }
}

main().catch((err) => {
  console.error(err && err.message ? err.message : String(err));
  process.exit(1);
});
