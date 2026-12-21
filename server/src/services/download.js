const fs = require('node:fs');
const path = require('node:path');
const { ASSETS, STORAGE } = require('../env');
const { ehUrl, normalizar, ehPasta, hashUrl } = require('./urls');

const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

function assinaturaValida(buf) {
  if (!buf || buf.length < 4) return false;
  const b = buf;
  if (b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04) return true; // ZIP/CBZ
  if (b.toString('latin1', 0, 4) === 'Rar!') return true; // RAR/CBR
  if ((b[0] & 0xff) === 0x89 && b.toString('latin1', 1, 4) === 'PNG') return true;
  if ((b[0] & 0xff) === 0xff && (b[1] & 0xff) === 0xd8 && (b[2] & 0xff) === 0xff) return true; // JPEG
  if (b.toString('latin1', 0, 4) === 'GIF8') return true;
  return false;
}

function tipoImagem(buf) {
  if (!buf || buf.length < 4) return 'application/octet-stream';
  if ((buf[0] & 0xff) === 0xff && (buf[1] & 0xff) === 0xd8 && (buf[2] & 0xff) === 0xff) return 'image/jpeg';
  if ((buf[0] & 0xff) === 0x89 && buf.toString('latin1', 1, 4) === 'PNG') return 'image/png';
  if (buf.toString('latin1', 0, 4) === 'GIF8') return 'image/gif';
  if (buf.toString('latin1', 0, 4) === 'PK\x03\x04') return 'application/zip';
  if (buf.toString('latin1', 0, 4) === 'Rar!') return 'application/vnd.rar';
  return 'application/octet-stream';
}

function resolverLocal(origem) {
  if (origem.startsWith('/assets/')) return path.join(ASSETS, origem.slice('/assets/'.length));
  if (origem.startsWith('/storage/')) return path.join(STORAGE, origem.slice('/storage/'.length));
  return path.resolve(origem);
}

async function baixar(urlInicial, destino) {
  let atual = urlInicial;
  let cookies = '';
  const headersBase = {
    'User-Agent': USER_AGENT,
    Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
  };

  for (let i = 0; i < 15; i++) {
    const resposta = await fetch(atual, {
      redirect: 'manual',
      headers: cookies ? { ...headersBase, Cookie: cookies } : headersBase,
      signal: AbortSignal.timeout(90000),
    });

    const novosCookies = resposta.headers.getSetCookie?.() || [];
    if (novosCookies.length) {
      cookies += novosCookies.map((c) => c.split(';')[0]).join('; ') + '; ';
    }

    if (resposta.status >= 300 && resposta.status < 400) {
      const local = resposta.headers.get('location');
      await resposta.body?.cancel();
      if (!local) throw new Error('Redirecionamento sem destino.');
      atual = new URL(local, atual).toString();
      continue;
    }

    if (!resposta.ok) {
      await resposta.body?.cancel();
      throw new Error(`O servidor respondeu com erro HTTP ${resposta.status}`);
    }

    const contentType = resposta.headers.get('content-type') || '';
    if (/text\/html/i.test(contentType)) {
      await resposta.body?.cancel();
      if (ehPasta(atual)) throw new Error('O link pertence a uma pasta. Use links de arquivos individuais.');
      throw new Error('O Dropbox bloqueou o acesso direto (página web recebida).');
    }

    const conteudo = Buffer.from(await resposta.arrayBuffer());
    const temporario = `${destino}.part`;
    fs.writeFileSync(temporario, conteudo);
    fs.renameSync(temporario, destino);
    return;
  }

  throw new Error('Excesso de redirecionamentos no link do arquivo.');
}

/** Obtém um arquivo remoto ou local, mantendo cache em disco e validando a assinatura binária. */
async function obter(origem, subpasta, extensao) {
  if (!ehUrl(origem)) {
    const local = resolverLocal(origem);
    if (!fs.existsSync(local)) throw new Error(`Arquivo não encontrado: ${local}`);
    return local;
  }

  const url = normalizar(origem);
  const diretorio = path.join(STORAGE, 'cache', subpasta);
  fs.mkdirSync(diretorio, { recursive: true });
  const destino = path.join(diretorio, `${hashUrl(url)}.${extensao}`);

  if (fs.existsSync(destino)) {
    if (assinaturaValida(fs.readFileSync(destino))) return destino;
    fs.unlinkSync(destino);
  }

  await baixar(url, destino);
  const conteudo = fs.readFileSync(destino);
  if (!assinaturaValida(conteudo)) {
    const ehPdf = conteudo.toString('latin1', 0, 4) === '%PDF';
    fs.unlinkSync(destino);
    throw new Error(
      ehPdf
        ? 'Este arquivo é um PDF, e o leitor só abre .cbz (ZIP de imagens). Converta para .cbz antes de subir.'
        : 'O arquivo baixado não é uma HQ/imagem válida. Confira o link no catálogo.',
    );
  }
  return destino;
}

module.exports = { obter, assinaturaValida, tipoImagem };
