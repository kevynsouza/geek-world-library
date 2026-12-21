const fs = require('node:fs');
const path = require('node:path');
const { ASSETS } = require('./env');
const { query, init } = require('./db');
const { sha256 } = require('./auth');
const { hoje, somarDias } = require('./rules');
const { hashUrl } = require('./services/urls');

function lerCatalogo() {
  const arquivo = path.join(ASSETS, 'catalogo.txt');
  if (!fs.existsSync(arquivo)) return [];
  return fs.readFileSync(arquivo, 'utf8')
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((linha) => linha.trim())
    .filter((linha) => linha && !linha.startsWith('#'))
    .map((linha) => {
      const c = linha.split('|').map((v) => v.trim());
      return {
        tipo: c[0]?.toLowerCase() === 'hq' ? 'HQ' : 'Livro',
        serie: c[1] || null,
        isbn: c[2],
        titulo: c[3],
        autor: c[4] || '',
        categoria: c[5] || 'Geral',
        capa: c[6] || null,
        arquivo: c[7] || null,
        descricao: c[8] || 'Sem descrição.',
      };
    })
    .filter((item) => item.isbn && item.titulo);
}

function temMojibake(registro) {
  return Object.values(registro).some((valor) =>
    /[\u3400-\u9fff]|[ÃÂ][\u0080-\u00ff]|â€/.test(String(valor ?? '')),
  );
}

function capasLocais() {
  const diretorio = path.join(ASSETS, 'cache', 'capas');
  const mapa = new Map();
  if (!fs.existsSync(diretorio)) return mapa;
  for (const nome of fs.readdirSync(diretorio)) {
    mapa.set(path.basename(nome, path.extname(nome)), `/assets/capas/${nome}`);
  }
  return mapa;
}

async function semear() {
  await query(
    `INSERT IGNORE INTO usuario (login, senha_hash, perfil) VALUES
      ('admin', ?, 'Gerente'), ('biblio', ?, 'Bibliotecário')`,
    [sha256('admin'), sha256('biblio')],
  );

  const [leitores] = await query('SELECT COUNT(*) AS total FROM leitor');
  if (Number(leitores[0].total) === 0) {
    const hash = sha256('1234');
    await query(
      `INSERT IGNORE INTO leitor (id, nome, email, telefone, senha_hash, removido) VALUES
        (1, 'Ana Souza', 'ana@email.com', '', ?, 0),
        (2, 'Bruno Lima', 'bruno@email.com', '', ?, 0),
        (3, 'Carla Dias', 'carla@email.com', '', ?, 0)`,
      [hash, hash, hash],
    );
  }

  // O catálogo em arquivo é a fonte de capas/arquivos/HQs. Roda sempre (INSERT IGNORE)
  // para que um banco já existente também receba a mídia sem perder o que foi editado no admin.
  const locais = capasLocais();
  const corrigidos = [];
  for (const item of lerCatalogo()) {
    const capaUrl = item.capa ? (locais.get(hashUrl(item.capa)) || item.capa) : null;
    await query(
      'INSERT IGNORE INTO livro (isbn, titulo, autor, categoria, tipo, descricao) VALUES (?,?,?,?,?,?)',
      [item.isbn, item.titulo, item.autor, item.categoria, item.tipo, item.descricao],
    );
    // Bancos vindos do app Java podem conter mojibake (ex.: "Super-herÃ³is" ou "Super-her坦is").
    // Corrige somente registros com caracteres suspeitos, preservando edições feitas no painel.
    const [atuais] = await query(
      'SELECT titulo, autor, categoria, descricao FROM livro WHERE isbn=?',
      [item.isbn],
    );
    const registro = atuais[0];
    if (registro && temMojibake(registro)) {
      await query(
        'UPDATE livro SET titulo=?, autor=?, categoria=?, descricao=? WHERE isbn=?',
        [item.titulo, item.autor, item.categoria, item.descricao, item.isbn],
      );
      corrigidos.push(item.isbn);
    }
    await query(
      'INSERT IGNORE INTO livro_midia (isbn, serie, capa_url, arquivo_url, nome_arquivo) VALUES (?,?,?,?,?)',
      [item.isbn, item.serie, capaUrl, item.arquivo, null],
    );
    // Preenche apenas o que está vazio: edições feitas no painel admin são preservadas.
    await query(
      `UPDATE livro_midia SET serie=COALESCE(serie, ?), capa_url=COALESCE(capa_url, ?), arquivo_url=COALESCE(arquivo_url, ?)
       WHERE isbn=? AND (serie IS NULL OR capa_url IS NULL OR arquivo_url IS NULL)`,
      [item.serie, capaUrl, item.arquivo, item.isbn],
    );
  }

  const [emprestimos] = await query('SELECT COUNT(*) AS total FROM emprestimo');
  if (Number(emprestimos[0].total) === 0) {
    const hojeStr = hoje();
    const registros = [
      ['978-85-359-0277-5', 1, somarDias(hojeStr, -3), somarDias(hojeStr, 4), null],
      ['LV-DB-1', 2, somarDias(hojeStr, -12), somarDias(hojeStr, -5), null],
      ['978-85-359-0278-2', 3, somarDias(hojeStr, -10), somarDias(hojeStr, -3), somarDias(hojeStr, -6)],
    ];
    for (const [isbn, leitorId, emp, prev, dev] of registros) {
      const existe = await query('SELECT 1 FROM livro WHERE isbn=?', [isbn]);
      if (existe[0].length) {
        await query(
          'INSERT INTO emprestimo (isbn, leitor_id, data_emprestimo, data_prevista, data_devolucao) VALUES (?,?,?,?,?)',
          [isbn, leitorId, emp, prev, dev],
        );
      }
    }
  }

  const [contagens] = await query(
    'SELECT (SELECT COUNT(*) FROM usuario) AS usuarios, (SELECT COUNT(*) FROM leitor) AS leitores, (SELECT COUNT(*) FROM livro) AS livros, (SELECT COUNT(*) FROM emprestimo) AS emprestimos',
  );
  console.log('[seed] usuários=%d leitores=%d livros=%d empréstimos=%d',
    contagens[0].usuarios, contagens[0].leitores, contagens[0].livros, contagens[0].emprestimos);
  if (corrigidos.length) {
    console.log('[seed] acentos corrigidos em %d obra(s): %s', corrigidos.length, corrigidos.join(', '));
  }
}

if (require.main === module) {
  init().then(semear).then(() => process.exit(0)).catch((erro) => {
    console.error('[seed] falhou:', erro);
    process.exit(1);
  });
}

module.exports = { semear, lerCatalogo };
