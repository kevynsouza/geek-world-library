const express = require('express');
const fs = require('node:fs');
const { query } = require('../db');
const { wrap, erro } = require('../http');
const { requireLeitor } = require('../auth');
const { listarPaginas, caminhoPagina } = require('../services/paginas');
const { tipoImagem } = require('../services/download');

const router = express.Router();
router.use(requireLeitor);

async function garantirEmprestimo(isbn, leitorId) {
  const [linhas] = await query(
    'SELECT 1 FROM emprestimo WHERE isbn=? AND leitor_id=? AND data_devolucao IS NULL LIMIT 1',
    [isbn, leitorId],
  );
  if (!linhas.length) {
    throw erro(403, 'Só quem pegou este item emprestado pode lê-lo.');
  }
}

router.get('/:isbn/paginas', wrap(async (req, res) => {
  await garantirEmprestimo(req.params.isbn, req.leitor.id);
  const info = await listarPaginas(req.params.isbn);
  res.json({ titulo: info.titulo, total: info.total, paginas: info.paginas });
}));

router.get('/:isbn/pagina/:numero', wrap(async (req, res) => {
  await garantirEmprestimo(req.params.isbn, req.leitor.id);
  const arquivo = await caminhoPagina(req.params.isbn, req.params.numero);
  if (!arquivo || !fs.existsSync(arquivo)) throw erro(404, 'Página não encontrada.');
  const conteudo = fs.readFileSync(arquivo);
  res.type(tipoImagem(conteudo));
  res.set('Cache-Control', 'private, max-age=3600');
  res.send(conteudo);
}));

module.exports = router;
