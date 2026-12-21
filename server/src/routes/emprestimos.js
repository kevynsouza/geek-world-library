const express = require('express');
const { wrap } = require('../http');
const { requireLeitor } = require('../auth');
const { emprestar } = require('../services/emprestimos');

const router = express.Router();

router.post('/', requireLeitor, wrap(async (req, res) => {
  const resultado = await emprestar(req.body?.isbn, req.leitor.id);
  res.status(201).json(resultado);
}));

module.exports = router;
