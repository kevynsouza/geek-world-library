import { useState } from 'react';
import { ehHQ, statusItem, tipoItem } from '../lib/format.js';

export function CapaGerada({ item = {} }) {
  const gradiente = ehHQ(item)
    ? 'bg-gradient-to-br from-[#E84343] via-gw-hq to-[#690D0D]'
    : 'bg-gradient-to-br from-[#3BC163] via-gw-livro to-[#0B4321]';

  return (
    <div className={`flex h-full w-full flex-col justify-end p-3 ${gradiente}`}>
      <div className="text-sm font-extrabold leading-tight text-white drop-shadow-md">
        {item.titulo || 'Sem título'}
      </div>
      <div className="mt-1 truncate text-[10px] text-white/75">{item.autor || 'Autor desconhecido'}</div>
    </div>
  );
}

export default function CapaCard({ item, onClick }) {
  const [falhou, setFalhou] = useState(false);
  const disponivel = item.disponivel !== false;
  const capa = item.capaUrl && !falhou ? item.capaUrl : null;

  return (
    <button
      type="button"
      onClick={() => onClick?.(item)}
      className="group w-full max-w-[340px] overflow-hidden rounded-xl border border-gw-borda bg-gw-painel text-left shadow-lg transition-transform duration-150 hover:-translate-y-1 hover:border-gw-destaque focus:outline-none focus:ring-2 focus:ring-gw-destaque"
      title={item.titulo}
    >
      <div className="relative aspect-[17/27] w-full overflow-hidden bg-gw-painel">
        {capa ? (
          <img
            src={capa}
            alt={`Capa de ${item.titulo}`}
            loading="lazy"
            onError={() => setFalhou(true)}
            className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
          />
        ) : (
          <CapaGerada item={item} />
        )}
        <div
          className={`absolute bottom-0 left-0 right-0 h-[7px] ${
            disponivel ? 'bg-gw-destaque' : 'bg-gw-emprestado'
          }`}
        />
      </div>
      <div className="flex items-center justify-between gap-2 px-2 py-1.5 text-[11px]">
        <span className={disponivel ? 'text-gw-destaque' : 'text-gw-suave'}>{statusItem(item)}</span>
        <span className="text-gw-suave">· {tipoItem(item)}</span>
      </div>
    </button>
  );
}

export function PastaSerie({ serie, itens = [], onClick }) {
  const tipos = [...new Set(itens.map((item) => tipoItem(item)))];
  const rotuloTipo = tipos.length === 1 ? tipos[0] : tipos.length > 1 ? 'Misto' : '—';
  const todosHQ = itens.length > 0 && itens.every((item) => ehHQ(item));
  // A pasta da série mostra a capa do volume #0 (ou a primeira capa disponível).
  const capa = itens.find((item) => item.isbn === 'HQ-GS-0')?.capaUrl
    || itens.find((item) => item.capaUrl)?.capaUrl;

  return (
    <button
      type="button"
      onClick={() => onClick?.(serie)}
      className="relative block aspect-[17/27] w-full max-w-[340px] text-left focus:outline-none"
      title={`Abrir série ${serie}`}
    >
      <div className="absolute inset-x-3 -top-2 h-full rounded-xl border border-gw-borda bg-[#232329]" />
      <div className="absolute inset-x-1 -top-1 h-full rounded-xl border border-gw-borda bg-gw-cabecalho" />
      <div className={`absolute inset-0 flex flex-col items-center justify-center gap-3 overflow-hidden rounded-xl border-2 border-gw-destaque px-4 text-center shadow-lg transition-transform duration-150 hover:-translate-y-1 ${todosHQ ? 'bg-gradient-to-br from-[#3A1818] to-gw-painel' : 'bg-gradient-to-br from-[#142B1C] to-gw-painel'}`}>
        {capa && (
          <>
            <img src={capa} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover opacity-40" />
            <div className="absolute inset-0 bg-gradient-to-b from-gw-painel/30 via-gw-painel/70 to-gw-painel" />
          </>
        )}
        <span className={`relative z-10 ${capa ? 'text-3xl drop-shadow' : 'text-5xl'}`} aria-hidden="true">📁</span>
        <span className="relative z-10 line-clamp-3 text-base font-extrabold leading-tight text-gw-texto">{serie}</span>
        <span className="relative z-10 text-[11px] text-gw-suave">
          {itens.length} {itens.length === 1 ? 'volume' : 'volumes'} · {rotuloTipo}
        </span>
        <span className="relative z-10 rounded-full bg-gw-destaque px-3 py-1 text-[10px] font-bold text-black">
          Abrir série
        </span>
      </div>
    </button>
  );
}
