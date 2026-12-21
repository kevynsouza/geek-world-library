import { useEffect } from 'react';

export default function Modal({ titulo, subtitulo, onFechar, children, largura = 'max-w-2xl' }) {
  useEffect(() => {
    if (!onFechar) return undefined;
    const aoTeclar = (evento) => {
      if (evento.key === 'Escape') onFechar();
    };
    window.addEventListener('keydown', aoTeclar);
    return () => window.removeEventListener('keydown', aoTeclar);
  }, [onFechar]);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4"
      onMouseDown={(evento) => {
        if (evento.target === evento.currentTarget) onFechar?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        className={`gw-animar flex max-h-[92vh] w-full ${largura} flex-col overflow-hidden rounded-xl border border-gw-borda bg-gw-painel shadow-2xl`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-gw-borda px-5 py-4">
          <div>
            <h2 className="text-lg font-bold text-gw-texto">{titulo}</h2>
            {subtitulo && <p className="mt-1 text-xs text-gw-suave">{subtitulo}</p>}
          </div>
          {onFechar && (
            <button
              type="button"
              onClick={onFechar}
              className="rounded-md border border-gw-borda px-2 py-1 text-lg leading-none text-gw-suave transition-colors hover:border-gw-destaque hover:text-gw-destaque"
              aria-label="Fechar"
            >
              ×
            </button>
          )}
        </div>
        <div className="overflow-y-auto px-5 py-5">{children}</div>
      </div>
    </div>
  );
}
