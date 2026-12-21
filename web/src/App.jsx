import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import api from './api/client.js';
import { AppContext } from './app-context.js';
import Banner from './components/Banner.jsx';
import Sidebar from './components/Sidebar.jsx';
import Toasts from './components/Toasts.jsx';
import AuthAdminModal from './components/AuthAdminModal.jsx';
import AuthLeitorModal from './components/AuthLeitorModal.jsx';
import HqReader from './components/HqReader.jsx';
import Catalogo from './pages/Catalogo.jsx';
import AreaLeitor from './pages/AreaLeitor.jsx';
import PainelAdmin from './pages/PainelAdmin.jsx';

const SESSAO_VAZIA = { leitor: null, admin: null };

function normalizarPerfil(valor) {
  const texto = String(valor || '').toLowerCase();
  if (texto.includes('gerente')) return 'Gerente';
  if (texto.includes('bibli')) return 'Bibliotecario';
  return 'Leitor';
}

function perfilInicial() {
  try {
    const salvo = localStorage.getItem('gwl.perfil');
    if (['Leitor', 'Bibliotecario', 'Gerente'].includes(salvo)) return salvo;
  } catch {
    // localStorage pode estar indisponível em modo privado.
  }
  return 'Leitor';
}

export default function App() {
  const [sessao, setSessao] = useState(SESSAO_VAZIA);
  const [carregandoSessao, setCarregandoSessao] = useState(true);
  const [perfil, setPerfil] = useState(perfilInicial);
  const [tela, setTela] = useState('catalogo');
  const [toasts, setToasts] = useState([]);
  const [authLeitor, setAuthLeitor] = useState(null);
  const [authAdmin, setAuthAdmin] = useState(null);
  const [reader, setReader] = useState(null);
  const proximoToast = useRef(0);

  const toast = useCallback((mensagem, tipo = 'info') => {
    proximoToast.current += 1;
    const id = proximoToast.current;
    setToasts((atual) => [...atual, { id, mensagem: String(mensagem), tipo }]);
  }, []);

  const removerToast = useCallback((id) => {
    setToasts((atual) => atual.filter((item) => item.id !== id));
  }, []);

  const recarregarSessao = useCallback(async () => {
    try {
      const resposta = await api.sessao();
      setSessao({
        leitor: resposta?.leitor || null,
        admin: resposta?.admin || null,
      });
      return resposta;
    } catch {
      setSessao(SESSAO_VAZIA);
      return null;
    } finally {
      setCarregandoSessao(false);
    }
  }, []);

  useEffect(() => {
    recarregarSessao();
  }, [recarregarSessao]);

  const trocarPerfil = useCallback(
    async (novoPerfil) => {
      if (novoPerfil === perfil) {
        setTela(novoPerfil === 'Leitor' ? 'catalogo' : 'admin');
        return;
      }

      if (novoPerfil === 'Leitor') {
        try {
          await api.logout();
        } catch {
          // Mesmo sem resposta, a sessão local é descartada.
        }
        setSessao(SESSAO_VAZIA);
        setPerfil('Leitor');
        setTela('catalogo');
        setAuthAdmin(null);
        toast('Perfil Leitor ativado. Sessão encerrada.', 'info');
        return;
      }

      setPerfil(novoPerfil);
      if (sessao.admin) {
        setTela('admin');
        toast(`Perfil ${novoPerfil === 'Gerente' ? 'Gerente' : 'Bibliotecário'} ativado.`, 'info');
        return;
      }
      setAuthAdmin({ perfil: novoPerfil });
    },
    [perfil, sessao.admin, toast],
  );

  const irPara = useCallback(
    (destino) => {
      if (destino === 'admin' && !sessao.admin) {
        setAuthAdmin({ perfil: perfil === 'Leitor' ? 'Bibliotecario' : perfil });
        return;
      }
      setTela(destino);
    },
    [perfil, sessao.admin],
  );

  const sair = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // A sessão local é limpa de qualquer forma.
    }
    setSessao(SESSAO_VAZIA);
    toast('Sessão encerrada.', 'info');
  }, [toast]);

  const abrirLoginLeitor = useCallback((opcoes = {}) => {
    setAuthLeitor({
      modo: opcoes.modo || 'entrar',
      obrigatorio: Boolean(opcoes.obrigatorio),
      titulo: opcoes.titulo || 'Login necessário',
      onSucesso: opcoes.onSucesso,
    });
  }, []);

  const abrirLeitor = useCallback((item) => setReader(item), []);
  const fecharLeitor = useCallback(() => setReader(null), []);

  const concluirLoginLeitor = useCallback(
    (resposta) => {
      const leitor = resposta?.leitor || null;
      setSessao((atual) => ({ ...atual, leitor }));
      const callback = authLeitor?.onSucesso;
      setAuthLeitor(null);
      if (leitor) toast(`Bem-vindo, ${leitor.nome}.`, 'sucesso');
      callback?.(leitor);
    },
    [authLeitor, toast],
  );

  const concluirLoginAdmin = useCallback(
    (resposta, perfilSolicitado) => {
      const admin = resposta?.admin || null;
      setSessao((atual) => ({ ...atual, admin }));
      const destinoPerfil =
        perfilSolicitado ||
        (normalizarPerfil(admin?.perfil) === 'Leitor' ? 'Bibliotecario' : normalizarPerfil(admin?.perfil));
      setPerfil(destinoPerfil);
      try {
        localStorage.setItem('gwl.perfil', destinoPerfil);
      } catch {
        // Ignora falha de persistência.
      }
      setAuthAdmin(null);
      setTela('admin');
      toast(`Bem-vindo, ${admin?.login || 'administrador'}.`, 'sucesso');
    },
    [toast],
  );

  useEffect(() => {
    try {
      localStorage.setItem('gwl.perfil', perfil);
    } catch {
      // Ignora falha de persistência.
    }
  }, [perfil]);

  const valorContexto = useMemo(
    () => ({
      sessao,
      perfil,
      tela,
      toast,
      recarregarSessao,
      trocarPerfil,
      irPara,
      sair,
      abrirLoginLeitor,
      abrirLeitor,
      concluirLoginAdmin,
    }),
    [
      sessao,
      perfil,
      tela,
      toast,
      recarregarSessao,
      trocarPerfil,
      irPara,
      sair,
      abrirLoginLeitor,
      abrirLeitor,
      concluirLoginAdmin,
    ],
  );

  return (
    <AppContext.Provider value={valorContexto}>
      <div className="min-h-screen bg-gw-fundo text-gw-texto">
        <Banner />
        <div className="mx-auto flex w-full max-w-[1600px] flex-col md:flex-row">
          <Sidebar />
          <main className="min-w-0 flex-1 px-4 pb-14 pt-6 md:px-8">
            {carregandoSessao ? (
              <p className="py-20 text-center text-sm text-gw-suave">Carregando sessão…</p>
            ) : tela === 'catalogo' ? (
              <Catalogo />
            ) : tela === 'perfil' ? (
              <AreaLeitor />
            ) : (
              <PainelAdmin />
            )}
          </main>
        </div>

        {authLeitor && (
          <AuthLeitorModal
            key={`${authLeitor.modo}-${authLeitor.obrigatorio}-${authLeitor.titulo}`}
            modoInicial={authLeitor.modo}
            obrigatorio={authLeitor.obrigatorio}
            titulo={authLeitor.titulo}
            onFechar={() => setAuthLeitor(null)}
            onSucesso={concluirLoginLeitor}
          />
        )}

        {authAdmin && (
          <AuthAdminModal
            key={authAdmin.perfil}
            perfil={authAdmin.perfil}
            onFechar={() => setAuthAdmin(null)}
            onSucesso={(resposta) => concluirLoginAdmin(resposta, authAdmin.perfil)}
          />
        )}

        {reader && <HqReader item={reader} onFechar={fecharLeitor} toast={toast} />}

        <Toasts itens={toasts} remover={removerToast} />
      </div>
    </AppContext.Provider>
  );
}
