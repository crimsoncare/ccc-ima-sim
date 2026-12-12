/**
 * Pan/zoom for an SVG viewport: drag to pan, wheel or buttons to zoom.
 */
import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';

export interface Transform {
  x: number;
  y: number;
  k: number;
}

const MIN_SCALE = 0.2;
const MAX_SCALE = 2.5;
/** Fit-to-view never shrinks below this, so node text stays readable. */
const MIN_LEGIBLE_SCALE = 0.8;
/** Pointer travel (px) below which a press counts as a click, not a drag. */
const DRAG_THRESHOLD = 4;

export function fitTransform(
  viewW: number,
  viewH: number,
  contentW: number,
  contentH: number,
): Transform {
  if (viewW <= 0 || viewH <= 0 || contentW <= 0 || contentH <= 0) return { x: 0, y: 0, k: 1 };
  const fitBoth = Math.min(viewW / contentW, viewH / contentH);
  // Prefer legible text over showing everything; never overflow horizontally
  // unless even that would be illegible. Overflow is reachable by panning.
  const k = Math.min(1, Math.max(fitBoth, Math.min(MIN_LEGIBLE_SCALE, viewW / contentW)));
  return {
    k,
    x: (viewW - contentW * k) / 2,
    // Centre when it fits; otherwise start at the top of the process.
    y: contentH * k <= viewH ? (viewH - contentH * k) / 2 : 0,
  };
}

export function usePanZoom(contentW: number, contentH: number, topInset = 0, bottomInset = 0) {
  const [element, setElement] = useState<SVGSVGElement | null>(null);
  const [transform, setTransform] = useState<Transform>({ x: 0, y: 0, k: 1 });
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ startX: number; startY: number; originX: number; originY: number; moved: boolean } | null>(null);

  const transformRef = useRef(transform);
  transformRef.current = transform;
  const lastGestureWasDrag = useRef(false);

  const fit = useCallback(() => {
    if (!element) return;
    const { width, height } = element.getBoundingClientRect();
    // Fit into the area left between overlaid controls, then shift below the top ones.
    const fitted = fitTransform(width, height - topInset - bottomInset, contentW, contentH);
    setTransform({ ...fitted, y: fitted.y + topInset });
  }, [element, contentW, contentH, topInset, bottomInset]);

  // Refit whenever the content or the viewport changes size.
  useEffect(() => {
    if (!element) return;
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(element);
    return () => observer.disconnect();
  }, [element, fit]);

  const zoomAt = useCallback((factor: number, cx: number, cy: number) => {
    setTransform((t) => {
      const k = Math.max(MIN_SCALE, Math.min(MAX_SCALE, t.k * factor));
      const ratio = k / t.k;
      return { k, x: cx - (cx - t.x) * ratio, y: cy - (cy - t.y) * ratio };
    });
  }, []);

  // React registers wheel listeners as passive, so preventDefault needs a native one.
  useEffect(() => {
    if (!element) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = element.getBoundingClientRect();
      zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX - rect.left, e.clientY - rect.top);
    };
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => element.removeEventListener('wheel', onWheel);
  }, [element, zoomAt]);

  const zoomBy = useCallback(
    (factor: number) => {
      if (!element) return;
      const { width, height } = element.getBoundingClientRect();
      zoomAt(factor, width / 2, height / 2);
    },
    [element, zoomAt],
  );

  const onPointerDown = useCallback((e: PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    const { x, y } = transformRef.current;
    drag.current = { startX: e.clientX, startY: e.clientY, originX: x, originY: y, moved: false };
  }, []);

  const onPointerMove = useCallback((e: PointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (!d.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
    if (!d.moved) {
      d.moved = true;
      setDragging(true);
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    setTransform((t) => ({ ...t, x: d.originX + dx, y: d.originY + dy }));
  }, []);

  const endDrag = useCallback(() => {
    // Keep `moved` readable for the click handler that fires right after pointerup.
    const moved = drag.current?.moved ?? false;
    drag.current = null;
    setDragging(false);
    lastGestureWasDrag.current = moved;
  }, []);
  /** True if the click that just fired ended a drag and should be ignored. */
  const wasDrag = useCallback(() => lastGestureWasDrag.current, []);

  return {
    ref: setElement,
    transform,
    dragging,
    fit,
    zoomBy,
    wasDrag,
    handlers: { onPointerDown, onPointerMove, onPointerUp: endDrag, onPointerCancel: endDrag },
  };
}
