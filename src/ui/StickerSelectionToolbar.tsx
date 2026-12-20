import { useEffect, type Ref } from 'react';
import { analyticsEnabled, measure } from '../platform/webAnalytics';
import { Eye, X, Maximize2, Minimize2, RotateCw, RotateCcw, FlipHorizontal2, FlipVertical2, Copy, Trash2 } from 'lucide-react';
import type { EditorBridge, SelectionOrder } from '../editor/bridge';
import { LayerOrderIcon } from './LayerOrderIcon';
import { useMouseShortcuts } from './useMouseShortcuts';

export function StickerSelectionToolbar({ bridge, focused, order, drawerRef, onFocus, onFinish }: {
  bridge: EditorBridge;
  focused: boolean;
  order: SelectionOrder;
  drawerRef: Ref<HTMLDivElement>;
  onFocus: () => void;
  onFinish: () => void;
}) {
  const mouseShortcuts = useMouseShortcuts();
  useEffect(() => {
    if (!analyticsEnabled || focused) return;
    const button = document.querySelector('#editor-ribbon .selection-desktop-action');
    if (!button) return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.intersectionRatio > 0)) {
        measure('duplicate_available');
        observer.disconnect();
      }
    });
    observer.observe(button);
    return () => observer.disconnect();
  }, [focused]);
  if (focused) return <div ref={drawerRef} className="art-ribbon sticker-ribbon is-focused" role="toolbar" aria-label="Focused sticker" onPointerDown={(event) => event.stopPropagation()}>
    <button title={mouseShortcuts ? 'Exit focus (F or Enter)' : 'Exit focus'} aria-label="Exit focus" aria-keyshortcuts={mouseShortcuts ? 'F Enter' : undefined} onClick={onFinish}><X aria-hidden="true" /></button>
  </div>;
  return <div ref={drawerRef} className="art-ribbon sticker-ribbon" role="toolbar" aria-label="Selected sticker" onPointerDown={(event) => event.stopPropagation()}>
    <div className="sticker-adjustment" role="group" aria-label="Sticker size"><div>
      <button title="Shrink sticker by 10 percentage points" aria-label="Shrink sticker by 10 percentage points" onClick={() => bridge.send({ type: 'transform-selection', scaleDelta: -.1, rotationDelta: 0 })}><Minimize2 aria-hidden="true" /></button>
      <button title="Grow sticker by 10 percentage points" aria-label="Grow sticker by 10 percentage points" onClick={() => bridge.send({ type: 'transform-selection', scaleDelta: .1, rotationDelta: 0 })}><Maximize2 aria-hidden="true" /></button>
    </div></div>
    <div className="sticker-adjustment" role="group" aria-label="Sticker rotation"><div>
      <button title="Rotate sticker left 15 degrees" aria-label="Rotate sticker left 15 degrees" onClick={() => bridge.send({ type: 'transform-selection', scaleDelta: 0, rotationDelta: -15 })}><RotateCcw aria-hidden="true" /></button>
      <button title="Rotate sticker right 15 degrees" aria-label="Rotate sticker right 15 degrees" onClick={() => bridge.send({ type: 'transform-selection', scaleDelta: 0, rotationDelta: 15 })}><RotateCw aria-hidden="true" /></button>
    </div></div>
    <div className="sticker-adjustment" role="group" aria-label="Flip sticker"><div>
      <button title="Flip horizontally" aria-label="Flip sticker horizontally" onClick={() => bridge.send({ type: 'flip-selection', axis: 'horizontal' })}><FlipVertical2 aria-hidden="true" /></button>
      <button title="Flip vertically" aria-label="Flip sticker vertically" onClick={() => bridge.send({ type: 'flip-selection', axis: 'vertical' })}><FlipHorizontal2 aria-hidden="true" /></button>
    </div></div>
    <div className="sticker-adjustment" role="group" aria-label="Sticker layer order"><div>
      <button title="Move behind the next overlapping sticker" disabled={!order.backward} aria-label="Move behind the next overlapping sticker" onClick={() => bridge.send({ type: 'order-selection', direction: 'backward' })}><LayerOrderIcon direction="backward" /></button>
      <button title="Move in front of the next overlapping sticker" disabled={!order.forward} aria-label="Move in front of the next overlapping sticker" onClick={() => bridge.send({ type: 'order-selection', direction: 'forward' })}><LayerOrderIcon direction="forward" /></button>
    </div></div>
    <button className="selection-desktop-action" title={mouseShortcuts ? 'Duplicate (Ctrl/Cmd+D)' : 'Duplicate'} aria-keyshortcuts={mouseShortcuts ? 'Control+D Meta+D' : undefined} aria-label="Duplicate" onClick={() => bridge.send({ type: 'duplicate-selection' })}><Copy aria-hidden="true" /></button>
    <button title={mouseShortcuts ? 'Focus on this sticker (F)' : 'Focus on this sticker'} aria-keyshortcuts={mouseShortcuts ? 'F' : undefined} aria-label="Focus on this sticker" onClick={onFocus}><Eye aria-hidden="true" /></button>
    <button title={mouseShortcuts ? 'Delete (Del)' : 'Delete'} aria-keyshortcuts={mouseShortcuts ? 'Delete' : undefined} aria-label="Delete" onClick={() => bridge.send({ type: 'delete-selection' })}><Trash2 aria-hidden="true" /></button>
  </div>;
}
