const PRAZO_DIAS = 7;
const MULTA_POR_DIA = 1.5;

function hoje() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function paraData(texto) {
  if (!texto) return null;
  const [a, m, d] = String(texto).slice(0, 10).split('-').map(Number);
  return new Date(a, m - 1, d);
}

function somarDias(texto, dias) {
  const d = paraData(texto) || paraData(hoje());
  d.setDate(d.getDate() + dias);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function diasAtraso(dataPrevista, dataDevolucao) {
  const prevista = paraData(dataPrevista);
  const referencia = paraData(dataDevolucao) || paraData(hoje());
  if (!prevista) return 0;
  return Math.max(0, Math.floor((referencia - prevista) / 86400000));
}

function dinheiro(valor) {
  return Number(valor || 0).toFixed(2).replace('.', ',');
}

function multa(dataPrevista, dataDevolucao) {
  return Math.round(diasAtraso(dataPrevista, dataDevolucao) * MULTA_POR_DIA * 100) / 100;
}

function multaPendente(emprestimo) {
  return Number(emprestimo.multa_paga) === 1 ? 0 : multa(emprestimo.data_prevista, emprestimo.data_devolucao);
}

function situacao(emprestimo) {
  if (emprestimo.data_devolucao) return 'Devolvido';
  const restantes = Math.floor((paraData(emprestimo.data_prevista) - paraData(hoje())) / 86400000);
  if (restantes > 0) return `${restantes} ${restantes === 1 ? 'dia restante' : 'dias restantes'}`;
  if (restantes === 0) return 'Vence hoje';
  const atraso = diasAtraso(emprestimo.data_prevista, null);
  return `Atrasado ${atraso} ${atraso === 1 ? 'dia' : 'dias'} - multa R$ ${dinheiro(multa(emprestimo.data_prevista, null))}`;
}

function textoMulta(emprestimo) {
  const valor = multa(emprestimo.data_prevista, emprestimo.data_devolucao);
  if (valor <= 0) return '-';
  return `R$ ${dinheiro(valor)} (${Number(emprestimo.multa_paga) === 1 ? 'paga' : 'pendente'})`;
}

function descreverMulta(emprestimo) {
  const dias = diasAtraso(emprestimo.data_prevista, emprestimo.data_devolucao);
  if (!dias) return 'Sem atraso.';
  return `Atraso de ${dias} ${dias === 1 ? 'dia' : 'dias'} x R$ ${dinheiro(MULTA_POR_DIA)} = R$ ${dinheiro(multa(emprestimo.data_prevista, emprestimo.data_devolucao))}`;
}

function vazio(valor) {
  return valor === null || valor === undefined || String(valor).trim() === '';
}

function validarLivro(atualIsbn, dados, livros) {
  const { isbn, titulo, autor, categoria } = dados;
  if (vazio(isbn) || vazio(titulo) || vazio(autor) || vazio(categoria)) {
    return 'Preencha ISBN/ID, título, autor e categoria.';
  }
  const alvo = String(isbn).trim().toUpperCase();
  if (livros.some((l) => String(l.isbn).toUpperCase() === alvo && String(l.isbn).toUpperCase() !== String(atualIsbn || '').toUpperCase())) {
    return 'Já existe um exemplar com este ISBN/ID.';
  }
  return null;
}

function emailValido(email) {
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(email).trim());
}

function validarLeitor(atualId, dados, leitores) {
  const { nome, email } = dados;
  if (vazio(nome) || vazio(email)) return 'Informe o nome e o e-mail.';
  if (!emailValido(email)) return 'E-mail inválido.';
  const alvo = String(email).trim().toUpperCase();
  if (leitores.some((l) => Number(l.id) !== Number(atualId || 0) && String(l.email).toUpperCase() === alvo)) {
    return 'Já existe um leitor com este e-mail.';
  }
  return null;
}

function validarSenha(senha, confirma) {
  if (!senha || String(senha).length < 4) return 'A senha deve ter pelo menos 4 caracteres.';
  if (senha !== confirma) return 'A confirmação não confere com a senha.';
  return null;
}

module.exports = {
  PRAZO_DIAS,
  MULTA_POR_DIA,
  hoje,
  somarDias,
  diasAtraso,
  multa,
  multaPendente,
  situacao,
  textoMulta,
  descreverMulta,
  dinheiro,
  vazio,
  validarLivro,
  validarLeitor,
  validarSenha,
};
