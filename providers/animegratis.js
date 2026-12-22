// AnimeGratis provider for Nuvio (animegratis.net).
//
// Uses the site's public search API and the player JSON embedded in each
// episode/movie page. Prefers direct Pixeldrain links and resolves the common
// Spanish-friendly hosts (OK.ru, VOE, StreamWish, MixDrop, VidHide, MP4Upload)
// in parallel. Every lookup is capped at 9.4s by the budget guard at the end.

var FUENTE = "AnimeGratis";
var BASE_URL = "https://animegratis.net";
var TMDB_API_KEY = "439c478a771f35c05022f9feabcca01c";
var UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36";
var HEADERS = {
  "User-Agent": UA,
  "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "es-MX,es;q=0.9",
  "Referer": BASE_URL + "/"
};

var __async = (__this, __arguments, generator) => {
  return new Promise((resolve, reject) => {
    var fulfilled = (value) => {
      try {
        step(generator.next(value));
      } catch (e) {
        reject(e);
      }
    };
    var rejected = (value) => {
      try {
        step(generator.throw(value));
      } catch (e) {
        reject(e);
      }
    };
    var step = (x) => x.done ? resolve(x.value) : Promise.resolve(x.value).then(fulfilled, rejected);
    step((generator = generator.apply(__this, __arguments)).next());
  });
};

function getOrigin(u) {
  var m = (u || "").match(/^(https?:\/\/[^/]+)/i);
  return m ? m[1] : "";
}
function resolveUrl(rel, base) {
  if (!rel)
    return base;
  if (/^https?:\/\//i.test(rel))
    return rel;
  var o = getOrigin(base);
  if (!o)
    return rel;
  if (rel.charAt(0) === "/")
    return o + rel;
  var b = (base || "").split("?")[0];
  if (b.charAt(b.length - 1) !== "/")
    b = b.substring(0, b.lastIndexOf("/") + 1);
  return b + rel;
}
function inferQuality(url) {
  if (!url)
    return "HD";
  var tierMap = null;
  if (url.indexOf("vimeos") !== -1)
    tierMap = { h: "720p", n: "480p" };
  else if (url.indexOf("goodstream") !== -1)
    tierMap = { x: "1080p", h: "720p", n: "480p", l: "360p" };
  else if (url.indexOf("cloudwindow-route") !== -1)
    tierMap = { n: "720p", l: "360p" };
  else if (url.indexOf("vidhide") !== -1 || url.indexOf("dintezuvio") !== -1)
    tierMap = { n: "720p", l: "480p" };
  else if (url.indexOf("premilkyway") !== -1 || url.indexOf("hlswish") !== -1 || url.indexOf("vibuxer") !== -1 || url.indexOf("streamwish") !== -1)
    tierMap = { x: "1080p", h: "1080p", n: "720p", l: "480p" };
  if (tierMap) {
    var tierMatch = url.match(/_,([a-z,]+),\.urlset/);
    if (tierMatch) {
      var tiers = tierMatch[1].split(",").filter(Boolean);
      var prio = ["x", "o", "h", "n", "l"];
      for (var i = 0; i < prio.length; i++) {
        if (tiers.indexOf(prio[i]) !== -1 && tierMap[prio[i]])
          return tierMap[prio[i]];
      }
    }
  }
  var numMatch = url.match(/[_\-\/](\d{3,4})p/);
  if (numMatch)
    return numMatch[1] + "p";
  return "HD";
}
function b64toString(str) {
  try {
    return atob(str);
  } catch (e) {
    return null;
  }
}
function voeDecode(ct, luts) {
  try {
    var rawLuts = luts.replace(/^\[|\]$/g, "").split("','").map(function(s) { return s.replace(/^'+|'+$/g, ""); });
    var escapedLuts = rawLuts.map(function(i) { return i.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); });
    var txt = "";
    for (var ci = 0; ci < ct.length; ci++) {
      var ch = ct[ci];
      var x = ch.charCodeAt(0);
      if (x > 64 && x < 91)
        x = (x - 52) % 26 + 65;
      else if (x > 96 && x < 123)
        x = (x - 84) % 26 + 97;
      txt += String.fromCharCode(x);
    }
    for (var p = 0; p < escapedLuts.length; p++)
      txt = txt.replace(new RegExp(escapedLuts[p], "g"), "_");
    txt = txt.split("_").join("");
    var decoded1 = b64toString(txt);
    if (!decoded1)
      return null;
    var step4 = "";
    for (var i = 0; i < decoded1.length; i++)
      step4 += String.fromCharCode((decoded1.charCodeAt(i) - 3 + 256) % 256);
    var finalStr = b64toString(step4.split("").reverse().join(""));
    if (!finalStr)
      return null;
    return JSON.parse(finalStr);
  } catch (e) {
    return null;
  }
}
function resolveVoe(embedUrl) {
  return __async(this, null, function* () {
    try {
      var pageResp = yield fetch(embedUrl, {
        headers: { "User-Agent": UA, "Accept": "text/html", "Referer": embedUrl },
        redirect: "follow"
      });
      if (!pageResp.ok)
        throw new Error(`HTTP ${pageResp.status}`);
      var data = yield pageResp.text();
      if (/permanentToken/i.test(data)) {
        var m2 = data.match(/window\.location\.href\s*=\s*'([^']+)'/i);
        if (m2) {
          var r2 = yield fetch(m2[1], { headers: { "User-Agent": UA, "Referer": embedUrl }, redirect: "follow" });
          if (r2.ok)
            data = yield r2.text();
        }
      }
      var rMain = data.match(/json">\s*\[\s*['"]([^'"]+)['"]\s*\]<\/script>\s*<script[^>]*src=['"]([^'"]+)['"]/i);
      if (rMain) {
        var loaderUrl = rMain[2].indexOf("http") === 0 ? rMain[2] : resolveUrl(rMain[2], embedUrl);
        var jsData = yield fetch(loaderUrl, { headers: { "User-Agent": UA, "Referer": embedUrl }, redirect: "follow" }).then(function(r) { return r.ok ? r.text() : ""; });
        var replMatch = jsData.match(/(\[(?:'[^']{1,10}'[\s,]*){4,12}\])/i) || jsData.match(/(\[(?:"[^"]{1,10}"[,\s]*){4,12}\])/i);
        if (replMatch) {
          var decoded = voeDecode(rMain[1], replMatch[1]);
          if (decoded && (decoded.source || decoded.direct_access_url)) {
            var url = decoded.source || decoded.direct_access_url;
            return { url: url, quality: inferQuality(url), headers: { Referer: embedUrl } };
          }
        }
      }
      var matches = [];
      var re1 = /(?:mp4|hls)'\s*:\s*'([^']+)'/gi;
      var re2 = /(?:mp4|hls)"\s*:\s*"([^"]+)"/gi;
      var m;
      while ((m = re1.exec(data)) !== null)
        matches.push(m[1]);
      while ((m = re2.exec(data)) !== null)
        matches.push(m[1]);
      for (var i = 0; i < matches.length; i++) {
        var url2 = matches[i];
        if (url2.indexOf("aHR0") === 0) {
          try {
            url2 = atob(url2);
          } catch (e) {
          }
        }
        return { url: url2, quality: inferQuality(url2), headers: { Referer: embedUrl } };
      }
      return null;
    } catch (err) {
      return null;
    }
  });
}
function unpackGeneric(data) {
  var m = data.match(/eval\(function\(p,a,c,k,e,d?\)\{[\s\S]*?\}\('([\s\S]*?)',(\d+),(\d+),'([\s\S]*?)'\.split\('\|'\)/);
  if (!m)
    return null;
  var p = m[1];
  var a = parseInt(m[2]);
  var c = parseInt(m[3]);
  var k = m[4].split("|");
  while (c--) {
    if (k[c])
      p = p.replace(new RegExp("\\b" + c.toString(a) + "\\b", "g"), k[c]);
  }
  return p;
}
function resolveStreamwish(embedUrl) {
  return __async(this, null, function* () {
    try {
      var fetchUrl = embedUrl;
      if (fetchUrl.indexOf("hglink.to") !== -1)
        fetchUrl = fetchUrl.replace("hglink.to", "vibuxer.com");
      var hm = fetchUrl.match(/^(https?:\/\/[^/]+)/);
      var embedHost = hm ? hm[1] : "https://hlswish.com";
      var resp = yield fetch(fetchUrl, {
        headers: { "User-Agent": UA, "Referer": BASE_URL + "/", "Accept": "text/html" },
        redirect: "follow"
      });
      if (!resp.ok)
        throw new Error(`HTTP ${resp.status}`);
      var data = yield resp.text();
      var fileMatch = data.match(/file\s*:\s*["']([^"']+)["']/i);
      if (fileMatch) {
        var url = fileMatch[1];
        if (url.charAt(0) === "/")
          url = embedHost + url;
        return { url: url, quality: inferQuality(url), headers: { "User-Agent": UA, "Referer": embedHost + "/" } };
      }
      var packMatch = data.match(/eval\(function\(p,a,c,k,e,[a-z]\)\{[^}]+\}\s*\('([\s\S]+?)',\s*(\d+),\s*(\d+),\s*'([\s\S]+?)'\.split\('\|'\)/);
      if (packMatch) {
        var chars = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
        var radix = parseInt(packMatch[2]);
        var symtab = packMatch[4].split("|");
        var unbase = function(str) {
          var result = 0;
          for (var i = 0; i < str.length; i++) {
            var pos = chars.indexOf(str[i]);
            if (pos === -1)
              return NaN;
            result = result * radix + pos;
          }
          return result;
        };
        var unpacked = packMatch[1].replace(/\b([0-9a-zA-Z]+)\b/g, function(match) {
          var idx = unbase(match);
          if (isNaN(idx) || idx >= symtab.length)
            return match;
          return symtab[idx] && symtab[idx] !== "" ? symtab[idx] : match;
        });
        var om = unpacked.match(/"hls[234]"\s*:\s*"([^"]+)"/);
        if (om) {
          var u2 = om[1];
          if (u2.charAt(0) === "/")
            u2 = embedHost + u2;
          return { url: u2, quality: inferQuality(u2), headers: { "User-Agent": UA, "Referer": embedHost + "/" } };
        }
      }
      var rawM3u8 = data.match(/https?:\/\/[^"'\s\\]+\.m3u8[^"'\s\\]*/i);
      if (rawM3u8)
        return { url: rawM3u8[0], quality: inferQuality(rawM3u8[0]), headers: { "User-Agent": UA, "Referer": embedHost + "/" } };
      return null;
    } catch (err) {
      return null;
    }
  });
}
function resolveVidhide(embedUrl) {
  return __async(this, null, function* () {
    try {
      var resp = yield fetch(embedUrl, {
        headers: { "User-Agent": UA, "Accept": "text/html", "Referer": BASE_URL + "/" },
        redirect: "follow"
      });
      if (!resp.ok)
        throw new Error(`HTTP ${resp.status}`);
      var html = yield resp.text();
      var evalMatch = html.match(/eval\(function\(p,a,c,k,e,[rd]\)[\s\S]*?\.split\('\|'\)[^\)]*\)\)/);
      if (!evalMatch)
        return null;
      var um = evalMatch[0].match(/eval\(function\(p,a,c,k,e,[rd]\)\{.*?\}\s*\('([\s\S]*?)',\s*(\d+),\s*(\d+),\s*'([\s\S]*?)'\.split\('\|'\)/);
      if (!um)
        return null;
      var chars = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
      var radix = parseInt(um[2]);
      var symtab = um[4].split("|");
      var unbase = function(str) {
        var result = 0;
        for (var i = 0; i < str.length; i++) {
          var pos = chars.indexOf(str[i]);
          if (pos === -1)
            return NaN;
          result = result * radix + pos;
        }
        return result;
      };
      var unpacked = um[1].replace(/\b([0-9a-zA-Z]+)\b/g, function(match) {
        var idx = unbase(match);
        if (isNaN(idx) || idx >= symtab.length)
          return match;
        return symtab[idx] && symtab[idx] !== "" ? symtab[idx] : match;
      });
      var hls = unpacked.match(/"hls4"\s*:\s*"([^"]+)"/) || unpacked.match(/"hls2"\s*:\s*"([^"]+)"/);
      if (!hls)
        return null;
      var m3u8Url = hls[1];
      if (m3u8Url.indexOf("http") !== 0)
        m3u8Url = resolveUrl(m3u8Url, embedUrl);
      var origin = getOrigin(embedUrl);
      return {
        url: m3u8Url,
        quality: inferQuality(m3u8Url),
        headers: { "User-Agent": UA, "Referer": origin + "/", "Origin": origin }
      };
    } catch (e) {
      return null;
    }
  });
}
function resolveMixdrop(embedUrl) {
  return __async(this, null, function* () {
    try {
      var resp = yield fetch(embedUrl, {
        headers: { "User-Agent": UA, "Referer": "https://mxdrop.to/", "Accept": "text/html" },
        redirect: "follow"
      });
      if (!resp.ok)
        throw new Error(`HTTP ${resp.status}`);
      var unpacked = unpackGeneric(yield resp.text());
      if (!unpacked)
        return null;
      var wm = unpacked.match(/MDCore\.wurl\s*=\s*"([^"]+)"/);
      if (!wm)
        return null;
      var url = wm[1];
      if (url.indexOf("//") === 0)
        url = "https:" + url;
      else if (url.charAt(0) === "/")
        url = "https://mxdrop.to" + url;
      var qm = url.match(/[_-](\d{3,4})p/);
      return { url: url, quality: qm ? qm[1] + "p" : "HD", headers: { "User-Agent": UA, "Referer": "https://mxdrop.to/" } };
    } catch (e) {
      return null;
    }
  });
}
function resolveYourUpload(embedUrl, pageUrl) {
  return __async(this, null, function* () {
    try {
      var res = yield fetch(embedUrl, {
        headers: { "User-Agent": UA, "Accept": "text/html", "Referer": pageUrl || BASE_URL + "/" },
        redirect: "follow"
      });
      if (!res.ok)
        return null;
      var html = yield res.text();
      var m = html.match(/file:\s*'([^']+\.mp4[^']*)'/i) || html.match(/file:\s*"([^"]+\.mp4[^"]*)"/i);
      if (!m || m[1].indexOf("http") !== 0)
        return null;
      return {
        url: m[1],
        quality: "HD",
        headers: { "User-Agent": UA, "Referer": "https://www.yourupload.com/" }
      };
    } catch (e) {
      return null;
    }
  });
}
function resolveMp4Upload(embedUrl, pageUrl) {
  return __async(this, null, function* () {
    try {
      var res = yield fetch(embedUrl, {
        headers: { "User-Agent": UA, "Accept": "text/html", "Referer": pageUrl || BASE_URL + "/" },
        redirect: "follow"
      });
      if (!res.ok)
        return null;
      var html = yield res.text();
      var m = html.match(/src:\s*"([^"]+\.mp4[^"]*)"/i) || html.match(/src:\s*'([^']+\.mp4[^']*)'/i);
      if (!m || m[1].indexOf("http") !== 0)
        return null;
      return {
        url: m[1],
        quality: "HD",
        headers: { "User-Agent": UA, "Referer": "https://www.mp4upload.com/" }
      };
    } catch (e) {
      return null;
    }
  });
}
function resolveOkru(embedUrl) {
  return __async(this, null, function* () {
    try {
      var raw = yield fetch(embedUrl, {
        headers: { "User-Agent": UA, "Accept": "text/html", "Referer": "https://ok.ru/" },
        redirect: "follow"
      }).then(function(r) { return r.text(); });
      if (raw.indexOf("copyrightsRestricted") !== -1 || raw.indexOf("COPYRIGHTS_RESTRICTED") !== -1 || raw.indexOf("LIMITED_ACCESS") !== -1 || raw.indexOf("notFound") !== -1 || raw.indexOf("urls") === -1)
        return null;
      var data = raw.replace(/\\&quot;/g, '"').replace(/\\u0026/g, "&").replace(/\\/g, "");
      var re = /"name":"([^"]+)","url":"([^"]+)"/g;
      var m;
      var videos = [];
      while ((m = re.exec(data)) !== null) {
        if (m[1].toLowerCase().indexOf("mobile") === -1 && m[2].indexOf("http") === 0)
          videos.push({ type: m[1], url: m[2] });
      }
      if (!videos.length)
        return null;
      var QUALITY_ORDER = ["full", "hd", "sd", "low", "lowest"];
      videos.sort(function(a, b) {
        var ai = -1, bi = -1;
        for (var i = 0; i < QUALITY_ORDER.length; i++) {
          if (ai === -1 && a.type.toLowerCase().indexOf(QUALITY_ORDER[i]) !== -1)
            ai = i;
          if (bi === -1 && b.type.toLowerCase().indexOf(QUALITY_ORDER[i]) !== -1)
            bi = i;
        }
        return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
      });
      var best = videos[0];
      var QUALITY_MAP = { full: "1080p", hd: "720p", sd: "480p", low: "360p", lowest: "240p" };
      return {
        url: best.url,
        quality: QUALITY_MAP[best.type] || best.type,
        headers: { "User-Agent": UA, "Referer": "https://ok.ru/" }
      };
    } catch (e) {
      return null;
    }
  });
}

function log(msg) {
  try { console.log("[AnimeGratis] " + msg); } catch (e) {}
}

function withSourceName(base, source) {
  return source ? base + " (" + source + ")" : base;
}

function normalizeText(value) {
  return String(value || "").toLowerCase().normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ").trim();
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
    "?api_key=" + TMDB_API_KEY + "&language=";
  var urls = [base + "es-MX", base + "en-US"];
  return Promise.all(urls.map(function (url) {
    return fetch(url, { headers: { "User-Agent": UA, "Accept": "application/json" } })
      .then(function (res) { return res && res.ok ? res.json() : null; })
      .catch(function () { return null; });
  })).then(function (parts) {
    var titles = [];
    var year = "";
    for (var i = 0; i < parts.length; i++) {
      var d = parts[i];
      if (!d) continue;
      var values = kind === "movie"
        ? [d.title, d.original_title]
        : [d.name, d.original_name];
      for (var j = 0; j < values.length; j++) {
        var title = String(values[j] || "").trim();
        if (title && titles.indexOf(title) === -1) titles.push(title);
      }
      if (!year) year = String((kind === "movie" ? d.release_date : d.first_air_date) || "").slice(0, 4);
    }
    return { titles: titles, year: year };
  });
}

function searchSite(query) {
  var url = BASE_URL + "/api/animes/search?q=" + encodeURIComponent(query) + "&limit=12";
  return fetch(url, {
    headers: Object.assign({}, HEADERS, { "Accept": "application/json" }),
    redirect: "follow"
  }).then(function (res) {
    return res && res.ok ? res.json() : null;
  }).then(function (data) {
    return data && Array.isArray(data.animes) ? data.animes : [];
  }).catch(function () { return []; });
}

function searchCandidates(titles) {
  return Promise.all(titles.map(searchSite)).then(function (groups) {
    var out = [];
    var seen = {};
    for (var i = 0; i < groups.length; i++) {
      var list = groups[i] || [];
      for (var j = 0; j < list.length; j++) {
        var item = list[j];
        if (!item || !item.slug || seen[item.slug]) continue;
        seen[item.slug] = true;
        out.push(item);
      }
    }
    return out;
  });
}

function scoreCandidate(candidate, titles, mediaType, season) {
  var clean = normalizeText(stripSeason(candidate.title));
  var best = 0;
  for (var i = 0; i < titles.length; i++) {
    var wanted = normalizeText(titles[i]);
    if (!wanted || !clean) continue;
    var score = 0;
    if (clean === wanted) score = 100;
    else if (clean.indexOf(wanted) !== -1 || wanted.indexOf(clean) !== -1) score = 60;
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
  if (best === 0) return 0;
  if (mediaType === "tv") {
    var wantedSeason = Number(season) || 1;
    var candidateSeason = seasonOf(candidate.title);
    if (candidateSeason && candidateSeason === wantedSeason) best += 25;
    else if (candidateSeason && candidateSeason !== wantedSeason) best -= 100;
    else if (wantedSeason === 1) best += 10;
    else best -= 40;
  }
  return best;
}

function parsePlayerItems(html) {
  var re = /<script([^>]*)>([\s\S]*?)<\/script>/gi;
  var match;
  while ((match = re.exec(html)) !== null) {
    if (!/id=["']player-ui-data["']/i.test(match[1])) continue;
    var data;
    try { data = JSON.parse(match[2]); } catch (e) { continue; }
    var groups = data && data.groups ? data.groups : {};
    var languages = [["lat", "Latino"], ["cast", "Castellano"], ["ja", "Subtitulado"]];
    var items = [];
    var seen = {};
    for (var i = 0; i < languages.length; i++) {
      var code = languages[i][0];
      var audio = languages[i][1];
      var servers = groups[code];
      if (!Array.isArray(servers)) continue;
      for (var j = 0; j < servers.length; j++) {
        var server = servers[j];
        var players = server && Array.isArray(server.players) ? server.players : [];
        for (var k = 0; k < players.length; k++) {
          var url = players[k] && players[k].url ? String(players[k].url) : "";
          if (!url || seen[audio + "|" + url]) continue;
          seen[audio + "|" + url] = true;
          items.push({ url: url, audio: audio, server: String(server.name || server.key || "Online") });
        }
      }
    }
    return items;
  }
  return [];
}

function fetchPlayerPage(pageUrl) {
  return fetch(pageUrl, { headers: HEADERS, redirect: "follow" }).then(function (res) {
    if (!res || !res.ok) return null;
    return res.text().then(function (html) {
      return { items: parsePlayerItems(html), pageUrl: res.url || pageUrl };
    });
  }).catch(function () { return null; });
}

function processEmbed(url, pageUrl) {
  var raw = String(url || "");
  var low = raw.toLowerCase();
  var result = Promise.resolve(null);
  var server = "";

  if (raw.indexOf("/api/player/pixeldrain/") === 0) {
    return Promise.resolve({
      url: BASE_URL + raw,
      quality: "HD",
      server: "Pixeldrain",
      headers: { "User-Agent": UA, "Referer": pageUrl || BASE_URL + "/", "Accept": "*/*" }
    });
  }
  if (low.indexOf("ok.ru") !== -1 || low.indexOf("okru") !== -1) {
    server = "OK.ru";
    result = resolveOkru(raw);
  } else if (low.indexOf("voe.sx") !== -1 || low.indexOf("voe.") !== -1) {
    server = "VOE";
    result = resolveVoe(raw);
  } else if (low.indexOf("streamwish") !== -1 || low.indexOf("hlswish") !== -1 ||
             low.indexOf("strwish") !== -1 || low.indexOf("sfastwish") !== -1 ||
             low.indexOf("hglink.to") !== -1 || low.indexOf("vibuxer.") !== -1) {
    server = "StreamWish";
    result = resolveStreamwish(raw);
  } else if (low.indexOf("mixdrop") !== -1 || low.indexOf("mxdrop.") !== -1 ||
             low.indexOf("d-s.io") !== -1 || low.indexOf("mdbekjwqa") !== -1) {
    server = "MixDrop";
    result = resolveMixdrop(raw);
  } else if (low.indexOf("vidhide") !== -1 || low.indexOf("filelions.") !== -1 ||
             low.indexOf("minochinos.") !== -1 || low.indexOf("dintezuvio.") !== -1) {
    server = "VidHide";
    result = resolveVidhide(raw);
  } else if (low.indexOf("mp4upload.com") !== -1) {
    server = "MP4Upload";
    result = resolveMp4Upload(raw, pageUrl);
  } else {
    return Promise.resolve(null);
  }

  return result.then(function (value) {
    if (!value || !value.url) return null;
    return {
      url: value.url,
      quality: value.quality || "HD",
      server: server,
      headers: value.headers || {}
    };
  }).catch(function () { return null; });
}

function collectStreams(items, pageUrl) {
  var direct = items.some(function (item) {
    return String(item.url || "").indexOf("/api/player/pixeldrain/") === 0;
  });
  var waitMs = direct ? 2500 : 6000;
  return new Promise(function (resolve) {
    var out = [];
    var seen = {};
    var pending = items.length;
    var finished = false;
    var timer = null;

    function finish() {
      if (finished) return;
      finished = true;
      if (timer) clearTimeout(timer);
      resolve(out);
    }

    if (!pending) { finish(); return; }
    if (typeof setTimeout === "function") timer = setTimeout(finish, waitMs);

    items.forEach(function (item) {
      processEmbed(item.url, pageUrl).then(function (value) {
        if (!value || !value.url) return;
        var label = item.server || value.server || "Online";
        if (seen[value.url] || finished) return;
        seen[value.url] = true;
        out.push({
          name: withSourceName(FUENTE, label),
          title: (value.quality || "HD") + " · " + item.audio + " · " + label,
          url: value.url,
          quality: value.quality || "HD",
          headers: value.headers || {}
        });
      }).catch(function () {}).then(function () {
        pending--;
        if (pending <= 0) finish();
      });
    });
  });
}

function getStreams(tmdbId, mediaType, season, episode) {
  if (!tmdbId || (mediaType !== "movie" && mediaType !== "tv")) return Promise.resolve([]);
  if (mediaType === "tv" && (!season || !episode)) return Promise.resolve([]);
  var started = Date.now();

  return getTmdbInfo(tmdbId, mediaType).then(function (info) {
    if (!info || !info.titles.length) return [];
    return searchCandidates(info.titles).then(function (candidates) {
      var wantMovie = mediaType === "movie";
      var ranked = candidates.filter(function (candidate) {
        return !!candidate.isMovie === wantMovie;
      }).map(function (candidate) {
        return { candidate: candidate, score: scoreCandidate(candidate, info.titles, mediaType, season) };
      }).filter(function (entry) {
        return entry.score >= 35;
      }).sort(function (a, b) {
        return b.score - a.score;
      });
      if (!ranked.length) {
        log("Sin coincidencia para " + info.titles[0]);
        return [];
      }
      var chosen = ranked[0].candidate;
      var pageUrl = mediaType === "movie"
        ? BASE_URL + "/anime/" + encodeURIComponent(chosen.slug) + "/pelicula"
        : BASE_URL + "/anime/" + encodeURIComponent(chosen.slug) + "/episodio-" + (Number(episode) || 1);
      log("Elegido: " + chosen.title + " -> " + pageUrl);
      return fetchPlayerPage(pageUrl).then(function (page) {
        if (!page || !page.items.length) return [];
        return collectStreams(page.items, page.pageUrl).then(function (out) {
          log(out.length + " streams en " + ((Date.now() - started) / 1000).toFixed(2) + "s");
          return out;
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
