const { wrapBudget } = require('../shared/budget');
const { isLatinSpanish, LATINO_LABEL, LATINO_CODE } = require('../shared/language');
/**
 * MovieBox Provider Plugin for Nuvio (v2.2.4 - Hermes-Safe h5-api Search + play/v2 + TV BFF Fallback)
 *
 * Uses h5-api.aoneroom.com /wefeed-h5api-bff/subject/search + /detail (movieboxhd.net origin,
 * guest Bearer token), encrypted /wefeed-h5api-bff/subject/play/v2 (officialmoviebox.com ->
 * h5-api.aoneroom.com) with pure-JS Solinas P-256 ECDH / HKDF / HMAC / AES-256-GCM, and
 * tv.aoneroom.com /wefeed-tv-bff/subject/play-info/v2 fallback (ZERO BigInt, ZERO URLSearchParams,
 * ZERO external deps). Filters out anti-piracy trap/placeholder and 15m preview clips.
 */
var __MovieBoxNuvio = (() => {
  var __defProp = Object.defineProperty;
  var __defProps = Object.defineProperties;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropDescs = Object.getOwnPropertyDescriptors;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __getOwnPropSymbols = Object.getOwnPropertySymbols;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __propIsEnum = Object.prototype.propertyIsEnumerable;
  var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
  var __spreadValues = (a, b) => {
    for (var prop in b || (b = {}))
      if (__hasOwnProp.call(b, prop))
        __defNormalProp(a, prop, b[prop]);
    if (__getOwnPropSymbols)
      for (var prop of __getOwnPropSymbols(b)) {
        if (__propIsEnum.call(b, prop))
          __defNormalProp(a, prop, b[prop]);
      }
    return a;
  };
  var __spreadProps = (a, b) => __defProps(a, __getOwnPropDescs(b));
  var __objRest = (source, exclude) => {
    var target = {};
    for (var prop in source)
      if (__hasOwnProp.call(source, prop) && exclude.indexOf(prop) < 0)
        target[prop] = source[prop];
    if (source != null && __getOwnPropSymbols)
      for (var prop of __getOwnPropSymbols(source)) {
        if (exclude.indexOf(prop) < 0 && __propIsEnum.call(source, prop))
          target[prop] = source[prop];
      }
    return target;
  };
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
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

  // ../../.gemini/antigravity-cli/brain/586a51bf-591b-428c-b2fb-8980035e6cc1/scratch/moviebox-nuvio-entry.ts
  var moviebox_nuvio_entry_exports = {};
  __export(moviebox_nuvio_entry_exports, {
    getStreams: () => getStreams
  });

  // vega-providers/providers/moviebox/playCrypto.ts
  var PLAY_V2_VERSION = 1;
  var SIGN_VERSION = "1";
  var SESSION_PATH = "/wefeed-h5api-bff/play/crypto/session";
  var PLAY_V2_PATH = "/wefeed-h5api-bff/subject/play/v2";
  function utf8Encode(str) {
    if (typeof TextEncoder !== "undefined") return new TextEncoder().encode(str);
    const s = unescape(encodeURIComponent(str));
    const out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }
  function utf8Decode(bytes) {
    if (typeof TextDecoder !== "undefined") {
      return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    }
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return decodeURIComponent(escape(bin));
  }
  var B64U_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  function b64uEncode(bytes) {
    let out = "";
    for (let i = 0; i < bytes.length; i += 3) {
      const b0 = bytes[i];
      const b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;
      const b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
      out += B64U_CHARS[b0 >> 2];
      out += B64U_CHARS[(b0 & 3) << 4 | b1 >> 4];
      if (i + 1 < bytes.length) out += B64U_CHARS[(b1 & 15) << 2 | b2 >> 6];
      if (i + 2 < bytes.length) out += B64U_CHARS[b2 & 63];
    }
    return out;
  }
  function b64uDecode(str) {
    const clean = str.replace(/=+$/, "");
    const out = new Uint8Array(Math.floor(clean.length * 3 / 4));
    let acc = 0;
    let bits = 0;
    let idx = 0;
    for (let i = 0; i < clean.length; i++) {
      const v = B64U_CHARS.indexOf(clean[i]);
      if (v === -1) continue;
      acc = acc << 6 | v;
      bits += 6;
      if (bits >= 8) {
        bits -= 8;
        out[idx++] = acc >> bits & 255;
      }
    }
    return out.subarray(0, idx);
  }
  function concatBytes(...parts) {
    let total = 0;
    for (const p of parts) total += p.length;
    const out = new Uint8Array(total);
    let offset = 0;
    for (const p of parts) {
      out.set(p, offset);
      offset += p.length;
    }
    return out;
  }
  function u32be(n) {
    const b = new Uint8Array(4);
    new DataView(b.buffer).setUint32(0, n >>> 0, false);
    return b;
  }
  function lenPrefixed(s) {
    const b = utf8Encode(s);
    return concatBytes(u32be(b.length), b);
  }
  function getWebCrypto() {
    return typeof globalThis !== "undefined" && globalThis !== null && typeof globalThis.crypto === "object" && globalThis.crypto !== null ? globalThis.crypto : void 0;
  }
  function randomBytes(n) {
    const out = new Uint8Array(n);
    const c = getWebCrypto();
    if (c && typeof c.getRandomValues === "function") {
      c.getRandomValues(out);
      return out;
    }
    for (let i = 0; i < n; i++) out[i] = Math.floor(Math.random() * 256);
    return out;
  }
  var SHA_K = new Uint32Array([
    1116352408,
    1899447441,
    3049323471,
    3921009573,
    961987163,
    1508970993,
    2453635748,
    2870763221,
    3624381080,
    310598401,
    607225278,
    1426881987,
    1925078388,
    2162078206,
    2614888103,
    3248222580,
    3835390401,
    4022224774,
    264347078,
    604807628,
    770255983,
    1249150122,
    1555081692,
    1996064986,
    2554220882,
    2821834349,
    2952996808,
    3210313671,
    3336571891,
    3584528711,
    113926993,
    338241895,
    666307205,
    773529912,
    1294757372,
    1396182291,
    1695183700,
    1986661051,
    2177026350,
    2456956037,
    2730485921,
    2820302411,
    3259730800,
    3345764771,
    3516065817,
    3600352804,
    4094571909,
    275423344,
    430227734,
    506948616,
    659060556,
    883997877,
    958139571,
    1322822218,
    1537002063,
    1747873779,
    1955562222,
    2024104815,
    2227730452,
    2361852424,
    2428436474,
    2756734187,
    3204031479,
    3329325298
  ]);
  function sha256Bytes(msg) {
    const len = msg.length;
    const paddedLen = Math.ceil((len + 9) / 64) * 64;
    const padded = new Uint8Array(paddedLen);
    padded.set(msg);
    padded[len] = 128;
    const dv = new DataView(padded.buffer);
    dv.setUint32(paddedLen - 4, len * 8 >>> 0, false);
    dv.setUint32(paddedLen - 8, Math.floor(len * 8 / 4294967296), false);
    let h0 = 1779033703, h1 = 3144134277, h2 = 1013904242, h3 = 2773480762;
    let h4 = 1359893119, h5 = 2600822924, h6 = 528734635, h7 = 1541459225;
    const w = new Uint32Array(64);
    const rotr = (x, n) => x >>> n | x << 32 - n;
    for (let off = 0; off < paddedLen; off += 64) {
      for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4, false);
      for (let i = 16; i < 64; i++) {
        const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ w[i - 15] >>> 3;
        const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ w[i - 2] >>> 10;
        w[i] = w[i - 16] + s0 + w[i - 7] + s1 | 0;
      }
      let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
      for (let i = 0; i < 64; i++) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = e & f ^ ~e & g;
        const t1 = h + S1 + ch + SHA_K[i] + w[i] | 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = a & b ^ a & c ^ b & c;
        const t2 = S0 + maj | 0;
        h = g;
        g = f;
        f = e;
        e = d + t1 | 0;
        d = c;
        c = b;
        b = a;
        a = t1 + t2 | 0;
      }
      h0 = h0 + a | 0;
      h1 = h1 + b | 0;
      h2 = h2 + c | 0;
      h3 = h3 + d | 0;
      h4 = h4 + e | 0;
      h5 = h5 + f | 0;
      h6 = h6 + g | 0;
      h7 = h7 + h | 0;
    }
    const out = new Uint8Array(32);
    const odv = new DataView(out.buffer);
    [h0, h1, h2, h3, h4, h5, h6, h7].forEach((v, i) => odv.setUint32(i * 4, v >>> 0, false));
    return out;
  }
  function hmacSha256(key, data) {
    const k = key.length > 64 ? sha256Bytes(key) : key;
    const ipad = new Uint8Array(64).fill(54);
    const opad = new Uint8Array(64).fill(92);
    for (let i = 0; i < k.length; i++) {
      ipad[i] ^= k[i];
      opad[i] ^= k[i];
    }
    return sha256Bytes(concatBytes(opad, sha256Bytes(concatBytes(ipad, data))));
  }
  function hkdfSha256(ikm, salt, info, len = 32) {
    const prk = hmacSha256(salt.length ? salt : new Uint8Array(32), ikm);
    const okm = new Uint8Array(len);
    let prev = new Uint8Array(0);
    let off = 0;
    for (let c = 1; off < len; c++) {
      prev = hmacSha256(prk, concatBytes(prev, info, new Uint8Array([c])));
      const take = Math.min(32, len - off);
      okm.set(prev.subarray(0, take), off);
      off += take;
    }
    return okm;
  }
  var AES_SBOX = new Uint8Array([
    99,
    124,
    119,
    123,
    242,
    107,
    111,
    197,
    48,
    1,
    103,
    43,
    254,
    215,
    171,
    118,
    202,
    130,
    201,
    125,
    250,
    89,
    71,
    240,
    173,
    212,
    162,
    175,
    156,
    164,
    114,
    192,
    183,
    253,
    147,
    38,
    54,
    63,
    247,
    204,
    52,
    165,
    229,
    241,
    113,
    216,
    49,
    21,
    4,
    199,
    35,
    195,
    24,
    150,
    5,
    154,
    7,
    18,
    128,
    226,
    235,
    39,
    178,
    117,
    9,
    131,
    44,
    26,
    27,
    110,
    90,
    160,
    82,
    59,
    214,
    179,
    41,
    227,
    47,
    132,
    83,
    209,
    0,
    237,
    32,
    252,
    177,
    91,
    106,
    203,
    190,
    57,
    74,
    76,
    88,
    207,
    208,
    239,
    170,
    251,
    67,
    77,
    51,
    133,
    69,
    249,
    2,
    127,
    80,
    60,
    159,
    168,
    81,
    163,
    64,
    143,
    146,
    157,
    56,
    245,
    188,
    182,
    218,
    33,
    16,
    255,
    243,
    210,
    205,
    12,
    19,
    236,
    95,
    151,
    68,
    23,
    196,
    167,
    126,
    61,
    100,
    93,
    25,
    115,
    96,
    129,
    79,
    220,
    34,
    42,
    144,
    136,
    70,
    238,
    184,
    20,
    222,
    94,
    11,
    219,
    224,
    50,
    58,
    10,
    73,
    6,
    36,
    92,
    194,
    211,
    172,
    98,
    145,
    149,
    228,
    121,
    231,
    200,
    55,
    109,
    141,
    213,
    78,
    169,
    108,
    86,
    244,
    234,
    101,
    122,
    174,
    8,
    186,
    120,
    37,
    46,
    28,
    166,
    180,
    198,
    232,
    221,
    116,
    31,
    75,
    189,
    139,
    138,
    112,
    62,
    181,
    102,
    72,
    3,
    246,
    14,
    97,
    53,
    87,
    185,
    134,
    193,
    29,
    158,
    225,
    248,
    152,
    17,
    105,
    217,
    142,
    148,
    155,
    30,
    135,
    233,
    206,
    85,
    40,
    223,
    140,
    161,
    137,
    13,
    191,
    230,
    66,
    104,
    65,
    153,
    45,
    15,
    176,
    84,
    187,
    22
  ]);
  function expandAes256Key(key) {
    const rk = new Uint32Array(60);
    const dv = new DataView(key.buffer, key.byteOffset, 32);
    for (let i = 0; i < 8; i++) rk[i] = dv.getUint32(i * 4, false);
    const rcon = [0, 1, 2, 4, 8, 16, 32, 64];
    for (let i = 8; i < 60; i++) {
      let t = rk[i - 1];
      if (i % 8 === 0) {
        t = (AES_SBOX[t >>> 16 & 255] << 24 | AES_SBOX[t >>> 8 & 255] << 16 | AES_SBOX[t & 255] << 8 | AES_SBOX[t >>> 24 & 255]) ^ rcon[i / 8] << 24;
      } else if (i % 8 === 4) {
        t = AES_SBOX[t >>> 24 & 255] << 24 | AES_SBOX[t >>> 16 & 255] << 16 | AES_SBOX[t >>> 8 & 255] << 8 | AES_SBOX[t & 255];
      }
      rk[i] = (rk[i - 8] ^ t) >>> 0;
    }
    return rk;
  }
  function aes256EncryptBlock(rk, inp) {
    const s = new Uint8Array(inp);
    const addRk = (round) => {
      for (let c = 0; c < 4; c++) {
        const w = rk[round * 4 + c];
        s[c * 4] ^= w >>> 24 & 255;
        s[c * 4 + 1] ^= w >>> 16 & 255;
        s[c * 4 + 2] ^= w >>> 8 & 255;
        s[c * 4 + 3] ^= w & 255;
      }
    };
    const xtime = (x) => (x << 1 ^ (x & 128 ? 27 : 0)) & 255;
    addRk(0);
    for (let r = 1; r <= 14; r++) {
      for (let i = 0; i < 16; i++) s[i] = AES_SBOX[s[i]];
      let t = s[1];
      s[1] = s[5];
      s[5] = s[9];
      s[9] = s[13];
      s[13] = t;
      t = s[2];
      s[2] = s[10];
      s[10] = t;
      t = s[6];
      s[6] = s[14];
      s[14] = t;
      t = s[15];
      s[15] = s[11];
      s[11] = s[7];
      s[7] = s[3];
      s[3] = t;
      if (r < 14) {
        for (let c = 0; c < 4; c++) {
          const i = c * 4;
          const a0 = s[i], a1 = s[i + 1], a2 = s[i + 2], a3 = s[i + 3];
          const xr = a0 ^ a1 ^ a2 ^ a3;
          s[i] = a0 ^ xr ^ xtime(a0 ^ a1);
          s[i + 1] = a1 ^ xr ^ xtime(a1 ^ a2);
          s[i + 2] = a2 ^ xr ^ xtime(a2 ^ a3);
          s[i + 3] = a3 ^ xr ^ xtime(a3 ^ a0);
        }
      }
      addRk(r);
    }
    return s;
  }
  function ghashMul(x, h) {
    const z = new Uint8Array(16);
    const v = new Uint8Array(h);
    for (let i = 0; i < 128; i++) {
      if (x[i >> 3] >>> 7 - (i & 7) & 1) {
        for (let j = 0; j < 16; j++) z[j] ^= v[j];
      }
      const lsb = v[15] & 1;
      for (let j = 15; j > 0; j--) v[j] = v[j] >>> 1 | (v[j - 1] & 1) << 7;
      v[0] >>>= 1;
      if (lsb) v[0] ^= 225;
    }
    return z;
  }
  function ghash(h, aad, ct) {
    let y = new Uint8Array(16);
    const feed = (buf) => {
      for (let off = 0; off < buf.length; off += 16) {
        const blk = new Uint8Array(16);
        blk.set(buf.subarray(off, Math.min(off + 16, buf.length)));
        for (let j = 0; j < 16; j++) y[j] ^= blk[j];
        y = ghashMul(y, h);
      }
    };
    feed(aad);
    feed(ct);
    const lenBlk = new Uint8Array(16);
    const dv = new DataView(lenBlk.buffer);
    dv.setUint32(4, aad.length * 8 >>> 0, false);
    dv.setUint32(12, ct.length * 8 >>> 0, false);
    for (let j = 0; j < 16; j++) y[j] ^= lenBlk[j];
    return ghashMul(y, h);
  }
  function aes256GcmDecryptJs(key, iv, aad, ctWithTag) {
    const rk = expandAes256Key(key);
    const H = aes256EncryptBlock(rk, new Uint8Array(16));
    const ct = ctWithTag.subarray(0, ctWithTag.length - 16);
    const tag = ctWithTag.subarray(ctWithTag.length - 16);
    const j0 = new Uint8Array(16);
    j0.set(iv.subarray(0, 12), 0);
    j0[15] = 1;
    const expectedTag = ghash(H, aad, ct);
    const ej0 = aes256EncryptBlock(rk, j0);
    let diff = 0;
    for (let i = 0; i < 16; i++) diff |= expectedTag[i] ^ ej0[i] ^ tag[i];
    if (diff !== 0) throw new Error("AUTHENTICATION_FAILED");
    const plain = new Uint8Array(ct.length);
    const ctr = new Uint8Array(j0);
    const dv = new DataView(ctr.buffer);
    for (let off = 0, c = 2; off < ct.length; off += 16, c++) {
      dv.setUint32(12, c >>> 0, false);
      const ks = aes256EncryptBlock(rk, ctr);
      const take = Math.min(16, ct.length - off);
      for (let i = 0; i < take; i++) plain[off + i] = ct[off + i] ^ ks[i];
    }
    return plain;
  }
  var LIMBS = 16;
  var P256_P_HEX = "ffffffff00000001000000000000000000000000ffffffffffffffffffffffff";
  var P256_N_HEX = "ffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551";
  var P256_GX_HEX = "6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296";
  var P256_GY_HEX = "4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5";
  function feFromBytes32(b) {
    const out = new Array(LIMBS);
    for (let i = 0; i < LIMBS; i++) {
      const hi = b[31 - i * 2 - 1] || 0;
      const lo = b[31 - i * 2] || 0;
      out[i] = hi << 8 | lo;
    }
    return out;
  }
  function feFromHex(hex) {
    const clean = hex.length < 64 ? "0".repeat(64 - hex.length) + hex : hex.slice(hex.length - 64);
    const b = new Uint8Array(32);
    for (let i = 0; i < 32; i++) b[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
    return feFromBytes32(b);
  }
  function feToBytes32(a) {
    const out = new Uint8Array(32);
    for (let i = 0; i < LIMBS; i++) {
      out[31 - i * 2] = a[i] & 255;
      out[31 - i * 2 - 1] = a[i] >>> 8 & 255;
    }
    return out;
  }
  function feSmall(n) {
    const out = new Array(LIMBS).fill(0);
    out[0] = n & 65535;
    return out;
  }
  function feClone(a) {
    return a.slice();
  }
  function feIsZero(a) {
    for (let i = 0; i < LIMBS; i++) if (a[i] !== 0) return false;
    return true;
  }
  function feEq(a, b) {
    for (let i = 0; i < LIMBS; i++) if (a[i] !== b[i]) return false;
    return true;
  }
  function feCmp(a, b) {
    for (let i = LIMBS - 1; i >= 0; i--) {
      if (a[i] !== b[i]) return a[i] < b[i] ? -1 : 1;
    }
    return 0;
  }
  function feAddRaw(a, b) {
    const out = new Array(LIMBS);
    let carry = 0;
    for (let i = 0; i < LIMBS; i++) {
      const s = a[i] + b[i] + carry;
      out[i] = s & 65535;
      carry = s >>> 16;
    }
    return { v: out, c: carry };
  }
  function feSubRaw(a, b) {
    const out = new Array(LIMBS);
    let borrow = 0;
    for (let i = 0; i < LIMBS; i++) {
      const d = a[i] - b[i] - borrow;
      if (d < 0) {
        out[i] = d + 65536;
        borrow = 1;
      } else {
        out[i] = d;
        borrow = 0;
      }
    }
    return { v: out, br: borrow };
  }
  function feShr1(a) {
    const out = new Array(LIMBS);
    for (let i = 0; i < LIMBS; i++) {
      out[i] = a[i] >>> 1 | (i + 1 < LIMBS ? (a[i + 1] & 1) << 15 : 0);
    }
    return out;
  }
  var FE_P = feFromHex(P256_P_HEX);
  var FE_N = feFromHex(P256_N_HEX);
  var FE_GX = feFromHex(P256_GX_HEX);
  var FE_GY = feFromHex(P256_GY_HEX);
  var FE_ZERO = feSmall(0);
  var FE_ONE = feSmall(1);
  function feAdd(a, b) {
    const r = feAddRaw(a, b);
    return r.c || feCmp(r.v, FE_P) >= 0 ? feSubRaw(r.v, FE_P).v : r.v;
  }
  function feSub(a, b) {
    const r = feSubRaw(a, b);
    return r.br ? feAddRaw(r.v, FE_P).v : r.v;
  }
  function feDouble(a) {
    return feAdd(a, a);
  }
  var P256_P32 = [4294967295, 4294967295, 4294967295, 0, 0, 0, 1, 4294967295];
  function feMul(a, b) {
    const prod = new Array(LIMBS * 2).fill(0);
    for (let i = 0; i < LIMBS; i++) {
      const ai = a[i];
      if (ai === 0) continue;
      for (let j = 0; j < LIMBS; j++) prod[i + j] += ai * b[j];
    }
    let carry = 0;
    for (let i = 0; i < LIMBS * 2; i++) {
      const v = prod[i] + carry;
      prod[i] = v & 65535;
      carry = Math.floor(v / 65536);
    }
    const c = new Array(16);
    for (let i = 0; i < 16; i++) c[i] = prod[i * 2] + prod[i * 2 + 1] * 65536 >>> 0;
    const w = [
      c[0] + c[8] + c[9] - c[11] - c[12] - c[13] - c[14],
      c[1] + c[9] + c[10] - c[12] - c[13] - c[14] - c[15],
      c[2] + c[10] + c[11] - c[13] - c[14] - c[15],
      c[3] + 2 * c[11] + 2 * c[12] + c[13] - c[15] - c[8] - c[9],
      c[4] + 2 * c[12] + 2 * c[13] + c[14] - c[9] - c[10],
      c[5] + 2 * c[13] + 2 * c[14] + c[15] - c[10] - c[11],
      c[6] + 2 * c[14] + 2 * c[15] + c[14] + c[13] - c[8] - c[9],
      c[7] + 2 * c[15] + c[15] + c[8] - c[10] - c[11] - c[12] - c[13]
    ];
    let sc = 0;
    for (let i = 0; i < 8; i++) {
      const v = w[i] + sc;
      sc = Math.floor(v / 4294967296);
      w[i] = v - sc * 4294967296;
    }
    while (sc > 0) {
      let b0 = 0;
      for (let i = 0; i < 8; i++) {
        const v = w[i] - P256_P32[i] + b0;
        b0 = Math.floor(v / 4294967296);
        w[i] = v - b0 * 4294967296;
      }
      sc += b0;
    }
    while (sc < 0) {
      let c0 = 0;
      for (let i = 0; i < 8; i++) {
        const v = w[i] + P256_P32[i] + c0;
        c0 = Math.floor(v / 4294967296);
        w[i] = v - c0 * 4294967296;
      }
      sc += c0;
    }
    const out = new Array(LIMBS);
    for (let i = 0; i < 8; i++) {
      out[i * 2] = w[i] & 65535;
      out[i * 2 + 1] = Math.floor(w[i] / 65536) & 65535;
    }
    return feCmp(out, FE_P) >= 0 ? feSubRaw(out, FE_P).v : out;
  }
  function feHalfModP(a) {
    if ((a[0] & 1) === 0) return feShr1(a);
    const r = feAddRaw(a, FE_P);
    const out = feShr1(r.v);
    if (r.c) out[LIMBS - 1] |= 32768;
    return out;
  }
  function feInv(a) {
    let u = feClone(a);
    if (feCmp(u, FE_P) >= 0) u = feSubRaw(u, FE_P).v;
    let v = feClone(FE_P);
    let x1 = feSmall(1);
    let x2 = feSmall(0);
    while (!feEq(u, FE_ONE) && !feEq(v, FE_ONE)) {
      while ((u[0] & 1) === 0) {
        u = feShr1(u);
        x1 = feHalfModP(x1);
      }
      while ((v[0] & 1) === 0) {
        v = feShr1(v);
        x2 = feHalfModP(x2);
      }
      if (feCmp(u, v) >= 0) {
        u = feSubRaw(u, v).v;
        x1 = feSub(x1, x2);
      } else {
        v = feSubRaw(v, u).v;
        x2 = feSub(x2, x1);
      }
    }
    return feEq(u, FE_ONE) ? x1 : x2;
  }
  function jacDouble(pt) {
    const [x, y, z] = pt;
    if (feIsZero(y) || feIsZero(z)) return [FE_ONE, FE_ONE, FE_ZERO];
    const yy = feMul(y, y);
    const s = feDouble(feDouble(feMul(x, yy)));
    const zz = feMul(z, z);
    let m = feMul(feSub(x, zz), feAdd(x, zz));
    m = feAdd(feDouble(m), m);
    const nx = feSub(feMul(m, m), feDouble(s));
    const y4 = feMul(yy, yy);
    const eightY4 = feDouble(feDouble(feDouble(y4)));
    const ny = feSub(feMul(m, feSub(s, nx)), eightY4);
    const nz = feDouble(feMul(y, z));
    return [nx, ny, nz];
  }
  function jacAdd(p1, p2) {
    if (feIsZero(p1[2])) return p2;
    if (feIsZero(p2[2])) return p1;
    const z1z1 = feMul(p1[2], p1[2]);
    const z2z2 = feMul(p2[2], p2[2]);
    const u1 = feMul(p1[0], z2z2);
    const u2 = feMul(p2[0], z1z1);
    const s1 = feMul(feMul(p1[1], p2[2]), z2z2);
    const s2 = feMul(feMul(p2[1], p1[2]), z1z1);
    if (feEq(u1, u2)) return feEq(s1, s2) ? jacDouble(p1) : [FE_ONE, FE_ONE, FE_ZERO];
    const h = feSub(u2, u1);
    const hh = feMul(h, h);
    const i = feDouble(feDouble(hh));
    const j = feMul(h, i);
    const r = feDouble(feSub(s2, s1));
    const v = feMul(u1, i);
    const nx = feSub(feSub(feMul(r, r), j), feDouble(v));
    const ny = feSub(feMul(r, feSub(v, nx)), feDouble(feMul(s1, j)));
    const zsum = feAdd(p1[2], p2[2]);
    const nz = feMul(h, feSub(feSub(feMul(zsum, zsum), z1z1), z2z2));
    return [nx, ny, nz];
  }
  function jacMul(k, pt) {
    let acc = [FE_ONE, FE_ONE, FE_ZERO];
    let cur = pt;
    for (let bit = 0; bit < 256; bit++) {
      if (k[bit >>> 4] >>> (bit & 15) & 1) acc = jacAdd(acc, cur);
      cur = jacDouble(cur);
    }
    return acc;
  }
  function parseJsonBody(raw) {
    if (raw == null) return null;
    if (typeof raw === "object") return raw;
    if (typeof raw === "string") {
      try {
        return JSON.parse(raw);
      } catch (e) {
        return null;
      }
    }
    return null;
  }
  var sessionCache = /* @__PURE__ */ new Map();
  var pendingNegotiations = /* @__PURE__ */ new Map();
  var subtleVerified = null;
  function canUseSubtle() {
    return __async(this, null, function* () {
      var _a;
      if (subtleVerified !== null) return subtleVerified;
      const subtle = (_a = getWebCrypto()) == null ? void 0 : _a.subtle;
      if (!subtle) {
        subtleVerified = false;
        return false;
      }
      try {
        const hkdf = yield subtle.importKey("raw", new Uint8Array(32), "HKDF", false, ["deriveKey"]);
        yield subtle.deriveKey(
          { name: "HKDF", hash: "SHA-256", salt: new Uint8Array(32), info: new Uint8Array(4) },
          hkdf,
          { name: "AES-GCM", length: 256 },
          false,
          ["decrypt"]
        );
        subtleVerified = true;
      } catch (e) {
        subtleVerified = false;
      }
      return subtleVerified;
    });
  }
  function negotiateSession(baseUrl, headers, providerContext, signal) {
    return __async(this, null, function* () {
      var _a, _b, _c, _d;
      const useSubtle = yield canUseSubtle();
      const subtle = useSubtle ? (_b = (_a = getWebCrypto()) == null ? void 0 : _a.subtle) != null ? _b : null : null;
      let clientPubB64u;
      let subtlePrivateKey = null;
      let jsPrivKey = FE_ZERO;
      if (subtle) {
        const kp = yield subtle.generateKey(
          { name: "ECDH", namedCurve: "P-256" },
          false,
          ["deriveBits"]
        );
        subtlePrivateKey = kp.privateKey;
        const rawPub = yield subtle.exportKey("raw", kp.publicKey);
        clientPubB64u = b64uEncode(new Uint8Array(rawPub));
      } else {
        jsPrivKey = feFromBytes32(randomBytes(32));
        if (feCmp(jsPrivKey, FE_N) >= 0) jsPrivKey = feSubRaw(jsPrivKey, FE_N).v;
        if (feIsZero(jsPrivKey)) jsPrivKey = FE_ONE;
        const [jx, jy, jz] = jacMul(jsPrivKey, [FE_GX, FE_GY, FE_ONE]);
        const zi = feInv(jz);
        const zi2 = feMul(zi, zi);
        const ax = feMul(jx, zi2);
        const ay = feMul(jy, feMul(zi2, zi));
        const rawPub = concatBytes(new Uint8Array([4]), feToBytes32(ax), feToBytes32(ay));
        clientPubB64u = b64uEncode(rawPub);
      }
      const sessionUrl = `${baseUrl.replace(/\/$/, "")}${SESSION_PATH}`;
      const reqBody = { v: PLAY_V2_VERSION, client_public_key: clientPubB64u };
      const reqHeaders = __spreadProps(__spreadValues({}, headers), {
        Accept: "application/json",
        "Content-Type": "application/json"
      });
      let data;
      if (providerContext == null ? void 0 : providerContext.axios) {
        const res = yield providerContext.axios.post(sessionUrl, reqBody, {
          headers: reqHeaders,
          signal,
          timeout: 12e3,
          validateStatus: () => true
        });
        if (res.status < 200 || res.status >= 300) return null;
        data = parseJsonBody(res.data);
      } else {
        const res = yield fetch(sessionUrl, {
          method: "POST",
          headers: reqHeaders,
          body: JSON.stringify(reqBody),
          signal
        });
        if (!res.ok) return null;
        data = yield res.json();
      }
      if ((data == null ? void 0 : data.code) !== 0 || ((_c = data == null ? void 0 : data.crypto) == null ? void 0 : _c.status) !== "ok") return null;
      const cr = data.crypto;
      const salt = b64uDecode(cr.salt);
      const serverPubBytes = b64uDecode(cr.server_public_key);
      const aesInfo = utf8Encode(JSON.stringify(["wefeed-play", PLAY_V2_VERSION, cr.kid, cr.site]));
      const signInfo = utf8Encode(JSON.stringify(["wefeed-play-sign", PLAY_V2_VERSION, cr.kid, cr.site]));
      const serverTime = Number((_d = cr.server_time) != null ? _d : data.server_time);
      const expiresAt = Number(cr.expires_at);
      const serverTimeOffsetMs = serverTime * 1e3 - Date.now();
      if (subtle && subtlePrivateKey) {
        const srvKey = yield subtle.importKey(
          "raw",
          serverPubBytes.buffer.slice(serverPubBytes.byteOffset, serverPubBytes.byteOffset + serverPubBytes.byteLength),
          { name: "ECDH", namedCurve: "P-256" },
          false,
          []
        );
        const sharedBits = yield subtle.deriveBits(
          { name: "ECDH", public: srvKey },
          subtlePrivateKey,
          256
        );
        const hkdfKey = yield subtle.importKey("raw", sharedBits, "HKDF", false, ["deriveKey"]);
        const saltBuf = salt.buffer.slice(salt.byteOffset, salt.byteOffset + salt.byteLength);
        const subtleAesKey = yield subtle.deriveKey(
          { name: "HKDF", hash: "SHA-256", salt: saltBuf, info: aesInfo },
          hkdfKey,
          { name: "AES-GCM", length: 256 },
          false,
          ["decrypt"]
        );
        const subtleSignKey = yield subtle.deriveKey(
          { name: "HKDF", hash: "SHA-256", salt: saltBuf, info: signInfo },
          hkdfKey,
          { name: "HMAC", hash: "SHA-256", length: 256 },
          false,
          ["sign"]
        );
        return {
          kid: cr.kid,
          site: cr.site,
          expiresAt,
          serverTimeOffsetMs,
          subtleAesKey,
          subtleSignKey
        };
      }
      const sx = feFromBytes32(serverPubBytes.subarray(1, 33));
      const sy = feFromBytes32(serverPubBytes.subarray(33, 65));
      const [rx, , rz] = jacMul(jsPrivKey, [sx, sy, FE_ONE]);
      const rzi = feInv(rz);
      const sharedBytes = feToBytes32(feMul(rx, feMul(rzi, rzi)));
      return {
        kid: cr.kid,
        site: cr.site,
        expiresAt,
        serverTimeOffsetMs,
        aesKeyBytes: hkdfSha256(sharedBytes, salt, aesInfo, 32),
        signKeyBytes: hkdfSha256(sharedBytes, salt, signInfo, 32)
      };
    });
  }
  function getSession(baseUrl, headers, providerContext, signal) {
    return __async(this, null, function* () {
      const existing = sessionCache.get(baseUrl);
      if (existing && existing.expiresAt * 1e3 > Date.now() + existing.serverTimeOffsetMs + 1e4) {
        return existing;
      }
      let pending = pendingNegotiations.get(baseUrl);
      if (!pending) {
        pending = negotiateSession(baseUrl, headers, providerContext, signal).then((sess) => {
          if (sess) sessionCache.set(baseUrl, sess);
          return sess;
        }).finally(() => {
          pendingNegotiations.delete(baseUrl);
        });
        pendingNegotiations.set(baseUrl, pending);
      }
      return pending;
    });
  }
  function buildSignPayload(entries, kid, requestId, timestamp) {
    const sorted = [...entries].sort(
      ([a], [b]) => a < b ? -1 : a > b ? 1 : 0
    );
    const parts = [
      utf8Encode("wefeed-play-sign-v1"),
      u32be(sorted.length)
    ];
    for (const [k, v] of sorted) {
      parts.push(lenPrefixed(k), lenPrefixed(v));
    }
    parts.push(
      lenPrefixed(kid),
      lenPrefixed(requestId),
      lenPrefixed(SIGN_VERSION),
      lenPrefixed(timestamp)
    );
    return concatBytes(...parts);
  }
  function parseQueryEntries(query) {
    if (!query) return [];
    const entries = [];
    for (const part of query.split("&")) {
      if (!part) continue;
      const eq = part.indexOf("=");
      const k = decodeURIComponent((eq < 0 ? part : part.slice(0, eq)).replace(/\+/g, " "));
      const v = decodeURIComponent((eq < 0 ? "" : part.slice(eq + 1)).replace(/\+/g, " "));
      entries.push([k, v]);
    }
    return entries;
  }
  var RETRY_REASONS = /* @__PURE__ */ new Set([
    "KEY_MISSING",
    "KEY_EXPIRED_OR_NOT_FOUND",
    "IP_MISMATCH"
  ]);
  var FINGERPRINT_HEADER = "X-Play-Fingerprint";
  var FINGERPRINT_PAGE_ID = "ssr-movieboxId";
  function buildPlayFingerprint(pageUrl) {
    const nav = typeof navigator !== "undefined" ? navigator : void 0;
    const d = {};
    const e = {};
    const read = (key, get) => {
      try {
        const value = get();
        if (value === void 0 || value === null || value === "") e[key] = "u";
        else d[key] = value;
      } catch (e2) {
        e[key] = "e";
      }
    };
    read("c", () => void 0);
    read("g", () => void 0);
    read("h", () => nav == null ? void 0 : nav.hardwareConcurrency);
    read("m", () => nav == null ? void 0 : nav.deviceMemory);
    read(
      "s",
      () => typeof screen !== "undefined" ? [screen.width, screen.height] : void 0
    );
    read("t", () => Intl.DateTimeFormat().resolvedOptions().timeZone);
    read(
      "l",
      () => {
        var _a;
        return ((_a = nav == null ? void 0 : nav.languages) == null ? void 0 : _a.length) ? Array.from(nav.languages).slice(0, 3) : (nav == null ? void 0 : nav.language) ? [nav.language] : void 0;
      }
    );
    read("a", () => void 0);
    read("p", () => nav == null ? void 0 : nav.platform);
    read("w", () => nav == null ? void 0 : nav.webdriver);
    const payload = { v: 1, d };
    if (Object.keys(e).length) payload.e = e;
    payload.url = pageUrl;
    payload.pId = FINGERPRINT_PAGE_ID;
    return b64uEncode(utf8Encode(JSON.stringify(payload)));
  }
  function fetchPlayV2(apiBase, entriesInput, headers, providerContext, signal) {
    return __async(this, null, function* () {
      var _a, _b;
      const entries = Array.isArray(entriesInput) ? entriesInput.slice() : parseQueryEntries(entriesInput.toString());
      if (!entries.some(([k]) => k === "streamSignType")) {
        entries.push(["streamSignType", "1"]);
      }
      const queryString = entries.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join("&");
      const playUrl = `${apiBase.replace(/\/$/, "")}${PLAY_V2_PATH}?${queryString}`;
      for (let attempt = 0; attempt < 2; attempt++) {
        const session = yield getSession(apiBase, headers, providerContext, signal);
        if (!session) return { status: 500, data: null };
        const requestId = b64uEncode(randomBytes(16));
        const timestamp = String(
          Math.floor((Date.now() + session.serverTimeOffsetMs) / 1e3)
        );
        const signPayload = buildSignPayload(entries, session.kid, requestId, timestamp);
        let signature;
        const subtle = (_a = getWebCrypto()) == null ? void 0 : _a.subtle;
        if (session.subtleSignKey && subtleVerified && subtle) {
          const sigBuf = yield subtle.sign(
            "HMAC",
            session.subtleSignKey,
            signPayload
          );
          signature = b64uEncode(new Uint8Array(sigBuf));
        } else if (session.signKeyBytes) {
          signature = b64uEncode(hmacSha256(session.signKeyBytes, signPayload));
        } else {
          return { status: 500, data: null };
        }
        const reqHeaders = __spreadProps(__spreadValues({}, headers), {
          [FINGERPRINT_HEADER]: headers[FINGERPRINT_HEADER] || buildPlayFingerprint(headers.Referer || apiBase),
          "X-Play-Key-Id": session.kid,
          "X-Play-Request-Id": requestId,
          "X-Play-Sign-Version": SIGN_VERSION,
          "X-Play-Timestamp": timestamp,
          "X-Play-Signature": signature
        });
        let status;
        let body;
        if (providerContext == null ? void 0 : providerContext.axios) {
          const res = yield providerContext.axios.get(playUrl, {
            headers: reqHeaders,
            signal,
            timeout: 15e3,
            validateStatus: () => true
          });
          status = res.status;
          body = parseJsonBody(res.data);
        } else {
          const res = yield fetch(playUrl, { headers: reqHeaders, signal });
          status = res.status;
          body = yield res.json().catch(() => null);
        }
        if (attempt === 0 && RETRY_REASONS.has((body == null ? void 0 : body.reason) || (body == null ? void 0 : body.message) || "")) {
          sessionCache.delete(apiBase);
          continue;
        }
        if (status < 200 || status >= 300 || (body == null ? void 0 : body.code) !== 0) {
          return { status, data: body };
        }
        const enc = body.data;
        if ((enc == null ? void 0 : enc.iv) && (enc == null ? void 0 : enc.ciphertext)) {
          const iv = b64uDecode(enc.iv);
          const ct = b64uDecode(enc.ciphertext);
          const aad = utf8Encode(
            JSON.stringify([PLAY_V2_VERSION, session.kid, session.site, requestId])
          );
          let plain;
          const decSubtle = (_b = getWebCrypto()) == null ? void 0 : _b.subtle;
          if (session.subtleAesKey && subtleVerified && decSubtle) {
            const decBuf = yield decSubtle.decrypt(
              {
                name: "AES-GCM",
                iv,
                additionalData: aad,
                tagLength: 128
              },
              session.subtleAesKey,
              ct
            );
            plain = new Uint8Array(decBuf);
          } else if (session.aesKeyBytes) {
            plain = aes256GcmDecryptJs(session.aesKeyBytes, iv, aad, ct);
          } else {
            return { status: 500, data: null };
          }
          return {
            status,
            data: __spreadProps(__spreadValues({}, body), { data: JSON.parse(utf8Decode(plain)) })
          };
        }
        return { status, data: body };
      }
      return { status: 500, data: null };
    });
  }

  // vega-providers/providers/extractors/crypto.ts
  var B64_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  function utf8ToBytes(str) {
    const out = [];
    const s = String(str != null ? str : "");
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      if (c < 128) {
        out.push(c);
      } else if (c < 2048) {
        out.push(192 | c >> 6, 128 | c & 63);
      } else if (c >= 55296 && c <= 56319 && i + 1 < s.length) {
        const c2 = s.charCodeAt(++i);
        const cp = 65536 + ((c & 1023) << 10 | c2 & 1023);
        out.push(
          240 | cp >> 18,
          128 | cp >> 12 & 63,
          128 | cp >> 6 & 63,
          128 | cp & 63
        );
      } else {
        out.push(224 | c >> 12, 128 | c >> 6 & 63, 128 | c & 63);
      }
    }
    return out;
  }
  function base64DecodeBytes(input) {
    let clean = String(input || "").replace(/-/g, "+").replace(/_/g, "/").replace(/[^A-Za-z0-9+/=]/g, "");
    while (clean.length % 4 !== 0) clean += "=";
    const out = [];
    for (let i = 0; i < clean.length; i += 4) {
      const e1 = B64_CHARS.indexOf(clean.charAt(i));
      const e2 = B64_CHARS.indexOf(clean.charAt(i + 1));
      const e3 = clean.charAt(i + 2) === "=" ? -1 : B64_CHARS.indexOf(clean.charAt(i + 2));
      const e4 = clean.charAt(i + 3) === "=" ? -1 : B64_CHARS.indexOf(clean.charAt(i + 3));
      if (e1 < 0 || e2 < 0) break;
      out.push(e1 << 2 | e2 >> 4);
      if (e3 !== -1) out.push((e2 & 15) << 4 | e3 >> 2);
      if (e4 !== -1) out.push((e3 & 3) << 6 | e4);
    }
    return out;
  }
  function base64EncodeBytes(bytes) {
    let out = "";
    for (let i = 0; i < bytes.length; i += 3) {
      const b1 = bytes[i];
      const has2 = i + 1 < bytes.length;
      const has3 = i + 2 < bytes.length;
      const b2 = has2 ? bytes[i + 1] : 0;
      const b3 = has3 ? bytes[i + 2] : 0;
      out += B64_CHARS.charAt(b1 >> 2);
      out += B64_CHARS.charAt((b1 & 3) << 4 | b2 >> 4);
      out += has2 ? B64_CHARS.charAt((b2 & 15) << 2 | b3 >> 6) : "=";
      out += has3 ? B64_CHARS.charAt(b3 & 63) : "=";
    }
    return out;
  }
  var MD5_S = [
    7,
    12,
    17,
    22,
    7,
    12,
    17,
    22,
    7,
    12,
    17,
    22,
    7,
    12,
    17,
    22,
    5,
    9,
    14,
    20,
    5,
    9,
    14,
    20,
    5,
    9,
    14,
    20,
    5,
    9,
    14,
    20,
    4,
    11,
    16,
    23,
    4,
    11,
    16,
    23,
    4,
    11,
    16,
    23,
    4,
    11,
    16,
    23,
    6,
    10,
    15,
    21,
    6,
    10,
    15,
    21,
    6,
    10,
    15,
    21,
    6,
    10,
    15,
    21
  ];
  var MD5_K = [
    3614090360,
    3905402710,
    606105819,
    3250441966,
    4118548399,
    1200080426,
    2821735955,
    4249261313,
    1770035416,
    2336552879,
    4294925233,
    2304563134,
    1804603682,
    4254626195,
    2792965006,
    1236535329,
    4129170786,
    3225465664,
    643717713,
    3921069994,
    3593408605,
    38016083,
    3634488961,
    3889429448,
    568446438,
    3275163606,
    4107603335,
    1163531501,
    2850285829,
    4243563512,
    1735328473,
    2368359562,
    4294588738,
    2272392833,
    1839030562,
    4259657740,
    2763975236,
    1272893353,
    4139469664,
    3200236656,
    681279174,
    3936430074,
    3572445317,
    76029189,
    3654602809,
    3873151461,
    530742520,
    3299628645,
    4096336452,
    1126891415,
    2878612391,
    4237533241,
    1700485571,
    2399980690,
    4293915773,
    2240044497,
    1873313359,
    4264355552,
    2734768916,
    1309151649,
    4149444226,
    3174756917,
    718787259,
    3951481745
  ];
  function md5Bytes(inputBytes) {
    const msg = inputBytes.slice();
    const origBitLen = msg.length * 8;
    msg.push(128);
    while (msg.length % 64 !== 56) msg.push(0);
    const lowBits = origBitLen >>> 0;
    const highBits = Math.floor(origBitLen / 4294967296) >>> 0;
    for (let b = 0; b < 4; b++) msg.push(lowBits >>> b * 8 & 255);
    for (let b = 0; b < 4; b++) msg.push(highBits >>> b * 8 & 255);
    let a0 = 1732584193;
    let b0 = 4023233417;
    let c0 = 2562383102;
    let d0 = 271733878;
    for (let offset = 0; offset < msg.length; offset += 64) {
      const M = new Array(16);
      for (let j = 0; j < 16; j++) {
        const idx = offset + j * 4;
        M[j] = msg[idx] | msg[idx + 1] << 8 | msg[idx + 2] << 16 | msg[idx + 3] << 24;
      }
      let A = a0;
      let B = b0;
      let C = c0;
      let D = d0;
      for (let i = 0; i < 64; i++) {
        let F;
        let g;
        if (i < 16) {
          F = B & C | ~B & D;
          g = i;
        } else if (i < 32) {
          F = D & B | ~D & C;
          g = (5 * i + 1) % 16;
        } else if (i < 48) {
          F = B ^ C ^ D;
          g = (3 * i + 5) % 16;
        } else {
          F = C ^ (B | ~D);
          g = 7 * i % 16;
        }
        const sum = A + F + MD5_K[i] + M[g] | 0;
        const s = MD5_S[i];
        const rot = sum << s | sum >>> 32 - s;
        A = D;
        D = C;
        C = B;
        B = B + rot | 0;
      }
      a0 = a0 + A | 0;
      b0 = b0 + B | 0;
      c0 = c0 + C | 0;
      d0 = d0 + D | 0;
    }
    const words = [a0, b0, c0, d0];
    const digest = [];
    for (let w = 0; w < 4; w++) {
      digest.push(
        words[w] & 255,
        words[w] >>> 8 & 255,
        words[w] >>> 16 & 255,
        words[w] >>> 24 & 255
      );
    }
    return digest;
  }
  function md5Hex(bytes) {
    const d = md5Bytes(bytes);
    let hex = "";
    for (let i = 0; i < d.length; i++) {
      const h = d[i].toString(16);
      hex += h.length === 1 ? "0" + h : h;
    }
    return hex;
  }
  function hmacMd5Bytes(keyBytes, messageBytes) {
    let k = keyBytes.slice();
    if (k.length > 64) k = md5Bytes(k);
    while (k.length < 64) k.push(0);
    const oPad = new Array(64);
    const iPad = new Array(64);
    for (let i = 0; i < 64; i++) {
      oPad[i] = k[i] ^ 92;
      iPad[i] = k[i] ^ 54;
    }
    return md5Bytes(oPad.concat(md5Bytes(iPad.concat(messageBytes))));
  }
  var AES_SBOX2 = [
    99,
    124,
    119,
    123,
    242,
    107,
    111,
    197,
    48,
    1,
    103,
    43,
    254,
    215,
    171,
    118,
    202,
    130,
    201,
    125,
    250,
    89,
    71,
    240,
    173,
    212,
    162,
    175,
    156,
    164,
    114,
    192,
    183,
    253,
    147,
    38,
    54,
    63,
    247,
    204,
    52,
    165,
    229,
    241,
    113,
    216,
    49,
    21,
    4,
    199,
    35,
    195,
    24,
    150,
    5,
    154,
    7,
    18,
    128,
    226,
    235,
    39,
    178,
    117,
    9,
    131,
    44,
    26,
    27,
    110,
    90,
    160,
    82,
    59,
    214,
    179,
    41,
    227,
    47,
    132,
    83,
    209,
    0,
    237,
    32,
    252,
    177,
    91,
    106,
    203,
    190,
    57,
    74,
    76,
    88,
    207,
    208,
    239,
    170,
    251,
    67,
    77,
    51,
    133,
    69,
    249,
    2,
    127,
    80,
    60,
    159,
    168,
    81,
    163,
    64,
    143,
    146,
    157,
    56,
    245,
    188,
    182,
    218,
    33,
    16,
    255,
    243,
    210,
    205,
    12,
    19,
    236,
    95,
    151,
    68,
    23,
    196,
    167,
    126,
    61,
    100,
    93,
    25,
    115,
    96,
    129,
    79,
    220,
    34,
    42,
    144,
    136,
    70,
    238,
    184,
    20,
    222,
    94,
    11,
    219,
    224,
    50,
    58,
    10,
    73,
    6,
    36,
    92,
    194,
    211,
    172,
    98,
    145,
    149,
    228,
    121,
    231,
    200,
    55,
    109,
    141,
    213,
    78,
    169,
    108,
    86,
    244,
    234,
    101,
    122,
    174,
    8,
    186,
    120,
    37,
    46,
    28,
    166,
    180,
    198,
    232,
    221,
    116,
    31,
    75,
    189,
    139,
    138,
    112,
    62,
    181,
    102,
    72,
    3,
    246,
    14,
    97,
    53,
    87,
    185,
    134,
    193,
    29,
    158,
    225,
    248,
    152,
    17,
    105,
    217,
    142,
    148,
    155,
    30,
    135,
    233,
    206,
    85,
    40,
    223,
    140,
    161,
    137,
    13,
    191,
    230,
    66,
    104,
    65,
    153,
    45,
    15,
    176,
    84,
    187,
    22
  ];
  var AES_INV_SBOX = new Array(256);
  for (let i = 0; i < 256; i++) AES_INV_SBOX[AES_SBOX2[i]] = i;

  // vega-providers/providers/moviebox/webApi.ts
  var H5_API_BASE = "https://h5-api.aoneroom.com";
  var H5_ORIGIN = "https://movieboxhd.net";
  var TV_API_BASE = "https://tv.aoneroom.com";
  var DEFAULT_MOVIEBOX_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
  var TV_GATEWAY_SECRET_B64 = "76iRl07s0xSN9jqmEWAt79EBJZulIQIsV64FZr2O";
  var STOCK_CERT_SHA256 = "03d4b741632d136bc23e2de4c6adcdb7712f1980b619c183221801730bbd0410";
  var MOBILE_APP_ID = "4U01pxRu278GqCZKY9";
  var MOBILE_VERSION_NAME = "4.0.03.0930.03";
  var MOBILE_VERSION_CODE = 50020132;
  var TRAP_URL_MARKERS = [
    "macdn.aoneroom.com",
    "b164fbfb43",
    "80da52722e",
    "1c7de0bd33",
    "9a0461bc39",
    "notice.mp4",
    "please_update",
    "update_app"
  ];
  var h5BearerCache = null;
  var h5BearerInflight = null;
  var tvBearerCache = null;
  var tvBearerInflight = null;
  function parseJsonSafe(raw) {
    if (raw == null) return null;
    if (typeof raw === "object") return raw;
    if (typeof raw === "string") {
      try {
        return JSON.parse(raw);
      } catch (e) {
        return null;
      }
    }
    return null;
  }
  function getHeader(headers, target) {
    if (!headers) return "";
    const lower = target.toLowerCase();
    if (typeof headers.get === "function") {
      return String(headers.get(target) || headers.get(lower) || "");
    }
    for (const key of Object.keys(headers)) {
      if (key.toLowerCase() === lower) {
        const v = headers[key];
        return Array.isArray(v) ? String(v[0] || "") : String(v || "");
      }
    }
    return "";
  }
  function buildH5ClientToken(nowMs = Date.now()) {
    const seconds = String(Math.floor(nowMs / 1e3));
    const reversed = seconds.split("").reverse().join("");
    return `${seconds},${md5Hex(utf8ToBytes(reversed))}`;
  }
  function randomHex(len) {
    const chars = "0123456789abcdef";
    let out = "";
    for (let i = 0; i < len; i++) {
      out += chars.charAt(Math.floor(Math.random() * 16));
    }
    return out;
  }
  function randomUuid() {
    return `${randomHex(8)}-${randomHex(4)}-4${randomHex(3)}-a${randomHex(3)}-${randomHex(12)}`;
  }
  function hasDrm(drm) {
    if (drm == null || drm === false) return false;
    if (typeof drm === "string") return drm.trim().length > 0;
    return true;
  }
  function isMovieBoxTrapUrl(url) {
    const lower = String(url || "").trim().toLowerCase();
    if (!lower) return true;
    if (lower.indexOf("/preview/") !== -1) return true;
    for (let i = 0; i < TRAP_URL_MARKERS.length; i++) {
      if (lower.indexOf(TRAP_URL_MARKERS[i]) !== -1) return true;
    }
    return false;
  }
  function isUsableMovieBoxStream(source, isSeries) {
    if (!source || source.vipLocked || hasDrm(source.drm)) return false;
    const url = String(source.url || "").trim();
    if (!/^https:\/\//i.test(url) || isMovieBoxTrapUrl(url)) return false;
    const dur = Number(source.duration || 0);
    if (dur > 0 && (isSeries ? dur <= 120 : dur <= 960)) return false;
    return true;
  }
  function baseMediaUrl(url) {
    const q = String(url || "").indexOf("?");
    return q >= 0 ? url.slice(0, q) : String(url || "");
  }
  function isUnauthorizedResponse(status, bodyText, json) {
    if (status === 401) return true;
    const code = Number(json == null ? void 0 : json.code);
    if (code === 401 || code === 441) return true;
    return /JWT token has expired/i.test(bodyText || String((json == null ? void 0 : json.message) || ""));
  }
  function httpRequest(method, url, headers, body, providerContext, signal, timeoutMs = 12e3) {
    return __async(this, null, function* () {
      if (providerContext == null ? void 0 : providerContext.axios) {
        const res = method === "POST" ? yield providerContext.axios.post(url, body || "", {
          headers,
          signal,
          timeout: timeoutMs,
          validateStatus: () => true
        }) : yield providerContext.axios.get(url, {
          headers,
          signal,
          timeout: timeoutMs,
          validateStatus: () => true
        });
        const text = typeof res.data === "string" ? res.data : res.data != null ? JSON.stringify(res.data) : "";
        return {
          status: res.status,
          headers: res.headers,
          text,
          json: parseJsonSafe(res.data)
        };
      }
      const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
      let timer;
      let timedOut = false;
      const onParentAbort = () => {
        if (ctrl) {
          try {
            ctrl.abort();
          } catch (e) {
          }
        }
      };
      if (signal) {
        if (signal.aborted) onParentAbort();
        else if (typeof signal.addEventListener === "function") {
          signal.addEventListener("abort", onParentAbort);
        }
      }
      const opts = { method, headers };
      if (method === "POST" && body !== void 0) opts.body = body;
      if (ctrl) opts.signal = ctrl.signal;
      try {
        const tp = new Promise((_, reject) => {
          timer = setTimeout(() => {
            timedOut = true;
            if (ctrl) {
              try {
                ctrl.abort();
              } catch (e) {
              }
            }
            reject(new Error(`Timeout ${timeoutMs}ms`));
          }, timeoutMs);
        });
        const res = yield Promise.race([fetch(url, opts), tp]);
        const text = yield res.text();
        return {
          status: res.status,
          headers: res.headers,
          text,
          json: parseJsonSafe(text)
        };
      } catch (err) {
        if (timedOut) throw err;
        throw err;
      } finally {
        clearTimeout(timer);
        if (signal && typeof signal.removeEventListener === "function") {
          signal.removeEventListener("abort", onParentAbort);
        }
      }
    });
  }
  function fetchH5Bearer(userAgent, providerContext, signal, forceNew = false) {
    return __async(this, null, function* () {
      if (!forceNew && h5BearerCache && h5BearerCache.expiresAt > Date.now()) {
        return h5BearerCache.token;
      }
      if (!forceNew && h5BearerInflight) return h5BearerInflight;
      const task = (() => __async(null, null, function* () {
        var _a;
        try {
          const res = yield httpRequest(
            "GET",
            `${H5_API_BASE}/wefeed-h5api-bff/home`,
            {
              Accept: "application/json",
              "Content-Type": "application/json",
              "X-Client-Info": JSON.stringify({ timezone: "America/Mexico_City" }),
              "X-Request-Lang": "en",
              "x-site-domain": "",
              Referer: `${H5_ORIGIN}/`,
              Origin: H5_ORIGIN,
              "User-Agent": userAgent || DEFAULT_MOVIEBOX_UA,
              "X-Client-Token": buildH5ClientToken()
            },
            void 0,
            providerContext,
            signal,
            1e4
          );
          if (res.status < 200 || res.status >= 300) return null;
          const xUser = getHeader(res.headers, "x-user");
          const token = (_a = parseJsonSafe(xUser)) == null ? void 0 : _a.token;
          if (!token || typeof token !== "string") return null;
          h5BearerCache = { token, expiresAt: Date.now() + 25 * 60 * 1e3 };
          return token;
        } catch (e) {
          return null;
        } finally {
          h5BearerInflight = null;
        }
      }))();
      if (!forceNew) h5BearerInflight = task;
      return task;
    });
  }
  function h5ApiJson(_0, _1) {
    return __async(this, arguments, function* (method, pathWithQuery, options = {}) {
      const ua = options.userAgent || DEFAULT_MOVIEBOX_UA;
      let bearer = yield fetchH5Bearer(ua, options.providerContext, options.signal, false);
      if (!bearer) return null;
      const referer = options.detailPath ? `${H5_ORIGIN}/detail/${encodeURIComponent(options.detailPath)}` : `${H5_ORIGIN}/`;
      for (let attempt = 0; attempt < 2; attempt++) {
        const res = yield httpRequest(
          method,
          `${H5_API_BASE}${pathWithQuery}`,
          {
            Accept: "application/json",
            "Content-Type": "application/json",
            "X-Client-Info": JSON.stringify({ timezone: "Asia/Kolkata" }),
            "X-Request-Lang": "es",
            "x-site-domain": "",
            Referer: referer,
            Origin: H5_ORIGIN,
            "User-Agent": ua,
            Authorization: `Bearer ${bearer}`
          },
          options.body,
          options.providerContext,
          options.signal,
          options.timeoutMs || 12e3
        );
        if (attempt === 0 && isUnauthorizedResponse(res.status, res.text, res.json)) {
          h5BearerCache = null;
          bearer = yield fetchH5Bearer(ua, options.providerContext, options.signal, true);
          if (!bearer) return null;
          continue;
        }
        if (res.status < 200 || res.status >= 300) return null;
        return res.json;
      }
      return null;
    });
  }
  function searchSubjectsH5(_0) {
    return __async(this, arguments, function* (keyword, options = {}) {
      var _a, _b;
      const clean = String(keyword || "").trim();
      if (!clean) return [];
      try {
        const json = yield h5ApiJson("POST", "/wefeed-h5api-bff/subject/search", {
          body: JSON.stringify({
            keyword: clean,
            page: 1,
            perPage: options.perPage || 24,
            subjectType: options.subjectType || 0
          }),
          userAgent: options.userAgent,
          providerContext: options.providerContext,
          signal: options.signal,
          timeoutMs: 1e4
        });
        if ((json == null ? void 0 : json.code) !== 0) return [];
        const items = ((_a = json == null ? void 0 : json.data) == null ? void 0 : _a.items) || ((_b = json == null ? void 0 : json.data) == null ? void 0 : _b.list) || [];
        return Array.isArray(items) ? items : [];
      } catch (e) {
        return [];
      }
    });
  }
  function getDetailH5(_0, _1) {
    return __async(this, arguments, function* (detailPath, subjectId, options = {}) {
      var _a;
      try {
        let qs = "";
        if (detailPath) qs = `detailPath=${encodeURIComponent(detailPath)}`;
        else if (subjectId) qs = `subjectId=${encodeURIComponent(subjectId)}`;
        else return null;
        const json = yield h5ApiJson("GET", `/wefeed-h5api-bff/detail?${qs}`, {
          detailPath: detailPath || void 0,
          userAgent: options.userAgent,
          providerContext: options.providerContext,
          signal: options.signal,
          timeoutMs: 1e4
        });
        if ((json == null ? void 0 : json.code) !== 0 || !((_a = json == null ? void 0 : json.data) == null ? void 0 : _a.subject)) return null;
        return {
          subject: json.data.subject,
          resource: json.data.resource || {}
        };
      } catch (e) {
        return null;
      }
    });
  }
  function buildTvTrSignature(method, pathname, params, bodyStr, timestampMs) {
    const sorted = params.slice().sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
    const qs = sorted.map(([k, v]) => `${k}=${v}`).join("&");
    const resource = qs ? `${pathname}?${qs}` : pathname;
    const bodyBytes = bodyStr ? utf8ToBytes(bodyStr) : [];
    const bodyLen = bodyBytes.length ? String(bodyBytes.length) : "";
    const bodyMd5 = bodyBytes.length ? md5Hex(bodyBytes.slice(0, 102400)) : "";
    const canonical = [
      method.toUpperCase(),
      "application/json",
      "application/json;charset=UTF-8",
      bodyLen,
      String(timestampMs),
      bodyMd5,
      resource
    ].join("\n");
    const keyBytes = base64DecodeBytes(TV_GATEWAY_SECRET_B64);
    const sig = hmacMd5Bytes(keyBytes, utf8ToBytes(canonical));
    return `${timestampMs}|2|${base64EncodeBytes(sig)}`;
  }
  function tvSignedRequest(method, pathname, params, bodyStr, token, providerContext, signal) {
    return __async(this, null, function* () {
      const nowMs = Date.now();
      const tsStr = String(nowMs);
      const host = "tv.aoneroom.com";
      const allParams = params.slice();
      if (!allParams.some(([k]) => k === "host")) allParams.push(["host", host]);
      const query = allParams.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join("&");
      const url = `${TV_API_BASE}${pathname}?${query}`;
      const sec = Math.floor(nowMs / 1e3);
      const ms = String(nowMs % 1e3);
      const paddedMs = ms.length === 1 ? "00" + ms : ms.length === 2 ? "0" + ms : ms;
      const stamp = `${sec}${paddedMs}000${Math.floor(Math.random() * 999)}`;
      const buildTag = `${stamp}.${md5Hex(utf8ToBytes(`${STOCK_CERT_SHA256}oneroom${stamp}`))}`;
      const revTs = tsStr.split("").reverse().join("");
      const clientInfo = {
        package_name: "com.community.oneroom",
        version_name: MOBILE_VERSION_NAME,
        version_code: MOBILE_VERSION_CODE,
        os: "android",
        os_version: "13",
        install_ch: "ps",
        device_id: randomHex(32),
        install_store: "ps",
        gaid: randomUuid(),
        brand: "Redmi",
        model: "23078RKD5C",
        system_language: "en",
        net: "NETWORK_WIFI",
        region: "IN",
        timezone: "Asia/Kolkata",
        sp_code: "40401",
        "X-Play-Mode": "2",
        "X-Client-Build": buildTag
      };
      const headers = {
        "User-Agent": `com.community.oneroom/${MOBILE_VERSION_CODE} (Linux; U; Android 13; en_US; 23078RKD5C; Build/TQ2A.230405.003; Cronet/135.0.7012.3)`,
        Accept: "application/json",
        "Content-Type": "application/json;charset=UTF-8",
        "X-M-Version": MOBILE_VERSION_NAME,
        "X-Sign-Version": "2.0",
        appid: MOBILE_APP_ID,
        region: "IN",
        lang: "en",
        os: "android",
        "X-Timestamp": tsStr,
        Referer: `${TV_API_BASE}/`,
        "X-Client-Token": `${tsStr},${md5Hex(utf8ToBytes(revTs))}`,
        "X-Client-Build": buildTag,
        "x-tr-signature": buildTvTrSignature(method, pathname, allParams, bodyStr, nowMs),
        "X-Play-Mode": "2",
        "X-Client-Info": JSON.stringify(clientInfo),
        "X-Client-Status": token ? "0" : "1"
      };
      if (token) headers.Authorization = `Bearer ${token}`;
      return httpRequest(
        method,
        url,
        headers,
        method === "POST" ? bodyStr : void 0,
        providerContext,
        signal,
        12e3
      );
    });
  }
  function fetchTvBearer(providerContext, signal, forceNew = false) {
    return __async(this, null, function* () {
      if (!forceNew && tvBearerCache && tvBearerCache.expiresAt > Date.now()) {
        return tvBearerCache.token;
      }
      if (!forceNew && tvBearerInflight) return tvBearerInflight;
      const task = (() => __async(null, null, function* () {
        var _a, _b;
        try {
          const res = yield tvSignedRequest(
            "POST",
            "/wefeed-tv-bff/user/visitor-login",
            [],
            "{}",
            null,
            providerContext,
            signal
          );
          const token = (_b = (_a = res.json) == null ? void 0 : _a.data) == null ? void 0 : _b.token;
          if (res.status < 200 || res.status >= 300 || !token || typeof token !== "string") {
            return null;
          }
          tvBearerCache = { token, expiresAt: Date.now() + 25 * 60 * 1e3 };
          return token;
        } catch (e) {
          return null;
        } finally {
          tvBearerInflight = null;
        }
      }))();
      if (!forceNew) tvBearerInflight = task;
      return task;
    });
  }
  function fetchTvBffFallback(subjectId, season, episode, isSeries, providerContext, signal) {
    return __async(this, null, function* () {
      var _a, _b;
      if (!subjectId) return [];
      try {
        let token = yield fetchTvBearer(providerContext, signal, false);
        if (!token) return [];
        const params = [
          ["subjectId", String(subjectId)],
          ["se", isSeries && season > 0 ? String(season) : "0"],
          ["ep", isSeries && episode > 0 ? String(episode) : "0"],
          ["vipLevel", "1"],
          ["isVip", "true"]
        ];
        let res = yield tvSignedRequest(
          "GET",
          "/wefeed-tv-bff/subject/play-info/v2",
          params,
          "",
          token,
          providerContext,
          signal
        );
        if (isUnauthorizedResponse(res.status, res.text, res.json)) {
          tvBearerCache = null;
          token = yield fetchTvBearer(providerContext, signal, true);
          if (!token) return [];
          res = yield tvSignedRequest(
            "GET",
            "/wefeed-tv-bff/subject/play-info/v2",
            params,
            "",
            token,
            providerContext,
            signal
          );
        }
        if (res.status < 200 || res.status >= 300 || ((_a = res.json) == null ? void 0 : _a.code) !== 0) return [];
        const d = ((_b = res.json) == null ? void 0 : _b.data) || {};
        const raw = [
          ...Array.isArray(d.streams) ? d.streams : [],
          ...Array.isArray(d.resources) ? d.resources : []
        ];
        const usable = raw.filter((s) => isUsableMovieBoxStream(s, isSeries));
        if (!usable.length) return [];
        const urlResSet = /* @__PURE__ */ new Map();
        for (const item of usable) {
          const base = baseMediaUrl(String(item.url || ""));
          const resLabel = String(item.resolutions || item.resolution || item.quality || "").replace(/p$/i, "").trim();
          if (!urlResSet.has(base)) urlResSet.set(base, /* @__PURE__ */ new Set());
          if (resLabel) urlResSet.get(base).add(resLabel);
        }
        const seen = /* @__PURE__ */ new Set();
        const out = [];
        for (const item of usable) {
          const url = String(item.url || "").trim();
          const base = baseMediaUrl(url);
          if (!base || seen.has(base)) continue;
          seen.add(base);
          const claimedSet = urlResSet.get(base);
          const isSameUrlMultiRes = Boolean(claimedSet && claimedSet.size > 1);
          const rawRes = isSameUrlMultiRes ? "" : String(item.resolutions || item.resolution || item.quality || "").replace(/p$/i, "").trim();
          const fmt = /\.mpd(\?|$)/i.test(url) ? "DASH" : /\.m3u8(\?|$)/i.test(url) ? "HLS" : String(item.format || "MP4").toUpperCase();
          out.push({
            format: fmt,
            id: String(item.resourceId || item.id || ""),
            url,
            resolutions: rawRes,
            duration: Number(item.duration || 0),
            codecName: String(item.codecName || item.codec || ""),
            size: item.size ? String(item.size) : void 0,
            vipLocked: false,
            isSameUrlMultiRes
          });
        }
        return out;
      } catch (e) {
        return [];
      }
    });
  }

  // ../../.gemini/antigravity-cli/brain/586a51bf-591b-428c-b2fb-8980035e6cc1/scratch/moviebox-nuvio-entry.ts
  var BASE_URL = "https://officialmoviebox.com";
  var TMDB_PROXY_URL = "https://db.wecollege.net/3";
  var TMDB_DIRECT_URL = "https://api.themoviedb.org/3";
  var TMDB_API_KEY = "439c478a771f35c05022f9feabcca01c";
  var DEFAULT_UA = DEFAULT_MOVIEBOX_UA;
  function fetchWithTimeout(url, options = {}, timeoutMs = 1e4) {
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const opts = Object.assign({}, options);
    if (ctrl && !opts.signal) opts.signal = ctrl.signal;
    let timer;
    const tp = new Promise((_, reject) => {
      timer = setTimeout(() => {
        if (ctrl) {
          try {
            ctrl.abort();
          } catch (e) {
          }
        }
        reject(new Error(`Timeout ${timeoutMs}ms`));
      }, timeoutMs);
    });
    return Promise.race([fetch(url, opts), tp]).then(
      (r) => {
        clearTimeout(timer);
        return r;
      },
      (err) => {
        clearTimeout(timer);
        throw err;
      }
    );
  }
  function fetchPlayV2WithTimeout(apiBase, params, headers, timeoutMs = 15e3) {
    return __async(this, null, function* () {
      const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
      let timer;
      const tp = new Promise((_, reject) => {
        timer = setTimeout(() => {
          if (ctrl) {
            try {
              ctrl.abort();
            } catch (e) {
            }
          }
          reject(new Error(`Timeout ${timeoutMs}ms`));
        }, timeoutMs);
      });
      try {
        return yield Promise.race([
          fetchPlayV2(apiBase, params, headers, void 0, ctrl == null ? void 0 : ctrl.signal),
          tp
        ]);
      } finally {
        clearTimeout(timer);
      }
    });
  }
  function decodeNuxtData(values) {
    if (!Array.isArray(values) || values.length === 0) return null;
    const hydrated = new Array(values.length);
    function hydrate(index) {
      if (index === -1 || index === -2) return void 0;
      if (index === -3) return NaN;
      if (index === -4) return Infinity;
      if (index === -5) return -Infinity;
      if (index === -6) return -0;
      if (typeof index !== "number" || index < 0 || index >= values.length) return void 0;
      if (Object.prototype.hasOwnProperty.call(hydrated, index)) return hydrated[index];
      const value = values[index];
      if (!value || typeof value !== "object") {
        hydrated[index] = value;
        return value;
      }
      if (Array.isArray(value)) {
        const type = value[0];
        if (type === "Reactive" || type === "ShallowReactive" || type === "Ref" || type === "ShallowRef") {
          const res3 = hydrate(value[1]);
          hydrated[index] = res3;
          return res3;
        }
        if (type === "Set") {
          const res3 = /* @__PURE__ */ new Set();
          hydrated[index] = res3;
          for (let i = 1; i < value.length; i++) res3.add(hydrate(value[i]));
          return res3;
        }
        if (typeof type === "string") return void 0;
        const res2 = [];
        hydrated[index] = res2;
        for (const item of value) res2.push(item === -2 ? void 0 : hydrate(item));
        return res2;
      }
      const res = {};
      hydrated[index] = res;
      for (const [k, v] of Object.entries(value)) {
        if (k === "__proto__") continue;
        res[k] = hydrate(v);
      }
      return res;
    }
    return hydrate(0);
  }
  function extractNuxtJson(html) {
    const m = html.match(/<script[^>]*id=["']__NUXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i);
    if (!m || !m[1]) return null;
    try {
      return decodeNuxtData(JSON.parse(m[1]));
    } catch (e) {
      return null;
    }
  }
  function collectSubjects(root) {
    const found = [];
    const seenObj = /* @__PURE__ */ new Set();
    const seenKey = /* @__PURE__ */ new Set();
    function visit(cur) {
      if (!cur || typeof cur !== "object" || seenObj.has(cur)) return;
      seenObj.add(cur);
      if (typeof cur.detailPath === "string" && cur.detailPath && typeof cur.title === "string" && cur.title) {
        const k = `${cur.subjectId || ""}:${cur.detailPath}`;
        if (!seenKey.has(k)) {
          seenKey.add(k);
          found.push(cur);
        }
      }
      if (Array.isArray(cur)) {
        for (const v of cur) visit(v);
      } else {
        for (const v of Object.values(cur)) visit(v);
      }
    }
    visit(root);
    return found;
  }
  function findDetail(root) {
    const seen = /* @__PURE__ */ new Set();
    function visit(cur) {
      if (!cur || typeof cur !== "object" || seen.has(cur)) return null;
      seen.add(cur);
      if (cur.subject && typeof cur.subject === "object" && cur.resource && typeof cur.resource === "object") {
        return cur;
      }
      for (const v of Object.values(cur)) {
        const hit = visit(v);
        if (hit) return hit;
      }
      return null;
    }
    return visit(root);
  }
  function norm(s) {
    return String(s || "").toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
  }
  function foldIndic(s) {
    return norm(s).split(" ").filter(Boolean).map((w) => {
      let x = w.replace(/^shree/, "sri").replace(/^shri/, "sri");
      if (x.length >= 6 && x.endsWith("a")) x = x.slice(0, -1);
      return x;
    }).join(" ");
  }
  function stripTitleNoise(rawTitle) {
    return String(rawTitle || "").replace(/\[[^\]]*\]/g, " ").replace(/\bS\d+\s*-\s*S?\d+\b/gi, " ").replace(/\bSeason\s*\d+\s*-\s*\d+\b/gi, " ").replace(/\bS\d+\b/gi, " ").replace(/\bSeason\s*\d+\b/gi, " ").replace(/\s+/g, " ").trim();
  }
  function parseSeasonTag(rawTitle) {
    const rangeMatch = rawTitle.match(/\b(?:S|Season\s*)(\d+)\s*-\s*(?:S|Season\s*)?(\d+)\b/i);
    if (rangeMatch) {
      const a = Number(rangeMatch[1]);
      const b = Number(rangeMatch[2]);
      if (a > 0 && b >= a) return { min: a, max: b };
    }
    const singleMatch = rawTitle.match(/\b(?:S|Season\s*)(\d+)\b/i);
    if (singleMatch) {
      const n = Number(singleMatch[1]);
      if (n > 0) return { min: n, max: n };
    }
    return null;
  }
  function buildSearchQueries(title) {
    const clean = String(title || "").trim();
    if (!clean) return [];
    const queries = [clean];
    const pushUnique = (q) => {
      const t = q.trim();
      if (t && !queries.includes(t)) queries.push(t);
    };
    const sriAlt = clean.replace(/\bshree\b/gi, "Sri").replace(/\bshri/gi, (m) => m[0] === "S" ? "Sri" : "sri");
    const sriRamayanaAlt = sriAlt.replace(/\bramayan\b/gi, (m) => `${m}a`);
    pushUnique(sriRamayanaAlt);
    pushUnique(sriAlt);
    const ramayanaAlt = clean.replace(/\bramayan\b/gi, (m) => `${m}a`);
    pushUnique(ramayanaAlt);
    const colonHead = clean.split(":")[0].trim();
    if (colonHead && colonHead.length >= 4) pushUnique(colonHead);
    return queries.slice(0, 3);
  }
  function formatBytes(val) {
    const n = Number(val);
    if (!isFinite(n) || n <= 0) return "";
    if (n >= 1073741824) return `${(n / 1073741824).toFixed(2)} GB`;
    if (n >= 1048576) return `${Math.round(n / 1048576)} MB`;
    return "";
  }
  function formatDuration(secVal) {
    const s = Math.floor(Number(secVal) || 0);
    if (s <= 0) return "";
    const h = Math.floor(s / 3600);
    const m = Math.floor(s % 3600 / 60);
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
  }
  function qualityLabel(resStr, url) {
    const nums = String(resStr || "").split(",").map(Number).filter((v) => v >= 240 && v <= 4320);
    const top = nums.length ? Math.max(...nums) : 0;
    if (top >= 2160) return "4K";
    if (top >= 1080) return "1080p";
    if (top >= 720) return "720p";
    if (top >= 480) return "480p";
    if (top >= 360) return "360p";
    const m = url.match(/\b(2160|1080|720|480|360)p\b/i);
    return m ? `${m[1]}p` : "Auto";
  }
  function qRank(q) {
    const s = q.toUpperCase();
    if (s.includes("4K") || s.includes("2160")) return 4;
    if (s.includes("1080")) return 3;
    if (s.includes("720")) return 2;
    if (s.includes("480")) return 1;
    return 0;
  }
  var STOP_WORDS = /* @__PURE__ */ new Set(["the", "of", "a", "an", "and", "in", "on", "to", "for", "is", "at"]);
  function scoreCandidate(subj, targetTitle, targetYear, isMovie, season) {
    const rawTitle = String(subj.title || "");
    if (/\b(guitar|piano|cover|8d audio|ambient|session|lyrics|remix|ost|soundtrack|ringtone|trailer|teaser|full video|karaoke|slowed|reverb|edit|status|reaction|making of)\b/i.test(
      rawTitle
    )) {
      return -100;
    }
    const cleanCand = norm(stripTitleNoise(rawTitle));
    const cleanTarget = norm(targetTitle);
    if (!cleanCand || !cleanTarget) return -50;
    const sType = Number(subj.subjectType || 0);
    if (isMovie && sType === 2) return -100;
    if (!isMovie && sType === 1) return -100;
    if (sType > 2) return -100;
    const tYear = Number(String(targetYear || "").slice(0, 4));
    const candYear = Number(String(subj.releaseDate || "").slice(0, 4));
    const hasYears = tYear >= 1900 && tYear <= 2100 && candYear >= 1900 && candYear <= 2100;
    const yearDiff = hasYears ? Math.abs(candYear - tYear) : -1;
    const seasonTag = !isMovie ? parseSeasonTag(rawTitle) : null;
    const exactSingleSeasonMatch = !isMovie && season > 1 && seasonTag !== null && seasonTag.min === season && seasonTag.max === season;
    const inSeasonRange = !isMovie && season > 0 && seasonTag !== null && season >= seasonTag.min && season <= seasonTag.max;
    if (isMovie && hasYears && yearDiff >= 3) return -100;
    if (!isMovie && hasYears) {
      if (exactSingleSeasonMatch) {
        if (yearDiff > 15) return -100;
      } else if (yearDiff >= 4) {
        return -100;
      }
    }
    let score = 0;
    const wordBoundaryIncludes = (hay, needle) => (" " + hay + " ").includes(" " + needle + " ");
    if (cleanCand === cleanTarget) score += 90;
    else if (cleanCand.startsWith(cleanTarget + " ")) score += 65;
    else if (wordBoundaryIncludes(cleanCand, cleanTarget) && cleanTarget.length >= 6) score += 50;
    else {
      const foldCand = foldIndic(cleanCand);
      const foldTarget = foldIndic(cleanTarget);
      if (foldTarget.length >= 6 && foldCand === foldTarget) score += 85;
      else if (foldTarget.length >= 6 && foldCand.startsWith(foldTarget + " ")) score += 60;
      else if (foldTarget.length >= 6 && wordBoundaryIncludes(foldCand, foldTarget)) score += 50;
      else {
        const targetWords = cleanTarget.split(" ").filter((w) => w.length > 1 && !STOP_WORDS.has(w));
        const candWords = cleanCand.split(" ").filter(Boolean);
        const foldCandWords = foldCand.split(" ").filter(Boolean);
        if (targetWords.length < 2) return -50;
        let lastPos = -1;
        let hits = 0;
        for (const w of targetWords) {
          const fw = foldIndic(w);
          const pos = candWords.findIndex(
            (cw, idx) => idx > lastPos && (cw === w || fw.length >= 5 && foldCandWords[idx] === fw)
          );
          if (pos === -1) {
            if (hits === 0) return -50;
            continue;
          }
          lastPos = pos;
          hits++;
        }
        if (hits / targetWords.length < 0.85) return -50;
        score += Math.round(hits / targetWords.length * 55);
      }
    }
    if (yearDiff === 0) score += 30;
    else if (yearDiff === 1) score += 15;
    else if (isMovie && yearDiff === 2) score -= 20;
    else if (!isMovie && yearDiff === 3 && !exactSingleSeasonMatch) score -= 10;
    if (!isMovie && season > 0 && seasonTag !== null) {
      if (exactSingleSeasonMatch) score += 40;
      else if (inSeasonRange) score += 25;
      else score -= 60;
    }
    if (/\[hindi\]|hindi/i.test(rawTitle)) score += 12;
    if (/\[cam\]|\bcamrip\b|\bhdcam\b/i.test(rawTitle)) score -= 35;
    if (subj.hasResource === false) score -= 40;
    return score;
  }
  function resolveMetadata(tmdbId, isMovie, extraArgs) {
    return __async(this, null, function* () {
      var _a;
      extraArgs = extraArgs || {};
      let title = extraArgs.title || extraArgs.name || "";
      let year = extraArgs.year || (extraArgs.releaseDate ? String(extraArgs.releaseDate).slice(0, 4) : "");
      const cleanId = String(tmdbId || "").trim().replace(/^(?:tmdb|imdb|series|movie):/i, "").replace(/:\d+:\d+$/, "");
      if (title && year) return { title, year: String(year).slice(0, 4) };
      if (/^tt\d+$/i.test(cleanId)) {
        try {
          const r = yield fetchWithTimeout(
            `https://v3-cinemeta.strem.io/meta/${isMovie ? "movie" : "series"}/${cleanId}.json`,
            { headers: { "User-Agent": DEFAULT_UA } },
            6e3
          );
          if (r.ok) {
            const d = yield r.json();
            if ((_a = d == null ? void 0 : d.meta) == null ? void 0 : _a.name) return { title: d.meta.name, year: String(d.meta.year || "").slice(0, 4) };
          }
        } catch (e) {
        }
      }
      const tt = isMovie ? "movie" : "tv";
      for (const url of [
        `${TMDB_PROXY_URL}/${tt}/${cleanId}?language=en-US`,
        `${TMDB_DIRECT_URL}/${tt}/${cleanId}?api_key=${TMDB_API_KEY}&language=en-US`
      ]) {
        try {
          const r = yield fetchWithTimeout(
            url,
            { headers: { "User-Agent": DEFAULT_UA, Accept: "application/json" } },
            6500
          );
          if (!r.ok) continue;
          const d = yield r.json();
          if ((d == null ? void 0 : d.title) || (d == null ? void 0 : d.name)) {
            return {
              title: d.title || d.name,
              year: String(d.release_date || d.first_air_date || "").slice(0, 4)
            };
          }
        } catch (e) {
        }
      }
      return { title, year: String(year || "").slice(0, 4) };
    });
  }
  function searchCandidates(keyword, isMovie) {
    return __async(this, null, function* () {
      const h5Items = yield searchSubjectsH5(keyword, {
        perPage: 24,
        subjectType: isMovie ? 1 : 2,
        userAgent: DEFAULT_UA
      });
      if (h5Items.length > 0) return h5Items;
      const h5Any = yield searchSubjectsH5(keyword, {
        perPage: 24,
        subjectType: 0,
        userAgent: DEFAULT_UA
      });
      if (h5Any.length > 0) return h5Any;
      try {
        const r = yield fetchWithTimeout(
          `${BASE_URL}/web/searchResult?keyword=${encodeURIComponent(keyword)}`,
          {
            headers: {
              Cookie: "token=",
              "User-Agent": DEFAULT_UA,
              Accept: "text/html,application/xhtml+xml",
              Referer: `${BASE_URL}/`
            }
          },
          1e4
        );
        if (!r.ok) return [];
        const html = yield r.text();
        const nuxt = extractNuxtJson(html);
        if (!nuxt) return [];
        return collectSubjects(nuxt);
      } catch (e) {
        return [];
      }
    });
  }
  function fetchCaptionsFromBase(apiBase, subjectId, detailPath, stream, referer) {
    return __async(this, null, function* () {
      var _a;
      if (!(stream == null ? void 0 : stream.id) || !(stream == null ? void 0 : stream.format)) return [];
      const qs = `format=${encodeURIComponent(stream.format)}&id=${encodeURIComponent(stream.id)}&subjectId=${encodeURIComponent(subjectId)}&detailPath=${encodeURIComponent(detailPath)}`;
      const r = yield fetchWithTimeout(
        `${apiBase}/wefeed-h5api-bff/subject/caption?${qs}`,
        {
          headers: {
            Cookie: "token=",
            Accept: "application/json",
            "User-Agent": DEFAULT_UA,
            "x-client-info": JSON.stringify({ timezone: "Asia/Colombo" }),
            "x-source": "",
            Referer: referer
          }
        },
        7e3
      );
      if (!r.ok) return [];
      const j = yield r.json();
      const caps = ((_a = j == null ? void 0 : j.data) == null ? void 0 : _a.captions) || [];
      return caps.filter((c) => c == null ? void 0 : c.url).slice(0, 8).map((c) => ({
        url: c.url,
        lang: c.lan || "en",
        label: c.lanName || c.lan || "Subtitle"
      }));
    });
  }
  function fetchCaptions(subjectId, detailPath, stream, referer) {
    return __async(this, null, function* () {
      try {
        const primary = yield fetchCaptionsFromBase(BASE_URL, subjectId, detailPath, stream, referer);
        if (primary.length > 0) return primary;
        return yield fetchCaptionsFromBase(H5_API_BASE, subjectId, detailPath, stream, referer);
      } catch (e) {
        return [];
      }
    });
  }
  function resolveStreamsForTarget(target, isMovie, se, ep) {
    return __async(this, null, function* () {
      const isSeries = !isMovie;
      const watchQs = `id=${encodeURIComponent(target.subjectId)}&type=%2Fmovie%2Fdetail&detailSe=${isSeries ? se : ""}&detailEp=${isSeries ? ep : ""}&lang=en`;
      const referer = `${BASE_URL}/movies/${target.detailPath}?${watchQs}`;
      const params = [
        ["subjectId", target.subjectId],
        ["detailPath", target.detailPath]
      ];
      if (isSeries) {
        params.push(["se", String(se)]);
        params.push(["ep", String(ep)]);
      }
      const reqHeaders = {
        Cookie: "token=",
        Accept: "application/json",
        "User-Agent": DEFAULT_UA,
        "x-client-info": JSON.stringify({ timezone: "Asia/Colombo" }),
        "x-source": "",
        Referer: referer,
        Origin: BASE_URL,
        "X-Request-Lang": "en"
      };
      let sources = [];
      for (const apiBase of [H5_API_BASE, BASE_URL]) {
        try {
          const { status, data: json } = yield fetchPlayV2WithTimeout(apiBase, params, reqHeaders, 8e3);
          if (status < 200 || status >= 300 || (json == null ? void 0 : json.code) !== 0 || !(json == null ? void 0 : json.data)) continue;
          const allRaw = [
            ...json.data.streams || [],
            ...json.data.hls || [],
            ...json.data.dash || []
          ];
          const usable = allRaw.filter((s) => isUsableMovieBoxStream(s, isSeries));
          if (usable.length > 0) {
            sources = usable;
            break;
          }
        } catch (e) {
        }
      }
      if (!sources.length) {
        sources = yield fetchTvBffFallback(target.subjectId, se, ep, isSeries);
      }
      if (!sources.length) return [];
      const subs = [];
      const out = [];
      const seenBase = /* @__PURE__ */ new Set();
      for (const s of sources) {
        const base = baseMediaUrl(String(s.url || ""));
        if (!base || seenBase.has(base)) continue;
        seenBase.add(base);
        const fmt = String(s.format || "").toUpperCase();
        const isDash = fmt === "DASH" || fmt === "MPD" || /\.mpd(\?|$)/i.test(s.url);
        const isHls = fmt === "HLS" || fmt === "M3U8" || /\.m3u8(\?|$)/i.test(s.url);
        const type = isDash ? "mpd" : isHls ? "m3u8" : "mp4";
        if (type !== "mp4") continue;
        const q = s.isSameUrlMultiRes ? "Auto" : qualityLabel(s.resolutions, s.url);
        const size = formatBytes(s.size);
        const dur = formatDuration(s.duration);
        const hdrs = {
          Referer: `${BASE_URL}/`,
          Origin: BASE_URL,
          "User-Agent": DEFAULT_UA
        };
        if (s.signHeaderKey && s.signCookie && /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/.test(s.signHeaderKey)) {
          hdrs[s.signHeaderKey] = s.signCookie;
        }
        const isDownloadable = type === "mp4";
        const safeFile = `${target.title} [${target.label}] ${q}.mp4`.replace(/[\\/:*?"<>|]+/g, "_");
        out.push({
          name: `MovieBox | ${target.label} \u2022 ${q}${size ? ` (${size})` : ""}`,
          title: `${target.title} [${target.label}] - ${q} ${type.toUpperCase()}${dur ? ` \u2022 ${dur}` : ""}${size ? ` \u2022 ${size}` : ""}`,
          url: s.url,
          downloadUrl: isDownloadable ? s.url : void 0,
          download: isDownloadable,
          quality: q,
          size: size || void 0,
          duration: Number(s.duration) || void 0,
          type,
          format: type,
          provider: "moviebox",
          language: LATINO_LABEL,
          lang: LATINO_CODE,
          headers: hdrs,
          subtitles: subs,
          behaviorHints: isDownloadable ? { filename: safeFile } : void 0,
          _score: (isDownloadable ? 100 : 0) + qRank(q) * 20 + (/hindi/i.test(target.label) ? 15 : 0)
        });
      }
      return out;
    });
  }
  function getStreams(tmdbId, mediaType, season, episode, extraArgs) {
    return __async(this, null, function* () {
      try {
        const isMovie = mediaType !== "tv" && mediaType !== "series" && mediaType !== "anime";
        const se = isMovie ? 0 : parseInt(season, 10) || 1;
        const ep = isMovie ? 0 : parseInt(episode, 10) || 1;
        const attempt = Number(extraArgs && extraArgs._mbAttempt) || 0;
        const retry = () => attempt < 1 ? getStreams(tmdbId, mediaType, season, episode, Object.assign({}, extraArgs || {}, { _mbAttempt: attempt + 1 })) : Promise.resolve([]);
        const meta = yield resolveMetadata(tmdbId, isMovie, extraArgs);
        if (!meta.title) return [];
        const queries = buildSearchQueries(meta.title);
        let scored = [];
        for (const q of queries) {
          const candidates = yield searchCandidates(q, isMovie);
          scored = candidates.map((s) => ({ s, score: scoreCandidate(s, meta.title, meta.year, isMovie, se) })).filter((x) => x.score >= 50).sort((a, b) => b.score - a.score);
          if (scored.length) break;
        }
        if (!scored.length) return yield retry();
        let best = scored[0].s;
        const targets = [];
        const seenIds = /* @__PURE__ */ new Set();
        const addTarget = (sid, dp, label, title) => {
          if (!sid || !dp || seenIds.has(String(sid))) return;
          if (!isLatinSpanish(label)) return;
          seenIds.add(String(sid));
          targets.push({ subjectId: String(sid), detailPath: String(dp), label, title });
        };
        // play/v2 derives the audio rendition from the per-dub detailPath.
        // The main Spanish candidate points to the Spain track, so only use
        // the detailPath returned for an explicit Latino dub (e.g. esla).
        const detailOrder = scored.slice(0, 4).slice().sort((a, b) => {
          const as = /spanish/i.test(String(a.s.detailPath || "")) ? 1 : 0;
          const bs = /spanish/i.test(String(b.s.detailPath || "")) ? 1 : 0;
          return bs - as;
        });
        for (const item of detailOrder) {
          const candidate = item.s;
          if (!candidate || !candidate.detailPath) continue;
          const detail = yield getDetailH5(candidate.detailPath, candidate.subjectId, { userAgent: DEFAULT_UA });
          const subj = detail == null ? void 0 : detail.subject;
          if (!subj) continue;
          const dubs = Array.isArray(subj.dubs) ? subj.dubs : [];
          for (const d of dubs) {
            if (!d || !d.subjectId || !d.detailPath) continue;
            const label = [d.lanName, d.lanCode].filter(Boolean).join(' ');
            if (!isLatinSpanish(label)) continue;
            addTarget(d.subjectId, d.detailPath, d.lanName || d.lanCode || label, subj.title || candidate.title || best.title);
          }
          if (targets.length) {
            best = candidate;
            break;
          }
        }
        const bestScore = scored[0].score;
        const bestNorm = foldIndic(stripTitleNoise(String(best.title || "")));
        if (!targets.length && best.subjectId && best.detailPath) {
          addTarget(best.subjectId, best.detailPath, /\[hindi\]/i.test(best.title || "") ? "Hindi" : "Original", best.title);
        }
        for (const item of scored.slice(1, 4)) {
          const s = item.s;
          const sNorm = foldIndic(stripTitleNoise(String(s.title || "")));
          if (item.score < bestScore - 15 || sNorm !== bestNorm) continue;
          const lbl = /\[hindi\]/i.test(s.title || "") ? "Hindi" : "Original";
          if (s.subjectId && s.detailPath) addTarget(s.subjectId, s.detailPath, lbl, s.title);
        }
        targets.sort((a, b) => {
          const rank = (lbl) => {
            const l = lbl.toLowerCase();
            if (l.includes("hindi")) return 95;
            if (l.includes("original")) return 92;
            if (l.includes("english dub") || l === "english") return 88;
            if (l.includes("english sub")) return 80;
            if (l.includes("tamil")) return 70;
            if (l.includes("telugu")) return 65;
            return 30;
          };
          return rank(b.label) - rank(a.label);
        });
        const batches = yield Promise.all(
          targets.slice(0, 4).map((t) => resolveStreamsForTarget(t, isMovie, se, ep).catch(() => []))
        );
        const streams = [];
        const seenUrls = /* @__PURE__ */ new Set();
        for (const batch of batches) {
          for (const st of batch) {
            const key = baseMediaUrl(st.url);
            if (!key || seenUrls.has(key)) continue;
            seenUrls.add(key);
            streams.push(st);
          }
        }
        if (!streams.length) return yield retry();
        streams.sort((a, b) => (b._score || 0) - (a._score || 0));
        return streams.map((_a) => {
          var _b = _a, { _score } = _b, rest = __objRest(_b, ["_score"]);
          return rest;
        });
      } catch (e) {
        return [];
      }
    });
  }
  return __toCommonJS(moviebox_nuvio_entry_exports);
})();

var getStreams = __MovieBoxNuvio.getStreams;
if (typeof module !== "undefined" && module.exports) { module.exports = { getStreams: getStreams }; }
if (typeof globalThis !== "undefined") { globalThis.getStreams = getStreams; }
if (typeof window !== "undefined") { window.getStreams = getStreams; }

if (typeof module !== "undefined" && module.exports) {
  module.exports.getStreams = wrapBudget(module.exports.getStreams);
}
