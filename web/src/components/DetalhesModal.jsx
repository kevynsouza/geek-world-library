import { useState } from 'react';
import Modal from './Modal.jsx';
import { CapaGerada } from './CapaCard.jsx';
import { ehHQ, statusItem, tipoItem } from '../lib/format.js';

function Campo({ rotulo, valor }) {
  return (
    <div>
      <dt className="text-[10px] font-bold uppercase tracking-wide text-gw-suave">{rotulo}</dt>
      <dd className="mt-0.5 break-words text-sm text-gw-texto">{valor || '—'}</dd>
    </div>
  );
}

export default function DetalhesModal({ item, onFechar, onEmprestar, onLer }) {
  const [falhou, setFalhou] = useState(false);
  const disponivel = item.disponivel !== false;
  const mostrarLer = disponivel ? Boolean(item.arquivoDisponivel) : Boolean(item.podeLer);

  return (
    <Modal titulo={item.titulo} subtitulo="Detalhes da obra" onFechar={onFechar}>
      <div className="flex flex-col gap-6 sm:flex-row">
        <div className="mx-auto w-36 shrink-0 overflow-hidden rounded-xl border border-gw-borda sm:mx-0 sm:w-40">
          <div className="aspect-[17/27] w-full">
            {item.capaUrl && !falhou ? (
              <img
                src={item.capaUrl}
                alt={`Capa de ${item.titulo}`}
                onError={() => setFalhou(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <CapaGerada item={item} />
            )}
          </div>
        </div>

        <div className="min-w-0 flex-1">
          <div className="mb-4 flex flex-wrap gap-2">
            <span
              className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                disponivel ? 'bg-gw-destaque text-black' : 'bg-gw-emprestado text-black'
              }`}
            >
              {statusItem(item)}
            </span>
            <span
              className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                ehHQ(item) ? 'bg-gw-hq text-white' : 'bg-gw-livro text-white'
              }`}
            >
              {tipoItem(item)}
            </span>
          </div>

          <p className="mb-4 text-sm leading-relaxed text-gw-suave">
            {item.descricao || 'Sinopse não informada para esta obra.'}
          </p>

          <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
            <Campo rotulo="Autor" valor={item.autor} />
            <Campo rotulo="Categoria" valor={item.categoria} />
            <Campo rotulo="Série" valor={item.serie} />
            <Campo rotulo="ISBN / ID" valor={item.isbn} />
          </dl>

          <div className="mt-6 flex flex-wrap gap-2">
            {disponivel ? (
              <button type="button" onClick={() => onEmprestar?.(item)} className="gw-btn-primary">
                Pegar emprestado
              </button>
            ) : (
              <button type="button" disabled className="gw-btn-primary">
                Emprestado
              </button>
            )}
            {mostrarLer && (
              <button type="button" onClick={() => onLer?.(item)} className="gw-btn-ghost">
                Ler
              </button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
