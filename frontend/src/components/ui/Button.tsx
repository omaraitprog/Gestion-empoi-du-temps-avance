import type { ButtonHTMLAttributes } from 'react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

const variants: Record<Variant, string> = {
  primary:
    'bg-[var(--color-sea)] text-white shadow-md shadow-[var(--color-sea)]/25 hover:bg-[var(--color-sea-deep)] disabled:opacity-55',
  secondary:
    'border border-[var(--color-line)] bg-white text-[var(--color-ink)] hover:border-[var(--color-sea)]/40 hover:bg-[var(--color-sea-light)]',
  ghost: 'text-[var(--color-ink-soft)] hover:bg-[var(--color-sand-deep)]',
  danger: 'bg-red-600 text-white hover:bg-red-700 disabled:opacity-55',
};

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
};

export default function Button({ variant = 'primary', className = '', ...props }: Props) {
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-sea)] focus-visible:ring-offset-2 disabled:cursor-not-allowed ${variants[variant]} ${className}`}
    />
  );
}
