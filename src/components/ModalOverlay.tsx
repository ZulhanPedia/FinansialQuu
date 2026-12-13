import React from 'react';
import { createPortal } from 'react-dom';

interface ModalOverlayProps {
  children: React.ReactNode;
  align?: 'center' | 'bottom-sm-center';
  zClass?: string;
  role?: React.AriaRole;
  ariaModal?: boolean;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  onBackdropClick?: () => void;
}

export const ModalOverlay: React.FC<ModalOverlayProps> = ({
  children,
  align = 'center',
  zClass = 'z-50',
  role = 'dialog',
  ariaModal = true,
  ariaLabel,
  ariaLabelledBy,
  onBackdropClick,
}) => {
  const alignClasses =
    align === 'bottom-sm-center'
      ? 'items-end sm:items-center sm:p-4'
      : 'items-center p-4';

  const content = (
    <div
      className={`fixed inset-0 ${zClass} flex ${alignClasses} justify-center bg-black/45 dark:bg-black/60 backdrop-blur-md overscroll-none fq-backdrop-enter`}
      role={role}
      aria-modal={ariaModal}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      onClick={onBackdropClick}
    >
      {children}
    </div>
  );

  if (typeof document === 'undefined') {
    return content;
  }

  return createPortal(content, document.body);
};
