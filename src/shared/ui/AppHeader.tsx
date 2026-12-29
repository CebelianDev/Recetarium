import type { ReactNode } from 'react';
import wordmark from '../../assets/recetarium-wordmark.svg';
import { BrandMark } from './BrandMark';

interface AppHeaderProps {
  /** Acción a la izquierda (volver, cerrar…). */
  left?: ReactNode;
  /** Acciones a la derecha. */
  right?: ReactNode;
}

/** Cabecera común de todas las pantallas: marca centrada con el wordmark del splash. */
export function AppHeader({ left, right }: AppHeaderProps) {
  return (
    <header className="app-header">
      <div className="app-header-side">{left}</div>
      <div className="app-header-brand">
        <BrandMark small />
        <img src={wordmark} alt="Recetarium" className="head-wordmark" />
      </div>
      <div className="app-header-side app-header-side-right">{right}</div>
    </header>
  );
}
