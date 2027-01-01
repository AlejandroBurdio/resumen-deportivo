import { useId, type ReactNode } from 'react';
import { DEPORTES, type ClaveDeporte } from '../datos/deportes';
import { colorDeporte } from './colores';

export function Marca({ deporte }: { deporte: ClaveDeporte }) {
  return <span className="marca" style={{ background: colorDeporte(deporte) }} aria-hidden="true" />;
}

export function Leyenda({ deportes }: { deportes: readonly ClaveDeporte[] }) {
  return (
    <ul className="leyenda" aria-label="Deportes">
      {deportes.map((d) => (
        <li key={d}>
          <Marca deporte={d} />
          {DEPORTES[d]}
        </li>
      ))}
    </ul>
  );
}

interface PropsSelector<T extends string> {
  etiqueta: string;
  valor: T;
  opciones: readonly (readonly [T, string])[];
  alCambiar: (valor: T) => void;
}

export function Selector<T extends string>({ etiqueta, valor, opciones, alCambiar }: PropsSelector<T>) {
  return (
    <label className="campo">
      <span>{etiqueta}</span>
      <select
        value={valor}
        onChange={(e) => {
          const elegida = opciones.find(([v]) => v === e.target.value);
          if (elegida) alCambiar(elegida[0]);
        }}
      >
        {opciones.map(([v, texto]) => (
          <option key={v} value={v}>
            {texto}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Opciones a la vista, para elegir de un toque. */
export function Segmentos<T extends string>({ etiqueta, valor, opciones, alCambiar }: PropsSelector<T>) {
  const nombre = useId();
  return (
    <fieldset className="segmentos">
      <legend className="oculto">{etiqueta}</legend>
      {opciones.map(([v, texto]) => (
        <label key={v}>
          <input
            type="radio"
            className="oculto"
            name={nombre}
            value={v}
            checked={v === valor}
            onChange={() => {
              alCambiar(v);
            }}
          />
          <span>{texto}</span>
        </label>
      ))}
    </fieldset>
  );
}

export function Panel({ titulo, nota, control, children }: { titulo: string; nota?: ReactNode | undefined; control?: ReactNode; children: ReactNode }) {
  return (
    <section className="panel" aria-label={titulo}>
      <header>
        <div>
          <h2>{titulo}</h2>
          {nota && <p className="nota">{nota}</p>}
        </div>
        {control}
      </header>
      {children}
    </section>
  );
}

export function Vacio({ children }: { children: ReactNode }) {
  return <p className="vacio">{children}</p>;
}
