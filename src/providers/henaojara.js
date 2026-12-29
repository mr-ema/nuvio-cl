const { createAnimeEmbeds } = require('../shared/anime-embeds');
const { withSourceName } = require('../shared/titles');
const { wrapBudget } = require('../shared/budget');
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);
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
var henaojara_exports = {};
__export(henaojara_exports, {
  getStreams: () => getStreams
});
function __export(target, all) {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
}
module.exports = __toCommonJS(henaojara_exports);
// Indica la fuente/servidor usado junto al nombre del provider:
// "Provider (Servidor)". Si el servidor no se conoce, deja solo el nombre.
// HenaoJara provider for Nuvio. Inspired by Pigamer37's animeflv-stremio-addon
// routes/henaojara.js (search -> anime eps -> /hj server links -> resolvers).
// Hermes-safe: no require(), no URL/URLSearchParams, no allSettled/any/matchAll.
var TMDB_API_KEY = "439c478a771f35c05022f9feabcca01c";
var BASE_URL = "https://ww1.henaojara.net";
var UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";
var HEADERS = {
  "User-Agent": UA,
  "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "es-MX,es;q=0.9",
  "Referer": BASE_URL + "/"
};

const { getOrigin, resolveUrl, inferQuality, b64toString, voeDecode, resolveVoe, unpackGeneric, resolveStreamwish, resolveVidhide, resolveMixdrop, resolveYourUpload, resolveMp4Upload, resolveOkru } = createAnimeEmbeds({ UA, BASE_URL });
var LANG_LABELS = { "LAT": "Latino", "ESP": "Español", "SUB": "Subtitulado" };
function allSettled(promises) {
  return Promise.all(promises.map(function(p) {
    return Promise.resolve(p).then(
      function(v) { return { status: "fulfilled", value: v }; },
      function(e) { return { status: "rejected", reason: e }; }
    );
  }));
}
function decodeHtml(s) {
  return (s || "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
}
function normalize(str) {
  return (str || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
}
function entryLang(slug, title) {
  var s = ((slug || "") + " " + (title || "")).toLowerCase();
  if (s.indexOf("latino") !== -1)
    return "LAT";
  if (s.indexOf("castellano") !== -1 || s.indexOf("castelano") !== -1)
    return "ESP";
  return "SUB";
}
var STOPWORDS = { the: 1, movie: 1, movies: 1, film: 1, filme: 1, pelicula: 1, peliculas: 1, version: 1, de: 1, la: 1, el: 1, en: 1, y: 1, e: 1, a: 1, un: 1, una: 1, uno: 1, los: 1, las: 1, del: 1, al: 1, part: 1, parte: 1 };
function scoreTitle(candidate, targets) {
  var nc = normalize(candidate).replace(/\b(latino|castellano|castelano|subtitulado|subtitulada|sub|dubbed|doblado|audio)\b/g, "").replace(/\s+/g, " ").trim();
  var best = -9999;
  for (var i = 0; i < targets.length; i++) {
    var nt = normalize(targets[i]);
    if (!nt)
      continue;
    var score = 0;
    if (nc === nt)
      score += 600;
    var ct = nt.split(" ").filter(Boolean);
    var cr = nc.split(" ").filter(Boolean);
    var fct = [];
    var fcr = [];
    for (var fa = 0; fa < ct.length; fa++) {
      if (!STOPWORDS[ct[fa]])
        fct.push(ct[fa]);
    }
    for (var fb = 0; fb < cr.length; fb++) {
      if (!STOPWORDS[cr[fb]])
        fcr.push(cr[fb]);
    }
    if (fct.length && fct.join(" ") === fcr.join(" "))
      score += 600;
    var common = 0;
    for (var t = 0; t < fct.length; t++) {
      if (fcr.indexOf(fct[t]) !== -1)
        common++;
    }
    score += common * 50;
    if (fct.length > 0 && common === fct.length && fcr.length) {
      var ratio = fct.length / Math.max(fcr.length, 1);
      if (common >= 3)
        score += ratio >= 0.6 ? 500 : ratio >= 0.4 ? 250 : 80;
      else
        score += 100;
    } else if (common >= 3) {
      score += 250;
    }
    if (fcr.length === 1 && fct.length === 1 && fcr[0] !== fct[0])
      score -= 300;
    if (score > best)
      best = score;
  }
  return best;
}
function processEmbed(url, lang, pageUrl) {
  return __async(this, null, function* () {
    try {
      var low = (url || "").toLowerCase();
      var result = null;
      var label = "Online";
      if (low.indexOf("voe.sx") !== -1) {
        label = "VOE";
        result = yield resolveVoe(url);
      } else if (low.indexOf("mixdrop") !== -1 || low.indexOf("mdbekjwqa") !== -1 || low.indexOf("d-s.io") !== -1) {
        label = "MixDrop";
        result = yield resolveMixdrop(url);
      } else if (low.indexOf("vidhide") !== -1 || low.indexOf("filelions.") !== -1 || low.indexOf("dintezuvio.") !== -1) {
        label = "VidHide";
        result = yield resolveVidhide(url);
      } else if (low.indexOf("streamwish.") !== -1 || low.indexOf("strwish.") !== -1 || low.indexOf("hlswish.") !== -1 || low.indexOf("hglink.to") !== -1 || low.indexOf("vibuxer.") !== -1) {
        label = "StreamWish";
        result = yield resolveStreamwish(url);
      } else if (low.indexOf("yourupload.com") !== -1) {
        label = "YourUpload";
        result = yield resolveYourUpload(url, pageUrl);
      } else if (low.indexOf("mp4upload.com") !== -1) {
        label = "MP4Upload";
        result = yield resolveMp4Upload(url, pageUrl);
      } else if (low.indexOf("ok.ru") !== -1) {
        label = "OkRu";
        result = yield resolveOkru(url);
      } else {
        console.log(`[HenaoJara] Sin resolver: ${url.substring(0, 70)}`);
        return null;
      }
      if (!result || !result.url)
        return null;
      var langLabel = lang === "LAT" ? "Latino" : lang === "ESP" ? "Español" : "Subtitulado";
      return {
        name: withSourceName("HenaoJara", label),
        title: `${result.quality || "HD"} · ${langLabel} · ${label}`,
        url: result.url,
        quality: result.quality || "HD",
        lang: lang,
        headers: result.headers || {}
      };
    } catch (e) {
      return null;
    }
  });
}
function getTmdbTitles(tmdbId, mediaType) {
  return __async(this, null, function* () {
    var endpoint = mediaType === "movie" ? "movie" : "tv";
    var urls = [
      `https://api.themoviedb.org/3/${endpoint}/${tmdbId}?api_key=${TMDB_API_KEY}&language=es-MX`,
      `https://api.themoviedb.org/3/${endpoint}/${tmdbId}?api_key=${TMDB_API_KEY}&language=en-US`
    ];
    var results = yield Promise.all(urls.map(function(u) {
      return fetch(u, { headers: { "User-Agent": UA } }).then(function(r) { return r.json(); }).catch(function() { return null; });
    }));
    var titles = [];
    for (var i = 0; i < results.length; i++) {
      var data = results[i];
      if (!data)
        continue;
      var t = mediaType === "movie" ? data.title : data.name;
      var ot = mediaType === "movie" ? data.original_title : data.original_name;
      if (t && titles.indexOf(t) === -1)
        titles.push(t);
      if (ot && titles.indexOf(ot) === -1)
        titles.push(ot);
    }
    return titles;
  });
}
function searchSite(query) {
  return __async(this, null, function* () {
    try {
      var res = yield fetch(`${BASE_URL}/animes?buscar=${encodeURIComponent(query)}`, { headers: HEADERS, redirect: "follow" });
      if (!res.ok)
        return [];
      var html = yield res.text();
      var out = [];
      var artRe = /<article[\s\S]*?<\/article>/g;
      var m;
      while ((m = artRe.exec(html)) !== null) {
        var block = m[0];
        var hrefM = block.match(/href="(\.\/anime\/[^"]+)"/) || block.match(/href="([^"]*\/anime\/[^"]+)"/);
        var titleM = block.match(/<h3[^>]*>([\s\S]*?)<\/h3>/);
        if (!hrefM || !titleM)
          continue;
        var href = hrefM[1];
        if (href.substring(0, 2) === "./")
          href = BASE_URL + href.substring(1);
        else if (href.charAt(0) === "/")
          href = BASE_URL + href;
        var titleHtml = titleM[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
        var slugM = href.match(/\/anime\/([^/?#]+)/);
        out.push({ title: decodeHtml(titleHtml), href: href, slug: slugM ? slugM[1] : "" });
      }
      return out;
    } catch (e) {
      return [];
    }
  });
}
function hexDecode(hex) {
  try {
    var s = "";
    for (var i = 0; i < hex.length; i += 2)
      s += String.fromCharCode(parseInt(hex.substr(i, 2), 16));
    return s;
  } catch (e) {
    return null;
  }
}
function getStreams(tmdbId, mediaType, season, episode) {
  return __async(this, null, function* () {
    if (!tmdbId || !mediaType)
      return [];
    var wantMovie = mediaType === "movie";
    if (!wantMovie && (!season || !episode))
      return [];
    var startTime = Date.now();
    console.log(`[HenaoJara] Buscando: TMDB ${tmdbId} (${mediaType})` + (wantMovie ? "" : ` S${season}E${episode}`));
    try {
      var titles = yield getTmdbTitles(tmdbId, mediaType);
      if (!titles.length) {
        console.log("[HenaoJara] Sin títulos TMDB");
        return [];
      }
      var entry = null;
      var entryScore = -9999;
      var entryLangRank = 99;
      var langRank = function(e) {
        var c = entryLang(e.slug, e.title);
        return c === "LAT" ? 0 : c === "ESP" ? 1 : 2;
      };
      var queries = [];
      var addQ = function(q) {
        q = (q || "").trim().replace(/\s+/g, " ");
        if (q && queries.indexOf(q) === -1 && queries.length < 12)
          queries.push(q);
      };
      for (var qi = 0; qi < titles.length; qi++) {
        addQ(titles[qi]);
        var words = normalize(titles[qi]).split(" ").filter(Boolean);
        var long = [];
        for (var wi = 0; wi < words.length; wi++) {
          if (words[wi].length > 3 && words[wi] !== "movie" && words[wi] !== "pelicula" && words[wi] !== "part" && words[wi] !== "parte")
            long.push(words[wi]);
        }
        if (long.length >= 2) {
          addQ(long.slice(0, 2).join(" "));
          addQ(long.slice(-2).join(" "));
        }
      }
      var batches = yield Promise.all(queries.map(function(q) { return searchSite(q); }));
      var pooled = [];
      for (var sbi = 0; sbi < batches.length; sbi++) {
        var batch = batches[sbi];
        for (var bj = 0; bj < batch.length; bj++) {
          var dup = false;
          for (var dj = 0; dj < pooled.length; dj++) {
            if (pooled[dj].href === batch[bj].href) {
              dup = true;
              break;
            }
          }
          if (!dup)
            pooled.push(batch[bj]);
        }
      }
      for (var bi = 0; bi < pooled.length; bi++) {
        var sc = scoreTitle(pooled[bi].title, titles);
        var rk = langRank(pooled[bi]);
        if (sc > entryScore || (sc === entryScore && rk < entryLangRank)) {
          entryScore = sc;
          entryLangRank = rk;
          entry = pooled[bi];
        }
      }
      if (!entry || entryScore < 300) {
        console.log("[HenaoJara] Sin resultados en búsqueda");
        return [];
      }
      console.log(`[HenaoJara] Seleccionado: "${entry.title}" score=${entryScore}`);
      var lang = entryLang(entry.slug, entry.title);
      var aRes = yield fetch(entry.href, { headers: HEADERS, redirect: "follow" });
      if (!aRes.ok)
        return [];
      var animeHtml = yield aRes.text();
      var eps = [];
      var epsM = animeHtml.match(/var eps = (\[\[.*\]\])/);
      if (epsM) {
        try {
          var epArr = JSON.parse(epsM[1]);
          for (var ei = 0; ei < epArr.length; ei++) {
            var n = parseInt(epArr[ei][0]);
            if (!isNaN(n))
              eps.push(n);
          }
        } catch (e) {
        }
      }
      var targetEp = wantMovie ? (eps.length ? eps[eps.length - 1] : 1) : parseInt(episode);
      if (!wantMovie && eps.length && eps.indexOf(targetEp) === -1) {
        console.log("[HenaoJara] Episodio no listado");
        return [];
      }
      var epUrl = `${BASE_URL}/ver/${entry.slug}-${targetEp}`;
      console.log(`[HenaoJara] Episodio: ${epUrl}`);
      var eRes = yield fetch(epUrl, { headers: HEADERS, redirect: "follow" });
      if (!eRes.ok)
        return [];
      var epHtml = yield eRes.text();
      var tokens = [];
      var optRe = /class="opt"[^>]*data-encrypt="([^"]+)"/g;
      var om;
      while ((om = optRe.exec(epHtml)) !== null) {
        if (tokens.indexOf(om[1]) === -1)
          tokens.push(om[1]);
      }
      if (!tokens.length) {
        console.log("[HenaoJara] Sin reproductores en episodio");
        return [];
      }
      console.log(`[HenaoJara] ${tokens.length} reproductores`);
      var embedUrls = [];
      var tjobs = yield allSettled(tokens.map(function(tok) {
        return __async(this, null, function* () {
          var res = yield fetch(`${BASE_URL}/hj`, {
            method: "POST",
            headers: {
              "User-Agent": UA,
              "Accept": "*/*",
              "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
              "X-Requested-With": "XMLHttpRequest",
              "Referer": epUrl
            },
            body: "acc=opt&i=" + encodeURIComponent(tok),
            redirect: "follow"
          });
          if (!res.ok)
            return [];
          var html = yield res.text();
          var out = [];
          var liRe = /encrypt="([0-9a-f]+)"/g;
          var lm;
          while ((lm = liRe.exec(html)) !== null) {
            var dec = hexDecode(lm[1]);
            if (dec && dec.indexOf("http") === 0 && out.indexOf(dec) === -1)
              out.push(dec);
          }
          return out;
        });
      }));
      for (var tji = 0; tji < tjobs.length; tji++) {
        if (tjobs[tji].status === "fulfilled" && tjobs[tji].value)
          embedUrls = embedUrls.concat(tjobs[tji].value);
      }
      if (!embedUrls.length) {
        console.log("[HenaoJara] Sin embeds útiles");
        return [];
      }
      console.log(`[HenaoJara] ${embedUrls.length} embeds`);
      var resolved = yield allSettled(embedUrls.map(function(u) { return processEmbed(u, lang, epUrl); }));
      var streams = [];
      for (var ri = 0; ri < resolved.length; ri++) {
        if (resolved[ri].status !== "fulfilled" || !resolved[ri].value)
          continue;
        var dup = false;
        for (var di = 0; di < streams.length; di++) {
          if (streams[di].url === resolved[ri].value.url) {
            dup = true;
            break;
          }
        }
        if (!dup)
          streams.push(resolved[ri].value);
      }
      var elapsed = ((Date.now() - startTime) / 1e3).toFixed(2);
      console.log(`[HenaoJara] ✓ ${streams.length} streams en ${elapsed}s`);
      return streams;
    } catch (e) {
      console.log(`[HenaoJara] Error: ${e.message}`);
      return [];
    }
  });
}

/* 10s lookup rule: always resolve within 9.4s, even if a request hangs. */

getStreams = wrapBudget(getStreams);
