import { useId, type MouseEvent } from 'react';
import { useTheme } from '../theme/ThemeProvider';

export function ThemeToggle({ variant = 'icon' }: { variant?: 'icon' | 'row' }) {
  const { theme, toggle } = useTheme();
  const maskId = useId();
  const isDark = theme === 'dark';

  const onClick = (e: MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    toggle({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
  };

  const glyph = (
    <svg
      className={`theme-glyph ${isDark ? 'is-dark' : 'is-light'}`}
      width={20}
      height={20}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <mask id={maskId}>
        <rect x="0" y="0" width="24" height="24" fill="white" />
        <circle className="theme-mask-cut" cx={isDark ? 16 : 26} cy={isDark ? 8 : 2} r="7" fill="black" />
      </mask>
      <circle className="theme-core" cx="12" cy="12" r={isDark ? 7 : 5} fill="currentColor" mask={`url(#${maskId})`} />
      <g className="theme-rays" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
        <line x1="12" y1="2" x2="12" y2="4.2" />
        <line x1="12" y1="19.8" x2="12" y2="22" />
        <line x1="2" y1="12" x2="4.2" y2="12" />
        <line x1="19.8" y1="12" x2="22" y2="12" />
        <line x1="4.93" y1="4.93" x2="6.48" y2="6.48" />
        <line x1="17.52" y1="17.52" x2="19.07" y2="19.07" />
        <line x1="4.93" y1="19.07" x2="6.48" y2="17.52" />
        <line x1="17.52" y1="6.48" x2="19.07" y2="4.93" />
      </g>
    </svg>
  );

  if (variant === 'row') {
    return (
      <button
        type="button"
        className="mobile-theme-row"
        onClick={onClick}
        aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
        aria-pressed={isDark}
      >
        <span className="mobile-theme-label">
          {glyph}
          <span>{isDark ? 'Dark mode' : 'Light mode'}</span>
        </span>
        <small>{isDark ? 'Switch to light' : 'Switch to dark'}</small>
      </button>
    );
  }

  return (
    <button
      type="button"
      className="theme-toggle"
      onClick={onClick}
      aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      aria-pressed={isDark}
      title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
    >
      {glyph}
    </button>
  );
}
