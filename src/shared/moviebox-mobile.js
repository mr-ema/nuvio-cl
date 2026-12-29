const CryptoJS = require('crypto-js');

const TMDB_KEY = '1865f43a0549ca50d341dd9ab8b29f49';
const API = 'https://api3.aoneroom.com';
const HOSTS = ['api6.aoneroom.com', 'api5.aoneroom.com', 'api4.aoneroom.com', 'api4sg.aoneroom.com', 'api3.aoneroom.com'];
const TOKEN_URL = 'https://apig.inmoviebox.com/wefeed-mobile-bff/tab/ranking-list?tabId=0&categoryType=4516404531735022304&page=1&perPage=1';
const PAQUETE = { package_name: 'com.community.mbox.in', version_name: '4.0.03.0920.03', version_code: 50020130 };
const MODELOS = {
  Samsung: ['SM-S918B', 'SM-A528B', 'SM-M336B'],
  Xiaomi: ['2201117TI', 'M2012K11AI', 'Redmi Note 11'],
  OnePlus: ['LE2111', 'CPH2449', 'IN2023'],
  Google: ['Pixel 6', 'Pixel 7', 'Pixel 8'],
  Realme: ['RMX3085', 'RMX3360', 'RMX3551']
};
const CLAVE = CryptoJS.enc.Base64.parse(CryptoJS.enc.Base64.parse('NzZpUmwwN3MweFNOOWpxbUVXQXQ3OUVCSlp1bElRSXNWNjRGWnIyTw==').toString(CryptoJS.enc.Utf8));

let dispositivo = '';
let marca = '';
let modelo = '';
let token = '';

function esperar(ms) {
  return typeof setTimeout === 'function' ? new Promise((r) => setTimeout(r, ms)) : Promise.resolve();
}

function reloj(ms, estado) {
  if (typeof setTimeout !== 'function') return new Promise(() => {});
  const fin = Date.now() + ms;
  return (async () => {
    while (!estado.listo && Date.now() < fin) await esperar(Math.max(1, Math.min(250, fin - Date.now())));
  })();
}

async function traer(url, opciones) {
  const o = opciones || {};
  if (typeof __native_fetch !== 'function') return fetch(url, o);
  const cabeceras = {};
  for (const k of Object.keys(o.headers || {})) cabeceras[k] = String(o.headers[k]);
  const cuerpo = o.body === undefined || o.body === null ? null : String(o.body);
  const d = JSON.parse(await __native_fetch(url, String(o.method || 'GET').toUpperCase(), JSON.stringify(cabeceras), cuerpo === null ? 'none' : 'text', cuerpo || '', o.redirect !== 'manual'));
  const h = d.headers || {};
  return {
    ok: !!d.ok,
    status: d.status,
    url: d.url || url,
    headers: { get: (n) => h[String(n).toLowerCase()] || null },
    text: () => Promise.resolve(d.body || ''),
    json: () => {
      try {
        return Promise.resolve(d.body ? JSON.parse(d.body) : null);
      } catch (e) {
        return Promise.resolve(null);
      }
    }
  };
}

function conLimite(promesa, ms) {
  const estado = { listo: false };
  const trabajo = Promise.resolve(promesa).finally(() => {
    estado.listo = true;
  });
  return Promise.race([trabajo, reloj(ms, estado).then(() => {
    throw new Error('tiempo agotado');
  })]);
}

function azar(lista) {
  return lista[Math.floor(Math.random() * lista.length)];
}

function prepararDispositivo() {
  if (dispositivo) return;
  for (let i = 0; i < 32; i++) dispositivo += '0123456789abcdef'[Math.floor(Math.random() * 16)];
  marca = azar(Object.keys(MODELOS));
  modelo = azar(MODELOS[marca]);
}

function vencimiento(jwt) {
  try {
    let parte = jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    while (parte.length % 4) parte += '=';
    return JSON.parse(CryptoJS.enc.Base64.parse(parte).toString(CryptoJS.enc.Utf8)).exp || 0;
  } catch (e) {
    return 0;
  }
}

function tokenVigente(t) {
  return !!t && vencimiento(t) > Date.now() / 1000 + 3600;
}

function md5(valor) {
  return CryptoJS.MD5(valor).toString(CryptoJS.enc.Hex);
}

function separarUrl(url) {
  const sinHost = url.replace(/^https?:\/\/[^/]+/, '');
  const corte = sinHost.indexOf('?');
  const ruta = corte === -1 ? sinHost : sinHost.slice(0, corte);
  const consulta = corte === -1 ? '' : sinHost.slice(corte + 1);
  return { ruta, consulta };
}

function urlCanonica(url) {
  const { ruta, consulta } = separarUrl(url);
  if (!consulta) return ruta;
  const pares = consulta.split('&').filter(Boolean).map((par) => {
    const i = par.indexOf('=');
    const clave = decodeURIComponent(i === -1 ? par : par.slice(0, i));
    const valor = i === -1 ? '' : decodeURIComponent(par.slice(i + 1));
    return [clave, valor];
  });
  pares.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  return ruta + '?' + pares.map(([c, v]) => `${c}=${v}`).join('&');
}

function firma(metodo, accept, tipo, url, cuerpo, momento) {
  let hash = '';
  let largo = '';
  if (cuerpo) {
    const bytes = CryptoJS.enc.Utf8.parse(cuerpo);
    hash = md5(bytes);
    largo = String(bytes.sigBytes);
  }
  const canonico = [metodo.toUpperCase(), accept || '', tipo || '', largo, String(momento), hash, urlCanonica(url)].join('\n');
  const sello = CryptoJS.HmacMD5(canonico, CLAVE).toString(CryptoJS.enc.Base64);
  return `${momento}|2|${sello}`;
}

function guardarToken(respuesta) {
  const usuario = respuesta.headers.get('x-user');
  if (!usuario) return;
  try {
    const t = JSON.parse(usuario).token;
    if (tokenVigente(t)) token = t;
  } catch (e) {}
}

async function pedir(metodo, url, cuerpo, extras, sinToken) {
  prepararDispositivo();
  const momento = Date.now();
  const accept = (extras && extras.Accept) || 'application/json';
  const tipo = (extras && extras['Content-Type']) || (cuerpo ? 'application/json; charset=utf-8' : 'application/json');
  const cabeceras = Object.assign({
    Accept: accept,
    'Content-Type': tipo,
    'x-client-token': `${momento},${md5(String(momento).split('').reverse().join(''))}`,
    'x-tr-signature': firma(metodo, accept, tipo, url, cuerpo, momento),
    'User-Agent': `${PAQUETE.package_name}/${PAQUETE.version_code} (Linux; U; Android 14; en_IN; ${modelo}; Build/UD1A.230803.041; Cronet/145.0.7582.0)`,
    'x-client-info': JSON.stringify(Object.assign({}, PAQUETE, {
      os: 'android',
      os_version: '14',
      device_id: dispositivo,
      install_store: 'official',
      gaid: '1b2212c1-dadf-43c3-a0c8-bd6ce48ae22d',
      brand: marca.toLowerCase(),
      model: modelo,
      system_language: 'en',
      net: 'NETWORK_WIFI',
      region: 'IN',
      timezone: 'Asia/Calcutta',
      sp_code: ''
    })),
    'x-client-status': '0'
  }, extras || {});
  if (!sinToken) {
    const t = await obtenerToken();
    if (t) cabeceras.Authorization = `Bearer ${t}`;
  }
  const opciones = { method: metodo, headers: cabeceras };
  if (cuerpo) opciones.body = cuerpo;
  const host = url.replace(/^https?:\/\//, '').split('/')[0];
  const hosts = HOSTS.includes(host) ? [host].concat(HOSTS.filter((h) => h !== host)).slice(0, 3) : [host];
  for (let i = 0; i < hosts.length; i++) {
    try {
      const respuesta = await conLimite(traer(url.replace(host, hosts[i]), opciones), 10000);
      if (!respuesta.ok) {
        if ((respuesta.status === 403 || respuesta.status === 429 || respuesta.status >= 500) && i + 1 < hosts.length) continue;
        return null;
      }
      const texto = await respuesta.text();
      guardarToken(respuesta);
      try {
        return { datos: JSON.parse(texto), cabeceras: respuesta.headers };
      } catch (e) {
        return { datos: texto, cabeceras: respuesta.headers };
      }
    } catch (e) {
      if (i + 1 === hosts.length) return null;
    }
  }
  return null;
}

async function obtenerToken() {
  if (tokenVigente(token)) return token;
  await pedir('GET', TOKEN_URL, null, {}, true);
  return token || '';
}

async function getSubject(subjectId) {
  const r = await pedir('GET', `${API}/wefeed-mobile-bff/subject-api/get?subjectId=${encodeURIComponent(String(subjectId))}`);
  return r && r.datos && r.datos.data ? r.datos.data : null;
}
async function searchSubjects(keyword) {
  const body = JSON.stringify({ page: 1, perPage: 20, keyword: String(keyword || ''), restrictKid: 1 });
  const r = await pedir('POST', `${API}/wefeed-mobile-bff/subject-api/search/v2`, body);
  const groups = r && r.datos && r.datos.data && r.datos.data.results;
  if (!Array.isArray(groups)) return [];
  return groups.reduce((all, g) => all.concat(g.subjects || []), []);
}
module.exports = { getSubject, searchSubjects };
