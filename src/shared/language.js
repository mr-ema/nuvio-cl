// Strict audio-language classification for Latino-only providers.
//
// Generic "Spanish", "Español" or bare "es" is not enough: it may be
// Castellano. Only explicit Latin American markers are accepted.

var LATIN_MARKERS = /(?:\blatino(?:americano)?\b|\blatinoam[e\u00e9]rica\b|\blatam\b|\besla\b|\bes[-_]?419\b|\bes[-_](?:mx|ar|co|cl|pe|ve|ec|gt|cr|pa|do|uy|py|bo|hn|sv|ni|pr)\b|\b(?:m[e\u00e9]xico|mexican[oa]?)\b|\b(?:argentin[oa]|colombian[oa]|chilen[oa]|peruan[oa]|venezolan[oa]|ecuatorian[oa]|guatemaltec[oa]|costarricense|paname[n\u00f1][oa]|dominicana?|uruguay[oa]|paraguay[oa]|bolivian[oa]|hondure[n\u00f1][oa]|salvadore[n\u00f1][oa]|nicarag[u\u00fc]ense|puertorrique[n\u00f1][oa])\b|\b(?:mx|lat)\.png\b|\blat\b)/i;
var CASTILIAN_MARKERS = /(?:\bcastellano\b|\bcastilian\b|\bes[-_]?es\b|\bespa[n\u00f1]a\b|\bspain\b|\bespa[n\u00f1]ol\s+de\s+espa[n\u00f1]a\b|\bpeninsular\b|\bes\.png\b)/i;

function isLatinSpanish(value) {
  var text = String(value || '');
  if (!text.trim()) return false;
  if (CASTILIAN_MARKERS.test(text)) return false;
  return LATIN_MARKERS.test(text);
}

function isCastilianSpanish(value) {
  return CASTILIAN_MARKERS.test(String(value || ''));
}

function classifyLanguage(value) {
  var text = String(value || '');
  if (!text.trim()) return 'unknown';
  if (isLatinSpanish(text)) return 'latino';
  if (isCastilianSpanish(text)) return 'castellano';
  if (/(?:\bsub(?:titulado|titles?)?\b|\bvose\b)/i.test(text)) return 'subtitulado';
  if (/(?:\bespa[n\u00f1]ol\b|\bspanish\b|\bes\b)/i.test(text)) return 'spanish-unverified';
  if (/(?:\benglish\b|\bingl[e\u00e9]s\b|\ben[-_]?us\b)/i.test(text)) return 'other';
  return 'unknown';
}

function filterLatinStreams(streams) {
  return (Array.isArray(streams) ? streams : []).filter(function (stream) {
    if (!stream) return false;
    var label = stream.audioLanguage || stream.audio || stream.language || stream.lang || '';
    return isLatinSpanish(label);
  });
}

module.exports = {
  isLatinSpanish,
  isCastilianSpanish,
  classifyLanguage,
  filterLatinStreams,
  LATINO_LABEL: 'Español Latino',
  LATINO_CODE: 'es-419',
};
