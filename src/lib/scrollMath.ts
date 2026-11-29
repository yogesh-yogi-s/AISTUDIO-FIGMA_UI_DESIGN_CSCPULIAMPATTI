/**
 * Pure scroll-progress calculations for ScrollFX.
 * Computes normalized progress `--p` (0 -> 1 through viewport) and `--pin` (0 entering -> 1 centered).
 */

export interface ScrollMetrics {
  p: number;
  pin: number;
}

export function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

/**
 * Given an element's top/height relative to viewport height:
 * - `p`: 0 when element top enters bottom of viewport, 1 when element bottom leaves top of viewport
 * - `pin`: 0 when element top enters bottom of viewport, 1 when element center reaches viewport center
 */
export function computeScrollProgress(
  rectTop: number,
  rectHeight: number,
  viewportHeight: number,
): ScrollMetrics {
  const vh = Math.max(1, viewportHeight);
  const h = Math.max(1, rectHeight);

  const p = clamp01((vh - rectTop) / (vh + h));
  const elementCenter = rectTop + h * 0.5;
  const startCenter = vh + h * 0.5;
  const targetCenter = vh * 0.5;
  const span = Math.max(1, startCenter - targetCenter);
  const pin = clamp01((startCenter - elementCenter) / span);

  return { p, pin };
}
