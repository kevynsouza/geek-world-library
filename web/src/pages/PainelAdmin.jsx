import { useCallback, useEffect, useState } from 'react';
import api from '../api/client.js';
import { useApp } from '../app-context.js';
import Modal from '../components/Modal.jsx';
import Tabela from '../components/Tabela.jsx';
import { data, moeda, statusItem, tipoItem } from '../lib/format.js';

const LIVRO_VAZIO = {
  isbn: '',
  titulo: '',
  autor: '',
  categoria: '',
  tipo: 'Livro',
  descricao: '',
  serie: '',
  capaUrl: '',
  arquivoUrl: '',
};

const LEITOR_VAZIO = { nome: '', email: '', telefone: '' };

function Campo({ rotulo, valor, alterar, tipo = 'text', placeholder = '' }) {
  return (
    <label className="block">
      <span className="gw-label">{rotulo}</span>
      <input
        className="gw-input"
        type={tipo}
        value={valor ?? ''}
        placeholder={placeholder}
        onChange={(evento) => alterar(evento.target.value)}
      />
    </label>
  );
}

export default function PainelAdmin() {
  const { sessao, perfil, toast, concluirLoginAdmin } = useApp();

  const [aba, setAba] = useState('acervo');
  const [livros, setLivros] = useState([]);
  const [leitores, setLeitores] = useState([]);
  const [emprestimos, setEmprestimos] = useState([]);
  const [multas, setMultas] = useState([]);
  const [relatorio, setRelatorio] = useState({
    total: 0,
    disponiveis: 0,
    ativos: 0,
    movimentacoes: 0,
  });
  const [carregando, setCarregando] = useState(false);
  const [ocupado, setOcupado] = useState(false);

  const [formLivro, setFormLivro] = useState(LIVRO_VAZIO);
  const [formLeitor, setFormLeitor] = useState(LEITOR_VAZIO);
  const [buscaLeitor, setBuscaLeitor] = useState('');
  const [selLeitorEmp, setSelLeitorEmp] = useState('');
  const [selObraEmp, setSelObraEmp] = useState('');
  const [selDevolucao, setSelDevolucao] = useState(null);
  const [selMulta, setSelMulta] = useState(null);
  const [modalMulta, setModalMulta] = useState(null);
  const [login, setLogin] = useState({
    usuario: '',
    senha: '',
    perfil: perfil === 'Gerente' ? 'Gerente' : 'Bibliotecario',
  });

  const carregarTudo = useCallback(async () => {
    if (!sessao.admin) return;
    setCarregando(true);
    const respostas = await Promise.allSettled([
      api.adminLivros(),
      api.adminLeitores(),
      api.adminEmprestimos(),
      api.adminMultas(),
      api.adminRelatorio(),
    ]);
    const valor = (indice, fallback) =>
      respostas[indice].status === 'fulfilled' ? respostas[indice].value : fallback;

    setLivros(valor(0, { itens: [] })?.itens || []);
    setLeitores(valor(1, { itens: [] })?.itens || []);
    setEmprestimos(valor(2, { itens: [] })?.itens || []);
    setMultas(valor(3, { itens: [] })?.itens || []);
    setRelatorio(
      valor(4, {
        total: 0,
        disponiveis: 0,
        ativos: 0,
        movimentacoes: 0,
      }) || {},
    );
    if (respostas.some((resposta) => resposta.status === 'rejected')) {
      toast('Alguns dados do painel não puderam ser carregados.', 'aviso');
    }
    setCarregando(false);
  }, [sessao.admin, toast]);

  useEffect(() => {
    carregarTudo();
  }, [carregarTudo]);

  async function executar(acao, mensagem, depois) {
    setOcupado(true);
    try {
      const resposta = await acao();
      toast(mensagem, 'sucesso');
      await carregarTudo();
      depois?.(resposta);
      return resposta;
    } catch (e) {
      toast(e.message || 'Não foi possível concluir a operação.', 'erro');
      return null;
    } finally {
      setOcupado(false);
    }
  }

  async function entrar(evento) {
    evento.preventDefault();
    if (!login.usuario.trim() || !login.senha) {
      toast('Informe usuário e senha.', 'aviso');
      return;
    }
    setOcupado(true);
    try {
      const resposta = await api.loginAdmin({
        usuario: login.usuario.trim(),
        senha: login.senha,
        perfil: login.perfil,
      });
      concluirLoginAdmin(resposta, login.perfil);
    } catch (e) {
      toast(e.message || 'Não foi possível entrar no painel.', 'erro');
    } finally {
      setOcupado(false);
    }
  }

  if (!sessao.admin) {
    return (
      <section className="mx-auto max-w-md rounded-xl border border-gw-borda bg-gw-painel p-6">
        <h1 className="text-xl font-black">Painel Administrativo</h1>
        <p className="mt-1 text-xs text-gw-suave">Acesso restrito à equipe da biblioteca.</p>
        <form onSubmit={entrar} className="mt-6 flex flex-col gap-4">
          <Campo rotulo="Usuário" valor={login.usuario} alterar={(valor) => setLogin({ ...login, usuario: valor })} />
          <Campo rotulo="Senha" tipo="password" valor={login.senha} alterar={(valor) => setLogin({ ...login, senha: valor })} />
          <label className="block">
            <span className="gw-label">Perfil</span>
            <select className="gw-select" value={login.perfil} onChange={(evento) => setLogin({ ...login, perfil: evento.target.value })}>
              <option value="Bibliotecario">Bibliotecário</option>
              <option value="Gerente">Gerente</option>
            </select>
          </label>
          <button type="submit" disabled={ocupado} className="gw-btn-primary">
            {ocupado ? 'Aguarde…' : 'Entrar'}
          </button>
        </form>
      </section>
    );
  }

  const atualizarCampoLivro = (campo) => (valor) =>
    setFormLivro((atual) => ({ ...atual, [campo]: valor }));

  function carregarLivro(item) {
    setFormLivro({
      isbn: item.isbn || '',
      titulo: item.titulo || '',
      autor: item.autor || '',
      categoria: item.categoria || '',
      tipo: tipoItem(item) === 'HQ' ? 'HQ' : 'Livro',
      descricao: item.descricao || '',
      serie: item.serie || '',
      capaUrl: item.capaUrl || '',
      arquivoUrl: item.arquivoUrl || '',
    });
  }

  function cadastrarLivro(evento) {
    evento.preventDefault();
    executar(() => api.adminCriarLivro(formLivro), 'Item cadastrado no acervo.');
  }

  function atualizarLivro() {
    if (!formLivro.isbn) {
      toast('Selecione um item ou informe o ISBN para atualizar.', 'aviso');
      return;
    }
    executar(
      () => api.adminAtualizarLivro(formLivro.isbn, formLivro),
      'Item atualizado.',
    );
  }

  function removerLivro() {
    if (!formLivro.isbn) {
      toast('Selecione um item ou informe o ISBN para remover.', 'aviso');
      return;
    }
    if (!window.confirm(`Remover o item ${formLivro.isbn} do acervo?`)) return;
    executar(
      () => api.adminRemoverLivro(formLivro.isbn),
      'Item removido do acervo.',
      () => setFormLivro(LIVRO_VAZIO),
    );
  }

  async function enviarMidia(tipo, arquivo, input) {
    if (!arquivo) return;
    if (!formLivro.isbn) {
      toast('Informe o ISBN/ID do item antes de anexar um arquivo.', 'aviso');
      if (input) input.value = '';
      return;
    }
    try {
      const resposta = await api.adminUploadMidia({
        isbn: formLivro.isbn,
        tipo,
        arquivo,
      });
      const campo = tipo === 'capa' ? 'capaUrl' : 'arquivoUrl';
      setFormLivro((atual) => ({ ...atual, [campo]: resposta?.url || '' }));
      toast('Arquivo enviado. Salve o item para aplicar a alteração.', 'sucesso');
    } catch (e) {
      toast(e.message || 'Não foi possível enviar o arquivo.', 'erro');
    } finally {
      if (input) input.value = '';
    }
  }

  function cadastrarLeitor(evento) {
    evento.preventDefault();
    executar(
      () => api.adminCriarLeitor(formLeitor),
      'Leitor cadastrado.',
      () => setFormLeitor(LEITOR_VAZIO),
    );
  }

  function atualizarLeitor() {
    if (!formLeitor.id) {
      toast('Selecione um leitor na tabela para atualizar.', 'aviso');
      return;
    }
    executar(
      () => api.adminAtualizarLeitor(formLeitor.id, {
        nome: formLeitor.nome,
        email: formLeitor.email,
        telefone: formLeitor.telefone,
      }),
      'Dados do leitor atualizados.',
    );
  }

  function removerLeitor() {
    if (!formLeitor.id) {
      toast('Selecione um leitor na tabela para remover.', 'aviso');
      return;
    }
    if (!window.confirm(`Remover logicamente o leitor ${formLeitor.nome}?`)) return;
    executar(
      () => api.adminRemoverLeitor(formLeitor.id),
      'Leitor removido.',
      () => setFormLeitor(LEITOR_VAZIO),
    );
  }

  function registrarEmprestimo() {
    if (!selLeitorEmp || !selObraEmp) {
      toast('Selecione um leitor ativo e uma obra disponível.', 'aviso');
      return;
    }
    executar(
      () => api.adminRegistrarEmprestimo({ isbn: selObraEmp, leitorId: selLeitorEmp }),
      'Empréstimo registrado.',
    );
  }

  async function registrarDevolucao(emprestimo, pagarMulta) {
    setModalMulta(null);
    if (!emprestimo?.id) {
      toast('Selecione um empréstimo ativo.', 'aviso');
      return;
    }
    const resposta = await executar(
      () => api.adminDevolver(emprestimo.id, pagarMulta),
      pagarMulta ? 'Pagamento registrado e item devolvido.' : 'Item devolvido. A multa permanece pendente.',
    );
    if (resposta) setSelDevolucao(null);
  }

  function solicitarDevolucao() {
    if (!selDevolucao) {
      toast('Selecione o empréstimo ativo na tabela.', 'aviso');
      return;
    }
    const temMulta =
      Number(selDevolucao.multa) > 0 &&
      Boolean(selDevolucao.multaPendente) &&
      !selDevolucao.multaPaga;

    if (temMulta) {
      setModalMulta(selDevolucao);
    } else {
      registrarDevolucao(selDevolucao, false);
    }
  }

  function pagarMulta() {
    if (!selMulta?._idOriginal) {
      toast('Selecione uma multa pendente na tabela.', 'aviso');
      return;
    }
    executar(
      () => api.adminPagarMulta(selMulta._idOriginal),
      'Pagamento da multa registrado.',
      () => setSelMulta(null),
    );
  }

  const leitoresAtivos = leitores.filter((leitor) => !leitor.removido);
  const obrasDisponiveis = livros.filter((livro) => livro.disponivel !== false);
  const ativos = emprestimos.filter((emprestimo) => !emprestimo.dataDevolucao);
  const linhasMultas = multas
    .filter((multa) => !multa.paga && !multa.pagaEm && !multa.dataPagamento && multa.pendente !== false)
    .map((multa, indice) => ({
      ...multa,
      id: multa.id ?? multa.multaId ?? `multa-${indice}`,
      _idOriginal: multa.id ?? multa.multaId,
    }));

  const leitoresFiltrados = leitores.filter((leitor) => {
    const termo = buscaLeitor.trim().toLowerCase();
    if (!termo) return true;
    return [leitor.id, leitor.nome, leitor.email]
      .some((valor) => String(valor ?? '').toLowerCase().includes(termo));
  });

  const colunasEmprestimos = [
    { chave: 'id', titulo: 'ID' },
    ...(emprestimos.some((item) => item.leitorNome || item.nomeLeitor)
      ? [{
          chave: 'leitorNome',
          titulo: 'Leitor',
          render: (linha) => linha.leitorNome || linha.nomeLeitor || '—',
        }]
      : []),
    { chave: 'titulo', titulo: 'Título' },
    { chave: 'isbn', titulo: 'ISBN' },
    { chave: 'dataEmprestimo', titulo: 'Emprestado em', render: (linha) => data(linha.dataEmprestimo) },
    { chave: 'dataPrevista', titulo: 'Prevista', render: (linha) => data(linha.dataPrevista) },
    { chave: 'dataDevolucao', titulo: 'Devolvido em', render: (linha) => data(linha.dataDevolucao) },
    { chave: 'situacao', titulo: 'Situação', render: (linha) => linha.situacao || '—' },
    {
      chave: 'multa',
      titulo: 'Multa',
      render: (linha) => linha.textoMulta || (Number(linha.multa) > 0 ? moeda(linha.multa) : '—'),
    },
  ];

  const abas = [
    { id: 'acervo', rotulo: 'Acervo' },
    { id: 'leitores', rotulo: 'Leitores' },
    { id: 'emprestimos', rotulo: 'Empréstimos' },
    { id: 'devolucoes', rotulo: 'Devoluções' },
    { id: 'relatorios', rotulo: 'Relatórios' },
  ];

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-black">Painel Administrativo</h1>
          <p className="mt-1 text-xs text-gw-suave">
            Logado como {sessao.admin.login} · {sessao.admin.perfil || perfil}
          </p>
        </div>
        {carregando && <span className="text-xs text-gw-suave">Atualizando dados…</span>}
      </div>

      <div className="mb-5 flex gap-1 overflow-x-auto border-b border-gw-borda">
        {abas.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setAba(item.id)}
            className={`gw-tab ${aba === item.id ? 'gw-tab-ativa' : ''}`}
          >
            {item.rotulo}
          </button>
        ))}
      </div>

      {aba === 'acervo' && (
        <>
          <form onSubmit={cadastrarLivro} className="gw-card mb-5">
            <h2 className="mb-4 text-base font-bold">Acervo — cadastro e edição</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Campo rotulo="ISBN / ID" valor={formLivro.isbn} alterar={atualizarCampoLivro('isbn')} placeholder="Ex.: 978..." />
              <Campo rotulo="Título" valor={formLivro.titulo} alterar={atualizarCampoLivro('titulo')} />
              <Campo rotulo="Autor" valor={formLivro.autor} alterar={atualizarCampoLivro('autor')} />
              <Campo rotulo="Categoria" valor={formLivro.categoria} alterar={atualizarCampoLivro('categoria')} />
              <label className="block">
                <span className="gw-label">Tipo</span>
                <select className="gw-select" value={formLivro.tipo} onChange={(evento) => atualizarCampoLivro('tipo')(evento.target.value)}>
                  <option value="Livro">Livro</option>
                  <option value="HQ">HQ</option>
                </select>
              </label>
              <Campo rotulo="Série" valor={formLivro.serie} alterar={atualizarCampoLivro('serie')} />
              <label className="block sm:col-span-2">
                <span className="gw-label">Descrição</span>
                <textarea
                  className="gw-input min-h-[72px] resize-y"
                  value={formLivro.descricao}
                  onChange={(evento) => atualizarCampoLivro('descricao')(evento.target.value)}
                />
              </label>
              <Campo rotulo="URL da capa" valor={formLivro.capaUrl} alterar={atualizarCampoLivro('capaUrl')} placeholder="/api/capas/..." />
              <Campo rotulo="URL do arquivo" valor={formLivro.arquivoUrl} alterar={atualizarCampoLivro('arquivoUrl')} placeholder="/api/midia/..." />
              <label className="block">
                <span className="gw-label">Enviar capa</span>
                <input
                  type="file"
                  accept="image/*"
                  className="w-full text-xs text-gw-suave file:mr-2 file:rounded-md file:border-0 file:bg-gw-destaque file:px-3 file:py-2 file:text-xs file:font-bold file:text-black"
                  onChange={(evento) => enviarMidia('capa', evento.target.files?.[0], evento.target)}
                />
              </label>
              <label className="block">
                <span className="gw-label">Enviar arquivo (.cbz/.cbr)</span>
                <input
                  type="file"
                  accept=".cbz,.cbr"
                  className="w-full text-xs text-gw-suave file:mr-2 file:rounded-md file:border-0 file:bg-gw-destaque file:px-3 file:py-2 file:text-xs file:font-bold file:text-black"
                  onChange={(evento) => enviarMidia('arquivo', evento.target.files?.[0], evento.target)}
                />
              </label>
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              <button type="submit" disabled={ocupado} className="gw-btn-primary">Cadastrar</button>
              <button type="button" disabled={ocupado} onClick={atualizarLivro} className="gw-btn-ghost">Atualizar</button>
              <button type="button" disabled={ocupado} onClick={removerLivro} className="gw-btn-danger">Remover</button>
              <button type="button" onClick={() => setFormLivro(LIVRO_VAZIO)} className="gw-btn-ghost">Limpar</button>
            </div>
          </form>
          <Tabela
            linhas={livros}
            selecionado={formLivro.isbn || null}
            onSelecionar={carregarLivro}
            colunas={[
              { chave: 'isbn', titulo: 'ISBN' },
              { chave: 'titulo', titulo: 'Título' },
              { chave: 'autor', titulo: 'Autor' },
              { chave: 'categoria', titulo: 'Categoria' },
              { chave: 'tipo', titulo: 'Tipo', render: (linha) => tipoItem(linha) },
              { chave: 'status', titulo: 'Status', render: (linha) => statusItem(linha) },
            ]}
          />
        </>
      )}

      {aba === 'leitores' && (
        <>
          <div className="gw-card mb-5">
            <div className="mb-4 flex flex-wrap items-end gap-3">
              <div className="min-w-[220px] flex-1">
                <span className="gw-label">Buscar leitor</span>
                <input className="gw-input" placeholder="Nome, e-mail ou ID" value={buscaLeitor} onChange={(evento) => setBuscaLeitor(evento.target.value)} />
              </div>
              <span className="text-xs text-gw-suave">{leitoresFiltrados.length} leitor(es)</span>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <Campo rotulo="Nome" valor={formLeitor.nome} alterar={(valor) => setFormLeitor({ ...formLeitor, nome: valor })} />
              <Campo rotulo="E-mail" valor={formLeitor.email} alterar={(valor) => setFormLeitor({ ...formLeitor, email: valor })} />
              <Campo rotulo="Telefone" valor={formLeitor.telefone} alterar={(valor) => setFormLeitor({ ...formLeitor, telefone: valor })} />
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              <button type="button" onClick={cadastrarLeitor} disabled={ocupado} className="gw-btn-primary">Cadastrar</button>
              <button type="button" onClick={atualizarLeitor} disabled={ocupado} className="gw-btn-ghost">Atualizar</button>
              <button type="button" onClick={removerLeitor} disabled={ocupado} className="gw-btn-danger">Remover</button>
              <button type="button" onClick={() => setFormLeitor(LEITOR_VAZIO)} className="gw-btn-ghost">Limpar</button>
            </div>
            <p className="mt-3 text-[11px] text-gw-suave">A remoção é lógica: o leitor deixa de aparecer como ativo, mas seu histórico é preservado.</p>
          </div>
          <Tabela
            linhas={leitoresFiltrados}
            selecionado={formLeitor.id || null}
            onSelecionar={(linha) => setFormLeitor({
              id: linha.id,
              nome: linha.nome || '',
              email: linha.email || '',
              telefone: linha.telefone || '',
            })}
            colunas={[
              { chave: 'id', titulo: 'ID' },
              { chave: 'nome', titulo: 'Nome' },
              { chave: 'email', titulo: 'E-mail' },
              { chave: 'telefone', titulo: 'Telefone' },
              {
                chave: 'ativos',
                titulo: 'Empréstimos ativos',
                render: (linha) => (
                  <span className={linha.removido ? 'text-gw-suave line-through' : ''}>
                    {linha.ativos ?? 0}
                    {linha.removido ? ' (removido)' : ''}
                  </span>
                ),
              },
            ]}
          />
        </>
      )}

      {aba === 'emprestimos' && (
        <div className="gw-card">
          <h2 className="mb-4 text-base font-bold">Registrar empréstimo</h2>
          <div className="mb-5 grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="gw-label">Leitor ativo</span>
              <select className="gw-select" value={selLeitorEmp} onChange={(evento) => setSelLeitorEmp(evento.target.value)}>
                <option value="">Selecione um leitor</option>
                {leitoresAtivos.map((leitor) => (
                  <option key={leitor.id} value={leitor.id}>{leitor.nome} · #{leitor.id}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="gw-label">Obra disponível</span>
              <select className="gw-select" value={selObraEmp} onChange={(evento) => setSelObraEmp(evento.target.value)}>
                <option value="">Selecione uma obra</option>
                {obrasDisponiveis.map((livro) => (
                  <option key={livro.isbn} value={livro.isbn}>{livro.titulo} · {livro.isbn}</option>
                ))}
              </select>
            </label>
          </div>
          <button type="button" onClick={registrarEmprestimo} disabled={ocupado} className="gw-btn-primary mb-5">
            Registrar empréstimo
          </button>
          <h3 className="mb-2 text-sm font-bold">Todos os empréstimos</h3>
          <Tabela colunas={colunasEmprestimos} linhas={emprestimos} vazio="Nenhum empréstimo registrado." />
        </div>
      )}

      {aba === 'devolucoes' && (
        <div className="flex flex-col gap-6">
          <div className="gw-card">
            <h2 className="mb-2 text-base font-bold">Empréstimos ativos</h2>
            <p className="mb-4 text-xs text-gw-suave">Selecione a linha do item que está sendo devolvido.</p>
            <Tabela
              colunas={[
                { chave: 'id', titulo: 'ID' },
                { chave: 'titulo', titulo: 'Título' },
                { chave: 'dataEmprestimo', titulo: 'Emprestado em', render: (linha) => data(linha.dataEmprestimo) },
                { chave: 'dataPrevista', titulo: 'Devolução prevista', render: (linha) => data(linha.dataPrevista) },
                { chave: 'situacao', titulo: 'Situação', render: (linha) => linha.situacao || '—' },
                { chave: 'multa', titulo: 'Multa', render: (linha) => linha.textoMulta || (Number(linha.multa) > 0 ? moeda(linha.multa) : '—') },
              ]}
              linhas={ativos}
              selecionado={selDevolucao?.id ?? null}
              onSelecionar={setSelDevolucao}
              vazio="Nenhum empréstimo ativo."
            />
            <button type="button" onClick={solicitarDevolucao} disabled={ocupado} className="gw-btn-primary mt-4">
              Registrar devolução do item selecionado
            </button>
          </div>

          <div className="gw-card">
            <h2 className="mb-2 text-base font-bold">Multas pendentes</h2>
            <p className="mb-4 text-xs text-gw-suave">Selecione a linha da multa que foi paga.</p>
            <Tabela
              colunas={[
                { chave: 'id', titulo: 'ID' },
                { chave: 'titulo', titulo: 'Título', render: (linha) => linha.titulo || linha.obraTitulo || '—' },
                { chave: 'leitor', titulo: 'Leitor', render: (linha) => linha.leitorNome || linha.nomeLeitor || linha.leitor || '—' },
                { chave: 'valor', titulo: 'Valor', render: (linha) => moeda(linha.valor ?? linha.multa ?? linha.valorMulta ?? 0) },
                { chave: 'situacao', titulo: 'Situação', render: (linha) => linha.situacao || 'Pendente' },
              ]}
              linhas={linhasMultas}
              selecionado={selMulta?.id ?? null}
              onSelecionar={setSelMulta}
              vazio="Nenhuma multa pendente."
            />
            <button type="button" onClick={pagarMulta} disabled={ocupado} className="gw-btn-primary mt-4">
              Registrar pagamento da multa selecionada
            </button>
          </div>
        </div>
      )}

      {aba === 'relatorios' && (
        <div className="gw-card">
          <h2 className="mb-4 text-base font-bold">Relatórios</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ['Acervo', relatorio.total, 'itens'],
              ['Disponíveis', relatorio.disponiveis, 'itens'],
              ['Empréstimos ativos', relatorio.ativos, 'empréstimos'],
              ['Movimentações', relatorio.movimentacoes, 'registros'],
            ].map(([rotulo, valor, complemento]) => (
              <div key={rotulo} className="rounded-lg border border-gw-borda bg-gw-fundo p-4">
                <p className="text-[11px] uppercase tracking-wide text-gw-suave">{rotulo}</p>
                <p className="mt-1 text-3xl font-black text-gw-destaque">{valor ?? 0}</p>
                <p className="text-[11px] text-gw-suave">{complemento}</p>
              </div>
            ))}
          </div>
          <p className="mt-5 border-t border-gw-borda pt-4 text-sm text-gw-texto">
            Acervo: {relatorio.total ?? 0} itens / Disponíveis: {relatorio.disponiveis ?? 0} / Empréstimos ativos: {relatorio.ativos ?? 0} / Total de movimentações: {relatorio.movimentacoes ?? 0}
          </p>
        </div>
      )}

      {modalMulta && (
        <Modal
          titulo="Multa pendente"
          subtitulo={`Este empréstimo possui multa de ${moeda(modalMulta.multa)}.`}
          onFechar={() => setModalMulta(null)}
          largura="max-w-md"
        >
          <div className="flex flex-col gap-3">
            <button type="button" className="gw-btn-primary" onClick={() => registrarDevolucao(modalMulta, true)}>
              Registrar pagamento e devolver
            </button>
            <button type="button" className="gw-btn-ghost" onClick={() => registrarDevolucao(modalMulta, false)}>
              Devolver (multa fica pendente)
            </button>
            <button type="button" className="gw-btn text-gw-suave" onClick={() => setModalMulta(null)}>
              Cancelar
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}
