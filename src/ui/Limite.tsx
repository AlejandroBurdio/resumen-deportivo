import { Component, type ReactNode } from 'react';

/** Evita que un fallo en una sección deje la página en blanco. */
export class Limite extends Component<{ children: ReactNode }, { fallo: boolean }> {
  override state = { fallo: false };

  static getDerivedStateFromError() {
    return { fallo: true };
  }

  override render() {
    if (!this.state.fallo) return this.props.children;
    return (
      <p className="vacio" role="alert">
        Esta sección no se ha podido mostrar. Recarga la página y vuelve a abrir tu ZIP.
      </p>
    );
  }
}
