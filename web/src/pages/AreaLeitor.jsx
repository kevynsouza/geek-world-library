import { useCallback, useEffect, useState } from 'react';
import api from '../api/client.js';
import { useApp } from '../app-context.js';
import Tabela from '../components/Tabela.jsx';
import { data, moeda } from '../lib/format.js';

const SENHA_VAZIA = { atual: '', nova: '', confirma: '' };

export default function AreaLeitor() {
  const { sessao, toast, abrirLoginLeitor, sair, recarregarSessao } = useApp();
  const [emprestimos, setEmprestimos] = useState({ ativos: [], historico: [] });
  const [carregando, setCarregando] = useState(false);
  const [aba, setAba] = useState('ativos');
  const [formDados, setFormDados] = useState({ nome: '', email: '', telefone: '' });
  const [formSenha, setFormSenha] = useState(SENHA_VAZIA);
  const [salvando, setSalvando] = useState('');

  const carregarEmprestimos = useCallback(async () => {
    setCarregando(true);
    try {
      const resposta = await api.meusEmprestimos();
      setEmprestimos({
        ativos: Array.isArray(resposta?.ativos) ? resposta.ativos : [],
        historico: Array.isArray(resposta?.historico) ? resposta.historico : [],
      });
    } catch (e) {
      toast(e.message || 'Não foi possível carregar seus empréstimos.', 'erro');
    } finally {
      setCarregando(false);
    }
  }, [toast]);

  useEffect(() => {
    if (!sessao.leitor) return;
    setFormDados({
      nome: sessao.leitor.nome || '',
      email: sessao.leitor.email || '',
      telefone: sessao.leitor.telefone || '',
    });
    carregarEmprestimos();
  }, [sessao.leitor?.id, carregarEmprestimos]);

  if (!sessao.leitor) {
    return (
      <section className="mx-auto max-w-xl rounded-xl border border-gw-borda bg-gw-painel p-8 text-center">
        <h1 className="text-2xl font-black text-gw-texto">Área do Leitor</h1>
        <p className="mt-3 text-sm text-gw-suave">
          Acompanhe seus empréstimos, multas e dados cadastrais em um só lugar.
        </p>
        <p className="mt-8 text-base font-semibold text-gw-texto">Possui cadastro?</p>
        <div className="mt-4 flex flex-col justify-center gap-3 sm:flex-row">
          <button
            type="button"
            className="gw-btn-primary"
            onClick={() => abrirLoginLeitor({ modo: 'entrar', titulo: 'Área do Leitor' })}
          >
            Sim, entrar
          </button>
          <button
            type="button"
            className="gw-btn-ghost"
            onClick={() => abrirLoginLeitor({ modo: 'cadastrar', titulo: 'Área do Leitor' })}
          >
            Não, criar cadastro
          </button>
        </div>
      </section>
    );
  }

  const todos = [...emprestimos.ativos, ...emprestimos.historico];
  const multasPendentes = todos.filter(
    (emprestimo) => Boolean(emprestimo.multaPendente) && Number(emprestimo.multa) > 0,
  );
  const totalMultas = multasPendentes.reduce(
    (total, emprestimo) => total + Number(emprestimo.multa || 0),
    0,
  );

  const colunasAtivos = [
    { chave: 'titulo', titulo: 'Título' },
    { chave: 'dataEmprestimo', titulo: 'Emprestado em', render: (linha) => data(linha.dataEmprestimo) },
    { chave: 'dataPrevista', titulo: 'Devolução prevista', render: (linha) => data(linha.dataPrevista) },
    {
      chave: 'situacao',
      titulo: 'Situação',
      render: (linha) => (
        <span className={Number(linha.diasAtraso) > 0 ? 'font-bold text-gw-hq' : 'text-gw-destaque'}>
          {linha.situacao || '—'}
        </span>
      ),
    },
  ];

  const colunasHistorico = [
    { chave: 'titulo', titulo: 'Título' },
    { chave: 'dataEmprestimo', titulo: 'Emprestado em', render: (linha) => data(linha.dataEmprestimo) },
    { chave: 'dataDevolucao', titulo: 'Devolvido em', render: (linha) => data(linha.dataDevolucao) },
    {
      chave: 'multa',
      titulo: 'Multa',
      render: (linha) =>
        linha.textoMulta ||
        (Number(linha.multa) > 0 ? moeda(linha.multa) : '—'),
    },
  ];

  async function salvarDados(evento) {
    evento.preventDefault();
    setSalvando('dados');
    try {
      await api.salvarPerfil(formDados);
      await recarregarSessao();
      toast('Dados atualizados com sucesso.', 'sucesso');
    } catch (e) {
      toast(e.message || 'Não foi possível salvar os dados.', 'erro');
    } finally {
      setSalvando('');
    }
  }

  async function alterarSenha(evento) {
    evento.preventDefault();
    if (!formSenha.atual || !formSenha.nova) {
      toast('Preencha a senha atual e a nova senha.', 'aviso');
      return;
    }
    if (formSenha.nova !== formSenha.confirma) {
      toast('A nova senha e a confirmação não coincidem.', 'erro');
      return;
    }
    setSalvando('senha');
    try {
      await api.alterarSenha(formSenha);
      setFormSenha(SENHA_VAZIA);
      toast('Senha alterada com sucesso.', 'sucesso');
    } catch (e) {
      toast(e.message || 'Não foi possível alterar a senha.', 'erro');
    } finally {
      setSalvando('');
    }
  }

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-gw-texto">Olá, {sessao.leitor.nome}</h1>
          <p className="mt-1 text-xs text-gw-suave">
            Empréstimos ativos: <strong className="text-gw-texto">{emprestimos.ativos.length}</strong>
            {' | '}Multa pendente: <strong className={totalMultas > 0 ? 'text-gw-hq' : 'text-gw-texto'}>{moeda(totalMultas)}</strong>
          </p>
        </div>
        <button type="button" onClick={sair} className="gw-btn-ghost">Sair</button>
      </div>

      {totalMultas > 0 && (
        <p className="rounded-md border-l-4 border-gw-hq bg-gw-hq/10 px-4 py-3 text-sm text-[#FF8A8A]">
          Atenção: você possui multa pendente. Regularize a situação na biblioteca para continuar pegando itens emprestados.
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <form onSubmit={salvarDados} className="gw-card">
          <h2 className="mb-4 text-base font-bold">Meus dados</h2>
          <div className="flex flex-col gap-3">
            <div>
              <label className="gw-label" htmlFor="perfil-nome">Nome</label>
              <input id="perfil-nome" className="gw-input" value={formDados.nome} onChange={(e) => setFormDados({ ...formDados, nome: e.target.value })} />
            </div>
            <div>
              <label className="gw-label" htmlFor="perfil-email">E-mail</label>
              <input id="perfil-email" type="email" className="gw-input" value={formDados.email} onChange={(e) => setFormDados({ ...formDados, email: e.target.value })} />
            </div>
            <div>
              <label className="gw-label" htmlFor="perfil-telefone">Telefone</label>
              <input id="perfil-telefone" className="gw-input" value={formDados.telefone} onChange={(e) => setFormDados({ ...formDados, telefone: e.target.value })} />
            </div>
          </div>
          <button type="submit" disabled={salvando === 'dados'} className="gw-btn-primary mt-5">
            {salvando === 'dados' ? 'Salvando…' : 'Salvar dados'}
          </button>
        </form>

        <form onSubmit={alterarSenha} className="gw-card">
          <h2 className="mb-4 text-base font-bold">Alterar senha</h2>
          <div className="flex flex-col gap-3">
            <div>
              <label className="gw-label" htmlFor="senha-atual">Senha atual</label>
              <input id="senha-atual" type="password" className="gw-input" value={formSenha.atual} onChange={(e) => setFormSenha({ ...formSenha, atual: e.target.value })} autoComplete="current-password" />
            </div>
            <div>
              <label className="gw-label" htmlFor="senha-nova">Nova senha</label>
              <input id="senha-nova" type="password" className="gw-input" value={formSenha.nova} onChange={(e) => setFormSenha({ ...formSenha, nova: e.target.value })} autoComplete="new-password" />
            </div>
            <div>
              <label className="gw-label" htmlFor="senha-confirma">Confirmar nova senha</label>
              <input id="senha-confirma" type="password" className="gw-input" value={formSenha.confirma} onChange={(e) => setFormSenha({ ...formSenha, confirma: e.target.value })} autoComplete="new-password" />
            </div>
          </div>
          <button type="submit" disabled={salvando === 'senha'} className="gw-btn-primary mt-5">
            {salvando === 'senha' ? 'Alterando…' : 'Alterar senha'}
          </button>
        </form>
      </div>

      <div>
        <div className="mb-3 flex gap-2 border-b border-gw-borda">
          <button type="button" className={`gw-tab ${aba === 'ativos' ? 'gw-tab-ativa' : ''}`} onClick={() => setAba('ativos')}>
            Empréstimos ativos
          </button>
          <button type="button" className={`gw-tab ${aba === 'historico' ? 'gw-tab-ativa' : ''}`} onClick={() => setAba('historico')}>
            Histórico
          </button>
        </div>
        {carregando ? (
          <p className="py-8 text-center text-sm text-gw-suave">Carregando empréstimos…</p>
        ) : aba === 'ativos' ? (
          <Tabela colunas={colunasAtivos} linhas={emprestimos.ativos} vazio="Nenhum empréstimo ativo." />
        ) : (
          <Tabela
            colunas={colunasHistorico}
            linhas={emprestimos.historico.filter((item) => item.dataDevolucao)}
            vazio="Nenhum empréstimo no histórico."
          />
        )}
      </div>
    </section>
  );
}
