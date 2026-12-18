import { Icon } from '../shared/ui/Icon';

export type TabId = 'home' | 'categories' | 'shopping' | 'favorites' | 'myrecipes';

const TABS: { id: TabId; label: string; icon: string }[] = [
  { id: 'home', label: 'Inicio', icon: 'home' },
  { id: 'categories', label: 'Explorar', icon: 'category' },
  { id: 'shopping', label: 'Compra', icon: 'shopping_basket' },
  { id: 'favorites', label: 'Favoritos', icon: 'favorite' },
  { id: 'myrecipes', label: 'Recetas', icon: 'menu_book' },
];

interface BottomNavProps {
  active: TabId | null;
  onTab: (tab: TabId) => void;
}

export function BottomNav({ active, onTab }: BottomNavProps) {
  return (
    <nav aria-label="Navegación principal" className="bottom-nav">
      <div className="bottom-nav-inner">
        {TABS.map((tab) => {
          const isActive = active === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              className={`nav-item${isActive ? ' active' : ''}`}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => onTab(tab.id)}
            >
              <Icon name={tab.icon} size={22} filled={isActive} />
              {tab.label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
