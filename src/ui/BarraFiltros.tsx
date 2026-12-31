import { useState } from 'react';
import { DEPORTES, type ClaveDeporte } from '../datos/deportes';
import { cuentaActivos, type Filtros, type Rango } from '../estado/filtros';
import { cambiaFiltros, limpiaFiltros } from '../estado/ruta';
import { num } from '../formato';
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
  filtros: Filtros;
  version: number;
  anios: readonly number[];
  deportes: readonly ClaveDeporte[];
  encontradas: number;
  total: number;
}

export function BarraFiltros({ filtros: f, version, anios, deportes, encontradas, total }: Props) {
  const [abierta, setAbierta] = useState(false);
  const activos = cuentaActivos({ ...f, anio: null, deportes: [] });
  const limites = typeof f.anio === 'number' ? { min: `${f.anio}-01-01`, max: `${f.anio}-12-31` } : {};

  return (
    <search className="filtros" aria-label="Filtros">
      <div className="filtros-principales">
        <Selector
          etiqueta="Año"
          valor={String(f.anio ?? 'todos')}
          opciones={[...anios.map((a) => [String(a), String(a)] as const), ['todos', 'Todos']]}
          alCambiar={(v) => {
            cambiaFiltros({ anio: v === 'todos' ? 'todos' : Number(v), desde: null, hasta: null }, true);
          }}
        />
        <div className="chips" role="group" aria-label="Deportes">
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
        </div>
        <button
          type="button"
          className="boton suave solo-movil"
          aria-expanded={abierta}
          aria-controls="mas-filtros"
          onClick={() => {
            setAbierta(!abierta);
          }}
        >
          {abierta ? 'Menos filtros' : `Más filtros${activos > 0 ? ` (${activos})` : ''}`}
        </button>
      </div>
      <div id="mas-filtros" className="filtros-extra" data-abierta={abierta} key={version}>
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
      </div>
      <div className="filtros-pie">
        <p role="status">
          {num(encontradas)} de {num(total)} actividades
        </p>
        <button type="button" className="boton suave" onClick={limpiaFiltros}>
          Limpiar
        </button>
      </div>
    </search>
  );
}
