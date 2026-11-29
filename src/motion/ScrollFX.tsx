import { useEffect } from 'react';
import { useLocation } from 'react-router';
import { useReducedMotion } from '../lib/hooks';
import { computeScrollProgress } from '../lib/scrollMath';
import { useLenis } from './SmoothScroll';

/**
 * Scroll-progress engine:
 * Sets `--p` (0 -> 1 through viewport) and `--pin` (0 entering -> 1 centered)
 * on every `[data-scroll]` element currently intersecting the viewport.
 */
export function ScrollFX() {
  const location = useLocation();
  const reduced = useReducedMotion();
  const lenis = useLenis();

  useEffect(() => {
    const queryNodes = () => Array.from(document.querySelectorAll<HTMLElement>('[data-scroll]'));

    if (reduced) {
      queryNodes().forEach((el) => {
        el.style.setProperty('--p', '1');
        el.style.setProperty('--pin', '1');
      });
      return;
    }

    const activeSet = new Set<HTMLElement>();
    let raf = 0;
    let dirty = true;

    const update = () => {
      raf = 0;
      if (!dirty) return;
      dirty = false;
      const vh = window.innerHeight || 1;
      activeSet.forEach((el) => {
        const rect = el.getBoundingClientRect();
        const { p, pin } = computeScrollProgress(rect.top, rect.height, vh);
        el.style.setProperty('--p', p.toFixed(4));
        el.style.setProperty('--pin', pin.toFixed(4));
      });
    };

    const schedule = () => {
      dirty = true;
      if (!raf) raf = requestAnimationFrame(update);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const el = entry.target as HTMLElement;
          if (entry.isIntersecting) {
            activeSet.add(el);
          } else {
            activeSet.delete(el);
            // Snap out-of-view elements to clean boundary so clip/parallax never sticks mid-way
            const rect = entry.boundingClientRect;
            const edge = rect.top > window.innerHeight ? '0' : '1';
            el.style.setProperty('--p', edge);
            el.style.setProperty('--pin', edge);
          }
        });
        schedule();
      },
      { rootMargin: '120px 0px 120px 0px' },
    );

    const nodes = queryNodes();
    nodes.forEach((el) => {
      const rect = el.getBoundingClientRect();
      const { p, pin } = computeScrollProgress(rect.top, rect.height, window.innerHeight || 1);
      el.style.setProperty('--p', p.toFixed(4));
      el.style.setProperty('--pin', pin.toFixed(4));
      observer.observe(el);
    });

    const onScroll = () => schedule();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    const unsubLenis = lenis ? lenis.on('scroll', onScroll) : null;

    schedule();

    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (typeof unsubLenis === 'function') unsubLenis();
      if (raf) cancelAnimationFrame(raf);
    };
  }, [location.pathname, location.hash, reduced, lenis]);

  return null;
}
