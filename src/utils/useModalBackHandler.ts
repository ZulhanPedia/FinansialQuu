import { useEffect, useRef } from 'react';

let modalSeq = 0;
const activeModalStack: { id: string }[] = [];
let suppressBackOnNavigate = false;

export function markModalClosingForNavigation(): void {
  if (typeof window !== 'undefined' && window.history.state?.fqModalId) {
    suppressBackOnNavigate = true;
  }
}

export function useModalBackHandler(open: boolean, onClose: () => void): void {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open || typeof window === 'undefined') return;

    const modalId = `fqm_${++modalSeq}`;
    let closedByPopState = false;

    const currentState =
      window.history.state && typeof window.history.state === 'object'
        ? window.history.state
        : { fqMenu: 'dashboard' };

    window.history.pushState({ ...currentState, fqModalId: modalId }, '');
    activeModalStack.push({ id: modalId });

    const handlePopState = () => {
      const top = activeModalStack[activeModalStack.length - 1];
      if (!top || top.id !== modalId) return;
      if (window.history.state?.fqModalId !== modalId) {
        closedByPopState = true;
        activeModalStack.pop();
        onCloseRef.current();
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      const idx = activeModalStack.findIndex((m) => m.id === modalId);
      if (idx !== -1) {
        activeModalStack.splice(idx, 1);
      }

      if (suppressBackOnNavigate) {
        suppressBackOnNavigate = false;
        return;
      }

      if (!closedByPopState && window.history.state?.fqModalId === modalId) {
        window.history.back();
      }
    };
  }, [open]);
}
