import { useState } from 'react';

const FONTES = ['/assets/logo.png', '/assets/img/logo.png'];

export default function Banner() {
  const [indice, setIndice] = useState(0);

  return (
    <header className="w-full shrink-0 overflow-hidden bg-gw-fundo">
      {indice < FONTES.length ? (
        <img
          key={FONTES[indice]}
          src={FONTES[indice]}
          alt="Geek World Library"
          className="block h-auto w-full max-w-none object-contain"
          onError={() => setIndice((atual) => atual + 1)}
        />
      ) : (
        <div className="px-4 py-10 text-center">
          <div className="text-4xl font-black tracking-tight text-gw-destaque sm:text-6xl">
            GEEK WORLD <span className="text-gw-texto">LIBRARY</span>
          </div>
          <div className="mt-1 text-[11px] uppercase tracking-[0.35em] text-gw-suave">
            HQs &amp; Livros
          </div>
        </div>
      )}
    </header>
  );
}
