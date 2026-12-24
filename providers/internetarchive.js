// Internet Archive provider for Nuvio.
//
// Finds Spanish-language feature films in the public Internet Archive movie
// collection and returns their direct MP4 files. No third-party embeds, no
// ads, and the file is served straight from archive.org.

var FUENTE = "Internet Archive";
var TMDB_KEY = "439c478a771f35c05022f9feabcca01c";
var BASE = "https://archive.org";
var UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36";

function log(msg) {
  try { console.log("[Internet Archive] " + msg); } catch (e) {}
}

function cleanTitle(value) {
  return String(value || "").toLowerCase().normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ").trim();
}

function tokens(value) {
  return cleanTitle(value).split(" ").filter(function (word) {
    return word && word.length > 2 && ["the", "and", "los", "las", "del", "una", "uno", "por", "con", "que"].indexOf(word) === -1;
  });
}

function getTmdbInfo(tmdbId) {
  var base = "https://api.themoviedb.org/3/movie/" + encodeURIComponent(String(tmdbId)) + "?api_key=" + TMDB_KEY + "&language=";
  return Promise.all([base + "es-MX", base + "en-US"].map(function (url) {
    return fetch(url, { headers: { "User-Agent": UA, "Accept": "application/json" } })
      .then(function (res) { return res && res.ok ? res.json() : null; })
      .catch(function () { return null; });
  })).then(function (parts) {
    var titles = [];
    var year = "";
    for (var i = 0; i < parts.length; i++) {
      var data = parts[i];
      if (!data) continue;
      for (var j = 0; j < 2; j++) {
        var value = j === 0 ? data.title : data.original_title;
        if (value && titles.indexOf(value) === -1) titles.push(value);
      }
      if (!year) year = String(data.release_date || "").slice(0, 4);
    }
    return { titles: titles, year: year };
  });
}

function archiveSearch(title) {
  var clean = String(title || "").replace(/["\\]/g, " ").trim();
  if (!clean) return Promise.resolve([]);
  var query = 'title:("' + clean + '") AND mediatype:movies AND (language:Spanish OR language:spa OR language:es)';
  var url = BASE + "/advancedsearch.php?q=" + encodeURIComponent(query) +
    "&fl[]=identifier&fl[]=title&fl[]=year&fl[]=language&fl[]=downloads" +
    "&sort[]=downloads+desc&rows=12&page=1&output=json";
  return fetch(url, { headers: { "User-Agent": UA, "Accept": "application/json" } })
    .then(function (res) { return res && res.ok ? res.json() : null; })
    .then(function (data) {
      return data && data.response && Array.isArray(data.response.docs) ? data.response.docs : [];
    }).catch(function () { return []; });
}

function scoreDoc(doc, titles, year) {
  var name = String(doc.title || doc.identifier || "");
  var normalized = cleanTitle(name);
  var best = 0;
  for (var i = 0; i < titles.length; i++) {
    var wanted = cleanTitle(titles[i]);
    if (!wanted) continue;
    var score = 0;
    if (normalized === wanted) score = 100;
    else if (normalized.indexOf(wanted) !== -1 || wanted.indexOf(normalized) !== -1) score = 55;
    else {
      var a = tokens(wanted);
      var b = tokens(name);
      if (a.length && b.length) {
        var common = 0;
        for (var x = 0; x < a.length; x++) if (b.indexOf(a[x]) !== -1) common++;
        score = Math.round((common / Math.max(a.length, b.length)) * 45);
      }
    }
    if (score > best) best = score;
  }
  if (!best) return 0;
  var docYear = String(doc.year || "").slice(0, 4);
  if (year && docYear) best += docYear === year ? 30 : -40;
  if (docYear && !year) best += 5;
  return best;
}

function pickFile(meta, identifier) {
  var files = meta && Array.isArray(meta.files) ? meta.files : [];
  var found = [];
  for (var i = 0; i < files.length; i++) {
    var file = files[i];
    if (!file || !file.name) continue;
    if (!/\.(mp4|m4v)$/i.test(file.name)) continue;
    if (/trailer|sample|preview|teaser/i.test(file.name)) continue;
    var size = Number(file.size) || 0;
    if (size && size < 20 * 1024 * 1024) continue;
    var length = Number(file.length);
    if (Number.isFinite(length) && length > 0 && length < 300) continue;
    var resolution = String(file.height || file.width || "").match(/\d{3,4}/);
    var named = file.name.match(/(2160p|1080p|720p|480p|360p)/i);
    found.push({
      file: file,
      size: size,
      quality: named ? named[1] : resolution ? resolution[0] + "p" : "HD",
    });
  }
  if (!found.length) return null;
  found.sort(function (a, b) { return b.size - a.size; });
  var chosen = found[0];
  var encodedName = encodeURIComponent(chosen.file.name).replace(/%2F/gi, "/");
  return {
    url: BASE + "/download/" + encodeURIComponent(identifier) + "/" + encodedName,
    quality: chosen.quality,
  };
}

function getStreams(tmdbId, mediaType, season, episode) {
  if (mediaType !== "movie") return Promise.resolve([]);
  if (!tmdbId) return Promise.resolve([]);
  return getTmdbInfo(tmdbId).then(function (info) {
    if (!info || !info.titles.length) return [];
    return Promise.all(info.titles.map(archiveSearch)).then(function (groups) {
      var docs = [];
      var seen = {};
      for (var i = 0; i < groups.length; i++) {
        var list = groups[i] || [];
        for (var j = 0; j < list.length; j++) {
          var doc = list[j];
          if (!doc || !doc.identifier || seen[doc.identifier]) continue;
          seen[doc.identifier] = true;
          docs.push(doc);
        }
      }
      docs = docs.map(function (doc) {
        return { doc: doc, score: scoreDoc(doc, info.titles, info.year) };
      }).filter(function (entry) {
        return entry.score >= 35;
      }).sort(function (a, b) {
        return b.score - a.score;
      }).slice(0, 3);
      if (!docs.length) {
        log("Sin resultados para " + info.titles[0]);
        return [];
      }
      return Promise.all(docs.map(function (entry) {
        return fetch(BASE + "/metadata/" + encodeURIComponent(entry.doc.identifier), {
          headers: { "User-Agent": UA, "Accept": "application/json" },
        }).then(function (res) { return res && res.ok ? res.json() : null; })
          .catch(function () { return null; });
      })).then(function (metas) {
        for (var i = 0; i < metas.length; i++) {
          var meta = metas[i];
          if (!meta) continue;
          var picked = pickFile(meta, docs[i].doc.identifier);
          if (!picked) continue;
          var year = String((meta.metadata && meta.metadata.year) || docs[i].doc.year || info.year || "").slice(0, 4);
          var title = String((meta.metadata && meta.metadata.title) || docs[i].doc.title || info.titles[0]);
          log("Elegido: " + docs[i].doc.identifier + " (" + picked.quality + ")");
          return [{
            name: FUENTE,
            title: title + (year ? " (" + year + ")" : "") + " · " + picked.quality,
            quality: picked.quality,
            url: picked.url,
            headers: { "User-Agent": UA },
          }];
        }
        return [];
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
