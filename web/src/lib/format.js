export function moeda(valor) {
  if (typeof valor === 'string' && /[^\d.,\s-]/.test(valor)) {
    return valor; // valor já formatado pelo backend (ex.: "R$ 12,00")
  }
  const numero = Number(String(valor ?? '0').replace(',', '.')) || 0;
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(numero);
}

export function data(valor) {
  if (!valor) return '—';
  const texto = String(valor);
  const iso = texto.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`;
  const date = new Date(texto);
  if (Number.isNaN(date.getTime())) return texto;
  return date.toLocaleDateString('pt-BR');
}

export function statusItem(item = {}) {
  return item.status || (item.disponivel === false ? 'Emprestado' : 'Disponível');
}

export function tipoItem(item = {}) {
  const tipo = String(item.tipo || '');
  if (/hq|quadrinho|comic/i.test(tipo)) return 'HQ';
  if (/livro|book/i.test(tipo)) return 'Livro';
  return tipo || '—';
}

export function ehHQ(item = {}) {
  return tipoItem(item) === 'HQ';
}
