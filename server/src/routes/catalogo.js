const express = require('express');
const { query } = require('../db');
const { wrap, erro, texto } = require('../http');

const router = express.Router();

const CAMPOS = `
  SELECT l.isbn, l.titulo, l.autor, l.categoria, l.tipo, l.descricao,
         m.serie, m.capa_url, m.arquivo_url,
         EXISTS (SELECT 1 FROM emprestimo e WHERE e.isbn=l.isbn AND e.data_devolucao IS NULL) AS emprestado,
         EXISTS (SELECT 1 FROM emprestimo e WHERE e.isbn=l.isbn AND e.data_devolucao IS NULL AND e.leitor_id=?) AS meu_emprestimo
  FROM livro l LEFT JOIN livro_midia m ON m.isbn=l.isbn`;

function urlCapa(row) {
  if (!row.capa_url) return null;
  return String(row.capa_url).startsWith('/') ? row.capa_url : `/api/capas/${encodeURIComponent(row.isbn)}`;
}

function formatar(row) {
  return {
    isbn: row.isbn,
    titulo: row.titulo,
    autor: row.autor,
    categoria: row.categoria,
    tipo: row.tipo,
    descricao: row.descricao || 'Sem descrição.',
    serie: row.serie || null,
    capaUrl: urlCapa(row),
    arquivoDisponivel: Boolean(row.arquivo_url),
    disponivel: Number(row.emprestado) === 0,
    status: Number(row.emprestado) === 0 ? 'Disponível' : 'Emprestado',
    podeLer: Boolean(row.arquivo_url) && Number(row.meu_emprestimo) === 1,
  };
}

router.get('/', wrap(async (req, res) => {
  const idLeitor = Number(req.leitor?.id || 0);
  const condicoes = [];
  const parametros = [idLeitor];

  const termo = texto(req.query.termo).toLowerCase();
  if (termo) {
    const like = `%${termo}%`;
    condicoes.push('(LOWER(l.titulo) LIKE ? OR LOWER(l.autor) LIKE ? OR LOWER(l.categoria) LIKE ? OR LOWER(l.isbn) LIKE ?)');
    parametros.push(like, like, like, like);
  }
  const categoria = texto(req.query.categoria);
  if (categoria && categoria !== 'Todas') {
    condicoes.push('l.categoria=?');
    parametros.push(categoria);
  }
  let tipo = texto(req.query.tipo);
  if (tipo === 'HQs') tipo = 'HQ';
  if (tipo === 'Livros') tipo = 'Livro';
  if (tipo === 'HQ' || tipo === 'Livro') {
    condicoes.push('l.tipo=?');
    parametros.push(tipo);
  }

  const sql = CAMPOS + (condicoes.length ? ` WHERE ${condicoes.join(' AND ')}` : '') + ' ORDER BY l.tipo DESC, l.titulo';
  const [linhas] = await query(sql, parametros);
  const [categorias] = await query('SELECT DISTINCT categoria FROM livro ORDER BY categoria');
  res.json({
    itens: linhas.map(formatar),
    categorias: categorias.map((c) => c.categoria),
  });
}));

router.get('/:isbn', wrap(async (req, res) => {
  const [linhas] = await query(`${CAMPOS} WHERE l.isbn=?`, [Number(req.leitor?.id || 0), req.params.isbn]);
  if (!linhas.length) throw erro(404, 'Obra não encontrada.');
  res.json(formatar(linhas[0]));
}));

module.exports = router;
module.exports.formatar = formatar;
