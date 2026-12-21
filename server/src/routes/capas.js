const express = require('express');
const fs = require('node:fs');
const { query } = require('../db');
const { wrap, erro } = require('../http');
const { obter, tipoImagem } = require('../services/download');

const router = express.Router();

router.get('/:isbn', wrap(async (req, res) => {
  const [linhas] = await query(
    'SELECT m.capa_url FROM livro l LEFT JOIN livro_midia m ON m.isbn=l.isbn WHERE l.isbn=?',
    [req.params.isbn],
  );
  if (!linhas.length || !linhas[0].capa_url) throw erro(404, 'Capa não encontrada.');
  const arquivo = await obter(linhas[0].capa_url, 'capas', 'jpg');
  const conteudo = fs.readFileSync(arquivo);
  res.type(tipoImagem(conteudo));
  res.set('Cache-Control', 'public, max-age=86400');
  res.send(conteudo);
}));

module.exports = router;
