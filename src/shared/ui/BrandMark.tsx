import logoCircle from '../../assets/logo-circle.png';

interface BrandMarkProps {
  small?: boolean;
}

/** Marca de Recetarium: logo circular, en lugar del icono de sartén. */
export function BrandMark({ small = false }: BrandMarkProps) {
  return (
    <img
      src={logoCircle}
      alt=""
      aria-hidden="true"
      className={`brand-badge${small ? ' sm' : ''}`}
    />
  );
}
