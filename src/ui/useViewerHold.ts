import { useEffect, useRef, useState } from 'react';
import type { MouseEvent, PointerEvent } from 'react';
import { useLatest } from './useLatest';

type Direction = 'previous' | 'next';

export function useViewerHold(onNavigate: (direction: Direction) => void, disabled: boolean) {
  const navigate = useLatest(onNavigate);
  const [repeating, setRepeating] = useState(false);
  const active = useRef<{ id: number; timer: ReturnType<typeof setTimeout> } | undefined>(undefined);
  const suppressClick = useRef(false);

  useEffect(() => {
    const cancel = () => {
      clearTimeout(active.current?.timer);
      active.current = undefined;
      setRepeating(false);
    };
    const cancellation = disabled ? setTimeout(cancel, 0) : undefined;
    window.addEventListener('blur', cancel);
    return () => { clearTimeout(cancellation); clearTimeout(active.current?.timer); active.current = undefined; window.removeEventListener('blur', cancel); };
  }, [disabled]);

  function stop(event: PointerEvent<HTMLButtonElement>) {
    if (active.current?.id !== event.pointerId) return;
    clearTimeout(active.current.timer);
    active.current = undefined;
    setRepeating(false);
  }

  function arrow(direction: Direction) {
    return {
      onPointerDown(event: PointerEvent<HTMLButtonElement>) {
        if (disabled || event.button !== 0 || !event.isPrimary || active.current) return;
        suppressClick.current = false;
        if (event.isTrusted) event.currentTarget.setPointerCapture(event.pointerId);
        let interval = 240;
        const repeat = () => {
          const hold = active.current;
          if (!hold) return;
          suppressClick.current = true;
          setRepeating(true);
          navigate.current(direction);
          hold.timer = setTimeout(repeat, interval);
          interval = Math.max(75, interval * .78);
        };
        active.current = { id: event.pointerId, timer: setTimeout(repeat, 350) };
      },
      onPointerUp: stop,
      onPointerCancel: stop,
      onLostPointerCapture: stop,
      onContextMenu: (event: MouseEvent<HTMLButtonElement>) => event.preventDefault(),
      onClick(event: MouseEvent<HTMLButtonElement>) {
        if (suppressClick.current && (event.detail > 0 || !event.isTrusted)) {
          suppressClick.current = false;
          return;
        }
        navigate.current(direction);
      },
    };
  }

  return { arrow, repeating: repeating && !disabled };
}
