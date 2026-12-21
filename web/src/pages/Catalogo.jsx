import { useCallback, useEffect, useMemo, useState } from 'react';
import api from '../api/client.js';
import { useApp } from '../app-context.js';
import CapaCard, { PastaSerie } from '../components/CapaCard.jsx';
import DetalhesModal from '../components/DetalhesModal.jsx';
import { data } from '../lib/format.js';

const FILTROS_INICIAIS = { termo: '', tipo: 'Todos', categoria: '' };

export default function Catalogo() {
  const { sessao, toast, abrirLoginLeitor, abrirLeitor } = useApp();
  const [termo, setTermo] = useState('');
  const [tipo, setTipo] = useState('Todos');
  const [categoria, setCategoria] = useState('');
  const [itens, setItens] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [serieAberta, setSerieAberta] = useState(null);
  const [detalhe, setDetalhe] = useState(null);
  const [filtrosAplicados, setFiltrosAplicados] = useState(FILTROS_INICIAIS);

  const buscar = useCallback(async (filtros) => {
    setCarregando(true);
    setErro('');
    setSerieAberta(null);
    try {
      const tipoApi =
        filtros.tipo === 'HQs' ? 'HQ' : filtros.tipo === 'Livros' ? 'Livro' : '';
      const resposta = await api.catalogo({
        termo: filtros.termo,
        tipo: tipoApi,
        categoria: filtros.categoria,
      });
      let lista = Array.isArray(resposta?.itens) ? resposta.itens : [];
      // Segunda triagem para o caso de o backend usar rótulos diferentes em `tipo`.
      if (tipoApi) {
        lista = lista.filter((item) => {
          const rotulo = String(item?.tipo || '').toLowerCase();
          return tipoApi === 'HQ'
            ? /hq|quadrinho|comic/.test(rotulo)
            : /livro|book/.test(rotulo);
        });
      }
      setItens(lista);
      setCategorias(Array.isArray(resposta?.categorias) ? resposta.categorias : []);
      setFiltrosAplicados(filtros);
    } catch (e) {
      setItens([]);
      setCategorias([]);
      setErro(e.message || 'Não foi possível carregar o catálogo.');
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    buscar(FILTROS_INICIAIS);
  }, [buscar]);

  const grupos = useMemo(() => {
    const mapa = new Map();
    itens.forEach((item) => {
      const serie = String(item?.serie || '').trim();
      if (!serie) return;
      if (!mapa.has(serie)) mapa.set(serie, []);
      mapa.get(serie).push(item);
    });
    return [...mapa.entries()]
      .map(([serie, volumes]) => ({ serie, volumes }))
      .sort((a, b) => a.serie.localeCompare(b.serie, 'pt-BR'));
  }, [itens]);

  const itensRaiz = useMemo(
    () => itens.filter((item) => !String(item?.serie || '').trim()),
    [itens],
  );

  const volumesDaSerie = serieAberta
    ? grupos.find((grupo) => grupo.serie === serieAberta)?.volumes ||
      itens.filter((item) => item.serie === serieAberta)
    : null;

  async function emprestar(item, leitorAtual = sessao.leitor) {
    if (!leitorAtual) {
      abrirLoginLeitor({
        titulo: 'Login necessário',
        obrigatorio: true,
        onSucesso: (leitor) => emprestar(item, leitor),
      });
      return;
    }
    try {
      const resposta = await api.emprestar(item.isbn);
      toast(
        `Empréstimo registrado! Devolução prevista: ${data(resposta?.dataPrevista)}.`,
        'sucesso',
      );
      setDetalhe(null);
      await buscar(filtrosAplicados);
    } catch (e) {
      toast(e.message || 'Não foi possível registrar o empréstimo.', 'erro');
    }
  }

  function ler(item) {
    setDetalhe(null);
    abrirLeitor(item);
  }

  // Cinco obras por linha no desktop; menos colunas apenas em telas pequenas.
  const grade = 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 justify-items-center gap-[18px]';

  return (
    <section>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          {serieAberta && (
            <button
              type="button"
              onClick={() => setSerieAberta(null)}
              className="gw-btn-primary mb-2 px-3 py-1.5 text-xs"
            >
              ‹ Voltar
            </button>
          )}
          <h1 className="text-2xl font-black tracking-tight text-gw-texto">{serieAberta || 'Catálogo'}</h1>
          <p className="mt-1 text-xs text-gw-suave">
            {serieAberta
              ? `${volumesDaSerie?.length || 0} volumes nesta série`
              : 'Navegue pelo acervo da Geek World Library.'}
          </p>
        </div>
      </div>

      <form
        onSubmit={(evento) => {
          evento.preventDefault();
          buscar({ termo, tipo, categoria });
        }}
        className="mb-6 flex flex-col gap-3 rounded-xl border border-gw-borda bg-gw-painel p-4 sm:flex-row sm:items-end"
      >
        <div className="flex-1">
          <label className="gw-label" htmlFor="busca-termo">Buscar</label>
          <input
            id="busca-termo"
            className="gw-input"
            placeholder="Título, autor, ISBN…"
            value={termo}
            onChange={(evento) => setTermo(evento.target.value)}
          />
        </div>
        <div className="w-full sm:w-36">
          <label className="gw-label" htmlFor="busca-tipo">Tipo</label>
          <select id="busca-tipo" className="gw-select" value={tipo} onChange={(evento) => setTipo(evento.target.value)}>
            <option value="Todos">Todos</option>
            <option value="HQs">HQs</option>
            <option value="Livros">Livros</option>
          </select>
        </div>
        <div className="w-full sm:w-52">
          <label className="gw-label" htmlFor="busca-categoria">Categoria</label>
          <select id="busca-categoria" className="gw-select" value={categoria} onChange={(evento) => setCategoria(evento.target.value)}>
            <option value="">Todas</option>
            {categorias.map((cat) => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>
        </div>
        <button type="submit" className="gw-btn-primary h-[38px] shrink-0">Pesquisar</button>
      </form>

      {erro && (
        <p className="mb-4 rounded-md border border-gw-hq bg-gw-hq/10 px-4 py-3 text-sm text-[#FF8A8A]">{erro}</p>
      )}

      {carregando ? (
        <p className="py-16 text-center text-sm text-gw-suave">Carregando catálogo…</p>
      ) : serieAberta ? (
        <div className={grade}>
          {(volumesDaSerie || []).map((item) => (
            <CapaCard key={item.isbn} item={item} onClick={setDetalhe} />
          ))}
        </div>
      ) : itens.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gw-borda py-16 text-center text-sm text-gw-suave">
          Nenhum item encontrado para os filtros selecionados.
        </div>
      ) : (
        <div className={grade}>
          {itensRaiz.map((item) => (
            <CapaCard key={item.isbn} item={item} onClick={setDetalhe} />
          ))}
          {grupos.map((grupo) => (
            <PastaSerie
              key={grupo.serie}
              serie={grupo.serie}
              itens={grupo.volumes}
              onClick={setSerieAberta}
            />
          ))}
        </div>
      )}

      {detalhe && (
        <DetalhesModal
          item={detalhe}
          onFechar={() => setDetalhe(null)}
          onEmprestar={emprestar}
          onLer={ler}
        />
      )}
    </section>
  );
}
