
const { createLegacyCore } = require('../shared/legacy-core');
const { wrapBudget } = require('../shared/budget');

const {
  UA,
  CIERRE,
  transcurrido,
  conLimite,
  anotar,
  texto,
  json,
  dominio,
  absoluta,
  etiquetaAltura,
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
  titulosPosibles,
  parecido,
  audioDe,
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

const FUENTE = 'Pluto TV';

const BOOT = 'https://boot.pluto.tv/v4/start';

const BUSQUEDA = 'https://service-media-search.clusters.pluto.tv';

const CATALOGO = 'https://service-vod.clusters.pluto.tv';

const COSTURA = 'https://cfd-v4-service-channel-stitcher-use1-1.prd.pluto.tv';

const COSTURA_DASH = 'https://cfd-v4-service-stitcher-dash-use1-1.prd.pluto.tv';

const LATAM = /^(latam|mx|ar|co|cl|pe|ve|ec|gt|cr|pa|do|uy|py|bo|hn|sv|ni|pr|cu)$/i;

const CABECERAS = { 'User-Agent': UA, Referer: 'https://pluto.tv/', Origin: 'https://pluto.tv' };

function idCliente() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    return (c === 'x' ? r : (r & 3) | 8).toString(16);
  });
}

async function arranque(cliente, extra) {
  const q = {
    appName: 'web',
    appVersion: '9.18.0',
    deviceVersion: '137.0.0',
    deviceModel: 'web',
    deviceMake: 'chrome',
    deviceType: 'web',
    clientID: cliente,
    clientModelNumber: '1.0.0',
    serverSideAds: 'false'
  };
  const consulta = Object.keys(Object.assign(q, extra || {})).map((k) => `${k}=${encodeURIComponent(q[k])}`).join('&');
  return json(`${BOOT}?${consulta}`, { headers: { Accept: 'application/json', Referer: 'https://pluto.tv/', Origin: 'https://pluto.tv' } });
}

function audioRegion(sesion) {
  const s = (sesion && sesion.session) || {};
  const region = String(s.activeRegion || s.marketingRegion || s.countryCode || '');
  const pais = String(s.countryCode || '');
  if (LATAM.test(region) || LATAM.test(pais)) return 'Latino';
  if (/^es$/i.test(region) || /^es$/i.test(pais)) return 'Castellano';
  return '';
}

function idDe(x) {
  return String((x && (x.id || x._id)) || '');
}

function anioDe(x) {
  const t = `${(x && x.slug) || ''} ${(x && x.name) || ''}`;
  const m = t.match(/(?:^|[-\s(])((?:19|20)\d{2})(?=$|[-\s)])/);
  return m ? m[1] : '';
}

function listaBusqueda(r) {
  if (!r) return null;
  const crudo = [r, r.data, r.results, r.items, r.data && r.data.items, r.data && r.data.results].find((x) => Array.isArray(x));
  if (!crudo) return null;
  return crudo.map((x) => (x && x.item ? x.item : x)).filter((x) => x && idDe(x));
}

function tipoPluto(x) {
  const t = String((x && x.type) || '').toLowerCase();
  if (/movie|film/.test(t)) return 'movie';
  if (/series|show|tv/.test(t)) return 'tv';
  return '';
}

function elegir(candidatos, datos, tipo) {
  let mejor = null;
  let puntos = 0;
  for (const c of candidatos) {
    if (tipoPluto(c) && tipoPluto(c) !== tipo) continue;
    let s = 0;
    for (const t of titulosPosibles(datos)) for (const v of [c.name, String(c.name || '').split(/\s*[:|–—-]\s+/)[0]]) s = Math.max(s, parecido(v, t));
    const anio = anioDe(c);
    if (anio && datos.anio) s += Math.abs(Number(anio) - Number(datos.anio)) <= 1 ? 0.15 : -0.3;
    if (s > puntos) {
      puntos = s;
      mejor = c;
    }
  }
  return mejor && puntos >= 0.8 ? mejor : null;
}

async function buscar(datos, tipo, ficha) {
  const cabeceras = { Accept: 'application/json', Authorization: `Bearer ${ficha}`, Referer: 'https://pluto.tv/', Origin: 'https://pluto.tv' };
  let respondio = false;
  for (const t of titulosPosibles(datos)) {
    const lista = listaBusqueda(await json(`${BUSQUEDA}/v1/search?q=${encodeURIComponent(t)}&limit=100`, { headers: cabeceras }));
    if (!lista) continue;
    respondio = true;
    anotar(`búsqueda "${t}": ${lista.length} resultados`);
    const elegido = elegir(lista, datos, tipo);
    if (elegido) return elegido;
  }
  if (respondio) return null;
  const r = await json(`${CATALOGO}/v4/vod/categories?includeItems=true&offset=1000&page=1`, { headers: cabeceras, limite: 20000 });
  const todos = [];
  for (const categoria of (r && r.categories) || []) for (const item of categoria.items || []) todos.push(item);
  anotar(`catálogo completo: ${todos.length} títulos`);
  return elegir(todos, datos, tipo);
}

function rutaDe(stitched) {
  if (!stitched) return '';
  if (typeof stitched.path === 'string') return stitched.path;
  const rutas = stitched.paths || [];
  const hls = rutas.find((p) => /hls/i.test(p.type || '')) || rutas.find((p) => /m3u8/.test(p.path || ''));
  if (hls && hls.path) return hls.path;
  const urls = stitched.urls || [];
  const u = (urls.find((p) => /hls/i.test(p.type || '')) || urls[0] || {}).url || '';
  const m = u.match(/^https?:\/\/[^/]+(\/[^?#]+)/);
  return m ? m[1].replace(/^\/v2(?=\/stitch)/, '') : '';
}

function capitulo(vod, temporada, episodio) {
  const temporadas = (vod && vod.seasons) || [];
  const t = temporadas.find((x) => Number(x.number) === temporada);
  const de = (lista) => lista.find((e) => Number(e.number) === episodio) || null;
  if (t) {
    const e = de(t.episodes || []);
    if (e) return e;
  }
  if (temporadas.length === 1 && temporada === 1) return (temporadas[0].episodes || [])[episodio - 1] || null;
  return null;
}

async function fichaContenido(cliente, id, tipo, ficha) {
  const sesion = await arranque(cliente, { seriesIDs: id });
  const vod = sesion && (sesion.VOD || sesion.vod || [])[0];
  if (vod && idDe(vod) === id && (tipo === 'movie' ? rutaDe(vod.stitched) : (vod.seasons || []).length)) return { vod, sesion };
  const cabeceras = { Accept: 'application/json', Authorization: `Bearer ${ficha}`, Referer: 'https://pluto.tv/', Origin: 'https://pluto.tv' };
  if (tipo === 'movie') {
    const r = await json(`${CATALOGO}/v4/vod/items?ids=${encodeURIComponent(id)}`, { headers: cabeceras });
    const item = (Array.isArray(r) ? r : (r && (r.data || r.items)) || [])[0];
    return item ? { vod: item, sesion: null } : null;
  }
  const r = await json(`${CATALOGO}/v4/vod/series/${encodeURIComponent(id)}/seasons?offset=1000&page=1`, { headers: cabeceras });
  return r && (r.seasons || []).length ? { vod: r, sesion: null } : null;
}

async function urlReproduccion(ruta, sesion) {
  const ficha = sesion.sessionToken;
  const params = sesion.stitcherParams ? `${sesion.stitcherParams}&` : '';
  const propia = String((sesion.servers && sesion.servers.stitcher) || COSTURA).replace(/\/+$/, '');
  const camino = ruta.startsWith('/v2/') ? ruta : `/v2${ruta.startsWith('/') ? '' : '/'}${ruta}`;
  for (const casa of [...new Set([propia, COSTURA, COSTURA_DASH])]) {
    const url = `${casa}${camino}?${params}jwt=${encodeURIComponent(ficha)}&masterJWTPassthrough=true`;
    const lista = await texto(url, { headers: CABECERAS, limite: 8000 });
    if (!/#EXTM3U/.test(lista)) continue;
    let alto = 0;
    const patron = /RESOLUTION=\d+x(\d+)/gi;
    let m;
    while ((m = patron.exec(lista))) alto = Math.max(alto, parseInt(m[1], 10));
    return { url, calidad: etiquetaAltura(alto) };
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
    const cliente = idCliente();
    const sesion = await arranque(cliente);
    if (!sesion || !sesion.sessionToken) return [];
    const elegido = await buscar(datos, tipo, sesion.sessionToken);
    if (!elegido) return [];
    anotar(`elegido: ${elegido.name} (${idDe(elegido)})`);
    const contenido = await fichaContenido(cliente, idDe(elegido), tipo, sesion.sessionToken);
    if (!contenido) return [];
    const objetivo = tipo === 'movie' ? contenido.vod : capitulo(contenido.vod, temporada, episodio);
    const ruta = objetivo && rutaDe(objetivo.stitched);
    if (!ruta) return [];
    const usar = contenido.sesion && contenido.sesion.sessionToken ? contenido.sesion : sesion;
    const video = await urlReproduccion(ruta, usar);
    if (!video) return [];
    const nombre = `${elegido.name || ''} ${objetivo.name || ''} ${objetivo.genre || ''}`;
    const audio = /subtitulad/i.test(nombre) ? 'Subtitulado' : audioRegion(sesion) || audioDe(nombre);
    return [tarjeta({ titulo: encabezado(datos, tipo, temporada, episodio), calidad: video.calidad, audio, fuente: FUENTE, url: video.url, headers: CABECERAS })];
  } catch (e) {
    console.log(`[${FUENTE}] ${e.message}`);
    return [];
  }
}

module.exports = { getStreams: limitar(getStreams) };
module.exports.getStreams = wrapBudget(module.exports.getStreams);
