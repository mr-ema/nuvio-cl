'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const SAMPLE_BYTES = 128 * 1024;
const MIN_DURATION_SEC = 300;
const MIN_MP4_BYTES = 15 * 1024 * 1024;
const DEFAULT_TIMEOUT_MS = 6000;

function remaining(deadline) {
  return Math.max(250, deadline - Date.now());
}

function cleanHeaders(stream, forProbe) {
  const headers = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    Accept: '*/*',
  };
  for (const [key, value] of Object.entries((stream && stream.headers) || {})) {
    if (value === undefined || value === null) continue;
    if (/^(range|content-length|accept-encoding|connection|host)$/i.test(key)) continue;
    headers[key] = String(value).replace(/[\r\n]/g, ' ').trim();
  }
  if (!forProbe) headers.Range = `bytes=0-${SAMPLE_BYTES - 1}`;
  return headers;
}

async function readSample(res, maxBytes) {
  if (!res.body) return Buffer.alloc(0);
  const reader = res.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    while (size < maxBytes) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      const take = value.subarray(0, maxBytes - size);
      chunks.push(Buffer.from(take));
      size += take.length;
    }
  } finally {
    try { await reader.cancel(); } catch (_) {}
  }
  return Buffer.concat(chunks);
}

function totalSize(res) {
  const range = res.headers.get('content-range') || '';
  const m = range.match(/\/(\d+)\s*$/);
  if (m) return Number(m[1]);
  const len = Number(res.headers.get('content-length') || 0);
  return Number.isFinite(len) ? len : 0;
}

async function fetchSample(url, headers, deadline, maxBytes = SAMPLE_BYTES) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), remaining(deadline));
  try {
    const res = await fetch(url, { headers, redirect: 'follow', signal: controller.signal });
    const sample = await readSample(res, maxBytes);
    return { res, sample, finalUrl: res.url || url, bytes: totalSize(res) };
  } finally {
    clearTimeout(timer);
  }
}

async function fetchText(url, headers, deadline) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), remaining(deadline));
  try {
    const res = await fetch(url, { headers, redirect: 'follow', signal: controller.signal });
    if (!res.ok) throw new Error(`playlist HTTP ${res.status}`);
    const text = await res.text();
    return { text, finalUrl: res.url || url };
  } finally {
    clearTimeout(timer);
  }
}

function ffprobe(target, headers, timeoutMs) {
  return new Promise((resolve) => {
    const local = !/^https?:\/\//i.test(target);
    const clean = cleanHeaders({ headers }, true);
    const userAgent = clean['User-Agent'] || 'Mozilla/5.0';
    delete clean['User-Agent'];
    const args = ['-v', 'error', '-rw_timeout', String(Math.max(1000, timeoutMs) * 1000)];
    if (!local) {
      args.push('-user_agent', userAgent);
      const block = Object.entries(clean).map(([k, v]) => `${k}: ${v}`).join('\r\n');
      if (block) args.push('-headers', `${block}\r\n`);
    }
    args.push('-show_entries', 'format=duration:stream=codec_type,codec_name', '-of', 'json', target);
    const child = spawn('ffprobe', args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(value);
    };
    const timer = setTimeout(() => {
      try { child.kill('SIGKILL'); } catch (_) {}
      finish({ ok: false, timedOut: true, error: 'ffprobe timeout' });
    }, Math.max(500, timeoutMs));
    child.stdout.on('data', (chunk) => { stdout += chunk; });
    child.stderr.on('data', (chunk) => { stderr += chunk; });
    child.on('error', (err) => finish({ ok: false, error: err.message }));
    child.on('close', () => {
      let parsed = null;
      try { parsed = JSON.parse(stdout || '{}'); } catch (_) {}
      const streams = (parsed && parsed.streams) || [];
      const video = streams.find((s) => s.codec_type === 'video');
      const audio = streams.find((s) => s.codec_type === 'audio');
      const duration = Number(parsed && parsed.format && parsed.format.duration);
      const error = stderr.trim().replace(/\s+/g, ' ').slice(0, 240);
      finish({
        ok: !!video,
        video: video ? video.codec_name : '',
        audio: audio ? audio.codec_name : '',
        duration: Number.isFinite(duration) ? duration : null,
        error: video ? '' : (error || 'no video stream'),
      });
    });
  });
}

async function probeLocalSample(sample, deadline) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nuvio-probe-'));
  const file = path.join(dir, 'sample.mp4');
  try {
    fs.writeFileSync(file, sample);
    return await ffprobe(file, {}, Math.min(remaining(deadline), 4000));
  } finally {
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {}
  }
}

function parseDuration(value) {
  return /^#EXTINF:\s*([\d.]+)/i.test(value) ? Number(value.replace(/^#EXTINF:\s*/i, '').split(',')[0]) : 0;
}

async function validateHls(stream, url, headers, deadline, firstText) {
  let current = url;
  let text = firstText;
  for (let depth = 0; depth < 3; depth++) {
    if (!/^\s*#EXTM3U/i.test(text)) return { ok: false, error: 'HLS playlist missing #EXTM3U' };
    const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    let variant = null;
    let bestBandwidth = -1;
    for (let i = 0; i < lines.length; i++) {
      if (!/^#EXT-X-STREAM-INF:/i.test(lines[i])) continue;
      const bwMatch = lines[i].match(/BANDWIDTH=(\d+)/i);
      const bw = bwMatch ? Number(bwMatch[1]) : 0;
      let next = '';
      for (let j = i + 1; j < lines.length; j++) {
        if (!lines[j].startsWith('#')) { next = lines[j]; break; }
      }
      if (next && bw >= bestBandwidth) {
        bestBandwidth = bw;
        variant = next;
      }
    }
    if (variant) {
      current = new URL(variant, current).href;
      const next = await fetchText(current, headers, deadline);
      current = next.finalUrl;
      text = next.text;
      continue;
    }

    let duration = 0;
    let segments = 0;
    let firstSegment = '';
    let suspiciousSegment = '';
    for (const line of lines) {
      if (line.startsWith('#EXTINF:')) {
        duration += parseDuration(line);
        segments++;
      } else if (!line.startsWith('#')) {
        if (!firstSegment) firstSegment = line;
        if (/ad[-_]?site|\.(?:png|jpe?g|webp|gif|image)(?:\?|#|$)/i.test(line)) suspiciousSegment = line;
      }
    }
    if (!firstSegment || !segments) return { ok: false, error: 'HLS playlist has no media segments' };
    if (duration < MIN_DURATION_SEC) return { ok: false, error: `HLS too short (${duration.toFixed(1)}s)` };
    if (suspiciousSegment) return { ok: false, error: 'HLS playlist contains image/ad segments' };

    const segUrl = new URL(firstSegment, current).href;
    const segHeaders = Object.assign({}, headers, { Range: 'bytes=0-1023' });
    const seg = await fetchSample(segUrl, segHeaders, deadline, 64 * 1024);
    if (seg.res.status !== 200 && seg.res.status !== 206) return { ok: false, error: `HLS segment HTTP ${seg.res.status}` };
    if (!seg.sample.length) return { ok: false, error: 'HLS segment is empty' };
    const segType = (seg.res.headers.get('content-type') || '').toLowerCase();
    if (/^(image|text)\/|application\/(json|xml)/i.test(segType)) {
      return { ok: false, error: `HLS segment not media (${segType})` };
    }
    return {
      ok: true,
      kind: 'hls',
      duration,
      video: '',
      audio: '',
      bytes: 0,
    };
  }
  return { ok: false, error: 'HLS nested playlist too deep' };
}

async function validateStream(stream, options = {}) {
  const timeoutMs = Number(options.timeoutMs) || DEFAULT_TIMEOUT_MS;
  const started = Date.now();
  const deadline = started + timeoutMs;
  const fail = (error, extra = {}) => Object.assign({ ok: false, error, ms: Date.now() - started }, extra);

  if (!stream || typeof stream !== 'object') return fail('invalid stream object');
  if (stream.isEmbed === true) return fail('isEmbed');
  const url = String(stream.url || '');
  if (!/^https?:\/\//i.test(url)) return fail('non-http url');

  const fetchHeaders = cleanHeaders(stream, false);
  try {
    let first;
    try {
      first = await fetchSample(url, fetchHeaders, deadline);
    } catch (err) {
      return fail(err && err.name === 'AbortError' ? 'probe timeout' : (err && err.message) || String(err));
    }
    const { res, sample } = first;
    if (res.status !== 200 && res.status !== 206) {
      return fail(`HTTP ${res.status}`, { finalUrl: first.finalUrl });
    }
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    const headText = sample.subarray(0, 1024).toString('utf8').trimStart();
    if (/text\/html|application\/json|text\/xml/i.test(contentType)) {
      return fail(`not media (${contentType || 'no content-type'})`, { finalUrl: first.finalUrl });
    }
    const isHls = /mpegurl/i.test(contentType) || /^#EXTM3U/i.test(headText);
    const hasFtyp = sample.length >= 12 && sample.subarray(4, 8).toString('ascii') === 'ftyp';
    const looksMp4 = hasFtyp || /video\/(mp4|quicktime)/i.test(contentType) || /\.mp4(\?|#|$)/i.test(first.finalUrl);

    if (isHls) {
      let hlsText = /^#EXTM3U/i.test(headText) && sample.length < SAMPLE_BYTES ? sample.toString('utf8') : '';
      if (!hlsText) {
        try {
          const playlist = await fetchText(first.finalUrl, cleanHeaders(stream, true), deadline);
          hlsText = playlist.text;
          first.finalUrl = playlist.finalUrl;
        } catch (err) {
          return fail(`HLS playlist failed: ${err.message}`, { finalUrl: first.finalUrl });
        }
      }
      const result = await validateHls(stream, first.finalUrl, cleanHeaders(stream, true), deadline, hlsText);
      return Object.assign({ ms: Date.now() - started, finalUrl: first.finalUrl }, result);
    }

    if (looksMp4) {
      if (!hasFtyp) {
        return fail(`not MP4 (missing ftyp, ${contentType || 'no content-type'})`, { finalUrl: first.finalUrl });
      }
      const hasMoov = sample.indexOf(Buffer.from('moov')) > 0;
      const bytes = first.bytes;
      if (hasMoov) {
        const fp = await probeLocalSample(sample, deadline);
        if (fp.ok && fp.duration != null && fp.duration < MIN_DURATION_SEC) {
          return fail(`MP4 too short (${fp.duration.toFixed(1)}s)`, { finalUrl: first.finalUrl, duration: fp.duration });
        }
        if (fp.ok && fp.duration != null && fp.duration >= MIN_DURATION_SEC) {
          return {
            ok: true, kind: 'mp4', duration: fp.duration, video: fp.video,
            audio: fp.audio || '', bytes, ms: Date.now() - started, finalUrl: first.finalUrl,
          };
        }
      }
      if (bytes >= MIN_MP4_BYTES) {
        return {
          ok: true, kind: 'mp4', duration: null, video: '', audio: '',
          bytes, note: hasMoov ? 'large MP4 (probe inconclusive)' : 'large MP4 (moov after sample)',
          ms: Date.now() - started, finalUrl: first.finalUrl,
        };
      }
      return fail(`MP4 too small or unreadable (${Math.round(bytes / 1024)} KB)`, { finalUrl: first.finalUrl });
    }

    if (/^(video|audio)\//i.test(contentType)) {
      const fp = await ffprobe(first.finalUrl, cleanHeaders(stream, true), Math.min(remaining(deadline), 5000));
      if (!fp.ok) return fail(`video check failed: ${fp.error}`, { finalUrl: first.finalUrl });
      if (fp.duration != null && fp.duration < MIN_DURATION_SEC) {
        return fail(`video too short (${fp.duration.toFixed(1)}s)`, { finalUrl: first.finalUrl, duration: fp.duration });
      }
      return {
        ok: true, kind: 'other', duration: fp.duration, video: fp.video,
        audio: fp.audio || '', bytes: first.bytes, ms: Date.now() - started, finalUrl: first.finalUrl,
      };
    }

    return fail(`not media (${contentType || 'no content-type'})`, { finalUrl: first.finalUrl });
  } catch (err) {
    return fail(err && err.name === 'AbortError' ? 'probe timeout' : (err && err.message) || String(err));
  }
}

module.exports = {
  validateStream,
  MIN_DURATION_SEC,
  MIN_MP4_BYTES,
  DEFAULT_TIMEOUT_MS,
};
