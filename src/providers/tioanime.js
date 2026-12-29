
const { createLegacyCore } = require('../shared/legacy-core');
const { wrapBudget } = require('../shared/budget');

const {
  UA,
  CIERRE,
  transcurrido,
  conLimite,
  texto,
  json,
  dominio,
  absoluta,
  limpiarHtml,
  normalizar,
  calidadTexto,
  calidadHls,
  enlace,
  resolverVoe,
  resolverEmpaquetado,
  resolverStreamwish,
  resolverByse,
  resolverDood,
  resolverStreamtape,
  resolverUqload,
  resolverOkru,
  resolverVimeos,
  resolverMixdrop,
  resolverGenerico,
  resolverVidmoly,
  resolverVidstack,
  resolverDailymotion,
  resolverPixeldrain,
  resolverSendvid,
  resolverYourupload,
  resolverNupload,
  resolverLigero,
  nombreServidor,
  datosTmdb,
  encabezado,
  slug,
  parecido,
  tarjeta,
  pesoCalidad,
  pesoAudio,
  limitar,
} = createLegacyCore({ profile: 'lowBudget' });

const SERVIDORES = [
  [/voe\.sx|voe-unblock|voeunbl|voeun|v-o-e|voe\./i, 'Voe', (u, r) => resolverVoe(u, r)],
  [/filemoon|moonplayer|kerapoxy|byse|bysezoxexe|bysezejataos|byse[a-z]*|f16px|filemooon|1azayf|smdfs40r/i, 'Filemoon', (u) => resolverByse(u)],
  [/streamwish|swdyu|wishembed|playerwish|strwish|swhoi|wishfast|sfastwish|hlswish|embedwish|awish|dwish|streamhg|hglink|habetar|mwish|kswplayer|swiftplayers|hanerix|cdnwish|flaswish|obeywish|davioad|jodwish|ghbrisk|dhcplay|iplayerhls|cybervynx|dumbalag|wishonly|streamwishplayer|asnwish|nekowish|neko-stream|multimovies|streamhls|vibuxer|hlswish/i, 'StreamWish', (u, r) => resolverStreamwish(u, r)],
  [/vidhide|filelions|ryderjet|dintezuvio|mivalyo|dhtpre|peytonepre|smoothpre|vidhidepre|louishide|lylxan|movearnpre|kinoger|alions|azipcdn|nikaplayer|fviplions|vidhidevip|niikaplayerr|callistanise|dinisglows|vidhideplus|vidhidehub|dingtezuni|minochinos/i, 'VidHide', (u, r) => resolverEmpaquetado(u, 'VidHide', r)],
  [/dood|d0000d|d000d|ds2play|ds2video|dooood|doods|do0od|vide0|vidply|all3do|dood\.|d-s\.io|dsvplay|myvidplay|playmogo|do7go/i, 'Doodstream', (u, r) => resolverDood(u, r)],
  [/streamtape|strtape|stape|tapecontent|streamta\.pe|strcloud|streamadblock/i, 'Streamtape', (u) => resolverStreamtape(u)],
  [/uqload|uqloads/i, 'Uqload', (u, r) => resolverUqload(u, r)],
  [/ok\.ru|odnoklassniki/i, 'OK.ru', (u) => resolverOkru(u)],
  [/mixdrop|mxdrop|mixdroop|m1xdrop|mdbekjwqa|mdfx9dc8n/i, 'Mixdrop', (u, r) => resolverMixdrop(u, r)],
  [/vidmoly/i, 'VidMoly', (u) => resolverVidmoly(u)],
  [/rpmvid|rpmplay|rpmshare|upns\.|vidstack|cubeembed|uns\.bio|p2pplay|4meplayer|p2pstream|strp2p/i, 'Rpmvid', (u, r) => resolverVidstack(u, r)],
  [/dailymotion|dai\.ly/i, 'Dailymotion', (u) => resolverDailymotion(u)],
  [/pixeldrain/i, 'Pixeldrain', (u) => resolverPixeldrain(u)],
  [/sendvid/i, 'Sendvid', (u) => resolverSendvid(u)],
  [/yourupload/i, 'YourUpload', (u) => resolverYourupload(u)],
  [/fastream/i, 'Fastream', (u, r) => resolverEmpaquetado(u, 'Fastream', r)],
  [/nupload/i, 'Nupload', (u) => resolverNupload(u)],
  [/zilla-networks/i, 'PlayerZilla', (u) => enlace(u.replace('/play/', '/m3u8/'), 'PlayerZilla', { Referer: 'https://animeav1.com/', 'User-Agent': UA })],
  [/goodstream/i, 'GoodStream', (u, r) => resolverGenerico(u, 'GoodStream', r, 1)],
  [/vimeos/i, 'Vimeos', (u, r) => resolverVimeos(u, r)],
  [/lulustream|luluvdo|lulu\.st|luluvid/i, 'LuluStream', (u, r) => resolverEmpaquetado(u, 'LuluStream', r)],
  [/mp4upload/i, 'Mp4Upload', (u, r) => resolverGenerico(u.replace(/mp4upload\.com\/(?!embed-)/, 'mp4upload.com/embed-'), 'Mp4Upload', r, 1)],
  [/upstream/i, 'Upstream', (u, r) => resolverEmpaquetado(u, 'Upstream', r)],
  [/streamsilk|savefiles|vembed|vidguard|listeamed|bembed|embedseek|tplayer|turbovid|vidsonic|vidnest|dropcdn|barmonrey/i, '', (u, r) => resolverGenerico(u, nombreServidor(u), r, 1)]
];

async function resolverAgregado(internos, origenUrl, profundidad) {
  const listas = await Promise.all(internos.map(async (x) => {
    const r = await resolver(x.url, origenUrl, profundidad + 1);
    return r.map((s) => Object.assign(s, { audio: s.audio || x.audio }));
  }));
  return [].concat(...listas);
}

async function resolver(url, referer, profundidad) {
  const nivel = profundidad || 0;
  if (!url || nivel > 2) return [];
  const u = absoluta(url, referer || '');
  const uq = u.match(/uqlink\.php\?id=([A-Za-z0-9]+)/);
  if (uq) return resolver(`https://uqload.com/embed-${uq[1]}.html`, referer, nivel + 1);
  const h = dominio(u);
  let salida = [];
  try {
    if (/embed69\./.test(h)) return await resolverAgregado(await abrirEmbed69(u, referer), u, nivel);
    if (/xupalace\./.test(h) && /\/video\//.test(u)) return await resolverAgregado(await abrirXupalace(u), u, nivel);
    const servidor = SERVIDORES.find(([patron]) => patron.test(h)) || (/^https?:\/\/[^/]+\/?#[\w-]+$/.test(u) ? [null, 'Rpmvid', resolverVidstack] : null);
    if (/\.(m3u8|mp4|mkv)(\?|#|$)/i.test(u)) {
      salida = enlace(u, nombreServidor(u), referer ? { Referer: referer, 'User-Agent': UA } : { 'User-Agent': UA });
    } else if (servidor) {
      salida = await servidor[2](u, referer);
      if (!salida.length) salida = await resolverGenerico(u, servidor[1] || nombreServidor(u), referer, nivel);
    } else {
      salida = await resolverGenerico(u, nombreServidor(u), referer, nivel);
    }
  } catch (e) {
    salida = [];
  }
  await Promise.all(salida.map(async (s) => {
    if (!s.calidad) s.calidad = (await calidadHls(s.url, s.headers)) || calidadTexto(s.url);
  }));
  return salida;
}

async function directo(item) {
  const salida = enlace(item.url, item.servidor || nombreServidor(item.url), item.headers || { 'User-Agent': UA }, item.calidad || '');
  await Promise.all(salida.map(async (s) => { if (!s.calidad) s.calidad = (await calidadHls(s.url, s.headers)) || calidadTexto(s.url); }));
  return salida;
}

async function armar(lista, titulo, fuente, ligero) {
  const vistos = new Set();
  const resolverItem = (item) => (item.directo ? directo(item) : ligero ? resolverLigero(item.url, item.referer) : resolver(item.url, item.referer));
  const resultados = await Promise.all(lista.map((item) => conLimite(resolverItem(item).then((salida) => salida.map((s) => Object.assign({}, s, {
    audio: s.audio || item.audio || '',
    calidad: s.calidad || item.calidad || '',
    tamano: s.tamano || item.tamano || '',
    servidorSitio: item.servidor || ''
  }))), Math.max(1000, CIERRE - 1500 - transcurrido()), [])));
  const tarjetas = [];
  const hostsDescartados = /yourupload\.com|cfglobalcdn\.com/i;
  for (const s of [].concat(...resultados)) {
    if (!s.url || vistos.has(s.url) || hostsDescartados.test(s.url)) continue;
    vistos.add(s.url);
    tarjetas.push({
      orden: pesoAudio(s.audio) * 10000 + pesoCalidad(s.calidad),
      t: tarjeta({ titulo, calidad: s.calidad, audio: s.audio, tamano: s.tamano, fuente, servidor: s.servidor || s.servidorSitio, url: s.url, headers: s.headers })
    });
  }
  return tarjetas.sort((a, b) => b.orden - a.orden).map((x) => x.t);
}

const ROMANOS = { ii: 2, iii: 3, iv: 4, v: 5, vi: 6 };

function esLatino(t) {
  const s = String(t || '').trim();
  if (!s) return false;
  return s.replace(/[^\u0000-\u024f]/g, '').length >= s.length * 0.8;
}

function titulosAnime(datos) {
  const alternos = datos.alternos || [];
  const orden = [
    ...alternos.filter((x) => ['JP', 'CN', 'KR'].includes(x.pais)).map((x) => x.titulo),
    datos.original,
    datos.ingles,
    datos.titulo,
    ...alternos.filter((x) => ['US', 'GB', 'MX', 'ES'].includes(x.pais)).map((x) => x.titulo)
  ];
  const vistos = new Set();
  return orden.filter((t) => {
    const n = normalizar(t);
    if (!n || !esLatino(t) || vistos.has(n)) return false;
    vistos.add(n);
    return true;
  }).slice(0, 4);
}

function doblajeDe(nombre) {
  const s = normalizar(nombre);
  if (/\blatino\b/.test(s)) return 'Latino';
  if (/\bcastellano\b/.test(s)) return 'Castellano';
  return 'Subtitulado';
}

function temporadaDe(nombre) {
  const s = normalizar(nombre);
  const m = s.match(/(?:season|temporada|part|parte|cour)\s*(\d+)/) || s.match(/\b(\d+)(?:st|nd|rd|th)\s+season/) || s.match(/\s(\d{1,2})$/);
  if (m) return Number(m[1]);
  const r = s.match(/\b(ii|iii|iv|v|vi)$/);
  return r ? ROMANOS[r[1]] : 1;
}

function nombreBase(nombre) {
  return normalizar(nombre)
    .replace(/\b(?:audio\s+)?(?:latino|castellano|doblaje|sub\s+espanol|espanol)\b/g, ' ')
    .replace(/(?:season|temporada|part|parte|cour)\s*\d+/g, ' ')
    .replace(/\b\d+(?:st|nd|rd|th)\s+season/g, ' ')
    .replace(/\s\d{1,2}$/, ' ')
    .replace(/\b(?:ii|iii|iv|v|vi)$/, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function episodioAbsoluto(datos, temporada, episodio) {
  if (temporada <= 1) return episodio;
  const previas = (datos.temporadas || []).filter((t) => t.numero >= 1 && t.numero < temporada);
  if (previas.length < temporada - 1) return 0;
  return previas.reduce((n, t) => n + t.episodios, 0) + episodio;
}

async function elegirAnime(buscar, datos, tipo, temporada, episodio) {
  const absoluto = tipo === 'tv' ? episodioAbsoluto(datos, temporada, episodio) : 1;
  const mejores = {};
  for (const consulta of titulosAnime(datos)) {
    const resultados = await buscar(consulta).catch(() => []);
    for (const r of resultados) {
      if (!r || !r.url || !r.nombre) continue;
      const audio = r.audio || doblajeDe(r.nombre);
      const sinDoblaje = normalizar(r.nombre).replace(/\b(?:audio\s+)?(?:latino|castellano|doblaje|sub\s+espanol|espanol)\b/g, ' ').replace(/\s+/g, ' ').trim();
      const exacto = [consulta, datos.titulo, datos.ingles].some((t) => normalizar(t) === sinDoblaje);
      const puntos = exacto ? 1 : Math.max(parecido(nombreBase(r.nombre), consulta), parecido(nombreBase(r.nombre), datos.titulo), parecido(nombreBase(r.nombre), datos.ingles));
      if (puntos < 0.8) continue;
      const suya = exacto ? 1 : temporadaDe(r.nombre);
      let numero = 0;
      let extra = 0;
      if (tipo === 'movie') {
        numero = 1;
        extra = /pelicula|movie|film/.test(normalizar(r.nombre)) ? 0.1 : 0;
      } else if (suya === temporada) {
        numero = episodio;
        extra = 0.2;
      } else if (suya === 1 && temporada > 1 && absoluto) {
        numero = absoluto;
      }
      if (!numero) continue;
      const total = puntos + extra;
      const grupo = mejores[audio] || (mejores[audio] = []);
      if (!grupo.some((x) => x.url === r.url)) grupo.push({ url: r.url, audio, numero, total });
    }
    const sub = mejores.Subtitulado;
    if (sub && sub.some((x) => x.total >= 1.2)) break;
  }
  return Object.values(mejores).map((grupo) => grupo.sort((a, b) => b.total - a.total).slice(0, 3));
}

async function flujoAnime(sitio, tmdbId, mediaType, season, episode) {
  const tipo = mediaType === 'movie' ? 'movie' : 'tv';
  const datos = await datosTmdb(tmdbId, tipo);
  if (!datos) return [];
  const temporada = tipo === 'tv' ? Number(season) || 1 : 1;
  const episodio = tipo === 'tv' ? Number(episode) || 1 : 1;
  const elegidos = await elegirAnime(sitio.buscar, datos, tipo, temporada, episodio);
  const listas = await Promise.all(elegidos.map(async (grupo) => {
    for (const c of grupo) {
      const pagina = await sitio.episodio(c.url, c.numero).catch(() => null);
      if (!pagina) continue;
      const enlaces = await sitio.enlaces(pagina).catch(() => []);
      if (enlaces.length) return enlaces.map((e) => Object.assign({ referer: pagina }, e, { audio: e.audio || c.audio }));
    }
    return [];
  }));
  return armar([].concat(...listas), encabezado(datos, tipo, temporada, episodio), sitio.fuente);
}

const FUENTE = 'TioAnime';

const BASE = 'https://tioanime.com';

async function buscar(consulta) {
  const r = await json(`${BASE}/api/search`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', 'X-Requested-With': 'XMLHttpRequest', Referer: `${BASE}/` },
    body: `value=${encodeURIComponent(consulta)}`
  });
  const lista = (Array.isArray(r) ? r : []).map((x) => ({ nombre: x.title, url: `${BASE}/anime/${x.slug}` }));
  const html = await texto(`${BASE}/directorio?q=${encodeURIComponent(consulta).replace(/%20/g, '+')}`);
  const patron = /<article class=["']anime["']>[\s\S]*?href=["']([^"']+)["'][\s\S]*?<h3[^>]*>([\s\S]*?)<\/h3>/g;
  let m;
  while ((m = patron.exec(html))) lista.push({ nombre: limpiarHtml(m[2]), url: absoluta(m[1], BASE) });
  return lista;
}

async function episodio(url, numero) {
  return `${url.replace('/anime/', '/ver/')}-${numero}`;
}

async function enlaces(pagina) {
  const html = await texto(pagina, { headers: { Referer: `${BASE}/` } });
  const bloque = (html.match(/var videos = (\[[\s\S]*?\]);/) || [])[1] || '';
  const urls = bloque.replace(/\\\//g, '/').match(/https?:\/\/[^"'\s\]]+/g) || [];
  return [...new Set(urls)].map((url) => ({ url }));
}

async function getStreams(tmdbId, mediaType, season, episode) {
  try {
    return await flujoAnime({ fuente: FUENTE, buscar, episodio, enlaces }, tmdbId, mediaType, season, episode);
  } catch (e) {
    console.log(`[${FUENTE}] ${e.message}`);
    return [];
  }
}

module.exports = { getStreams: limitar(getStreams) };
module.exports.getStreams = wrapBudget(module.exports.getStreams);
