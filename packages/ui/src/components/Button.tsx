import type { ButtonHTMLAttributes, ReactNode } from 'react';
import './Button.css';

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  readonly variant: 'primary' | 'soft' | 'quiet';
  readonly size?: 'lg' | 'md';
  readonly children: ReactNode;
}

/** primary = coral, used for the single most important action on a screen. */
export function Button({ variant, size = 'lg', className = '', type = 'button', children, ...rest }: Props) {
  return (
    <button type={type} className={`btn btn--${variant} btn--${size} ${className}`} {...rest}>
      {children}
    </button>
  );
}
