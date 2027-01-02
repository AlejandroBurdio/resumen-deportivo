import { useState } from 'react';
import { DEPORTES, type ClaveDeporte } from '../datos/deportes';
import { cuentaActivos, type Filtros, type Grupo, type Rango } from '../estado/filtros';
import { cambiaFiltros, limpiaFiltros } from '../estado/ruta';
import { limitesMes, mesUnico } from '../calculo/resumen';
import { MESES } from '../formato';
import { Marca, Selector } from './Piezas';

function CampoRango({ etiqueta, rango, alCambiar }: { etiqueta: string; rango: Rango; alCambiar: (r: Rango) => void }) {
  const campo = (i: 0 | 1, nombre: string) => (
    <input
      type="number"
      inputMode="decimal"
      min={0}
      step="any"
      placeholder={i === 0 ? 'mín.' : 'máx.'}
      aria-label={`${etiqueta}, ${nombre}`}
      defaultValue={rango[i] ?? ''}
      onChange={(e) => {
        const v = e.target.value === '' || !(e.target.valueAsNumber >= 0) ? null : e.target.valueAsNumber;
        alCambiar(i === 0 ? [v, rango[1]] : [rango[0], v]);
      }}
    />
  );
  return (
    <div className="campo rango" role="group" aria-label={etiqueta}>
      <span>{etiqueta}</span>
      <div>
        {campo(0, 'mínimo')}
        {campo(1, 'máximo')}
      </div>
    </div>
  );
}

interface Props {
  /** Solo el año a la vista; lo demás, al desplegar. */
  breve: boolean;
  filtros: Filtros;
  version: number;
  anios: readonly number[];
  deportes: readonly ClaveDeporte[];
  /** Los que tienen sentido en la página abierta. */
  grupos: readonly Grupo[];
  /** Cuánto queda tras filtrar. */
  estado: string;
}

export function BarraFiltros({ breve, filtros: f, version, anios, deportes, grupos, estado }: Props) {
  const [abierta, setAbierta] = useState(false);
  const activos = cuentaActivos({ ...f, anio: null, deportes: [] });
  const [conFechas, conDeportes, conDetalle] = [grupos.includes('fechas'), grupos.includes('deportes') && deportes.length > 1, grupos.includes('detalle')];
  const limites = typeof f.anio === 'number' ? { min: `${f.anio}-01-01`, max: `${f.anio}-12-31` } : {};

  return (
    <search className="filtros" data-breve={breve} aria-label="Filtros">
      <div className="filtros-principales">
        <Selector
          etiqueta="Año"
          valor={String(f.anio ?? 'todos')}
          opciones={[...anios.map((a) => [String(a), String(a)] as const), ['todos', 'Todos']]}
          alCambiar={(v) => {
            cambiaFiltros({ anio: v === 'todos' ? 'todos' : Number(v), desde: null, hasta: null }, true);
          }}
        />
        <p role="status" className="filtros-estado">
          {estado}
        </p>
        {(conFechas || conDetalle) && (
        <button
          type="button"
          className="boton suave"
          aria-expanded={abierta}
          aria-controls="mas-filtros"
          onClick={() => {
            setAbierta(!abierta);
          }}
        >
          {conDetalle ? (abierta ? 'Menos filtros' : `Más filtros${activos > 0 ? ` (${activos})` : ''}`) : 'Elegir fechas'}
        </button>
        )}
        {cuentaActivos({ ...f, anio: null }) > 0 && (
          <button type="button" className="boton suave limpiar" onClick={() => { limpiaFiltros(grupos); }}>
            Limpiar
          </button>
        )}
      </div>
      {(abierta || !breve || activos > 0 || f.deportes.length > 0) && (
        <div className="filtros-rapidos">
        {conDeportes && <div className="chips" role="group" aria-label="Deportes">
          {deportes.map((d) => (
            <button
              key={d}
              type="button"
              className="chip"
              aria-pressed={f.deportes.includes(d)}
              onClick={() => {
                cambiaFiltros({
                  deportes: f.deportes.includes(d) ? f.deportes.filter((x) => x !== d) : [...f.deportes, d],
                });
              }}
            >
              <Marca deporte={d} />
              {DEPORTES[d]}
            </button>
          ))}
        </div>}
        {conFechas && typeof f.anio === 'number' && (
          <div className="meses" role="group" aria-label="Meses">
            {MESES.map((m, i) => {
              const mes = `${f.anio ?? ''}-${String(i + 1).padStart(2, '0')}`;
              const elegido = mesUnico(f.desde, f.hasta) === mes;
              return (
                <button
                  key={m}
                  type="button"
                  aria-pressed={elegido}
                  onClick={() => {
                    cambiaFiltros(elegido ? { desde: null, hasta: null } : limitesMes(mes), true);
                  }}
                >
                  {m}
                </button>
              );
            })}
          </div>
        )}
        </div>
      )}
      {(conFechas || conDetalle) && <div id="mas-filtros" className="filtros-extra" data-abierta={abierta} key={version}>
        <label className="campo">
          <span>Desde</span>
          <input
            type="date"
            {...limites}
            defaultValue={f.desde ?? ''}
            onChange={(e) => {
              cambiaFiltros({ desde: e.target.value || null });
            }}
          />
        </label>
        <label className="campo">
          <span>Hasta</span>
          <input
            type="date"
            {...limites}
            defaultValue={f.hasta ?? ''}
            onChange={(e) => {
              cambiaFiltros({ hasta: e.target.value || null });
            }}
          />
        </label>
        {conDetalle && <>
        <CampoRango etiqueta="Distancia (km)" rango={f.distancia} alCambiar={(distancia) => { cambiaFiltros({ distancia }); }} />
        <CampoRango etiqueta="Duración (min)" rango={f.duracion} alCambiar={(duracion) => { cambiaFiltros({ duracion }); }} />
        <CampoRango etiqueta="Pulso medio" rango={f.pulso} alCambiar={(pulso) => { cambiaFiltros({ pulso }); }} />
        <label className="campo texto">
          <span>Buscar</span>
          <input
            type="search"
            placeholder="Nombre o tipo"
            defaultValue={f.texto}
            onChange={(e) => {
              cambiaFiltros({ texto: e.target.value });
            }}
          />
        </label>
        </>}
      </div>}
    </search>
  );
}
