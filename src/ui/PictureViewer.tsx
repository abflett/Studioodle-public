import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Download, Hand, LoaderCircle, Maximize, Printer, RotateCw, Trash2, ZoomIn, ZoomOut } from 'lucide-react';
import { pictureSummary } from '../editor/pictureSummary';
import type { PictureSummary } from '../editor/pictureSummary';
import type { SavedPicture } from '../editor/savedPicture';
import { paperSize } from '../editor/document';
import { pictureSvg } from '../editor/pictureSvg';
import { pictureThumbnails } from '../app/pictureThumbnails';
import { galleryThumbnailTier } from '../app/thumbnailSize';
import { ColoringPageActionIcon } from './ColoringPageActionIcon';
import { useLatest } from './useLatest';
import { usePictureView } from './usePictureView';
import { useViewerHold } from './useViewerHold';
import { DialogHeader } from './DialogHeader';
import drawingAction from '@studioodle-assets/interface/start-coloring.png';

type Props = {
  summary: PictureSummary;
  onMetadata: (summary: PictureSummary) => void;
  loadPicture: (signal?: AbortSignal) => Promise<SavedPicture | undefined>;
  opening: boolean; pageAdded: boolean; pagesLoading: boolean; actionBusy: boolean;
  message?: string; index: number; count: number;
  onNavigate: (direction: 'previous' | 'next') => void;
  onJump: (index: number) => void;
  onClose: () => void; onEdit: (picture: SavedPicture) => void;
  onDelete: (picture: SavedPicture) => void; onExport: (picture: SavedPicture) => void;
  onPrint: (picture: SavedPicture) => void; onAddPage: (picture: SavedPicture) => void;
};
/** Only the selected picture owns source loading and preview resources. */
function ViewerImage({ summary, transform, loadPicture, onLoaded, disabled, browsing, onEdit }: {
  summary: PictureSummary; transform: string;
  loadPicture: Props['loadPicture']; onLoaded: (picture: SavedPicture) => void;
  disabled: boolean; browsing: boolean; onEdit: () => void;
}) {
  const latest = useLatest({ loadPicture, onLoaded });
  const [cached] = useState(() => {
    const size = paperSize(summary.format, summary.size);
    return pictureThumbnails.peek(summary, galleryThumbnailTier(undefined, undefined, undefined, size.width / size.height));
  });
  const preview = useRef<HTMLImageElement>(null);
  const [sharp, setSharp] = useState<string>();
  const [error, setError] = useState(false), [attempt, setAttempt] = useState(0);
  useLayoutEffect(() => {
    const url = cached && URL.createObjectURL(cached.thumbnail.blob);
    if (url && preview.current) preview.current.src = url;
    return () => { if (url) URL.revokeObjectURL(url); };
  }, [cached]);
  useEffect(() => {
    if (browsing) return;
    const controller = new AbortController(); let url: string | undefined;
    void (async () => {
      const picture = await latest.current.loadPicture(controller.signal);
      if (controller.signal.aborted) return;
      if (!picture || picture.id !== summary.id || picture.updatedAt !== summary.updatedAt) throw Error('Drawing changed');
      latest.current.onLoaded(picture);
      const svg = await pictureSvg(picture);
      if (controller.signal.aborted) return;
      url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' }));
      const image = new Image(); image.src = url; await image.decode();
      if (!controller.signal.aborted) setSharp(url);
    })().catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => { controller.abort(); if (url) URL.revokeObjectURL(url); };
  }, [latest, summary.id, summary.updatedAt, attempt, browsing]);
  return <>
    <div className="picture-viewer-viewport">
      <button type="button" className="picture-viewer-paper" style={{ transform, background: summary.background }} disabled={disabled} aria-label={`Edit picture: ${summary.title}`} title="Edit this picture" onClick={onEdit}>
        {(sharp || cached) && <img ref={preview} className="picture-viewer-image" src={sharp ?? cached?.url} data-picture-id={summary.id} data-quality={sharp ? 'sharp' : 'thumbnail'} alt={summary.title} draggable={false} onError={() => setError(true)} />}
      </button>
    </div>
    {!browsing && !sharp && !error && <span className="viewer-loading" role="status"><LoaderCircle className="preview-spinner" aria-hidden="true" />Preparing preview</span>}
    {error && <div className="viewer-loading" role="status"><span>Could not load the full preview.</span><button className="icon-button" data-no-gallery-swipe aria-label="Retry picture preview" onClick={() => { setError(false); setSharp(undefined); setAttempt(value => value + 1); }}><RotateCw aria-hidden="true" /></button></div>}
  </>;
}
/** Persistent modal/navigation; only its image changes while browsing. */
export function PictureViewer(props: Props) {
  const { summary, opening, pageAdded, pagesLoading, actionBusy, message, onClose, count, index, onNavigate } = props;
  const dialog = useRef<HTMLDialogElement>(null), browser = useRef<HTMLDivElement>(null);
  const key = `${summary.id}:${summary.updatedAt}`;
  const [loaded, setLoaded] = useState<{ key: string; picture: SavedPicture }>();
  const picture = loaded?.key === key ? loaded.picture : undefined;
  const [bounds, setBounds] = useState({ width: 1, height: 1 });
  const [jump, setJump] = useState<string>();
  const [jumpError, setJumpError] = useState(false);
  const jumpToggle = useRef<HTMLButtonElement>(null);
  const jumpInput = useRef<HTMLInputElement>(null);
  const jumpForm = useRef<HTMLFormElement>(null);
  const jumpOpen = jump !== undefined;
  useLayoutEffect(() => {
    if (!jumpOpen) return;
    const form = jumpForm.current!, toggle = jumpToggle.current!;
    const viewport = window.visualViewport;
    const position = () => {
      const anchor = toggle.getBoundingClientRect();
      const visibleTop = viewport?.offsetTop ?? 0;
      const visibleBottom = visibleTop + (viewport?.height ?? innerHeight);
      const height = form.getBoundingClientRect().height;
      form.style.left = `${anchor.left + anchor.width / 2}px`;
      form.style.top = `${Math.max(visibleTop + 8, Math.min(anchor.top - height - 6, visibleBottom - height - 8))}px`;
    };
    position();
    const observer = new ResizeObserver(position);
    observer.observe(form);
    observer.observe(toggle);
    viewport?.addEventListener('resize', position);
    viewport?.addEventListener('scroll', position);
    window.addEventListener('resize', position);
    jumpInput.current?.focus({ preventScroll: true });
    jumpInput.current?.select();
    return () => {
      observer.disconnect();
      viewport?.removeEventListener('resize', position);
      viewport?.removeEventListener('scroll', position);
      window.removeEventListener('resize', position);
    };
  }, [jumpOpen]);
  useLayoutEffect(() => {
    const modal = dialog.current!; modal.showModal();
    const element = browser.current!;
    const measure = () => {
      const portrait = matchMedia('(max-aspect-ratio: 1/1)').matches;
      setBounds({ width: Math.max(1, element.clientWidth - (portrait ? 0 : 128)), height: Math.max(1, element.clientHeight - 60) });
    };
    measure(); const observer = new ResizeObserver(measure); observer.observe(element); window.addEventListener('resize', measure);
    return () => { observer.disconnect(); window.removeEventListener('resize', measure); modal.close(); };
  }, []);
  const size = paperSize(summary.format, summary.size), ratio = size.width / size.height;
  const width = Math.min(bounds.width, bounds.height * ratio), height = width / ratio;
  const navigationDisabled = count < 2 || opening || actionBusy;
  const hold = useViewerHold(onNavigate, navigationDisabled);
  const disabled = !picture || opening || actionBusy || hold.repeating;
  const cameraDisabled = opening || actionBusy;
  const camera = usePictureView(key, width, height, onNavigate, !navigationDisabled, !cameraDisabled);
  const { x, y, scale } = camera.view;
  const transform = `translate(${x}px, ${y}px) scale(${scale})`;
  const close = () => { if (!opening) onClose(); };
  const closeJump = () => { setJump(undefined); setJumpError(false); jumpToggle.current?.focus({ preventScroll: true }); };
  return <dialog ref={dialog} className="setup-dialog picture-viewer" aria-labelledby="picture-viewer-title" onCancel={event => { event.preventDefault(); close(); }} onKeyDown={event => {
    if (jumpOpen && event.key === 'Escape') { event.preventDefault(); closeJump(); return; }
    if (event.target instanceof Element && event.target.closest('input,textarea,select')) return;
    if (!cameraDisabled && camera.panMode && camera.zoomed && event.key.startsWith('Arrow')) {
      event.preventDefault();
      const step = 32;
      camera.panBy(event.key === 'ArrowLeft' ? step : event.key === 'ArrowRight' ? -step : 0,
        event.key === 'ArrowUp' ? step : event.key === 'ArrowDown' ? -step : 0);
      return;
    }
    if (!navigationDisabled && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) { event.preventDefault(); onNavigate(event.key === 'ArrowLeft' ? 'previous' : 'next'); }
  }}>
    <div className="picture-viewer-layout" aria-busy={opening}>
      <div className="picture-viewer-header"><DialogHeader id="picture-viewer-title" title={<span className="sr-only">View picture: {summary.title}</span>} onClose={close} closeLabel="Close picture viewer" closeDisabled={opening}>
        <div className="viewer-camera" role="group" aria-label="Picture view controls">
          <button type="button" className="icon-button" aria-label="Pan picture" title="Pan with the arrow keys" aria-pressed={camera.panMode && camera.zoomed} disabled={cameraDisabled || !camera.zoomed} onClick={() => camera.setPanMode(!camera.panMode)}><Hand aria-hidden="true" /></button>
          <button type="button" className="icon-button" aria-label="Zoom out" title="Zoom out" disabled={cameraDisabled || !camera.zoomed} onClick={() => scale <= 1.25 ? camera.reset() : camera.zoomBy(1 / 1.25)}><ZoomOut aria-hidden="true" /></button>
          <button type="button" className="icon-button" aria-label="Zoom in" title="Zoom in" disabled={cameraDisabled || !camera.canZoomIn} onClick={() => camera.zoomBy(1.25)}><ZoomIn aria-hidden="true" /></button>
          <button type="button" className="icon-button" aria-label="Fit picture" title="Fit picture" disabled={cameraDisabled || !camera.zoomed} onClick={camera.reset}><Maximize aria-hidden="true" /></button>
        </div>
      </DialogHeader></div>
      <div ref={browser} className="viewer-browser">
        <button className="icon-button viewer-previous" disabled={navigationDisabled} aria-label="Previous picture in viewer" title="Previous picture · hold to browse" {...hold.arrow('previous')}><ArrowLeft aria-hidden="true" /></button>
        <div className="picture-viewer-stage" style={{ width, height }} data-zoomed={camera.zoomed || undefined} {...camera.handlers}>
          <ViewerImage key={key} summary={summary} transform={transform} disabled={disabled} browsing={hold.repeating} onEdit={() => picture && props.onEdit(picture)} loadPicture={props.loadPicture} onLoaded={picture => { setLoaded({ key, picture }); props.onMetadata(pictureSummary(picture)); }} />
        </div>
        <button className="icon-button viewer-next" disabled={navigationDisabled} aria-label="Next picture in viewer" title="Next picture · hold to browse" {...hold.arrow('next')}><ArrowRight aria-hidden="true" /></button>
        <div className="viewer-pagination">
          <button type="button" ref={jumpToggle} className="viewer-position" disabled={navigationDisabled} aria-label={`Go to picture. Picture ${index + 1} of ${count}`} aria-expanded={jumpOpen} onClick={() => jumpOpen ? closeJump() : setJump(String(index + 1))}>
            {(index + 1).toLocaleString()} / {count.toLocaleString()}
          </button>
          {jumpOpen && <form ref={jumpForm} className="viewer-jump" onSubmit={event => {
            event.preventDefault();
            const page = Number(jump);
            if (!navigationDisabled && /^\d+$/.test(jump) && page >= 1 && page <= count) {
              props.onJump(page - 1);
              closeJump();
            } else setJumpError(true);
          }}>
            <label htmlFor="viewer-jump-page">Go to picture</label>
            <input id="viewer-jump-page" ref={jumpInput} type="text" inputMode="numeric" aria-invalid={jumpError || undefined} value={jump} onChange={event => { setJump(event.target.value); setJumpError(false); }} />
            <button type="submit" disabled={navigationDisabled}>Go</button>
            {jumpError && <p role="alert">Enter a number from 1 to {count.toLocaleString()}.</p>}
          </form>}
        </div>
        <span className="sr-only" role="status">{!hold.repeating && `Saved picture ${index + 1} of ${count}`}</span>
      </div>
      <footer className="picture-viewer-footer">
        <nav className="viewer-actions" aria-label="Selected saved picture actions">
          <button className="icon-button coloring-page-add" data-added={pageAdded || undefined} disabled={disabled || pagesLoading || (summary.stickerCount ?? 0) < 1 || pageAdded} aria-label={pageAdded ? 'Added to coloring pages' : 'Add selected picture to coloring pages'} title={pageAdded ? 'Added to coloring pages' : 'Save as coloring page'} onClick={() => picture && props.onAddPage(picture)}><ColoringPageActionIcon added={pageAdded} /></button>
          <button className="icon-button" disabled={disabled} aria-label="Print selected saved picture" title="Print" onClick={() => picture && props.onPrint(picture)}><Printer aria-hidden="true" /></button>
          <button className="icon-button" disabled={disabled} aria-label="Export selected saved picture" title="Export" onClick={() => picture && props.onExport(picture)}><Download aria-hidden="true" /></button>
          <button className="icon-button" disabled={disabled} aria-label="Delete selected saved picture" title="Delete" onClick={() => picture && props.onDelete(picture)}><Trash2 aria-hidden="true" /></button>
          <button className="page-draw-action viewer-edit" title="Edit this picture" disabled={disabled} aria-label="Edit this picture" onClick={() => picture && props.onEdit(picture)}><img src={drawingAction} alt="" aria-hidden="true" /></button>
        </nav>
        {opening && <div className="viewer-message" role="status"><LoaderCircle className="preview-spinner" width={18} height={18} aria-hidden="true" />Opening editor...</div>}
        {message && <div className="viewer-message" role="status">{message}</div>}
      </footer>
    </div>
  </dialog>;
}
