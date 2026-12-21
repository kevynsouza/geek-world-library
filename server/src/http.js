function erro(status, mensagem) {
  const e = new Error(mensagem);
  e.status = status;
  return e;
}

function wrap(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

function texto(valor) {
  return valor === undefined || valor === null ? '' : String(valor).trim();
}

module.exports = { erro, wrap, texto };
