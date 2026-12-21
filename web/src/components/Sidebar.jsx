import { useApp } from '../app-context.js';

const PERFIS = [
  { id: 'Leitor', rotulo: 'Leitor' },
  { id: 'Bibliotecario', rotulo: 'Bibliotecário' },
  { id: 'Gerente', rotulo: 'Gerente' },
];

export default function Sidebar() {
  const { perfil, trocarPerfil, tela, irPara, sessao } = useApp();

  const links = [
    { id: 'catalogo', rotulo: 'Catálogo', visivel: true },
    { id: 'perfil', rotulo: 'Meu perfil', visivel: perfil === 'Leitor' },
    { id: 'admin', rotulo: 'Administrativo', visivel: perfil !== 'Leitor' },
  ];

  const nomeSessao = sessao.leitor?.nome || sessao.admin?.login || 'Visitante';

  return (
    <aside className="w-full shrink-0 border-y border-gw-borda bg-gw-painel md:w-[190px] md:border-y-0 md:border-r">
      <div className="flex flex-col gap-6 p-4 md:sticky md:top-0">
        <div>
          <p className="mb-2 text-[11px] font-bold uppercase tracking-widest text-gw-suave">
            Perfil
          </p>
          <div className="flex flex-row gap-1 md:flex-col">
            {PERFIS.map((opcao) => {
              const ativo = perfil === opcao.id;
              return (
                <button
                  key={opcao.id}
                  type="button"
                  onClick={() => trocarPerfil(opcao.id)}
                  className={`flex-1 rounded-md border px-2 py-2 text-center text-xs font-semibold transition-colors md:text-left ${
                    ativo
                      ? 'border-gw-destaque bg-gw-destaque text-black'
                      : 'border-gw-borda text-gw-suave hover:border-gw-destaque hover:text-gw-texto'
                  }`}
                >
                  {opcao.rotulo}
                </button>
              );
            })}
          </div>
        </div>

        <nav className="flex flex-row flex-wrap gap-1 md:flex-col">
          {links
            .filter((link) => link.visivel)
            .map((link) => {
              const ativo = tela === link.id;
              return (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => irPara(link.id)}
                  className={`rounded-md px-3 py-2 text-left text-sm font-semibold transition-colors ${
                    ativo
                      ? 'border-l-2 border-gw-destaque bg-white/5 text-gw-destaque'
                      : 'border-l-2 border-transparent text-gw-suave hover:bg-white/5 hover:text-gw-texto'
                  }`}
                >
                  {link.rotulo}
                </button>
              );
            })}
        </nav>

        <div className="hidden border-t border-gw-borda pt-3 md:block">
          <p className="text-[10px] uppercase tracking-wider text-gw-suave">Sessão</p>
          <p className="mt-1 truncate text-xs font-semibold text-gw-texto" title={nomeSessao}>
            {nomeSessao}
          </p>
          <p className="text-[10px] text-gw-suave">
            {sessao.admin ? `Admin · ${sessao.admin.perfil || perfil}` : perfil === 'Leitor' ? 'Leitor' : 'Staff'}
          </p>
        </div>
      </div>
    </aside>
  );
}
