import { Icon } from '../../../shared/ui/Icon';
import heroBienvenida from '../../../assets/hero-bienvenida.jpg';

interface WelcomePageProps {
  onStart: () => void;
  onExplore: () => void;
}

export function WelcomePage({ onStart, onExplore }: WelcomePageProps) {
  return (
    <main className="page">
      <div className="text-center" style={{ paddingTop: 8 }}>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <span className="brand-badge">
            <Icon name="skillet" size={24} />
          </span>
          <span className="t-headline-lg">Recetarium</span>
        </div>
      </div>

      <div className="stack grow" style={{ justifyContent: 'center', alignItems: 'center' }}>
        <img
          src={heroBienvenida}
          alt="Ilustración de una cocina con ingredientes frescos"
          className="welcome-hero"
        />
        <h1 className="t-display text-center" style={{ margin: 0 }}>
          Tu recetario cálido para cocinar sin prisas
        </h1>
        <p className="welcome-copy">
          Guarda tus platos favoritos, organiza ingredientes y sigue cada paso con letra clara
          mientras cocinas.
        </p>
      </div>

      <div className="stack-md" style={{ alignItems: 'center' }}>
        <button type="button" className="btn-primary lg" onClick={onStart}>
          <Icon name="restaurant_menu" size={20} />
          Entrar a la cocina
        </button>
        <button type="button" className="welcome-link" onClick={onExplore}>
          Explorar categorías primero
        </button>
      </div>
    </main>
  );
}
