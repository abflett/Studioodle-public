import { useLayoutEffect, useRef, useState } from 'react';
import type { MouseEventHandler, PointerEventHandler } from 'react';
import { useGallerySwipe } from './useGallerySwipe';

type Point = { x: number; y: number };
type View = Point & { scale: number };
const fitted: View = { x: 0, y: 0, scale: 1 };
const maxScale = 5;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const midpoint = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

export function usePictureView(key: string, width: number, height: number, onNavigate: (direction: 'next' | 'previous') => void, canNavigate: boolean, enabled: boolean) {
  const [camera, setCamera] = useState({ key, view: fitted, handSelected: false });
  if (camera.key !== key) setCamera({ key, view: fitted, handSelected: false });
  const { view, handSelected } = camera;
  const pointers = useRef(new Map<number, Point>());
  const drag = useRef<{ origin: Point; kind: 'swipe' | 'pan' | 'pinch'; moved: boolean } | undefined>(undefined);
  const skipClick = useRef(false);
  const zoomed = view.scale > 1;
  const panMode = zoomed && handSelected;
  const swipe = useGallerySwipe(onNavigate, canNavigate && !zoomed && !panMode);

  useLayoutEffect(() => {
    pointers.current.clear();
    drag.current = undefined;
  }, [key]);

  function constrain(next: View): View {
    const maxX = width * (next.scale - 1) / 2;
    const maxY = height * (next.scale - 1) / 2;
    return { scale: next.scale, x: clamp(next.x, -maxX, maxX), y: clamp(next.y, -maxY, maxY) };
  }

  function zoomBy(factor: number, from: Point = fitted, to: Point = from) {
    setCamera(previous => {
      const current = constrain(previous.view);
      const scale = clamp(current.scale * factor, 1, maxScale);
      const ratio = scale / current.scale;
      const view = constrain({ scale, x: to.x + (current.x - from.x) * ratio, y: to.y + (current.y - from.y) * ratio });
      return { ...previous, view, handSelected: scale > 1 && previous.handSelected };
    });
  }

  function panBy(x: number, y: number) {
    setCamera(previous => {
      const current = constrain(previous.view);
      return { ...previous, view: constrain({ ...current, x: current.x + x, y: current.y + y }) };
    });
  }

  const onPointerDown: PointerEventHandler<HTMLDivElement> = event => {
    if (!enabled || event.button !== 0 || (!event.isPrimary && event.pointerType !== 'touch')) return;
    if (event.target instanceof Element && event.target.closest('[data-no-gallery-swipe]')) {
      skipClick.current = false;
      swipe.onPointerDown(event);
      return;
    }
    const point = { x: event.clientX, y: event.clientY };
    if (pointers.current.size === 0) {
      skipClick.current = false;
      drag.current = { origin: point, kind: zoomed || panMode ? 'pan' : 'swipe', moved: false };
      swipe.onPointerDown(event);
    } else if (event.pointerType === 'touch' && pointers.current.size === 1 && drag.current) {
      drag.current.kind = 'pinch';
      skipClick.current = true;
    } else {
      return;
    }
    pointers.current.set(event.pointerId, point);
  };

  const onPointerMove: PointerEventHandler<HTMLDivElement> = event => {
    const previous = pointers.current.get(event.pointerId);
    const gesture = drag.current;
    if (!previous || !gesture || !enabled) return;
    const point = { x: event.clientX, y: event.clientY };
    pointers.current.set(event.pointerId, point);
    if (gesture.kind === 'swipe') {
      swipe.onPointerMove(event);
      return;
    }
    const other = [...pointers.current].find(([id]) => id !== event.pointerId)?.[1];
    if (other) {
      const previousDistance = distance(previous, other);
      if (previousDistance < 1) return;
      const bounds = event.currentTarget.getBoundingClientRect();
      const center = (a: Point) => {
        const middle = midpoint(a, other);
        return { x: middle.x - bounds.left - bounds.width / 2, y: middle.y - bounds.top - bounds.height / 2 };
      };
      zoomBy(distance(point, other) / previousDistance, center(previous), center(point));
      return;
    }
    if (gesture.kind === 'pan' && !gesture.moved) {
      if (distance(point, gesture.origin) < 5) return;
      gesture.moved = true;
      skipClick.current = true;
      if (event.isTrusted && event.pointerType === 'mouse') event.currentTarget.setPointerCapture(event.pointerId);
    }
    panBy(point.x - previous.x, point.y - previous.y);
  };

  const endPointer: PointerEventHandler<HTMLDivElement> = event => {
    if (!pointers.current.delete(event.pointerId)) return;
    if (pointers.current.size === 0) drag.current = undefined;
  };
  const onPointerUp: PointerEventHandler<HTMLDivElement> = event => {
    if (enabled && drag.current?.kind === 'swipe') swipe.onPointerUp(event);
    endPointer(event);
  };
  const cancel: PointerEventHandler<HTMLDivElement> = event => {
    swipe.onPointerCancel(event);
    endPointer(event);
  };
  const onClickCapture: MouseEventHandler<HTMLDivElement> = event => {
    if (skipClick.current || (panMode && event.detail > 0 && !(event.target instanceof Element && event.target.closest('[data-no-gallery-swipe]')))) {
      skipClick.current = false;
      if (!event.isTrusted || event.detail > 0) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
    }
    swipe.onClickCapture(event);
  };

  return {
    view: constrain(view), zoomed, canZoomIn: view.scale < maxScale, panMode, panBy, zoomBy,
    setPanMode: (handSelected: boolean) => setCamera(previous => ({ ...previous, handSelected })),
    reset: () => setCamera({ key, view: fitted, handSelected: false }),
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: cancel, onLostPointerCapture: cancel, onClickCapture },
  };
}
