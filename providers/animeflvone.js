// AnimeFLV.one provider for Nuvio.
//
// Searches the site directly, reads the encrypted option list from each episode
// page, and only keeps hosts that resolve to direct media (Uqload HLS and
// MixDrop MP4). Embed-only hosts are ignored.

var FUENTE = "AnimeFLV.one";
var BASE = "https://vww.animeflv.one";
var TMDB_KEY = "439c478a771f35c05022f9feabcca01c";
var UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36";
var HEADERS = {
  "User-Agent": UA,
  "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "es-MX,es;q=0.9",
  "Referer": BASE + "/"
};

function log(msg) {
  try { console.log("[AnimeFLV.one] " + msg); } catch (e) {}
}

function normalize(value) {
  return String(value || "").toLowerCase().normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ").trim();
}

function decodeHtml(value) {
  return String(value || "").replace(/<[^>]+>/g, " ")
    .replace(/&amp;|&#0?38;|&#x26;/gi, "&").replace(/&quot;|&#0?34;/gi, '"')
    .replace(/&#0?39;|&#x27;/gi, "'").replace(/\s+/g, " ").trim();
}

function seasonOf(title) {
  var s = String(title || "");
  var m = s.match(/(\d+)\s*(?:nda|da|ra|ta|st|nd|rd|th)\s+temporada/i) ||
    s.match(/temporada\s*(\d+)/i) ||
    s.match(/season\s*(\d+)/i) ||
    s.match(/(\d+)\s*(?:st|nd|rd|th)\s+season/i);
  return m ? parseInt(m[1], 10) : 0;
}

function stripSeason(title) {
  return String(title || "")
    .replace(/\b\d+\s*(?:nda|da|ra|ta|st|nd|rd|th)?\s+temporada\b/gi, " ")
    .replace(/\btemporada\s*\d+\b/gi, " ")
    .replace(/\bseason\s*\d+\b/gi, " ")
    .replace(/\b\d+\s*(?:st|nd|rd|th)\s+season\b/gi, " ");
}

function getTmdbInfo(tmdbId, mediaType) {
  var kind = mediaType === "movie" ? "movie" : "tv";
  var base = "https://api.themoviedb.org/3/" + kind + "/" + encodeURIComponent(String(tmdbId)) +
    "?api_key=" + TMDB_KEY + "&language=";
  return Promise.all([base + "es-MX", base + "en-US"].map(function (url) {
    return fetch(url, { headers: { "User-Agent": UA, "Accept": "application/json" } })
      .then(function (res) { return res && res.ok ? res.json() : null; })
      .catch(function () { return null; });
  })).then(function (parts) {
    var titles = [];
    for (var i = 0; i < parts.length; i++) {
      var data = parts[i];
      if (!data) continue;
      var values = kind === "movie" ? [data.title, data.original_title] : [data.name, data.original_name];
      for (var j = 0; j < values.length; j++) {
        var title = String(values[j] || "").trim();
        if (title && titles.indexOf(title) === -1) titles.push(title);
      }
    }
    return titles;
  });
}

function searchSite(query) {
  var url = BASE + "/animes?buscar=" + encodeURIComponent(query).replace(/%20/g, "+");
  return fetch(url, { headers: HEADERS, redirect: "follow" })
    .then(function (res) { return res && res.ok ? res.text() : ""; })
    .then(function (html) {
      var out = [];
      var seen = {};
      var re = /<h3[^>]*>\s*<a href="(?:\.\/|\/)?anime\/([^"?#]+)"[^>]*>([\s\S]*?)<\/a>\s*<\/h3>/gi;
      var m;
      while ((m = re.exec(html))) {
        var slug = decodeURIComponent(m[1]);
        if (!slug || seen[slug]) continue;
        seen[slug] = true;
        out.push({ slug: slug, title: decodeHtml(m[2]) });
      }
      return out;
    }).catch(function () { return []; });
}

function searchCandidates(titles) {
  return Promise.all(titles.map(searchSite)).then(function (groups) {
    var out = [];
    var seen = {};
    for (var i = 0; i < groups.length; i++) {
      for (var j = 0; j < groups[i].length; j++) {
        var item = groups[i][j];
        if (!item.slug || seen[item.slug]) continue;
        seen[item.slug] = true;
        out.push(item);
      }
    }
    return out;
  });
}

function scoreCandidate(candidate, titles, mediaType, season) {
  var clean = normalize(stripSeason(candidate.title));
  var slug = normalize(candidate.slug);
  var best = 0;
  for (var i = 0; i < titles.length; i++) {
    var wanted = normalize(titles[i]);
    if (!wanted || !clean) continue;
    var score = 0;
    if (clean === wanted) score = 100;
    else if (clean.indexOf(wanted) !== -1 || wanted.indexOf(clean) !== -1) score = 60;
    else if (slug.indexOf(wanted.replace(/\s+/g, "-")) !== -1) score = 55;
    else {
      var a = clean.split(" ").filter(Boolean);
      var b = wanted.split(" ").filter(Boolean);
      if (a.length && b.length) {
        var common = 0;
        for (var x = 0; x < a.length; x++) if (b.indexOf(a[x]) !== -1) common++;
        score = Math.round((common / Math.max(a.length, b.length)) * 45);
      }
    }
    if (score > best) best = score;
  }
  if (!best) return 0;
  if (mediaType === "tv") {
    var wantedSeason = Number(season) || 1;
    var candidateSeason = seasonOf(candidate.title) || seasonOf(candidate.slug);
    if (candidateSeason && candidateSeason === wantedSeason) best += 25;
    else if (candidateSeason && candidateSeason !== wantedSeason) best -= 100;
    else if (wantedSeason === 1) best += 10;
    else best -= 40;
  } else if (/movie|pelicula|film/i.test(candidate.title + " " + candidate.slug)) {
    best += 15;
  }
  return best;
}

function fetchText(url, options) {
  return fetch(url, options || { headers: HEADERS, redirect: "follow" })
    .then(function (res) {
      if (!res || !res.ok) throw new Error("HTTP " + (res ? res.status : "?"));
      return res.text();
    });
}

function getAnimeSlug(pageUrl) {
  return fetchText(pageUrl).then(function (html) {
    var slug = (html.match(/data-sl="([^"]+)"/) || [])[1];
    return slug || "";
  }).catch(function () { return ""; });
}

function getOptionsOnce(episodeUrl) {
  return fetchText(episodeUrl).then(function (html) {
    var token = (html.match(/data-encrypt="([^"]+)"/) || [])[1] || "";
    if (!token) return [];
    return fetch(BASE + "/flv", {
      method: "POST",
      headers: {
        "User-Agent": UA,
        "Accept": "*/*",
        "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
        "X-Requested-With": "XMLHttpRequest",
        "Referer": episodeUrl,
        "Origin": BASE
      },
      body: "acc=opt&i=" + encodeURIComponent(token),
      redirect: "follow"
    }).then(function (res) { return res && res.ok ? res.text() : ""; }).then(function (body) {
      var options = [];
      var seen = {};
      var re = /<li[^>]*encrypt="([0-9a-f]+)"[^>]*title="([^"]*)"/gi;
      var m;
      while ((m = re.exec(body))) {
        var url = hexToString(m[1]);
        if (!/^https?:\/\//i.test(url) || seen[url]) continue;
        seen[url] = true;
        options.push({ url: url, label: decodeHtml(m[2]) });
      }
      return options;
    });
  }).catch(function () { return []; });
}

function getOptions(episodeUrl) {
  var started = Date.now();
  return getOptionsOnce(episodeUrl).then(function (options) {
    if (options.length || Date.now() - started > 2500) return options;
    log("Reintentando opciones tras fallo rápido");
    return getOptionsOnce(episodeUrl);
  });
}

function hexToString(hex) {
  var out = "";
  for (var i = 0; i + 1 < hex.length; i += 2) out += String.fromCharCode(parseInt(hex.substr(i, 2), 16));
  return out;
}

function originOf(url) {
  var m = String(url || "").match(/^(https?:\/\/[^/]+)/i);
  return m ? m[1] : "";
}

function unpack(data) {
  var m = data.match(/eval\(function\(p,a,c,k,e,d?\)\{[\s\S]*?\}\('([\s\S]*?)',(\d+),(\d+),'([\s\S]*?)'\.split\('\|'\)/);
  if (!m) return "";
  var p = m[1];
  var a = parseInt(m[2], 10);
  var c = parseInt(m[3], 10);
  var k = m[4].split("|");
  while (c--) if (k[c]) p = p.replace(new RegExp("\\b" + c.toString(a) + "\\b", "g"), k[c]);
  return p;
}

function withTimeout(promise, ms) {
  if (typeof setTimeout !== "function") return promise;
  return Promise.race([
    promise,
    new Promise(function (resolve) { setTimeout(function () { resolve(null); }, ms); })
  ]);
}

function resolveMixdrop(embedUrl) {
  return fetch(embedUrl, {
    headers: { "User-Agent": UA, "Referer": "https://mxdrop.to/", "Accept": "text/html" },
    redirect: "follow"
  }).then(function (res) { return res && res.ok ? res.text() : ""; }).then(function (html) {
    var unpacked = unpack(html);
    if (!unpacked) return null;
    var wm = unpacked.match(/MDCore\.wurl\s*=\s*"([^"]+)"/);
    if (!wm) return null;
    var url = wm[1];
    if (url.indexOf("//") === 0) url = "https:" + url;
    else if (url.charAt(0) === "/") url = "https://mxdrop.to" + url;
    var qm = url.match(/[_-](\d{3,4})p/);
    return { url: url, quality: qm ? qm[1] + "p" : "HD", headers: { "User-Agent": UA, "Referer": "https://mxdrop.to/" } };
  }).catch(function () { return null; });
}

function resolveUqloadOnce(embedUrl) {
  return fetch(embedUrl, {
    headers: { "User-Agent": UA, "Referer": BASE + "/", "Accept": "text/html" },
    redirect: "follow"
  }).then(function (res) { return res && res.ok ? res.text() : ""; }).then(function (html) {
    var code = unpack(html) || html;
    var m = code.match(/file\s*:\s*["']([^"']+\.m3u8[^"']*)["']/i) ||
      code.match(/sources\s*:\s*\[[^\]]*file\s*:\s*["']([^"']+)["']/i);
    if (!m) return null;
    var url = m[1];
    if (url.indexOf("//") === 0) url = "https:" + url;
    else if (url.charAt(0) === "/") url = originOf(embedUrl) + url;
    var qm = url.match(/[_-](\d{3,4})p/);
    return { url: url, quality: qm ? qm[1] + "p" : "HD", headers: { "User-Agent": UA, "Referer": originOf(embedUrl) + "/" } };
  }).catch(function () { return null; });
}

function resolveUqload(embedUrl) {
  var started = Date.now();
  return resolveUqloadOnce(embedUrl).then(function (value) {
    if (value || Date.now() - started > 2200) return value;
    log("Reintentando Uqload tras fallo rápido");
    return resolveUqloadOnce(embedUrl);
  });
}

function resolveOption(option) {
  var low = option.url.toLowerCase();
  if (/mixdrop|mxdrop|d-s\.io/.test(low)) return resolveMixdrop(option.url).then(function (value) {
    if (value) value.server = "MixDrop";
    return value;
  });
  if (/uqload\./.test(low)) return resolveUqload(option.url).then(function (value) {
    if (value) value.server = "Uqload";
    return value;
  });
  return Promise.resolve(null);
}

function collectStreams(options, pageUrl) {
  var selected = options.filter(function (option) {
    return /mixdrop|mxdrop|d-s\.io|uqload\./i.test(option.url);
  });
  return Promise.all(selected.map(function (option) {
    return withTimeout(resolveOption(option), 4000).then(function (value) {
      if (!value || !value.url) return null;
      var server = value.server || "Online";
      return {
        name: FUENTE + " (" + server + ")",
        title: (value.quality || "HD") + " · Subtitulado · " + server,
        quality: value.quality || "HD",
        url: value.url,
        headers: value.headers || {},
      };
    }).catch(function () { return null; });
  })).then(function (list) {
    var out = [];
    var seen = {};
    for (var i = 0; i < list.length; i++) {
      var stream = list[i];
      if (!stream || !stream.url || seen[stream.url]) continue;
      seen[stream.url] = true;
      out.push(stream);
    }
    return out;
  });
}

function getStreams(tmdbId, mediaType, season, episode) {
  if (!tmdbId || (mediaType !== "movie" && mediaType !== "tv")) return Promise.resolve([]);
  if (mediaType === "tv" && (!season || !episode)) return Promise.resolve([]);
  return getTmdbInfo(tmdbId, mediaType).then(function (titles) {
    if (!titles.length) return [];
    return searchCandidates(titles).then(function (candidates) {
      var ranked = candidates.map(function (candidate) {
        return { candidate: candidate, score: scoreCandidate(candidate, titles, mediaType, season) };
      }).filter(function (entry) {
        return entry.score >= 35;
      }).sort(function (a, b) {
        return b.score - a.score;
      });
      if (!ranked.length) {
        log("Sin coincidencia para " + titles[0]);
        return [];
      }
      var chosen = ranked[0].candidate;
      var number = mediaType === "movie" ? 1 : (Number(episode) || 1);
      var episodeFor = function (slug) {
        return BASE + "/ver/" + encodeURIComponent(slug) + "-" + number;
      };
      var directUrl = episodeFor(chosen.slug);
      log("Elegido: " + chosen.title + " -> " + directUrl);
      return getOptions(directUrl).then(function (options) {
        if (options.length) return collectStreams(options, directUrl);
        // The search slug and the episode slug can differ on some entries.
        var animeUrl = BASE + "/anime/" + encodeURIComponent(chosen.slug);
        return getAnimeSlug(animeUrl).then(function (slug) {
          if (!slug || slug === chosen.slug) return [];
          var fallbackUrl = episodeFor(slug);
          log("Slug alterno: " + slug + " -> " + fallbackUrl);
          return getOptions(fallbackUrl).then(function (fallbackOptions) {
            if (!fallbackOptions.length) return [];
            return collectStreams(fallbackOptions, fallbackUrl);
          });
        });
      });
    });
  }).catch(function (err) {
    log("Error: " + ((err && err.message) || err));
    return [];
  });
}

module.exports = { getStreams: getStreams };

/* 10s lookup rule: always resolve within 9.4s, even if a request hangs. */
function __budgetGuard(original) {
  if (typeof original !== "function" || original.__BUDGET_WRAPPED__) return original;
  var wrapped = function () {
    var self = this;
    var args = arguments;
    var settings = typeof globalThis !== "undefined" ? globalThis.SCRAPER_SETTINGS : null;
    var configured = settings && Number(settings.timeoutMs);
    var limitMs = Number.isFinite(configured) && configured > 0 ? Math.min(configured, 9400) : 9400;
    var settled = false;
    var work = Promise.resolve().then(function () {
      return original.apply(self, args);
    }).then(function (result) {
      settled = true;
      return Array.isArray(result) ? result : [];
    }, function (err) {
      settled = true;
      try { console.log("[budget] " + (err && err.message ? err.message : err)); } catch (e) {}
      return [];
    });
    if (typeof setTimeout !== "function") return work;
    var deadline = Date.now() + limitMs;
    return Promise.race([
      work,
      new Promise(function (resolve) {
        function check() {
          if (settled) return;
          var remaining = deadline - Date.now();
          if (remaining <= 0) { resolve([]); return; }
          setTimeout(check, Math.min(200, remaining));
        }
        check();
      })
    ]);
  };
  wrapped.__BUDGET_WRAPPED__ = true;
  return wrapped;
}
module.exports.getStreams = __budgetGuard(module.exports.getStreams);
