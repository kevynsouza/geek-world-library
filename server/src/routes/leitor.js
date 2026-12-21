const express = require('express');
const { query } = require('../db');
const { wrap, erro, texto } = require('../http');
const { requireLeitor, sha256 } = require('../auth');
const { validarLeitor, validarSenha } = require('../rules');
const { listarDoLeitor } = require('../services/emprestimos');

const router = express.Router();
router.use(requireLeitor);

router.get('/perfil', wrap(async (req, res) => {
  const [linhas] = await query('SELECT id, nome, email, telefone FROM leitor WHERE id=?', [req.leitor.id]);
  if (!linhas.length) throw erro(404, 'Leitor não encontrado.');
  res.json({ leitor: linhas[0] });
}));

router.patch('/perfil', wrap(async (req, res) => {
  const [linhas] = await query('SELECT id, nome, email, telefone, removido FROM leitor WHERE id=?', [req.leitor.id]);
  if (!linhas.length) throw erro(404, 'Leitor não encontrado.');
  const dados = {
    nome: texto(req.body?.nome),
    email: texto(req.body?.email),
    telefone: texto(req.body?.telefone),
  };
  const [todos] = await query('SELECT id, nome, email FROM leitor WHERE removido=0');
  const erroValidacao = validarLeitor(req.leitor.id, dados, todos);
  if (erroValidacao) throw erro(400, erroValidacao);
  await query('UPDATE leitor SET nome=?, email=?, telefone=? WHERE id=?', [dados.nome, dados.email, dados.telefone, req.leitor.id]);
  res.json({ leitor: { id: req.leitor.id, ...dados } });
}));

router.post('/senha', wrap(async (req, res) => {
  const [linhas] = await query('SELECT senha_hash FROM leitor WHERE id=?', [req.leitor.id]);
  if (!linhas.length) throw erro(404, 'Leitor não encontrado.');
  if (!linhas[0].senha_hash || linhas[0].senha_hash !== sha256(req.body?.atual || '')) {
    throw erro(400, 'Senha atual incorreta.');
  }
  const erroValidacao = validarSenha(req.body?.nova, req.body?.confirma);
  if (erroValidacao) throw erro(400, erroValidacao);
  await query('UPDATE leitor SET senha_hash=? WHERE id=?', [sha256(req.body.nova), req.leitor.id]);
  res.json({ ok: true });
}));

router.get('/emprestimos', wrap(async (req, res) => {
  const todos = await listarDoLeitor(req.leitor.id);
  res.json({
    ativos: todos.filter((e) => !e.dataDevolucao),
    historico: todos,
  });
}));

module.exports = router;
