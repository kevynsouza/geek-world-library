const fs = require('node:fs');
const path = require('node:path');
const AdmZip = require('adm-zip');
const unrar = require('node-unrar-js');
const { query } = require('../db');
const { obter } = require('./download');

const EXT_IMAGEM = /\.(jpe?g|png|gif|webp|bmp)$/i;

function compararNatural(a, b) {
  const partesA = String(a).match(/\d+|\D+/g) || [];
  const partesB = String(b).match(/\d+|\D+/g) || [];
  for (let i = 0; i < Math.max(partesA.length, partesB.length); i++) {
    if (partesA[i] === undefined) return -1;
    if (partesB[i] === undefined) return 1;
    const x = partesA[i];
    const y = partesB[i];
    if (/^\d+$/.test(x) && /^\d+$/.test(y)) {
      const xi = BigInt(x);
      const yi = BigInt(y);
      if (xi !== yi) return xi < yi ? -1 : 1;
    } else {
      const c = x.localeCompare(y);
      if (c !== 0) return c;
    }
  }
  return 0;
}

function numeroVolume(titulo) {
  const m = String(titulo || '').match(/#\s*(\d+)/);
  return m ? Number(m[1]) : -1;
}

function extensaoDoArquivo(origem) {
  const limite = String(origem).split('?')[0].toLowerCase();
  return /\.rar$|\.cbr$/.test(limite) ? 'cbr' : 'cbz';
}

async function extrairZip(arquivo, destino, volume) {
  const zip = new AdmZip(arquivo);
  const entradas = zip.getEntries().filter((e) => !e.isDirectory && !/^__MACOSX/i.test(e.entryName));
  const imagens = entradas.filter((e) => EXT_IMAGEM.test(e.entryName));

  if (!imagens.length) {
    const pacotes = entradas.filter((e) => /\.(cbz|zip|cbr|rar)$/i.test(e.entryName));
    if (!pacotes.length) {
      console.warn('[hq] ZIP sem imagens nem pacotes:', entradas.slice(0, 5).map((e) => e.entryName));
      return [];
    }
    const alvo = volume >= 0
      ? pacotes.find((e) => new RegExp(`#\\s*0*${volume}(?!\\d)`, 'i').test(path.basename(e.entryName)))
      : null;
    const escolhido = alvo || (volume < 0 ? pacotes[0] : null);
    if (!escolhido) throw new Error(`O pacote baixado não contém o volume #${volume}.`);
    const temporario = path.join(destino, `_volume${path.extname(escolhido.entryName).toLowerCase()}`);
    fs.writeFileSync(temporario, escolhido.getData());
    try {
      return await extrair(temporario, destino, volume);
    } finally {
      fs.rmSync(temporario, { force: true });
    }
  }

  imagens.sort((a, b) => compararNatural(a.entryName, b.entryName));
  const paginas = [];
  for (const imagem of imagens) {
    const ext = path.extname(imagem.entryName).toLowerCase() || '.jpg';
    const salvo = String(paginas.length + 1).padStart(4, '0') + ext;
    fs.writeFileSync(path.join(destino, salvo), imagem.getData());
    paginas.push({ arquivo: salvo, nome: path.basename(imagem.entryName) });
  }
  return paginas;
}

async function extrairRar(arquivo, destino) {
  const dados = fs.readFileSync(arquivo);
  const extractor = await unrar.createExtractorFromData({ data: Uint8Array.from(dados).buffer });
  const cabecalhos = [...extractor.getFileList().fileHeaders]; // percorre até o fim para liberar o WASM
  const selecionados = cabecalhos.filter((h) => !h.flags?.directory && EXT_IMAGEM.test(h.name));
  if (!selecionados.length) return [];

  selecionados.sort((a, b) => compararNatural(a.name, b.name));
  const resultado = extractor.extract({ files: selecionados.map((h) => h.name) });
  const extraidos = [...resultado.files];
  const paginas = [];
  for (let i = 0; i < extraidos.length; i++) {
    const item = extraidos[i];
    if (!item.extraction) continue;
    const nomeOriginal = item.fileHeader?.name || selecionados[i]?.name || `pagina-${i + 1}`;
    const ext = path.extname(nomeOriginal).toLowerCase() || '.jpg';
    const salvo = String(paginas.length + 1).padStart(4, '0') + ext;
    fs.writeFileSync(path.join(destino, salvo), Buffer.from(item.extraction));
    paginas.push({ arquivo: salvo, nome: path.basename(nomeOriginal) });
  }
  return paginas;
}

async function extrair(arquivo, destino, volume) {
  const cabecalho = fs.readFileSync(arquivo).toString('latin1', 0, 4);
  const paginas = cabecalho === 'Rar!' ? await extrairRar(arquivo, destino) : await extrairZip(arquivo, destino, volume);
  if (!paginas.length) {
    console.warn('[hq] extração vazia:', { arquivo, cabecalho, volume });
    throw new Error('Nenhuma página encontrada no arquivo.');
  }
  return paginas;
}

async function obterLivro(isbn) {
  const [linhas] = await query(
    'SELECT l.isbn, l.titulo, m.arquivo_url FROM livro l LEFT JOIN livro_midia m ON m.isbn=l.isbn WHERE l.isbn=?',
    [isbn],
  );
  if (!linhas.length) {
    const erro = new Error('Obra não encontrada.');
    erro.status = 404;
    throw erro;
  }
  if (!linhas[0].arquivo_url) {
    const erro = new Error('Esta obra ainda não possui arquivo de leitura configurado.');
    erro.status = 404;
    throw erro;
  }
  return linhas[0];
}

async function listarPaginas(isbn) {
  const livro = await obterLivro(isbn);
  const arquivo = await obter(livro.arquivo_url, 'hqs', extensaoDoArquivo(livro.arquivo_url));
  const diretorio = path.join(path.dirname(arquivo), `${path.basename(arquivo, path.extname(arquivo))}_paginas`);
  const manifesto = path.join(diretorio, 'manifest.json');

  if (!fs.existsSync(manifesto)) {
    fs.mkdirSync(diretorio, { recursive: true });
    const paginas = await extrair(arquivo, diretorio, numeroVolume(livro.titulo));
    fs.writeFileSync(manifesto, JSON.stringify(paginas, null, 2));
  }

  const paginas = JSON.parse(fs.readFileSync(manifesto, 'utf8'));
  return {
    titulo: livro.titulo,
    total: paginas.length,
    diretorio,
    paginas: paginas.map((p, i) => ({
      indice: i + 1,
      nome: p.nome,
      url: `/api/hq/${encodeURIComponent(isbn)}/pagina/${i + 1}`,
    })),
  };
}

async function caminhoPagina(isbn, numero) {
  const info = await listarPaginas(isbn);
  const pagina = info.paginas[Number(numero) - 1];
  if (!pagina) return null;
  const manifesto = JSON.parse(fs.readFileSync(path.join(info.diretorio, 'manifest.json'), 'utf8'));
  return path.join(info.diretorio, manifesto[Number(numero) - 1].arquivo);
}

module.exports = { listarPaginas, caminhoPagina, compararNatural, numeroVolume };
