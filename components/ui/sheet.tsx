'use client';

import * as React from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

interface SheetContextValue {
  titleId: string;
  descriptionId: string;
}

const SheetContext = React.createContext<SheetContextValue | null>(null);

function useSheetIds() {
  return React.useContext(SheetContext);
}

interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: React.ReactNode;
}

export function Sheet({ open, onOpenChange, children }: SheetProps) {
  const titleId = React.useId();
  const descriptionId = React.useId();
  const panelRef = React.useRef<HTMLDivElement | null>(null);
  const closeButtonRef = React.useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = React.useRef<HTMLElement | null>(null);
  const onOpenChangeRef = React.useRef(onOpenChange);

  React.useEffect(() => {
    onOpenChangeRef.current = onOpenChange;
  }, [onOpenChange]);

  const getFocusableElements = React.useCallback(() => {
    const panel = panelRef.current;
    if (!panel) return [] as HTMLElement[];
    return Array.from(
      panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
    ).filter(element => !element.hasAttribute('disabled'));
  }, []);

  React.useEffect(() => {
    if (!open) return;

    const panel = panelRef.current;
    if (!panel) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    // Move focus into the sheet so keyboard users start inside the dialog.
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;

      if (event.key === 'Escape') {
        event.preventDefault();
        onOpenChangeRef.current(false);
        return;
      }

      if (event.key !== 'Tab') return;

      const focusable = getFocusableElements();
      if (focusable.length === 0) {
        event.preventDefault();
        panel.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (event.shiftKey) {
        if (active === first || !panel.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last || !panel.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      const previous = previousFocusRef.current;
      if (previous?.isConnected && typeof previous.focus === 'function') {
        previous.focus();
      }
    };
  }, [open, getFocusableElements]);

  return (
    <>
      {/* Backdrop */}
      <div
        aria-hidden='true'
        className={cn(
          'fixed inset-0 z-40 bg-black/50 transition-opacity duration-300 md:hidden',
          open ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
        onClick={() => open && onOpenChange(false)}
      />

      {/* Sheet */}
      <div
        ref={panelRef}
        role='dialog'
        aria-modal='true'
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        aria-hidden={!open}
        inert={!open}
        tabIndex={-1}
        className={cn(
          'fixed inset-x-0 bottom-0 z-50 max-h-[85vh] transform rounded-t-2xl bg-background p-4 pb-6 shadow-lg transition-transform duration-300 ease-in-out md:hidden',
          open ? 'translate-y-0' : 'pointer-events-none translate-y-full',
        )}
      >
        <SheetContext.Provider value={{ titleId, descriptionId }}>
          {/* Handle bar */}
          <div
            aria-hidden='true'
            className='mx-auto mb-4 h-1.5 w-12 rounded-full bg-muted-foreground/30'
          />

          {/* Content */}
          <div className='max-h-[80vh] overflow-y-auto'>{children}</div>

          {/* Close button */}
          <button
            ref={closeButtonRef}
            type='button'
            onClick={() => onOpenChange(false)}
            className='absolute right-4 top-4 rounded-full p-2 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:hidden'
            aria-label='Close'
          >
            <X className='h-5 w-5' aria-hidden='true' />
          </button>
        </SheetContext.Provider>
      </div>
    </>
  );
}

interface SheetHeaderProps {
  children: React.ReactNode;
}

export function SheetHeader({ children }: SheetHeaderProps) {
  return <div className='mb-4'>{children}</div>;
}

interface SheetTitleProps {
  children: React.ReactNode;
}

export function SheetTitle({ children }: SheetTitleProps) {
  const ids = useSheetIds();
  return (
    <h2 id={ids?.titleId} className='text-lg font-semibold text-foreground'>
      {children}
    </h2>
  );
}

interface SheetDescriptionProps {
  children: React.ReactNode;
}

export function SheetDescription({ children }: SheetDescriptionProps) {
  const ids = useSheetIds();
  return (
    <p
      id={ids?.descriptionId}
      className='text-sm text-muted-foreground'
    >
      {children}
    </p>
  );
}

interface SheetContentProps {
  children: React.ReactNode;
  className?: string;
}

export function SheetContent({ children, className }: SheetContentProps) {
  return <div className={className}>{children}</div>;
}

// Mobile-only sheet trigger component
interface SheetTriggerProps {
  children: React.ReactNode;
  onClick: () => void;
  className?: string;
}

export function SheetTrigger({
  children,
  onClick,
  className,
}: SheetTriggerProps) {
  return (
    <button
      type='button'
      onClick={onClick}
      aria-haspopup='dialog'
      className={cn('md:hidden', className)}
    >
      {children}
    </button>
  );
}

// Desktop fallback - renders content normally
interface DesktopSheetProps {
  children: React.ReactNode;
}

export function DesktopSheet({ children }: DesktopSheetProps) {
  return <div className='hidden md:block'>{children}</div>;
}
