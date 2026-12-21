/* smoke test: node server/test/smoke.js (servidor deve estar rodando) */
const mysql = require('mysql2/promise');
const { env } = require('../src/env');

const BASE = `http://localhost:${env.PORT}`;
const sufixo = Date.now().toString().slice(-8);
const isbnTeste = `SMOKE-${sufixo}`;
const emailTeste = `smoke${sufixo}@email.com`;

let leitorId = null;
let emprestimoId = null;
let falhas = 0;

function cookie(res) {
  return (res.headers.getSetCookie?.() || []).map((c) => c.split(';')[0]).join('; ');
}

async function chamar(method, url, { body, token } = {}) {
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (token) headers.Cookie = token;
  const res = await fetch(BASE + url, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  let json = null;
  try { json = await res.json(); } catch { /* resposta sem JSON */ }
  return { status: res.status, json, cookie: cookie(res) };
}

function verificar(nome, condicao, detalhe = '') {
  if (condicao) {
    console.log(`  ok  ${nome}`);
  } else {
    falhas++;
    console.error(`FALHA ${nome} ${detalhe}`);
  }
}

async function limpar() {
  const con = await mysql.createConnection({
    host: env.DB_HOST, port: env.DB_PORT, user: env.DB_USER, password: env.DB_PASSWORD,
    database: env.DB_NAME, ssl: env.DB_SSL ? { rejectUnauthorized: false } : undefined,
  });
  try {
    if (emprestimoId) await con.query('DELETE FROM emprestimo WHERE id=?', [emprestimoId]);
    await con.query('DELETE FROM emprestimo WHERE isbn=?', [isbnTeste]);
    await con.query('DELETE FROM livro_midia WHERE isbn=?', [isbnTeste]);
    await con.query('DELETE FROM livro WHERE isbn=?', [isbnTeste]);
    if (leitorId) await con.query('DELETE FROM emprestimo WHERE leitor_id=?', [leitorId]);
    if (leitorId) await con.query('DELETE FROM leitor WHERE id=?', [leitorId]);
  } finally {
    await con.end();
  }
}

(async () => {
  console.log(`Smoke test em ${BASE}`);

  let r = await chamar('GET', '/api/health');
  verificar('health', r.status === 200 && r.json?.ok === true, JSON.stringify(r.json));

  r = await chamar('GET', '/api/sessao');
  verificar('sessão anônima', r.status === 200 && r.json?.leitor === null && r.json?.admin === null, JSON.stringify(r.json));

  r = await chamar('GET', '/api/catalogo');
  verificar('catálogo', r.status === 200 && Array.isArray(r.json?.itens) && r.json.itens.length > 0, JSON.stringify(r.json?.erro));

  r = await chamar('GET', '/api/catalogo?tipo=HQ');
  verificar('filtro por tipo HQ', r.status === 200 && r.json.itens.every((i) => i.tipo === 'HQ'));

  r = await chamar('POST', '/api/auth/admin/login', { body: { usuario: 'admin', senha: 'admin', perfil: 'Gerente' } });
  verificar('login admin', r.status === 200 && r.json?.admin?.perfil === 'Gerente', JSON.stringify(r.json));
  const adminCookie = r.cookie;

  r = await chamar('GET', '/api/admin/relatorio', { token: adminCookie });
  verificar('relatório admin', r.status === 200 && typeof r.json?.total === 'number', JSON.stringify(r.json));

  r = await chamar('POST', '/api/auth/admin/login', { body: { usuario: 'biblio', senha: 'biblio', perfil: 'Bibliotecario' } });
  verificar('login Bibliotecário (sem acento)', r.status === 200 && r.json?.admin?.perfil === 'Bibliotecario', JSON.stringify(r.json));

  r = await chamar('POST', '/api/auth/admin/login', { body: { usuario: 'biblio', senha: 'biblio', perfil: 'Gerente' } });
  verificar('bibliotecário não vira gerente', r.status === 403, JSON.stringify(r.json));

  r = await chamar('GET', '/api/admin/relatorio');
  verificar('admin exige login', r.status === 401);

  r = await chamar('POST', '/api/admin/leitores', { body: { nome: 'Leitor Smoke', email: emailTeste, telefone: '9999' }, token: adminCookie });
  verificar('cadastrar leitor', r.status === 201 && r.json?.item?.id > 0, JSON.stringify(r.json));
  leitorId = r.json?.item?.id;

  r = await chamar('POST', '/api/auth/leitor/registrar', {
    body: { nome: 'Leitor Smoke', email: emailTeste, telefone: '', senha: '1234', confirma: '1234' },
  });
  verificar('primeiro acesso do leitor', r.status === 200 && r.json?.leitor?.id === leitorId, JSON.stringify(r.json));
  const leitorCookie = r.cookie;

  r = await chamar('GET', '/api/leitor/emprestimos', { token: leitorCookie });
  verificar('histórico do leitor', r.status === 200 && Array.isArray(r.json?.ativos), JSON.stringify(r.json));

  r = await chamar('POST', '/api/admin/livros', {
    body: { isbn: isbnTeste, titulo: 'Livro Smoke', autor: 'Teste', categoria: 'Teste', tipo: 'Livro', descricao: 'Temporário' },
    token: adminCookie,
  });
  verificar('cadastrar livro', r.status === 201 && r.json?.item?.isbn === isbnTeste, JSON.stringify(r.json));

  r = await chamar('POST', '/api/admin/emprestimos', { body: { isbn: isbnTeste, leitorId }, token: adminCookie });
  verificar('registrar empréstimo', r.status === 201 && r.json?.emprestimo?.id > 0, JSON.stringify(r.json));
  emprestimoId = r.json?.emprestimo?.id;

  r = await chamar('POST', '/api/admin/emprestimos', { body: { isbn: isbnTeste, leitorId }, token: adminCookie });
  verificar('bloquear exemplar emprestado', r.status === 400 && /emprestado/i.test(r.json?.erro || ''), JSON.stringify(r.json));

  r = await chamar('GET', '/api/catalogo?termo=smoke');
  verificar('catálogo mostra emprestado', r.status === 200 && r.json.itens[0]?.status === 'Emprestado', JSON.stringify(r.json?.itens?.[0]));

  r = await chamar('POST', `/api/admin/emprestimos/${emprestimoId}/devolucao`, { body: { pagarMulta: true }, token: adminCookie });
  verificar('registrar devolução', r.status === 200 && typeof r.json?.multa === 'number', JSON.stringify(r.json));

  r = await chamar('GET', '/api/admin/multas', { token: adminCookie });
  verificar('multas pendentes', r.status === 200 && Array.isArray(r.json?.itens));

  r = await chamar('GET', '/api/hq/HQ-GS-1/paginas', { token: leitorCookie });
  verificar('leitura exige empréstimo', r.status === 403, JSON.stringify(r.json));

  console.log(falhas === 0 ? '\nTodos os testes passaram.' : `\n${falhas} teste(s) falharam.`);
})().catch((e) => {
  falhas++;
  console.error('Erro no smoke test:', e);
}).finally(async () => {
  await limpar().catch((e) => console.error('Falha na limpeza:', e.message));
  process.exit(falhas === 0 ? 0 : 1);
});
