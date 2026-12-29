
function normalizeTitle(value) {
  return String(value || '').toLowerCase().normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ').trim();
}

function seasonOf(title) {
  var s = String(title || '');
  var m = s.match(/(\d+)\s*(?:nda|da|ra|ta|st|nd|rd|th)\s+temporada/i) ||
    s.match(/temporada\s*(\d+)/i) ||
    s.match(/season\s*(\d+)/i) ||
    s.match(/(\d+)\s*(?:st|nd|rd|th)\s+season/i);
  return m ? parseInt(m[1], 10) : 0;
}

function stripSeason(title) {
  return String(title || '')
    .replace(/\b\d+\s*(?:nda|da|ra|ta|st|nd|rd|th)?\s+temporada\b/gi, ' ')
    .replace(/\btemporada\s*\d+\b/gi, ' ')
    .replace(/\bseason\s*\d+\b/gi, ' ')
    .replace(/\b\d+\s*(?:st|nd|rd|th)\s+season\b/gi, ' ');
}

function withSourceName(base, source) {
  return source ? `${base} (${source})` : base;
}

module.exports = { normalizeTitle, seasonOf, stripSeason, withSourceName };
