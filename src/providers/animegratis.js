const { createAnimeEmbeds } = require('../shared/anime-embeds');
const { normalizeTitle: normalizeText, seasonOf, stripSeason, withSourceName } = require('../shared/titles');
const { wrapBudget } = require('../shared/budget');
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

const { getOrigin, resolveUrl, inferQuality, b64toString, voeDecode, resolveVoe, unpackGeneric, resolveStreamwish, resolveVidhide, resolveMixdrop, resolveYourUpload, resolveMp4Upload, resolveOkru } = createAnimeEmbeds({ UA, BASE_URL });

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

function log(msg) {
  try { console.log("[AnimeGratis] " + msg); } catch (e) {}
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
  var waitMs = direct ? 1600 : 6000;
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

module.exports.getStreams = wrapBudget(module.exports.getStreams);
