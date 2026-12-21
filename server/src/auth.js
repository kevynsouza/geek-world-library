const crypto = require('node:crypto');
const jwt = require('jsonwebtoken');
const { env } = require('./env');

const COOKIE_LEITOR = 'gl_leitor';
const COOKIE_ADMIN = 'gl_admin';

function sha256(texto) {
  return crypto.createHash('sha256').update(String(texto ?? ''), 'utf8').digest('hex');
}

function opcoesCookie() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.COOKIE_SECURE,
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };
}

function decodificar(token) {
  try {
    return jwt.verify(token, env.JWT_SECRET);
  } catch {
    return null;
  }
}

function tokenLeitor(leitor) {
  return jwt.sign({ sub: leitor.id, nome: leitor.nome, email: leitor.email }, env.JWT_SECRET, { expiresIn: '7d' });
}

function tokenAdmin(admin) {
  return jwt.sign({ sub: admin.login, perfil: admin.perfil }, env.JWT_SECRET, { expiresIn: '7d' });
}

function leitorDaRequisicao(req) {
  const payload = decodificar(req.cookies?.[COOKIE_LEITOR]);
  if (!payload?.sub) return null;
  return { id: Number(payload.sub), nome: payload.nome, email: payload.email };
}

function adminDaRequisicao(req) {
  const payload = decodificar(req.cookies?.[COOKIE_ADMIN]);
  if (!payload?.sub) return null;
  return { login: payload.sub, perfil: payload.perfil };
}

function definirCookies(res, { leitor, admin }) {
  if (leitor) res.cookie(COOKIE_LEITOR, tokenLeitor(leitor), opcoesCookie());
  if (admin) res.cookie(COOKIE_ADMIN, tokenAdmin(admin), opcoesCookie());
}

function limparCookies(res) {
  const opcoes = { ...opcoesCookie(), maxAge: undefined };
  res.clearCookie(COOKIE_LEITOR, opcoes);
  res.clearCookie(COOKIE_ADMIN, opcoes);
}

function sessao(req, _res, next) {
  req.leitor = leitorDaRequisicao(req);
  req.admin = adminDaRequisicao(req);
  next();
}

function requireLeitor(req, res, next) {
  if (!req.leitor) return res.status(401).json({ erro: 'Entre na sua conta de leitor para continuar.' });
  next();
}

function requireAdmin(req, res, next) {
  if (!req.admin) return res.status(401).json({ erro: 'Entre com uma conta de Bibliotecário ou Gerente.' });
  next();
}

module.exports = {
  sha256,
  sessao,
  requireLeitor,
  requireAdmin,
  definirCookies,
  limparCookies,
  COOKIE_LEITOR,
  COOKIE_ADMIN,
};
