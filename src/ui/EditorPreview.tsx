import { DialogHeader } from './DialogHeader';
import { useCameraRibbon } from './useCameraRibbon';
import { PrecisionFillFeedback } from './PrecisionFillFeedback';
import { useToolCursorStyle } from './toolCursors';
import { useLatest } from './useLatest';
import { useEditorSaving } from './useEditorSaving';
import { usePrecisionFill } from './usePrecisionFill';
import { useCanvasGestures } from './useCanvasGestures';
import { useEditorShortcuts } from './useEditorShortcuts';
import { analyticsEnabled, measure } from '../platform/webAnalytics';
import { useMouseShortcuts } from './useMouseShortcuts';
import type { AppSettings } from './settings';
import { StickerSelectionToolbar } from './StickerSelectionToolbar';
import { StickerBrowser, StickerFilters } from './StickerBrowser';
import type { StickerDetail } from './stickerCatalog';
import { StickerInkPicker } from './StickerInkPicker';
import { BrushPicker } from './BrushPicker';
import { defaultBrush } from '../editor/toolOptions';
import { PalettePicker } from './PalettePicker';
import { emptyCustomColors, resolveColor, slotColor, usablePaletteColor } from '../editor/colorPalettes';
import { stickerCategories } from './stickerCatalog';
import { closeOnBackdrop } from './dialog';
import { paperSize } from '../editor/document';
import { maximumPaperZoom, usePaperView } from './usePaperView';
import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { Undo2, House, Shapes, Palette, Brush, PaintBucket, X, Eraser, MousePointer2, Move, ZoomIn, ZoomOut, Maximize, Camera, Save } from 'lucide-react';
import { EditorLayerShadows } from './EditorLayerShadows';
import { EditorCanvas } from './EditorCanvas';
import { createEditorBridge } from '../editor/bridge';
import type { StickerKind } from '../editor/stickerKinds';
import type { EditorTool } from '../editor/bridge';
import type { EditorSetup } from '../editor/setup';
import { initialDrawingSettings } from '../editor/setup';
import { prepareStickers } from '../editor/vectorStickers';

type Picker = 'stickers' | 'colors' | 'brush';
const wideRibbonQuery = '(min-width: 560px)';
const zoomSteps = [1, 1.5, 2, 3, 4, 6, 8, maximumPaperZoom];

export default function EditorPreview({ setup, onBack, settings }: { setup: EditorSetup; onBack: () => void; settings: AppSettings }) {
  const studio = useRef<HTMLElement>(null);
  const mouseShortcuts = useMouseShortcuts();
  const tip = (label: string, shortcut: string) => mouseShortcuts ? `${label} (${shortcut})` : label;
  const keys = (shortcut: string) => mouseShortcuts ? shortcut : undefined;
  const [wideRibbon, setWideRibbon] = useState(() => matchMedia(wideRibbonQuery).matches);
  const [viewOpen, setViewOpen] = useState(false);
  const viewToggle = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const wide = matchMedia(wideRibbonQuery);
    const update = () => {
      setWideRibbon(wide.matches);
      if (wide.matches) setViewOpen(false);
    };
    update();
    wide.addEventListener('change', update);
    return () => wide.removeEventListener('change', update);
  }, []);
  useCameraRibbon(studio, settings.cameraAwareRibbon !== false, wideRibbon);
  const [bridge] = useState(createEditorBridge);
  const [inputError,setInputError]=useState<string>();
  useEffect(()=>bridge.onError(setInputError),[bridge]);
  const [color, setColor] = useState(() => initialDrawingSettings(setup).color);
  const [customColors, setCustomColors] = useState(() => setup.document?.customColors ?? emptyCustomColors());
  useEffect(() => bridge.onPalette((colors, active) => { setCustomColors([...colors]); setColor(active); }), [bridge]);
  const [tool, setTool] = useState<EditorTool>(() => initialDrawingSettings(setup).tool);
  const previousTool = useRef<EditorTool>('bucket');
  const [focused, setFocused] = useState<string>();
  useEffect(() => bridge.onFocus(setFocused), [bridge]);
  const [selected, setSelected] = useState<string>();
  const selectionDrawer = useRef<HTMLDivElement>(null);
  const [chosenOutline, setOutlineColor] = useState(slotColor(0));
  const outlineColor = usablePaletteColor(chosenOutline, customColors);
  const [inkPicker, setInkPicker] = useState(false);
  const inkButton = useRef<HTMLButtonElement>(null);
  const [stickerDetail, setStickerDetail] = useState<StickerDetail>();
  useEffect(() => bridge.onTool(setTool), [bridge]);
  const [selectionOrder, setSelectionOrder] = useState({ forward: false, backward: false });
  useEffect(() => bridge.onSelection((id, order) => {
    setSelected(id);
    setSelectionOrder(previous => previous.forward === order.forward && previous.backward === order.backward ? previous : order);
  }), [bridge]);
  const { saveStatus, dismissSaveStatus, save, goHome } = useEditorSaving(bridge, onBack);
  const [brushOptions, setBrushOptions] = useState(defaultBrush);
  const [picker, setPicker] = useState<Picker | null>(null);
  useEffect(() => {
    if (analyticsEnabled) measure(`view_${picker ?? 'editor'}`);
  }, [picker]);
  const [loadingSticker, setLoadingSticker] = useState(false);
  const [stickerError, setStickerError] = useState(false);
  const stickerRequest = useRef(0);
  const stickerPending = useRef(false);
  useEffect(() => () => { stickerRequest.current++; }, []);
  const closePicker = () => { stickerRequest.current++; stickerPending.current=false; setLoadingSticker(false); setPicker(null); };
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const category = stickerCategories.find((item) => item.id === categoryId);
  const pickerTitle = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (picker) pickerTitle.current?.focus({ preventScroll: true }); }, [picker, categoryId]);
  const [requestedZoom, setZoom] = useState<number | null>(null);
  const { viewport, position, focus, captureView, restoreView, pointAt, zoomAt, transformView, fitPage, zoom, temporaryPan, isPanning, handlers } = usePaperView(paperSize(setup.format, setup.size), requestedZoom, tool === 'pan', setZoom);
  const cursorStyle = useToolCursorStyle(temporaryPan ? 'pan' : tool, resolveColor(usablePaletteColor(color, customColors), customColors));
  const placementPoint = useLatest(() => {
    const box=viewport.current?.getBoundingClientRect();
    return box ? pointAt({x:box.left+box.width/2,y:box.top+box.height/2}) : undefined;
  });
  const addSticker = async (kind: StickerKind) => {
    if(stickerPending.current)return;
    const request=++stickerRequest.current;stickerPending.current=true;
    setLoadingSticker(true);setStickerError(false);
    try {
      await prepareStickers([kind]);
      if(request!==stickerRequest.current)return;
      const point=placementPoint.current();
      if (point) {
        bridge.send({type:'add-sticker',sticker:kind,outlineColor,point});
        if (analyticsEnabled) measure('sticker_add');
      }
      closePicker();
    } catch { if(request===stickerRequest.current)setStickerError(true); }
    finally { if(request===stickerRequest.current){stickerPending.current=false;setLoadingSticker(false);} }
  };
  const [focusZoom, setFocusZoom] = useState(1);
  const beforeFocus = useRef<{ zoom: number | null; view: ReturnType<typeof captureView> } | undefined>(undefined);
  const finishSelection = () => {
    setViewOpen(false);
    if (focused) {
      bridge.send({ type: 'exit-focus' });
      const previous = beforeFocus.current;
      if (previous) { restoreView(previous.view); setZoom(previous.zoom); }
      beforeFocus.current = undefined;
    } else chooseTool('bucket');
  };
  const chooseTool = (value: EditorTool) => {
    if (focused && value === 'select') return;
    if (value !== 'pan') setViewOpen(false);
    if (value === 'pan' && tool !== 'pan') previousTool.current = tool === 'select' ? 'bucket' : tool;
    setTool(value);
    bridge.send({ type: 'set-tool', tool: value });
  };
  const togglePan = () => chooseTool(tool === 'pan' ? previousTool.current : 'pan');
  const toggleSelect = () => {
    if (tool === 'select') chooseTool('bucket');
    else chooseTool('select');
  };
  const precisionFill = usePrecisionFill({
    enabled: tool === 'bucket',
    fill: client => { const point = pointAt(client); if (point) bridge.send({ type: 'fill-at', point }); },
    magnify: client => {
      const previous = { view: captureView(), zoom: requestedZoom };
      setZoom(zoomAt(client, (focused ? focusZoom : 1) * 8));
      return () => { restoreView(previous.view); setZoom(previous.zoom); };
    },
  });
  const baseline = focused ? focusZoom : 1;
  const level = (requestedZoom ?? baseline) / baseline;
  const closer = zoomSteps.find(step => step > level + .001);
  const farther = zoomSteps.filter(step => step < level - .001).at(-1);
  const ribbon = useRef<HTMLDivElement>(null);
  const canvasGestures = { viewport, ribbon, captureView, transformView, baseline, isPanning,
    setZoom: (value: number) => setZoom(value), cancelInput: () => bridge.send({ type: 'cancel-input' }) };
  useCanvasGestures(canvasGestures);
  const selectBrush = () => { chooseTool('brush'); if (settings.advancedPainting) setPicker('brush'); else { setBrushOptions(defaultBrush); bridge.send({ type: 'set-brush', options: defaultBrush }); } };
  const selectFill = () => chooseTool('bucket');
  const openStickers = () => { if (!focused) { setViewOpen(false); setCategoryId(null); setPicker('stickers'); } };
  const openColors = () => { setViewOpen(false); setPicker('colors'); };
  const focusSelection = () => {
    if (!selected) return;
    if (!focused) beforeFocus.current = { zoom: requestedZoom, view: captureView() };
    bridge.send({ type: 'focus-selection', onFocus: bounds => { const fitted = focus(bounds, 72); setFocusZoom(fitted); setZoom(fitted); } });
  };
  const leaveSelectionForView = () => { if (tool === 'select') chooseTool('bucket'); };
  const resetZoom = () => {
    leaveSelectionForView();
    if (focused) focusSelection(); else { fitPage(); setZoom(null); }
  };
  const zoomTo = (step: number | undefined) => {
    if (step === undefined) return;
    if (step === 1) { resetZoom(); return; }
    const view = captureView(), box = viewport.current?.getBoundingClientRect();
    if (!view || !box) return;
    leaveSelectionForView();
    const center = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    setZoom(transformView(view, center, center, step / level, baseline));
  };
  const closeView = () => {
    if (!viewOpen) return;
    setViewOpen(false);
    viewToggle.current?.focus();
  };
  const toggleView = () => {
    if (!viewOpen) leaveSelectionForView();
    setViewOpen(!viewOpen);
  };
  useEditorShortcuts({
    b: selectBrush, g: selectFill, e: () => chooseTool('erase'), v: () => chooseTool('select'), h: () => chooseTool('pan'),
    s: openStickers, c: openColors, z: () => zoomTo(closer ?? 1), '+': () => zoomTo(closer), '=': () => zoomTo(closer), '-': () => zoomTo(farther), '0': resetZoom,
    ...(viewOpen ? { escape: closeView } : {}),
    'mod+z': () => bridge.send({ type: 'undo' }), backspace: () => bridge.send({ type: 'undo' }), 'mod+s': save,
    'mod+d': () => {
      if (!selected || focused) return;
      bridge.send({ type: 'duplicate-selection' });
      if (analyticsEnabled) measure('duplicate_shortcut');
    },
    delete: () => {
      if (!selected || focused) return;
      bridge.send({ type: 'delete-selection' });
      if (analyticsEnabled) measure('delete_shortcut');
    },
    f: () => { if (focused) finishSelection(); else focusSelection(); }, enter: () => { if (focused || (selected && tool === 'select')) finishSelection(); },
  });
  // Trusted touch is owned by the native gesture adapter; its synthetic events
  // re-enter these same handlers so painting and long-press fill stay consistent.
  const routeGesture = (name: keyof typeof handlers) => (event: ReactPointerEvent<HTMLElement>) => {
    if (event.pointerType === 'touch' && event.nativeEvent.isTrusted) return;
    if (handlers[name](event)) return;
    if (name === 'onPointerDownCapture' && tool !== 'pan') setViewOpen(false);
    if (tool === 'bucket') precisionFill.handlers[name](event);
  };
  const gestureHandlers = {
    onPointerDownCapture: routeGesture('onPointerDownCapture'),
    onPointerMoveCapture: routeGesture('onPointerMoveCapture'),
    onPointerUpCapture: routeGesture('onPointerUpCapture'),
    onPointerCancel: routeGesture('onPointerCancel'),
    onLostPointerCapture: routeGesture('onLostPointerCapture'),
  };
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const modal = dialog.current;
    if (!modal) return;
    if (picker && !modal.open) modal.showModal();
    if (!picker && modal.open) modal.close();
    return () => { if (modal.open) modal.close(); };
  }, [picker]);
  const viewTools = <>
    <button title={tip('Move the page', 'H, middle drag, Space + drag, or wheel to pan')} aria-keyshortcuts={keys('H')} aria-label="Move the page" aria-pressed={tool === 'pan'} onClick={togglePan}><Move aria-hidden="true" /></button>
    <button title={tip('Zoom out', '− or Ctrl + wheel down')} aria-keyshortcuts={keys('-')} aria-label="Zoom out" disabled={farther === undefined} onClick={() => zoomTo(farther)}><ZoomOut aria-hidden="true" /></button>
    <button title={tip('Zoom in', '+ or Ctrl + wheel up')} aria-keyshortcuts={keys('+ =')} aria-label="Zoom in" disabled={closer === undefined} onClick={() => zoomTo(closer)}><ZoomIn aria-hidden="true" /></button>
    <button title={tip(focused ? 'Fit the sticker' : 'Fit the page', '0')} aria-keyshortcuts={keys('0')} aria-label={focused ? 'Fit the sticker' : 'Fit the page'} onClick={resetZoom}><Maximize aria-hidden="true" /></button>
  </>;
  const drawerOpen = !wideRibbon && viewOpen;
  const selectionToolsVisible = !!focused || (!drawerOpen && tool === 'select' && !!selected);
  return <main ref={studio} className="art-studio" aria-label={setup.title}>
    <div ref={ribbon} className="ribbon-shell" id="editor-ribbon" data-view-open={drawerOpen || undefined}>
    <header className="art-ribbon main-ribbon" aria-label="Art tools">
      <div className="ribbon-group" role="group" aria-label="Home">
        <button title="Home" aria-label="Go home" onClick={goHome}><House aria-hidden="true" /></button>
      </div>
      <div className="ribbon-group" role="group" aria-label="View and selection">
        {wideRibbon ? viewTools : <button ref={viewToggle} title="View controls" aria-label="View controls" aria-pressed={tool === 'pan' || drawerOpen} aria-expanded={drawerOpen} aria-controls={drawerOpen ? 'editor-view-tools' : undefined} onClick={toggleView}><Camera aria-hidden="true" /></button>}
        <button title={focused ? 'Exit focus to select stickers' : tip('Select and move stickers', 'V')} aria-keyshortcuts={keys('V')} aria-label="Select and move stickers" aria-pressed={tool === 'select'} disabled={!!focused} onClick={toggleSelect}><MousePointer2 aria-hidden="true" /></button>
      </div>
      <div className="ribbon-group" role="group" aria-label="Drawing tools">
        <button title={tip('Erase', 'E')} aria-keyshortcuts={keys('E')} aria-label="Erase" aria-pressed={tool === 'erase'} onClick={() => chooseTool('erase')}><Eraser aria-hidden="true" /></button>
        <button title={tip('Brush', 'B')} aria-keyshortcuts={keys('B')} aria-label="Brush" aria-pressed={tool === 'brush'} onClick={selectBrush} aria-haspopup={settings.advancedPainting ? 'dialog' : undefined}><Brush aria-hidden="true" /></button>
        <button title={tip('Fill', 'G')} aria-keyshortcuts={keys('G')} aria-label="Fill" aria-pressed={tool === 'bucket'} onClick={selectFill}><PaintBucket aria-hidden="true" /></button>
        <button title={focused ? 'Finish focus to add stickers' : tip('Stickers', 'S')} aria-label="Stickers" disabled={!!focused} onClick={openStickers} aria-haspopup="dialog"><Shapes aria-hidden="true" /></button>
        <button title={tip('Colors', 'C')} aria-keyshortcuts={keys('C')} aria-label="Colors" onClick={openColors} aria-haspopup="dialog"><Palette aria-hidden="true" /><span className="ribbon-color-dot" aria-hidden="true" style={{ background: `#${resolveColor(usablePaletteColor(color, customColors), customColors).toString(16).padStart(6, '0')}` }} /></button>
      </div>
      <div className="ribbon-group" role="group" aria-label="History">
        <button title={tip('Undo', 'Ctrl/Cmd+Z or Backspace')} aria-keyshortcuts={keys('Control+Z Meta+Z Backspace')} aria-label="Undo" onClick={() => bridge.send({ type: 'undo' })}><Undo2 aria-hidden="true" /></button>
      </div>
    </header>
      {drawerOpen && <div className="art-ribbon view-ribbon" id="editor-view-tools" role="group" aria-label="Page view">{viewTools}</div>}
      {selectionToolsVisible && <StickerSelectionToolbar bridge={bridge} focused={!!focused} order={selectionOrder} drawerRef={selectionDrawer} onFocus={focusSelection} onFinish={finishSelection} />}
    </div>
    <section className={`art-canvas ${tool === 'pan' || temporaryPan ? 'pan-mode' : ''} ${focused ? 'focus-mode' : ''}`} ref={viewport} style={cursorStyle} aria-label="Drawing canvas" tabIndex={0} onMouseDown={event => { if (event.button === 1) event.preventDefault(); }} onAuxClick={event => { if (event.button === 1) event.preventDefault(); }} {...gestureHandlers}>
      <PrecisionFillFeedback aim={precisionFill.aim} magnified={precisionFill.magnified} releasedAim={precisionFill.releasedAim} />
      <div className="canvas-envelope" style={{ transform: `translate(${position.x}px, ${position.y}px)` }}>
        <EditorCanvas focused={!!focused} bridge={bridge} setup={setup} zoom={zoom} offsetX={position.x} offsetY={position.y} />
      </div>
    </section>
    <EditorLayerShadows studio={studio} viewKey={`${position.x},${position.y},${zoom}`} drawerVisible={drawerOpen ? 'view' : selectionToolsVisible && 'selection'} focused={!!focused} />
    {inputError && <div className="save-notice" role="alert"><span>{inputError}</span><button className="icon-button" aria-label="Save picture after paint error" onClick={() => { setInputError(undefined); save(); }}><Save aria-hidden="true" /></button><button className="icon-button" aria-label="Dismiss paint error" onClick={()=>setInputError(undefined)}><X /></button></div>}
    {saveStatus !== 'idle' && <div className="save-notice" role="status"><span>{saveStatus === 'saved' ? 'Saved to Your pictures' : 'Could not save. Device storage may be full or unavailable.'}</span><button className="icon-button" aria-label="Dismiss save message" onClick={dismissSaveStatus}><X /></button></div>}
    <dialog className={`setup-dialog art-dialog ${picker === 'stickers' ? 'sticker-dialog' : ''} ${picker === 'brush' ? 'brush-dialog' : ''} ${picker === 'colors' ? 'palette-dialog' : ''}`} ref={dialog} onCancel={closePicker} onClick={(event) => closeOnBackdrop(event, closePicker)} onAuxClick={(event) => { if (event.button === 2) closeOnBackdrop(event, closePicker); }} aria-labelledby="art-picker-title">
      {picker === 'colors' ? <PalettePicker color={color} custom={customColors} onChoose={value => { setColor(value); bridge.send({ type: 'set-color', color: value }); closePicker(); }} onEdit={(index, value) => bridge.send({ type: 'set-custom-color', index, color: value })} onClose={closePicker} headingRef={pickerTitle} /> : picker === 'brush' ? <BrushPicker value={brushOptions} onChange={options => { setBrushOptions(options); bridge.send({ type: 'set-brush', options }); }} onClose={closePicker} headingRef={pickerTitle} /> : <div className="wizard" aria-busy={loadingSticker}>
        {loadingSticker && <progress aria-label="Loading sticker" />}
        {stickerError && <button onClick={() => setStickerError(false)}>Could not load sticker. Tap to dismiss.</button>}
        <DialogHeader id="art-picker-title" headingRef={pickerTitle} title={picker === 'stickers' ? category?.title ?? 'Stickers' : 'Pick a color'} onClose={closePicker} closeLabel="Close picker" back={picker === 'stickers' && category ? { label: 'Back to sticker categories', onClick: () => setCategoryId(null) } : undefined}>
          {picker === 'stickers' && <div className="sticker-header-controls"><button ref={inkButton} className="icon-button sticker-ink-button" aria-label="Choose sticker ink color" title="Sticker ink color" aria-haspopup="dialog" onClick={() => setInkPicker(true)}><Palette aria-hidden="true" /><span className="ribbon-color-dot" aria-hidden="true" style={{ background: `#${resolveColor(outlineColor, customColors).toString(16).padStart(6, '0')}` }} /></button><StickerFilters value={stickerDetail} onChange={setStickerDetail} /></div>}
        </DialogHeader>
        <div className="wizard-body">

          {picker === 'stickers' && <StickerBrowser key={`${categoryId ?? 'categories'}:${stickerDetail ?? 'all'}`} categoryId={categoryId} detail={stickerDetail} onCategory={setCategoryId} onAdd={kind => { void addSticker(kind); }} />}
        </div>

      </div>}
    </dialog>
    {inkPicker && <StickerInkPicker returnFocus={inkButton} color={outlineColor} custom={customColors} onEdit={(index, value) => bridge.send({ type: 'set-custom-color', index, color: value })} onChoose={value => { setOutlineColor(value); setInkPicker(false); }} onClose={() => setInkPicker(false)} />}
  </main>;
}
