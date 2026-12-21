const crypto = require('node:crypto');

function ehUrl(texto) {
  return typeof texto === 'string' && /^https?:\/\//i.test(texto.trim());
}

function normalizar(texto) {
  if (!texto) return '';
  let url = String(texto).trim().replace(/&amp;/g, '&');
  if (!url.toLowerCase().includes('dropbox.com')) return url;

  url = url.replace('dl.dropboxusercontent.com', 'www.dropbox.com');
  url = url.replace(/[?&]dl=(?:0|1)/g, '').replace(/[?&]raw=1/g, '');
  return url + (url.includes('?') ? '&' : '?') + 'dl=1';
}

function ehPasta(url) {
  return String(url).includes('/scl/fo/') || String(url).includes('/sh/');
}

/** Hash de 8 bytes usado pelo Baixador.java para nomear os arquivos em cache. */
function hashUrl(url) {
  return crypto.createHash('sha1').update(normalizar(url), 'utf8').digest().subarray(0, 8).toString('hex');
}

module.exports = { ehUrl, normalizar, ehPasta, hashUrl };
