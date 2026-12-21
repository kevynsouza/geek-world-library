const { query, getConnection } = require('../db');
const { erro } = require('../http');
const {
  hoje, somarDias, PRAZO_DIAS, multa, multaPendente, situacao, textoMulta, descreverMulta, diasAtraso,
} = require('../rules');

const SELECT_EMPRESTIMOS = `
  SELECT e.id, e.isbn, l.titulo, e.leitor_id, le.nome AS leitor_nome, le.email AS leitor_email,
         e.data_emprestimo, e.data_prevista, e.data_devolucao, e.multa_paga
  FROM emprestimo e
  JOIN livro l ON l.isbn = e.isbn
  JOIN leitor le ON le.id = e.leitor_id
  ORDER BY e.id DESC`;

function formatar(row) {
  const dados = {
    data_prevista: row.data_prevista,
    data_devolucao: row.data_devolucao,
    multa_paga: row.multa_paga,
  };
  return {
    id: row.id,
    isbn: row.isbn,
    titulo: row.titulo,
    leitorId: row.leitor_id,
    leitorNome: row.leitor_nome,
    leitorEmail: row.leitor_email,
    dataEmprestimo: row.data_emprestimo,
    dataPrevista: row.data_prevista,
    dataDevolucao: row.data_devolucao,
    diasAtraso: diasAtraso(row.data_prevista, row.data_devolucao),
    multa: multa(row.data_prevista, row.data_devolucao),
    multaPaga: Number(row.multa_paga) === 1,
    multaPendente: multaPendente(dados),
    situacao: situacao(row),
    textoMulta: textoMulta(row),
    descricaoMulta: descreverMulta(row),
  };
}

async function listarTodos() {
  const [linhas] = await query(SELECT_EMPRESTIMOS);
  return linhas.map(formatar);
}

async function listarDoLeitor(leitorId) {
  const [linhas] = await query(`${SELECT_EMPRESTIMOS.replace('ORDER BY e.id DESC', 'WHERE e.leitor_id=? ORDER BY e.id DESC')}`, [leitorId]);
  return linhas.map(formatar);
}

async function emprestar(isbn, leitorId) {
  const conexao = await getConnection();
  try {
    await conexao.beginTransaction();
    const [livros] = await conexao.query('SELECT isbn, titulo FROM livro WHERE isbn=?', [isbn]);
    if (!livros.length) throw erro(404, 'Selecione um exemplar.');

    const [leitores] = await conexao.query('SELECT id, nome, removido FROM leitor WHERE id=?', [leitorId]);
    if (!leitores.length || Number(leitores[0].removido) === 1) throw erro(400, 'Leitor não cadastrado ou desativado.');

    const [ativos] = await conexao.query(
      'SELECT id FROM emprestimo WHERE isbn=? AND data_devolucao IS NULL FOR UPDATE',
      [isbn],
    );
    if (ativos.length) throw erro(400, 'Exemplar já emprestado.');

    const [historico] = await conexao.query(
      'SELECT data_prevista, data_devolucao, multa_paga FROM emprestimo WHERE leitor_id=?',
      [leitorId],
    );
    const bloqueante = historico.some((e) => multaPendente(e) > 0);
    if (bloqueante) throw erro(400, 'Leitor com multa pendente ou devolução em atraso.');

    const dataEmprestimo = hoje();
    const dataPrevista = somarDias(dataEmprestimo, PRAZO_DIAS);
    const [resultado] = await conexao.query(
      'INSERT INTO emprestimo (isbn, leitor_id, data_emprestimo, data_prevista) VALUES (?,?,?,?)',
      [isbn, leitorId, dataEmprestimo, dataPrevista],
    );
    await conexao.commit();
    return {
      emprestimo: {
        id: resultado.insertId,
        isbn,
        titulo: livros[0].titulo,
        leitorId,
        leitorNome: leitores[0].nome,
        dataEmprestimo,
        dataPrevista,
        dataDevolucao: null,
        situacao: `${PRAZO_DIAS} dias restantes`,
      },
      dataPrevista,
    };
  } catch (e) {
    await conexao.rollback().catch(() => {});
    throw e;
  } finally {
    conexao.release();
  }
}

async function devolver(id, pagarMulta) {
  const conexao = await getConnection();
  try {
    await conexao.beginTransaction();
    const [linhas] = await conexao.query(
      `SELECT e.id, e.isbn, e.leitor_id, e.data_prevista, e.data_devolucao, e.multa_paga, l.titulo, le.nome AS leitor_nome
       FROM emprestimo e JOIN livro l ON l.isbn=e.isbn JOIN leitor le ON le.id=e.leitor_id
       WHERE e.id=? FOR UPDATE`,
      [id],
    );
    if (!linhas.length) throw erro(404, 'Empréstimo não encontrado.');
    const registro = linhas[0];
    if (registro.data_devolucao) throw erro(400, 'Este empréstimo já foi devolvido.');

    const valorMulta = multa(registro.data_prevista, null);
    await conexao.query('UPDATE emprestimo SET data_devolucao=? WHERE id=?', [hoje(), id]);
    if (pagarMulta && valorMulta > 0) {
      await conexao.query('UPDATE emprestimo SET multa_paga=1 WHERE id=?', [id]);
    }
    await conexao.commit();
    return { multa: valorMulta, pago: Boolean(pagarMulta && valorMulta > 0), titulo: registro.titulo, leitorNome: registro.leitor_nome };
  } catch (e) {
    await conexao.rollback().catch(() => {});
    throw e;
  } finally {
    conexao.release();
  }
}

async function pagarMulta(id) {
  const [linhas] = await query('SELECT id, data_devolucao, multa_paga, data_prevista FROM emprestimo WHERE id=?', [id]);
  if (!linhas.length) throw erro(404, 'Empréstimo não encontrado.');
  if (!linhas[0].data_devolucao) throw erro(400, 'A multa só pode ser paga após a devolução.');
  if (multa(linhas[0].data_prevista, linhas[0].data_devolucao) <= 0) throw erro(400, 'Este empréstimo não possui multa.');
  await query('UPDATE emprestimo SET multa_paga=1 WHERE id=?', [id]);
  return { ok: true };
}

async function listarMultas() {
  const todos = await listarTodos();
  return todos.filter((e) => e.dataDevolucao && e.multaPendente > 0);
}

module.exports = { listarTodos, listarDoLeitor, emprestar, devolver, pagarMulta, listarMultas, formatar };
