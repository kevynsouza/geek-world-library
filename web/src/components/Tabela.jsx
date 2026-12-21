export default function Tabela({
  colunas = [],
  linhas = [],
  onSelecionar,
  selecionado,
  vazio = 'Nenhum registro encontrado.',
  altura = 'max-h-[440px]',
}) {
  const idLinha = (linha, indice) => linha?.id ?? linha?.isbn ?? indice;

  const corresponde = (linha, indice) =>
    selecionado != null &&
    [linha?.id, linha?.isbn, linha?._idOriginal, indice].some(
      (valor) => valor != null && String(valor) === String(selecionado),
    );

  return (
    <div className={`overflow-auto rounded-lg border border-gw-borda ${altura}`}>
      <table className="w-full min-w-max border-collapse text-left text-xs">
        <thead className="sticky top-0 z-10 bg-gw-cabecalho text-gw-texto">
          <tr>
            {colunas.map((coluna, indice) => (
              <th
                key={coluna.chave ?? indice}
                className="h-7 whitespace-nowrap px-3 font-semibold"
              >
                {coluna.titulo}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {linhas.length === 0 ? (
            <tr>
              <td colSpan={Math.max(colunas.length, 1)} className="h-20 px-3 text-center text-gw-suave">
                {vazio}
              </td>
            </tr>
          ) : (
            linhas.map((linha, indice) => {
              const selecionada = corresponde(linha, indice);
              return (
                <tr
                  key={idLinha(linha, indice)}
                  onClick={onSelecionar ? () => onSelecionar(linha) : undefined}
                  onKeyDown={
                    onSelecionar
                      ? (evento) => {
                          if (evento.key === 'Enter' || evento.key === ' ') {
                            evento.preventDefault();
                            onSelecionar(linha);
                          }
                        }
                      : undefined
                  }
                  tabIndex={onSelecionar ? 0 : undefined}
                  className={`h-7 border-t border-gw-borda/60 transition-colors ${
                    onSelecionar ? 'cursor-pointer' : ''
                  } ${
                    selecionada
                      ? 'bg-gw-destaque font-semibold text-black'
                      : 'text-gw-texto hover:bg-white/5'
                  }`}
                >
                  {colunas.map((coluna, colIndex) => (
                    <td key={coluna.chave ?? colIndex} className="h-7 whitespace-nowrap px-3 align-middle">
                      {coluna.render
                        ? coluna.render(linha, indice)
                        : linha?.[coluna.chave] ?? '—'}
                    </td>
                  ))}
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
