import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './Icon';

interface ModalProps {
  open: boolean;
  title: string;
  description?: ReactNode;
  /** Nombre del icono de Material Symbols (opcional). */
  icon?: string;
  /** Estilo visual: neutro (lima) o peligro (terracota). */
  tone?: 'default' | 'danger';
  /** Texto del botón principal. Si no hay onConfirm, cierra el modal. */
  confirmLabel?: string;
  /** Acción principal. Si se omite, el modal es solo informativo. */
  onConfirm?: () => void;
  /** Texto del botón secundario; null lo oculta. */
  cancelLabel?: string | null;
  /** Contenido extra entre la descripción y los botones. */
  children?: ReactNode;
  onClose: () => void;
}

/**
 * Modal interno reutilizable (sustituye a window.confirm/alert).
 * Se renderiza en un portal sobre la app: mientras está abierto el resto de la
 * interfaz queda `inert` (sin clics, foco ni scroll) y el único cierre es con
 * Escape o con los botones del propio modal. Al cerrarse devuelve el foco al
 * elemento que lo abrió.
 */
export function Modal({
  open,
  title,
  description,
  icon,
  tone = 'default',
  confirmLabel,
  onConfirm,
  cancelLabel,
  children,
  onClose,
}: ModalProps) {
  const titleId = useId();
  const descId = useId();
  const cardRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const lastFocusRef = useRef<Element | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const hasConfirmRef = useRef(Boolean(onConfirm));
  hasConfirmRef.current = Boolean(onConfirm);

  useEffect(() => {
    if (!open) return;
    lastFocusRef.current = document.activeElement;
    const appRoot = document.getElementById('root');
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.classList.add('modal-open');
    // La app entera queda inerte: nada de debajo puede recibir clics ni foco.
    appRoot?.setAttribute('inert', '');

    // En acciones destructivas el foco inicial es Cancelar para evitar borrados accidentales.
    (hasConfirmRef.current ? cancelRef.current : confirmRef.current)?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab') return;
      const focusables = cardRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
      );
      if (!focusables || focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      appRoot?.removeAttribute('inert');
      document.documentElement.classList.remove('modal-open');
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
      if (lastFocusRef.current instanceof HTMLElement) lastFocusRef.current.focus();
    };
  }, [open]);

  if (!open) return null;

  const hasActions = Boolean(onConfirm) || cancelLabel !== null;

  return createPortal(
    <div className="modal-backdrop">
      <div
        ref={cardRef}
        className={`modal-card${tone === 'danger' ? ' is-danger' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
      >
        {icon && (
          <span className="modal-icon" aria-hidden="true">
            <Icon name={icon} size={24} />
          </span>
        )}
        <h2 id={titleId} className="modal-title">
          {title}
        </h2>
        {description && (
          <p id={descId} className="modal-desc">
            {description}
          </p>
        )}
        {children}
        {hasActions && (
          <div className="modal-actions">
            {onConfirm ? (
              <>
                {cancelLabel !== null && (
                  <button
                    ref={cancelRef}
                    type="button"
                    className="btn-secondary modal-btn"
                    onClick={onClose}
                  >
                    {cancelLabel ?? 'Cancelar'}
                  </button>
                )}
                <button
                  type="button"
                  className={`btn-primary modal-btn${tone === 'danger' ? ' btn-terracotta' : ''}`}
                  onClick={onConfirm}
                >
                  {confirmLabel ?? 'Aceptar'}
                </button>
              </>
            ) : (
              <button
                ref={confirmRef}
                type="button"
                className="btn-primary modal-btn"
                onClick={onClose}
              >
                {confirmLabel ?? 'Entendido'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
