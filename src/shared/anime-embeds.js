
// Shared embed resolvers for providers that use the Voe/StreamWish family.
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

function createAnimeEmbeds(options) {
  const { UA, BASE_URL } = options;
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

  return { getOrigin, resolveUrl, inferQuality, b64toString, voeDecode, resolveVoe, unpackGeneric, resolveStreamwish, resolveVidhide, resolveMixdrop, resolveYourUpload, resolveMp4Upload, resolveOkru };
}

module.exports = { createAnimeEmbeds };
