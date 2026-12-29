
const { createLegacyCore } = require('../shared/legacy-core');
const { wrapBudget } = require('../shared/budget');

const {
  UA,
  CIERRE,
  transcurrido,
  conLimite,
  pedir,
  texto,
  cookies,
  dominio,
  entidades,
  absoluta,
  limpiarHtml,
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
  titulosPosibles,
  parecido,
  tarjeta,
  pesoCalidad,
  pesoAudio,
  limitar,
} = createLegacyCore({ profile: 'standard' });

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
  for (const s of salida) if (!s.calidad) s.calidad = (await calidadHls(s.url, s.headers)) || calidadTexto(s.url);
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
  }))), Math.max(1000, CIERRE - 500 - transcurrido()), [])));
  const tarjetas = [];
  for (const s of [].concat(...resultados)) {
    if (!s.url || vistos.has(s.url)) continue;
    vistos.add(s.url);
    tarjetas.push({
      orden: pesoAudio(s.audio) * 10000 + pesoCalidad(s.calidad),
      t: tarjeta({ titulo, calidad: s.calidad, audio: s.audio, tamano: s.tamano, fuente, servidor: s.servidor || s.servidorSitio, url: s.url, headers: s.headers })
    });
  }
  return tarjetas.sort((a, b) => b.orden - a.orden).map((x) => x.t);
}

const FUENTE = 'AreaDocumental';

const BASE = 'https://www.area-documental.com';

function resultados(html) {
  const lista = [];
  const vistos = new Set();
  const patron = /<h[2-4][^>]*>\s*<a[^>]+href=["']([^"']*(?:player\.php\?titulo=|ver\.php\?|\/video\/)[^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = patron.exec(html))) {
    const url = absoluta(entidades(m[1]), `${BASE}/`);
    if (vistos.has(url)) continue;
    vistos.add(url);
    lista.push({ nombre: limpiarHtml(m[2]), url });
  }
  return lista;
}

async function buscarTitulo(titulo) {
  const consulta = encodeURIComponent(titulo).replace(/%20/g, '+');
  for (const ruta of [`${BASE}/resultados.php?buscar=${consulta}`, `${BASE}/resultados/buscar=${encodeURIComponent(titulo)}/`]) {
    const lista = resultados(await texto(ruta));
    if (lista.length) return lista;
  }
  return [];
}

function episodioEn(lista, episodio) {
  const ep = lista.find((x) => {
    const r = x.nombre.match(/Ep\w*\.?\s*(\d+)(?:\s*-\s*(\d+))?/i);
    if (!r) return false;
    const desde = Number(r[1]);
    const hasta = Number(r[2] || r[1]);
    return episodio >= desde && episodio <= hasta;
  });
  return ep ? ep.url : null;
}

async function buscar(titulos, tipo, episodio) {
  for (const titulo of titulos) {
    if (tipo === 'tv') {
      const directo = episodioEn(resultados(await texto(`${BASE}/resultados-serie.php?buscar=${encodeURIComponent(titulo)}&genero=`)), episodio);
      if (directo) return directo;
    }
    let mejor = null;
    let puntos = 0;
    for (const r of await buscarTitulo(titulo)) {
      const s = parecido(r.nombre.replace(/\s*Ep\w*\.?\s*\d+.*$/i, ''), titulo);
      if (s > puntos) {
        puntos = s;
        mejor = r.url;
      }
    }
    if (!mejor || puntos < 0.8) continue;
    if (tipo === 'movie') return mejor;
    const ficha = await texto(mejor);
    const serie = ficha.match(/href=["']([^"']*resultados-serie\.php\?buscar=([^"'&]+)[^"']*)["']/);
    if (!serie) continue;
    const ep = episodioEn(resultados(await texto(`${BASE}/resultados-serie.php?buscar=${encodeURIComponent(decodeURIComponent(serie[2]))}&genero=`)), episodio);
    if (ep) return ep;
  }
  return null;
}

async function getStreams(tmdbId, mediaType, season, episode) {
  try {
    const tipo = mediaType === 'movie' ? 'movie' : 'tv';
    const datos = await datosTmdb(tmdbId, tipo);
    if (!datos) return [];
    const temporada = Number(season) || 1;
    const episodio = Number(episode) || 1;
    const pagina = await buscar(titulosPosibles(datos), tipo, episodio);
    if (!pagina) return [];
    const r = await pedir(pagina);
    if (!r || !r.ok) return [];
    const html = (await r.text()) || '';
    const sesion = (cookies(r).match(/PHPSESSID=[^;]+/) || [])[0];
    const configuracion = (html.match(/jwplayer\(['"]myElement['"]\)\.setup\(([\s\S]*?)\);/) || [])[1] || html;
    const video = (configuracion.match(/file:\s*"([^"]+\.(?:mp4|m3u8)[^"]*)"/) || configuracion.match(/file:\s*"([^"]+)"/) || [])[1];
    if (!video) return [];
    const nombre = (pagina.match(/titulo=([^&]+)/) || pagina.match(/\/video\/([^/?#]+)/) || [])[1] || '';
    const headers = { Referer: `${BASE}/video/${nombre}/`, 'User-Agent': UA };
    if (sesion) headers.Cookie = sesion;
    const url = absoluta(video, BASE);
    const calidad = (await calidadHls(url, headers)) || calidadTexto(url) || '720p';
    return [tarjeta({ titulo: encabezado(datos, tipo, temporada, episodio), calidad, audio: 'Español', fuente: FUENTE, url, headers })];
  } catch (e) {
    console.log(`[${FUENTE}] ${e.message}`);
    return [];
  }
}

module.exports = { getStreams: limitar(getStreams) };
module.exports.getStreams = wrapBudget(module.exports.getStreams);
