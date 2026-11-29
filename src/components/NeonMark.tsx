import { useState } from 'react';
import { useInView } from '../lib/hooks';

const LETTERS = [
  { char: 'C', x: 245, delay: '0s' },
  { char: 'S', x: 600, delay: '0.8s' },
  { char: 'C', x: 955, delay: '1.6s' },
] as const;

export function NeonMark() {
  const [ref, inView] = useInView<HTMLDivElement>({ threshold: 0.15 });
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [markHover, setMarkHover] = useState(false);

  return (
    <div
      ref={ref}
      className={`neon-mark ${inView ? 'is-live' : ''} ${markHover ? 'is-hover' : ''}`}
      onPointerEnter={() => setMarkHover(true)}
      onPointerLeave={() => {
        setMarkHover(false);
        setHoveredIdx(null);
      }}
    >
      <svg
        viewBox="0 0 1200 360"
        role="img"
        aria-label="CSC"
        className="neon-svg"
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          <linearGradient id="csc-neon-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" className="neon-stop-a" />
            <stop offset="100%" className="neon-stop-b" />
          </linearGradient>
          <filter id="csc-neon-glow" x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur stdDeviation="4" result="blur1" />
            <feGaussianBlur stdDeviation="12" result="blur2" />
            <feMerge>
              <feMergeNode in="blur2" />
              <feMergeNode in="blur1" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {LETTERS.map((letter, idx) => (
          <g
            key={`${letter.char}-${idx}`}
            className={`neon-letter ${hoveredIdx === idx ? 'is-lit' : ''}`}
            style={{ '--delay': letter.delay } as React.CSSProperties}
            onPointerEnter={() => setHoveredIdx(idx)}
            onPointerLeave={() => setHoveredIdx(null)}
          >
            {/* Layer 1: Base dim stroke */}
            <text
              x={letter.x}
              y="302"
              textAnchor="middle"
              className="neon-base"
            >
              {letter.char}
            </text>

            {/* Layer 2: Traveling neon light tracer */}
            <text
              x={letter.x}
              y="302"
              textAnchor="middle"
              className="neon-tracer"
              stroke="url(#csc-neon-grad)"
            >
              {letter.char}
            </text>

            {/* Layer 3: Full-glow neon tube */}
            <text
              x={letter.x}
              y="302"
              textAnchor="middle"
              className="neon-glow"
              stroke="url(#csc-neon-grad)"
              filter="url(#csc-neon-glow)"
            >
              {letter.char}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}
