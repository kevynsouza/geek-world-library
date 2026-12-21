import { useEffect } from 'react';

const ESTILOS = {
  sucesso: 'border-l-4 border-gw-livro bg-[#102417] text-gw-texto',
  erro: 'border-l-4 border-gw-hq bg-[#2A1111] text-gw-texto',
  aviso: 'border-l-4 border-gw-destaque bg-[#2A2010] text-gw-texto',
  info: 'border-l-4 border-gw-suave bg-gw-painel text-gw-texto',
};

const ICONES = { sucesso: '✓', erro: '!', aviso: '⚠', info: 'i' };

function Item({ item, remover }) {
  useEffect(() => {
    const timer = window.setTimeout(() => remover(item.id), 4500);
    return () => window.clearTimeout(timer);
  }, [item.id, remover]);

  return (
    <div
      className={`gw-animar flex max-w-sm items-start gap-3 rounded-md px-4 py-3 text-sm shadow-xl ${
        ESTILOS[item.tipo] || ESTILOS.info
      }`}
    >
      <span className="mt-[1px] font-black">{ICONES[item.tipo] || ICONES.info}</span>
      <span className="flex-1 leading-snug">{item.mensagem}</span>
      <button
        type="button"
        onClick={() => remover(item.id)}
        className="text-lg leading-none text-gw-suave hover:text-gw-texto"
        aria-label="Fechar aviso"
      >
        ×
      </button>
    </div>
  );
}

export default function Toasts({ itens = [], remover }) {
  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2">
      {itens.map((item) => (
        <div key={item.id} className="pointer-events-auto">
          <Item item={item} remover={remover} />
        </div>
      ))}
    </div>
  );
}
