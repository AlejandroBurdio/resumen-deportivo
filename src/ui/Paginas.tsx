import { num } from '../formato';

interface Props {
  pagina: number;
  paginas: number;
  alCambiar: (pagina: number) => void;
}

export function Paginas({ pagina, paginas, alCambiar }: Props) {
  if (paginas <= 1) return null;
  return (
    <nav className="paginas" aria-label="Páginas">
      <button type="button" className="boton suave" disabled={pagina === 0} onClick={() => { alCambiar(pagina - 1); }}>
        Anterior
      </button>
      <span role="status">
        Página {num(pagina + 1)} de {num(paginas)}
      </span>
      <button type="button" className="boton suave" disabled={pagina >= paginas - 1} onClick={() => { alCambiar(pagina + 1); }}>
        Siguiente
      </button>
    </nav>
  );
}

interface PropsOrden {
  titulo: string;
  activa: boolean;
  descendente: boolean;
  alOrdenar: () => void;
}

export function CabeceraOrdenable({ titulo, activa, descendente, alOrdenar }: PropsOrden) {
  return (
    <th scope="col" aria-sort={activa ? (descendente ? 'descending' : 'ascending') : undefined}>
      <button type="button" className="orden" onClick={alOrdenar}>
        {titulo}
        <span aria-hidden="true">{activa ? (descendente ? ' ↓' : ' ↑') : ''}</span>
      </button>
    </th>
  );
}
