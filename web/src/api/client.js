const BASE = '/api';

export class ApiError extends Error {
  constructor(mensagem, status = 0, dados = null) {
    super(mensagem);
    this.name = 'ApiError';
    this.status = status;
    this.dados = dados;
  }
}

function montarQuery(filtros = {}) {
  const params = new URLSearchParams();
  Object.entries(filtros).forEach(([chave, valor]) => {
    if (valor !== undefined && valor !== null && String(valor).trim() !== '') {
      params.set(chave, String(valor));
    }
  });
  const texto = params.toString();
  return texto ? `?${texto}` : '';
}

async function request(caminho, { method = 'GET', body, headers = {}, ...resto } = {}) {
  const opcoes = {
    method,
    credentials: 'same-origin',
    headers: { ...headers },
    ...resto,
  };

  if (body !== undefined && body !== null) {
    if (typeof FormData !== 'undefined' && body instanceof FormData) {
      opcoes.body = body;
    } else {
      opcoes.headers['Content-Type'] = 'application/json';
      opcoes.body = JSON.stringify(body);
    }
  }

  let resposta;
  try {
    resposta = await fetch(`${BASE}${caminho}`, opcoes);
  } catch (erro) {
    throw new ApiError('Não foi possível conectar ao servidor.', 0, erro);
  }

  let dados = null;
  const contentType = resposta.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      dados = await resposta.json();
    } catch {
      dados = null;
    }
  } else if (resposta.status !== 204) {
    const texto = await resposta.text().catch(() => '');
    dados = texto || null;
  }

  if (!resposta.ok) {
    const mensagem =
      (dados && typeof dados === 'object' && (dados.erro || dados.message)) ||
      `Erro ${resposta.status} ao processar a solicitação.`;
    throw new ApiError(mensagem, resposta.status, dados);
  }

  return dados;
}

const codificar = (valor) => encodeURIComponent(String(valor));

export const api = {
  // Sessão e autenticação
  sessao: () => request('/sessao'),
  loginLeitor: (dados) => request('/auth/leitor/login', { method: 'POST', body: dados }),
  registrarLeitor: (dados) => request('/auth/leitor/registrar', { method: 'POST', body: dados }),
  loginAdmin: (dados) => request('/auth/admin/login', { method: 'POST', body: dados }),
  logout: () => request('/auth/logout', { method: 'POST' }),

  // Catálogo e leitura
  catalogo: (filtros = {}) => request(`/catalogo${montarQuery(filtros)}`),
  item: (isbn) => request(`/catalogo/${codificar(isbn)}`),
  emprestar: (isbn) => request('/emprestimos', { method: 'POST', body: { isbn } }),
  paginasHQ: (isbn) => request(`/hq/${codificar(isbn)}/paginas`),
  urlPagina: (isbn, numero) => `/api/hq/${codificar(isbn)}/pagina/${numero}`,

  // Área do leitor
  perfil: () => request('/leitor/perfil'),
  salvarPerfil: (dados) => request('/leitor/perfil', { method: 'PATCH', body: dados }),
  alterarSenha: (dados) => request('/leitor/senha', { method: 'POST', body: dados }),
  meusEmprestimos: () => request('/leitor/emprestimos'),

  // Administração — acervo
  adminLivros: () => request('/admin/livros'),
  adminCriarLivro: (dados) => request('/admin/livros', { method: 'POST', body: dados }),
  adminAtualizarLivro: (isbn, dados) =>
    request(`/admin/livros/${codificar(isbn)}`, { method: 'PUT', body: dados }),
  adminRemoverLivro: (isbn) =>
    request(`/admin/livros/${codificar(isbn)}`, { method: 'DELETE' }),

  // Administração — leitores
  adminLeitores: () => request('/admin/leitores'),
  adminCriarLeitor: (dados) => request('/admin/leitores', { method: 'POST', body: dados }),
  adminAtualizarLeitor: (id, dados) =>
    request(`/admin/leitores/${codificar(id)}`, { method: 'PUT', body: dados }),
  adminRemoverLeitor: (id) =>
    request(`/admin/leitores/${codificar(id)}`, { method: 'DELETE' }),

  // Administração — empréstimos, multas e relatório
  adminEmprestimos: () => request('/admin/emprestimos'),
  adminRegistrarEmprestimo: (dados) => request('/admin/emprestimos', { method: 'POST', body: dados }),
  adminDevolver: (id, pagarMulta) =>
    request(`/admin/emprestimos/${codificar(id)}/devolucao`, {
      method: 'POST',
      body: { pagarMulta: Boolean(pagarMulta) },
    }),
  adminMultas: () => request('/admin/multas'),
  adminPagarMulta: (id) => request(`/admin/multas/${codificar(id)}/pagar`, { method: 'POST' }),
  adminRelatorio: () => request('/admin/relatorio'),

  // Upload de capa / arquivo de HQ
  adminUploadMidia: ({ isbn, tipo, arquivo }) => {
    const formData = new FormData();
    formData.append('isbn', isbn);
    formData.append('tipo', tipo);
    formData.append('arquivo', arquivo);
    return request('/admin/midia', { method: 'POST', body: formData });
  },
};

export default api;
