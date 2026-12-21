const express = require('express');
const multer = require('multer');
const fs = require('node:fs');
const path = require('node:path');
const { query } = require('../db');
const { wrap, erro, texto } = require('../http');
const { requireAdmin } = require('../auth');
const { STORAGE, env } = require('../env');
const { validarLivro, validarLeitor } = require('../rules');
const {
  listarTodos, emprestar, devolver, pagarMulta, listarMultas,
} = require('../services/emprestimos');

const router = express.Router();
router.use(requireAdmin);

const EXTENSOES = /\.(jpe?g|png|gif|webp|cbz|cbr|zip|rar)$/i;
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.MAX_UPLOAD_MB * 1024 * 1024 },
  fileFilter: (_req, file, callback) => {
    if (EXTENSOES.test(file.originalname) || /^image\//i.test(file.mimetype)) callback(null, true);
    else callback(new Error('Formato não aceito. Use imagem, .cbz, .cbr, .zip ou .rar.'));
  },
});

const CAMPOS_LIVRO = `
  SELECT l.isbn, l.titulo, l.autor, l.categoria, l.tipo, l.descricao,
         m.serie, m.capa_url, m.arquivo_url, m.nome_arquivo,
         EXISTS (SELECT 1 FROM emprestimo e WHERE e.isbn=l.isbn AND e.data_devolucao IS NULL) AS emprestado
  FROM livro l LEFT JOIN livro_midia m ON m.isbn=l.isbn`;

function formatarLivro(row) {
  return {
    isbn: row.isbn,
    titulo: row.titulo,
    autor: row.autor,
    categoria: row.categoria,
    tipo: row.tipo,
    descricao: row.descricao || 'Sem descrição.',
    serie: row.serie || null,
    capaUrl: row.capa_url || null,
    arquivoUrl: row.arquivo_url || null,
    nomeArquivo: row.nome_arquivo || null,
    disponivel: Number(row.emprestado) === 0,
    status: Number(row.emprestado) === 0 ? 'Disponível' : 'Emprestado',
  };
}

async function buscarLivro(isbn) {
  const [linhas] = await query(`${CAMPOS_LIVRO} WHERE l.isbn=?`, [isbn]);
  return linhas[0] || null;
}

async function salvarMidia(isbn, dados) {
  await query(
    `INSERT INTO livro_midia (isbn, serie, capa_url, arquivo_url, nome_arquivo) VALUES (?,?,?,?,?)
     ON DUPLICATE KEY UPDATE serie=VALUES(serie), capa_url=VALUES(capa_url), arquivo_url=VALUES(arquivo_url), nome_arquivo=VALUES(nome_arquivo)`,
    [isbn, texto(dados.serie) || null, texto(dados.capaUrl) || null, texto(dados.arquivoUrl) || null, texto(dados.nomeArquivo) || null],
  );
}

function dadosFormulario(body) {
  return {
    isbn: texto(body?.isbn),
    titulo: texto(body?.titulo),
    autor: texto(body?.autor),
    categoria: texto(body?.categoria),
    tipo: body?.tipo === 'HQ' ? 'HQ' : 'Livro',
    descricao: texto(body?.descricao) || 'Sem descrição.',
    serie: texto(body?.serie),
    capaUrl: texto(body?.capaUrl),
    arquivoUrl: texto(body?.arquivoUrl),
    nomeArquivo: texto(body?.nomeArquivo),
  };
}

// ---------------- Acervo ----------------

router.get('/livros', wrap(async (_req, res) => {
  const [linhas] = await query(`${CAMPOS_LIVRO} ORDER BY l.tipo DESC, l.titulo`);
  res.json({ itens: linhas.map(formatarLivro) });
}));

router.post('/livros', wrap(async (req, res) => {
  const dados = dadosFormulario(req.body);
  const [livros] = await query('SELECT isbn FROM livro');
  const falha = validarLivro(null, dados, livros);
  if (falha) throw erro(400, falha);
  await query(
    'INSERT INTO livro (isbn, titulo, autor, categoria, tipo, descricao) VALUES (?,?,?,?,?,?)',
    [dados.isbn, dados.titulo, dados.autor, dados.categoria, dados.tipo, dados.descricao],
  );
  await salvarMidia(dados.isbn, dados);
  res.status(201).json({ item: formatarLivro(await buscarLivro(dados.isbn)) });
}));

router.put('/livros/:isbn', wrap(async (req, res) => {
  const atual = await buscarLivro(req.params.isbn);
  if (!atual) throw erro(404, 'Selecione um livro na tabela.');
  const dados = dadosFormulario({ ...req.body, isbn: req.params.isbn });
  const [livros] = await query('SELECT isbn FROM livro');
  const falha = validarLivro(req.params.isbn, dados, livros);
  if (falha) throw erro(400, falha);
  await query(
    'UPDATE livro SET titulo=?, autor=?, categoria=?, tipo=?, descricao=? WHERE isbn=?',
    [dados.titulo, dados.autor, dados.categoria, dados.tipo, dados.descricao, req.params.isbn],
  );
  await salvarMidia(req.params.isbn, dados);
  res.json({ item: formatarLivro(await buscarLivro(req.params.isbn)) });
}));

router.delete('/livros/:isbn', wrap(async (req, res) => {
  const atual = await buscarLivro(req.params.isbn);
  if (!atual) throw erro(404, 'Selecione um livro na tabela.');
  if (!atual.disponivel) throw erro(400, 'Este exemplar está emprestado. Registre a devolução antes de removê-lo.');
  const [historico] = await query('SELECT COUNT(*) AS total FROM emprestimo WHERE isbn=?', [req.params.isbn]);
  if (Number(historico[0].total) > 0) throw erro(400, 'Não é possível remover: existe histórico de empréstimos deste item.');
  await query('DELETE FROM livro WHERE isbn=?', [req.params.isbn]);
  res.json({ ok: true });
}));

// ---------------- Leitores ----------------

router.get('/leitores', wrap(async (_req, res) => {
  const [linhas] = await query(`
    SELECT l.id, l.nome, l.email, l.telefone, l.removido,
           (SELECT COUNT(*) FROM emprestimo e WHERE e.leitor_id=l.id AND e.data_devolucao IS NULL) AS ativos
    FROM leitor l ORDER BY l.id`);
  res.json({
    itens: linhas.map((l) => ({ ...l, removido: Number(l.removido) === 1, ativos: Number(l.ativos) })),
  });
}));

router.post('/leitores', wrap(async (req, res) => {
  const dados = {
    nome: texto(req.body?.nome),
    email: texto(req.body?.email),
    telefone: texto(req.body?.telefone),
  };
  const [leitores] = await query('SELECT id, nome, email FROM leitor WHERE removido=0');
  const falha = validarLeitor(null, dados, leitores);
  if (falha) throw erro(400, falha);
  const [max] = await query('SELECT COALESCE(MAX(id),0) AS proximo FROM leitor');
  const id = Number(max[0].proximo) + 1;
  await query(
    'INSERT INTO leitor (id, nome, email, telefone, senha_hash, removido) VALUES (?,?,?,?,NULL,0)',
    [id, dados.nome, dados.email, dados.telefone],
  );
  res.status(201).json({ item: { id, ...dados, removido: false, ativos: 0 } });
}));

router.put('/leitores/:id', wrap(async (req, res) => {
  const id = Number(req.params.id);
  const [existentes] = await query('SELECT id, removido FROM leitor WHERE id=?', [id]);
  if (!existentes.length) throw erro(404, 'Selecione um leitor na tabela.');
  const dados = {
    nome: texto(req.body?.nome),
    email: texto(req.body?.email),
    telefone: texto(req.body?.telefone),
  };
  const [leitores] = await query('SELECT id, nome, email FROM leitor WHERE removido=0');
  const falha = validarLeitor(id, dados, leitores);
  if (falha) throw erro(400, falha);
  await query('UPDATE leitor SET nome=?, email=?, telefone=? WHERE id=?', [dados.nome, dados.email, dados.telefone, id]);
  res.json({ item: { id, ...dados, removido: Number(existentes[0].removido) === 1 } });
}));

router.delete('/leitores/:id', wrap(async (req, res) => {
  const id = Number(req.params.id);
  const [existentes] = await query('SELECT id FROM leitor WHERE id=?', [id]);
  if (!existentes.length) throw erro(404, 'Selecione um leitor na tabela.');
  const [ativos] = await query('SELECT COUNT(*) AS total FROM emprestimo WHERE leitor_id=? AND data_devolucao IS NULL', [id]);
  if (Number(ativos[0].total) > 0) {
    throw erro(400, 'Este leitor tem empréstimo(s) ativo(s). Registre a devolução antes de removê-lo.');
  }
  await query('UPDATE leitor SET removido=1 WHERE id=?', [id]);
  res.json({ ok: true });
}));

// ---------------- Empréstimos, devoluções e multas ----------------

router.get('/emprestimos', wrap(async (_req, res) => {
  res.json({ itens: await listarTodos() });
}));

router.post('/emprestimos', wrap(async (req, res) => {
  const leitorId = Number(req.body?.leitorId);
  if (!leitorId) throw erro(400, 'Selecione um leitor ativo.');
  res.status(201).json(await emprestar(req.body?.isbn, leitorId));
}));

router.post('/emprestimos/:id/devolucao', wrap(async (req, res) => {
  res.json(await devolver(Number(req.params.id), req.body?.pagarMulta === true));
}));

router.get('/multas', wrap(async (_req, res) => {
  res.json({ itens: await listarMultas() });
}));

router.post('/multas/:id/pagar', wrap(async (req, res) => {
  res.json(await pagarMulta(Number(req.params.id)));
}));

router.get('/relatorio', wrap(async (_req, res) => {
  const [linhas] = await query(`
    SELECT (SELECT COUNT(*) FROM livro) AS total,
           (SELECT COUNT(*) FROM livro l WHERE NOT EXISTS
              (SELECT 1 FROM emprestimo e WHERE e.isbn=l.isbn AND e.data_devolucao IS NULL)) AS disponiveis,
           (SELECT COUNT(*) FROM emprestimo WHERE data_devolucao IS NULL) AS ativos,
           (SELECT COUNT(*) FROM emprestimo) AS movimentacoes`);
  res.json({
    total: Number(linhas[0].total),
    disponiveis: Number(linhas[0].disponiveis),
    ativos: Number(linhas[0].ativos),
    movimentacoes: Number(linhas[0].movimentacoes),
  });
}));

// ---------------- Upload de mídia ----------------

router.post('/midia', upload.single('arquivo'), wrap(async (req, res) => {
  if (!req.file) throw erro(400, 'Selecione um arquivo para enviar.');
  const isbn = texto(req.body?.isbn);
  const tipo = texto(req.body?.tipo);
  if (!isbn) throw erro(400, 'Informe o ISBN/ID da obra.');
  if (tipo !== 'capa' && tipo !== 'arquivo') throw erro(400, 'Informe o tipo: capa ou arquivo.');
  const existente = await buscarLivro(isbn);
  if (!existente) throw erro(404, 'Obra não encontrada.');

  const diretorio = path.join(STORAGE, 'uploads');
  fs.mkdirSync(diretorio, { recursive: true });
  const extensao = path.extname(req.file.originalname).toLowerCase() || '.bin';
  const nome = `${Date.now()}-${isbn.replace(/[^a-zA-Z0-9_-]/g, '_')}-${tipo}${extensao}`;
  fs.writeFileSync(path.join(diretorio, nome), req.file.buffer);
  const url = `/storage/uploads/${nome}`;

  const nomeArquivo = tipo === 'arquivo' ? req.file.originalname : existente.nomeArquivo;
  await query(
    `INSERT INTO livro_midia (isbn, serie, capa_url, arquivo_url, nome_arquivo) VALUES (?,?,?,?,?)
     ON DUPLICATE KEY UPDATE capa_url=VALUES(capa_url), arquivo_url=VALUES(arquivo_url), nome_arquivo=VALUES(nome_arquivo)`,
    [
      isbn,
      existente.serie || null,
      tipo === 'capa' ? url : existente.capaUrl,
      tipo === 'arquivo' ? url : existente.arquivoUrl,
      nomeArquivo,
    ],
  );
  res.json({ url });
}));

module.exports = router;
