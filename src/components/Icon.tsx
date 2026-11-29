import type { ReactNode } from 'react';

export type IconName =
  | 'arrow' | 'arrowUpRight' | 'award' | 'calendar' | 'check' | 'chevron' | 'clock' | 'close' | 'code' | 'data'
  | 'moon' | 'office' | 'phone' | 'pause' | 'play' | 'search' | 'sun' | 'tally' | 'pin' | 'drag' | 'shield' | 'cloud' | 'verified';

const paths: Record<IconName, ReactNode> = {
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  arrowUpRight: <path d="M7 17 17 7M8 7h9v9" />,
  award: <><circle cx="12" cy="8.5" r="5" /><path d="M8.8 13 7.5 21l4.5-2.4L16.5 21l-1.3-8" /></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
  check: <path d="m5 12 4 4L19 6" />,
  chevron: <path d="m8 10 4 4 4-4" />,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  code: <path d="m8 9-4 3 4 3M16 9l4 3-4 3M14 5l-4 14" />,
  data: <path d="M4 19V9M10 19V5M16 19v-7M22 19V2" />,
  moon: <path d="M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a6.8 6.8 0 0 0 11 11Z" />,
  office: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M7 8h4M7 12h10M7 16h7" /></>,
  phone: <path d="M8.5 3H5a2 2 0 0 0-2 2c0 8.84 7.16 16 16 16a2 2 0 0 0 2-2v-3.5l-4-1-1.5 3a13 13 0 0 1-9-9L9.5 7l-1-4Z" />,
  pause: <path d="M9 6v12M15 6v12" />,
  play: <path d="m9 7 8 5-8 5V7Z" />,
  search: <><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" /></>,
  sun: <><circle cx="12" cy="12" r="4.5" /><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.93 4.93l1.77 1.77M17.3 17.3l1.77 1.77M4.93 19.07l1.77-1.77M17.3 6.7l1.77-1.77" /></>,
  tally: <path d="M5 4v16M10 4v16M15 4v16M20 4v16M3 9h19M3 15h19" />,
  pin: <><path d="M12 21s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12Z" /><circle cx="12" cy="9" r="2.5" /></>,
  drag: <path d="M8 12h8M5 9l-3 3 3 3M19 9l3 3-3 3" />,
  shield: <path d="M12 3 5 6v6c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6l-7-3Z" />,
  cloud: <path d="M7 18h10a4 4 0 0 0 .5-7.97A6 6 0 0 0 6.1 9.1 4.5 4.5 0 0 0 7 18Z" />,
  verified: <><path d="M12 2.8 14.5 4.7l3.1-.3.9 3 2.5 1.8-.9 3 .9 3-2.5 1.8-.9 3-3.1-.3L12 21.2l-2.5-1.9-3.1.3-.9-3-2.5-1.8.9-3-.9-3 2.5-1.8.9-3 3.1.3L12 2.8Z" /><path d="m9 12 2 2 4-4" /></>,
};

export function Icon({ name, size = 20, className = '' }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg aria-hidden="true" className={`icon ${className}`} width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {paths[name]}
    </svg>
  );
}

export const categoryIcon: Record<string, IconName> = {
  development: 'code', office: 'tally', data: 'data', cloud: 'cloud', security: 'shield',
};
