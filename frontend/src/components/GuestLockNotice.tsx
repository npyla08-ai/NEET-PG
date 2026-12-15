import { useEffect, useId, useRef } from 'react';

type LockBodyProps = {
  titleId?: string;
  descId?: string;
  title: string;
  description: string;
  primaryLabel: string;
  onSignIn: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
};

function GuestLockBody({
  titleId,
  descId,
  title,
  description,
  primaryLabel,
  onSignIn,
  secondaryLabel,
  onSecondary,
}: LockBodyProps) {
  return (
    <>
      <div className="guest-lock-icon" aria-hidden="true">🔒</div>
      <h2 id={titleId}>{title}</h2>
      <p id={descId} className="guest-lock-desc">{description}</p>
      <div className="guest-lock-actions">
        <button type="button" className="primary-action learning-control" onClick={onSignIn}>
          {primaryLabel}
        </button>
        {onSecondary && secondaryLabel && (
          <button type="button" className="secondary-action learning-control" onClick={onSecondary}>
            {secondaryLabel}
          </button>
        )}
      </div>
    </>
  );
}

type CardProps = {
  title: string;
  description: string;
  onSignIn: () => void;
  onBack?: () => void;
};

export function GuestLockCard({ title, description, onSignIn, onBack }: CardProps) {
  return (
    <section className="guest-lock-card" role="region" aria-label={title}>
      <GuestLockBody
        title={title}
        description={description}
        primaryLabel="Sign In / Create Free Account"
        onSignIn={onSignIn}
        secondaryLabel="← Go Back"
        onSecondary={onBack}
      />
    </section>
  );
}

type ModalProps = {
  open: boolean;
  featureName: string;
  onSignIn: () => void;
  onClose: () => void;
};

export function GuestAuthModal({ open, featureName, onSignIn, onClose }: ModalProps) {
  const titleId = useId();
  const descId = useId();
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const getFocusable = (): HTMLElement[] => {
      const root = dialogRef.current;
      if (!root) return [];
      const selector = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
      return Array.from(root.querySelectorAll<HTMLElement>(selector)).filter(
        (el) => !el.hasAttribute('hidden') && el.offsetParent !== null
      );
    };

    const focusableOnOpen = getFocusable();
    if (focusableOnOpen.length > 0) {
      focusableOnOpen[0].focus();
    } else {
      dialogRef.current?.focus();
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key === 'Tab') {
        const focusables = getFocusable();
        if (focusables.length === 0) {
          event.preventDefault();
          dialogRef.current?.focus();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement;
        if (event.shiftKey) {
          if (active === first || active === dialogRef.current || !dialogRef.current?.contains(active)) {
            event.preventDefault();
            last.focus();
          }
        } else if (active === last || !dialogRef.current?.contains(active)) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="guest-modal-backdrop" onClick={onClose}>
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="guest-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        onClick={(e) => e.stopPropagation()}
      >
        <GuestLockBody
          titleId={titleId}
          descId={descId}
          title={`Sign in required to ${featureName}`}
          description={`Guest Mode lets you preview Anatomy lesson text only. Please sign in or create a free Student or Faculty account to ${featureName}.`}
          primaryLabel="Sign In / Create Account"
          onSignIn={onSignIn}
          secondaryLabel="Stay in Guest Mode"
          onSecondary={onClose}
        />
      </div>
    </div>
  );
}
