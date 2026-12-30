import { useEffect, useRef, useState } from 'react';

/**
 * Renderiza listas largas por tandas: se empiezan mostrando `step` elementos
 * y se añaden más cuando el centinela del final entra en el viewport.
 */
export function useIncrementalList<T>(items: T[], step = 24) {
  const [state, setState] = useState({ items, count: step });
  // Si cambia la lista (filtros, búsqueda...), se vuelve a la primera tanda.
  if (state.items !== items) {
    setState({ items, count: step });
  }

  const visibleCount = state.items === items ? Math.min(state.count, items.length) : Math.min(step, items.length);
  const hasMore = visibleCount < items.length;
  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!hasMore) return;
    const el = sentinelRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        setState((prev) =>
          prev.items === items
            ? { ...prev, count: Math.min(prev.count + step, items.length) }
            : { items, count: step },
        );
      },
      { rootMargin: '400px 0px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, items, step]);

  return {
    visible: items.slice(0, visibleCount),
    hasMore,
    sentinelRef,
  };
}
