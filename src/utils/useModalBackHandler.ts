import { useEffect, useRef } from 'react';

let modalSeq = 0;
const activeModalStack: { id: string }[] = [];
let suppressBackOnNavigate = false;

let scrollLockCount = 0;
let savedScrollY = 0;
let savedStyles: {
  htmlOverflow: string;
  htmlOverscroll: string;
  bodyOverflow: string;
  bodyOverscroll: string;
  bodyPosition: string;
  bodyTop: string;
  bodyLeft: string;
  bodyRight: string;
  bodyWidth: string;
} | null = null;

function lockBackgroundScroll(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  scrollLockCount += 1;
  if (scrollLockCount > 1) return;

  const html = document.documentElement;
  const body = document.body;
  savedScrollY = window.scrollY || html.scrollTop || body.scrollTop || 0;
  savedStyles = {
    htmlOverflow: html.style.overflow,
    htmlOverscroll: html.style.overscrollBehavior,
    bodyOverflow: body.style.overflow,
    bodyOverscroll: body.style.overscrollBehavior,
    bodyPosition: body.style.position,
    bodyTop: body.style.top,
    bodyLeft: body.style.left,
    bodyRight: body.style.right,
    bodyWidth: body.style.width,
  };

  html.style.overflow = 'hidden';
  html.style.overscrollBehavior = 'none';
  body.style.overflow = 'hidden';
  body.style.overscrollBehavior = 'none';
  body.style.position = 'fixed';
  body.style.top = `-${savedScrollY}px`;
  body.style.left = '0';
  body.style.right = '0';
  body.style.width = '100%';
}

function unlockBackgroundScroll(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (scrollLockCount === 0) return;
  scrollLockCount -= 1;
  if (scrollLockCount > 0) return;

  const html = document.documentElement;
  const body = document.body;
  if (savedStyles) {
    html.style.overflow = savedStyles.htmlOverflow;
    html.style.overscrollBehavior = savedStyles.htmlOverscroll;
    body.style.overflow = savedStyles.bodyOverflow;
    body.style.overscrollBehavior = savedStyles.bodyOverscroll;
    body.style.position = savedStyles.bodyPosition;
    body.style.top = savedStyles.bodyTop;
    body.style.left = savedStyles.bodyLeft;
    body.style.right = savedStyles.bodyRight;
    body.style.width = savedStyles.bodyWidth;
    savedStyles = null;
  }

  window.scrollTo({ top: savedScrollY, behavior: 'auto' });
}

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

    lockBackgroundScroll();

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
      unlockBackgroundScroll();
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
