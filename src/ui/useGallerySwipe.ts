import { useRef } from 'react';
import type { MouseEventHandler, PointerEventHandler } from 'react';

export function useGallerySwipe(onNavigate: (direction: 'next' | 'previous') => void, canNavigate: boolean) {
  const start = useRef<{ id: number; x: number; y: number } | undefined>(undefined);
  const skipClick = useRef(false);

  const onPointerDown: PointerEventHandler<HTMLElement> = event => {
    if (!event.isPrimary || event.button !== 0) return;
    skipClick.current = false;
    if (event.target instanceof Element && event.target.closest('[data-no-gallery-swipe]')) return;
    start.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
  };

  const onPointerMove: PointerEventHandler<HTMLElement> = event => {
    const origin = start.current;
    if (!origin || event.pointerId !== origin.id || event.pointerType !== 'mouse' || !event.isTrusted) return;
    // Touch already captures implicitly. Capture a mouse drag only after it moves.
    if (Math.abs(event.clientX - origin.x) >= 12 && !event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.setPointerCapture(event.pointerId);
    }
  };

  const onPointerUp: PointerEventHandler<HTMLElement> = event => {
    const origin = start.current;
    if (!origin || origin.id !== event.pointerId) return;
    start.current = undefined;
    const dx = event.clientX - origin.x;
    const dy = event.clientY - origin.y;
    skipClick.current = Math.max(Math.abs(dx), Math.abs(dy)) >= 45;
    if (canNavigate && Math.abs(dx) >= 45 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      onNavigate(dx < 0 ? 'next' : 'previous');
    }
  };

  const cancel: PointerEventHandler<HTMLElement> = event => {
    if (event.pointerId === start.current?.id) start.current = undefined;
  };

  const onClickCapture: MouseEventHandler<HTMLElement> = event => {
    if (!skipClick.current) return;
    skipClick.current = false;
    // Keyboard activation has no preceding pointer event.
    if (event.isTrusted && event.detail === 0) return;
    event.preventDefault();
    event.stopPropagation();
  };

  return { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: cancel, onLostPointerCapture: cancel, onClickCapture };
}
