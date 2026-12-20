import { Icon } from '../shared/ui/Icon';

export type TabId = 'home' | 'categories' | 'myrecipes' | 'pantry' | 'shopping';

const TABS: { id: TabId; label: string; icon: string }[] = [
  { id: 'home', label: 'Inicio', icon: 'home' },
  { id: 'categories', label: 'Explorar', icon: 'explore' },
  { id: 'myrecipes', label: 'Recetas', icon: 'menu_book' },
  { id: 'pantry', label: 'Despensa', icon: 'kitchen' },
  { id: 'shopping', label: 'Compra', icon: 'shopping_basket' },
];

interface BottomNavProps {
  active: TabId | null;
  /** Entradas de la lista de la compra: recetas activas y productos extra. */
  shoppingCount: number;
  onTab: (tab: TabId) => void;
}

export function BottomNav({ active, shoppingCount, onTab }: BottomNavProps) {
  return (
    <nav aria-label="Navegación principal" className="bottom-nav">
      <div className="bottom-nav-inner">
        {TABS.map((tab) => {
          const isActive = active === tab.id;
          const badge = tab.id === 'shopping' && shoppingCount > 0 ? shoppingCount : null;
          return (
            <button
              key={tab.id}
              type="button"
              className={`nav-item${isActive ? ' active' : ''}`}
              aria-current={isActive ? 'page' : undefined}
              aria-label={
                badge !== null
                  ? `${tab.label} (${badge} ${badge === 1 ? 'elemento' : 'elementos'} en la lista)`
                  : undefined
              }
              onClick={() => onTab(tab.id)}
            >
              <span className="nav-icon">
                <Icon name={tab.icon} size={22} filled={isActive || badge !== null} />
                {badge !== null && (
                  <span className="nav-badge num" aria-hidden="true">
                    {badge > 9 ? '9+' : badge}
                  </span>
                )}
              </span>
              {tab.label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
