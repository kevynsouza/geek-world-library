const express = require('express');
const { query } = require('../db');
const { wrap, erro, texto } = require('../http');
const { sha256, definirCookies, limparCookies } = require('../auth');
const { validarSenha, validarLeitor, vazio } = require('../rules');

const router = express.Router();

function dadosLeitor(row) {
  return { id: row.id, nome: row.nome, email: row.email, telefone: row.telefone || '' };
}

router.post('/leitor/login', wrap(async (req, res) => {
  const email = texto(req.body?.email);
  const senha = texto(req.body?.senha);
  if (!email || !senha) throw erro(400, 'Informe o e-mail e a senha.');

  const [linhas] = await query('SELECT * FROM leitor WHERE email=? AND removido=0', [email]);
  if (!linhas.length) throw erro(401, 'E-mail ou senha incorretos.');
  if (!linhas[0].senha_hash) {
    throw erro(400, 'Este cadastro ainda não tem senha. Escolha "Não, criar cadastro" e use o mesmo e-mail para definir a sua.');
  }
  if (linhas[0].senha_hash !== sha256(senha)) throw erro(401, 'E-mail ou senha incorretos.');

  const leitor = dadosLeitor(linhas[0]);
  definirCookies(res, { leitor });
  res.json({ leitor });
}));

router.post('/leitor/registrar', wrap(async (req, res) => {
  const { nome, email, telefone, senha, confirma } = req.body || {};
  if (vazio(nome) || vazio(email)) throw erro(400, 'Informe o nome e o e-mail.');
  const erroSenha = validarSenha(senha, confirma);
  if (erroSenha) throw erro(400, erroSenha);

  const [leitores] = await query('SELECT id, nome, email, telefone, senha_hash, removido FROM leitor WHERE removido=0');
  const existente = leitores.find((l) => l.email.toLowerCase() === String(email).trim().toLowerCase());
  if (existente) {
    if (existente.senha_hash) throw erro(400, 'Este e-mail já tem cadastro. Escolha "Sim, entrar".');
    await query('UPDATE leitor SET senha_hash=? WHERE id=?', [sha256(senha), existente.id]);
    const leitor = { id: existente.id, nome: existente.nome, email: existente.email, telefone: existente.telefone || '' };
    definirCookies(res, { leitor });
    return res.json({ leitor });
  }

  const erroValidacao = validarLeitor(null, { nome, email }, leitores);
  if (erroValidacao) throw erro(400, erroValidacao);
  const [max] = await query('SELECT COALESCE(MAX(id), 0) AS proximo FROM leitor');
  const id = Number(max[0].proximo) + 1;
  await query(
    'INSERT INTO leitor (id, nome, email, telefone, senha_hash, removido) VALUES (?,?,?,?,?,0)',
    [id, String(nome).trim(), String(email).trim(), texto(telefone), sha256(senha)],
  );
  const leitor = { id, nome: String(nome).trim(), email: String(email).trim(), telefone: texto(telefone) };
  definirCookies(res, { leitor });
  res.json({ leitor });
}));

router.post('/admin/login', wrap(async (req, res) => {
  const usuario = texto(req.body?.usuario);
  const senha = texto(req.body?.senha);
  // O frontend envia "Bibliotecario" (sem acento); aceite as duas grafias.
  const perfilBruto = texto(req.body?.perfil) || 'Bibliotecário';
  const perfilPedido = /^bibli/i.test(perfilBruto) ? 'Bibliotecário' : 'Gerente';
  if (!usuario || !senha) throw erro(400, 'Informe usuário e senha.');

  const [linhas] = await query('SELECT login, senha_hash, perfil FROM usuario WHERE login=?', [usuario]);
  if (!linhas.length || linhas[0].senha_hash !== sha256(senha)) throw erro(401, 'Usuário ou senha incorretos.');
  if (linhas[0].perfil !== 'Gerente' && perfilPedido !== 'Bibliotecário') {
    throw erro(403, 'Perfil não autorizado para este usuário.');
  }

  const admin = {
    login: linhas[0].login,
    perfil: perfilPedido === 'Gerente' ? 'Gerente' : 'Bibliotecario',
  };
  definirCookies(res, { admin });
  res.json({ admin });
}));

router.post('/logout', wrap(async (_req, res) => {
  limparCookies(res);
  res.json({ ok: true });
}));

module.exports = router;
