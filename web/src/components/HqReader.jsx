import { useEffect, useRef, useState } from 'react';
import api from '../api/client.js';

export default function HqReader({ item, onFechar, toast }) {
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [dados, setDados] = useState({ paginas: [], total: 0, titulo: item.titulo });
  const [pagina, setPagina] = useState(1);
  // Base de leitura em 40%, com possibilidade de reduzir até 20%.
  const [zoom, setZoom] = useState(0.4);
  const [ajustarLargura, setAjustarLargura] = useState(false);
  const areaRef = useRef(null);

  useEffect(() => {
    let ativo = true;
    setCarregando(true);
    setErro('');

    api
      .paginasHQ(item.isbn)
      .then((resposta) => {
        if (!ativo) return;
        const paginas = Array.isArray(resposta?.paginas) ? resposta.paginas : [];
        setDados({
          paginas,
          total: Number(resposta?.total) || paginas.length,
          titulo: resposta?.titulo || item.titulo,
        });
        setPagina(1);
      })
      .catch((e) => {
        if (ativo) setErro(e.message || 'Não foi possível carregar as páginas desta HQ.');
      })
      .finally(() => {
        if (ativo) setCarregando(false);
      });

    return () => {
      ativo = false;
    };
  }, [item.isbn, item.titulo]);

  useEffect(() => {
    areaRef.current?.scrollTo({ top: 0 });
  }, [pagina]);

  useEffect(() => {
    const aoTeclar = (evento) => {
      const tag = document.activeElement?.tagName;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return;

      if (evento.key === 'Escape') {
        evento.preventDefault();
        onFechar?.();
      } else if (evento.key === 'ArrowRight' || evento.key === ' ' || evento.key === 'Spacebar') {
        evento.preventDefault();
        setPagina((atual) => Math.min(atual + 1, dados.total));
      } else if (evento.key === 'ArrowLeft') {
        evento.preventDefault();
        setPagina((atual) => Math.max(1, atual - 1));
      }
    };
    window.addEventListener('keydown', aoTeclar);
    return () => window.removeEventListener('keydown', aoTeclar);
  }, [dados.total, onFechar]);

  const atual = dados.paginas[pagina - 1];
  const url = atual?.url || api.urlPagina(item.isbn, pagina);
  const podeAvancar = pagina < dados.total;

  const mudarZoom = (delta) => {
    setAjustarLargura(false);
    setZoom((atualZoom) => Math.min(4, Math.max(0.2, Number((atualZoom + delta).toFixed(2)))));
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black text-gw-texto">
      <div className="flex shrink-0 items-center justify-between gap-4 border-b border-gw-borda bg-gw-painel px-4 py-3">
        <div className="min-w-0">
          <h2 className="truncate text-sm font-bold sm:text-base">{dados.titulo}</h2>
          <p className="text-[11px] text-gw-suave">Leitor de HQ</p>
        </div>
        <button type="button" onClick={onFechar} className="gw-btn-ghost shrink-0" aria-label="Fechar leitor">
          ✕ Fechar
        </button>
      </div>

      <div ref={areaRef} className="flex min-h-0 flex-1 items-start justify-center overflow-auto p-3 sm:p-6">
        {carregando ? (
          <p className="mt-20 text-sm text-gw-suave">Carregando páginas…</p>
        ) : erro ? (
          <div className="mt-20 max-w-md text-center">
            <p className="text-sm text-[#FF8A8A]">{erro}</p>
            <button type="button" onClick={onFechar} className="gw-btn-primary mt-4">
              Voltar ao catálogo
            </button>
          </div>
        ) : dados.total === 0 ? (
          <p className="mt-20 text-sm text-gw-suave">Nenhuma página disponível para esta HQ.</p>
        ) : (
          <img
            key={url}
            src={url}
            alt={`Página ${pagina} de ${dados.titulo}`}
            onError={() => toast?.('Não foi possível exibir esta página.', 'erro')}
            className="block bg-white shadow-2xl"
            style={
              ajustarLargura
                ? { width: '100%', maxWidth: '100%' }
                : { width: `${Math.round(zoom * 100)}%`, maxWidth: 'none' }
            }
          />
        )}
      </div>

      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-gw-borda bg-gw-painel px-4 py-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="gw-btn-ghost"
            disabled={pagina <= 1}
            onClick={() => setPagina((p) => Math.max(1, p - 1))}
          >
            ‹ Anterior
          </button>
          <span className="min-w-[110px] text-center text-xs font-semibold">
            Página {pagina} / {dados.total || '—'}
          </span>
          <button
            type="button"
            className="gw-btn-primary"
            disabled={!podeAvancar}
            onClick={() => setPagina((p) => Math.min(p + 1, dados.total))}
          >
            Próxima ›
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button type="button" className="gw-btn-ghost px-3" onClick={() => mudarZoom(-0.15)} title="Diminuir zoom">
            A-
          </button>
          <button type="button" className="gw-btn-ghost px-3" onClick={() => mudarZoom(0.15)} title="Aumentar zoom">
            A+
          </button>
          <button
            type="button"
            className={`gw-btn-ghost ${ajustarLargura ? 'border-gw-destaque text-gw-destaque' : ''}`}
            onClick={() => {
              setAjustarLargura(true);
              setZoom(1);
            }}
          >
            Ajustar à largura
          </button>
          {!ajustarLargura && (
            <span className="w-10 text-center text-[11px] text-gw-suave">{Math.round(zoom * 100)}%</span>
          )}
        </div>
      </div>
    </div>
  );
}
