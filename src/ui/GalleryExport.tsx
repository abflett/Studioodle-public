import { useEffect, useRef, useState } from 'react';
import { Download, ListChecks } from 'lucide-react';
import { analyticsEnabled, measure } from '../platform/webAnalytics';
import { pictureRepository } from '../app/pictures';
import { pictureRevision } from '../editor/pictureSummary';
import type { PictureSummary } from '../editor/pictureSummary';
import { openArchiveDestination, saveNativeArchivePart } from '../platform/archiveDestination';
import { isNative } from '../platform/desktop';
import { downloadFile } from '../platform/downloadFile';
import type { ExportedRevision } from '../platform/indexedPictureRepository';

type Batch = { pictures: PictureSummary[]; dpi: number; offset: number; part: number; name: string };
type Part = { blob: Blob; records: ExportedRevision[] };
const preference = 'studioodle-gallery-export-dpi';
const resolutions = [150, 300, 600];

export function GalleryExport({ pictures, onBusy, onRemoved }: {
  pictures: PictureSummary[];
  onBusy: (busy: boolean) => void;
  onRemoved: (ids: string[]) => void;
}) {
  const [dpi, setDpi] = useState(() => {
    try { const value = Number(localStorage.getItem(preference)); if (resolutions.includes(value)) return value; } catch { /* Optional preference. */ }
    return 150;
  });
  const [scope, setScope] = useState('new');
  const [ledger, setLedger] = useState<Map<string, string>>();
  const [batch, setBatch] = useState<Batch>();
  const [part, setPart] = useState<Part>();
  const [downloaded, setDownloaded] = useState(false);
  const [confirmRemoval, setConfirmRemoval] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number }>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const multipart = !!batch && (batch.part > 1 || !!part && part.records.length < batch.pictures.length);
  const controller = useRef<AbortController>(undefined);
  const releaseDownload = useRef<(() => void)>(undefined);
  useEffect(() => {
    let active = true;
    void pictureRepository.exported().then(records => {
      if (active) setLedger(new Map(records.map(record => [record.id, record.revision])));
    }).catch(() => { if (active) setError('Could not load the gallery export history. Reopen Export to try again.'); });
    return () => { active = false; controller.current?.abort(); };
  }, []);

  const current = pictures.map(picture => ({ id: picture.id, revision: pictureRevision(picture) }));
  const exported = current.filter(record => ledger?.get(record.id) === record.revision);
  const selected = scope === 'all' ? pictures : pictures.filter(picture => ledger?.get(picture.id) !== pictureRevision(picture));
  const setWorking = (value: boolean) => { setBusy(value); onBusy(value); };
  const recordSaved = async (records: ExportedRevision[]) => {
    await pictureRepository.markExported(records);
    const verified = await pictureRepository.exported();
    setLedger(new Map(verified.map(record => [record.id, record.revision])));
  };
  const nextPart = async (job: Batch, signal: AbortSignal) => {
    const { writeGalleryArchive } = await import('../app/galleryExport');
    const result = await writeGalleryArchive(job.pictures, job.offset, job.dpi, undefined, signal,
      done => setProgress({ done, total: job.pictures.length }));
    setPart({ blob: result.blob!, records: result.records });
    setDownloaded(false);
  };
  useEffect(() => { if (analyticsEnabled) measure('view_bulk_export'); }, []);
  const generate = async () => {
    if (analyticsEnabled && !batch) measure('gallery_zip_start');
    const job = batch ?? { pictures: selected, dpi, offset: 0, part: 1, name: `Studioodle pictures ${new Date().toISOString().slice(0, 10)}` };
    const cancel = new AbortController();
    controller.current = cancel;
    setError(''); setMessage(''); setWorking(true);
    setProgress({ done: job.offset, total: job.pictures.length });
    let destination: Awaited<ReturnType<typeof openArchiveDestination>>;
    try {
      if (!batch) {
        destination = await openArchiveDestination(`${job.name}.zip`);
        if (destination === null) return;
      }
      cancel.signal.throwIfAborted();
      if (destination) {
        const { writeGalleryArchive } = await import('../app/galleryExport');
        const stream = new WritableStream({ write: destination.write });
        const result = await writeGalleryArchive(job.pictures, 0, job.dpi, stream, cancel.signal,
          done => setProgress({ done, total: job.pictures.length }));
        setProgress(undefined);
        await destination.finish();
        destination = undefined;
        setMessage(`Saved ${result.records.length} pictures.`);
        try { await recordSaved(result.records); }
        catch { setError('The ZIP was saved, but the gallery could not update its export history.'); }
      } else {
        await nextPart(job, cancel.signal);
        setBatch(job);
      }
    } catch (reason) {
      await destination?.abort().catch(() => {});
      if (cancel.signal.aborted) setMessage('Export canceled.');
      else setError(reason instanceof Error ? reason.message : 'Could not save the ZIP. Please try again.');
      setBatch(undefined);
    } finally { controller.current = undefined; setProgress(undefined); setWorking(false); }
  };
  const confirmPart = async () => {
    if (!part || !batch) return;
    setWorking(true); setError('');
    try {
      await recordSaved(part.records);
      const offset = batch.offset + part.records.length;
      releaseDownload.current?.(); releaseDownload.current = undefined;
      setPart(undefined); setDownloaded(false);
      setBatch(offset < batch.pictures.length ? { ...batch, offset, part: batch.part + 1 } : undefined);
      setMessage(`${offset} of ${batch.pictures.length} pictures saved.`);
    } catch { setError('Could not record this download. Try confirming again.'); }
    finally { setWorking(false); }
  };
  const download = async () => {
    if (!part || !batch) return;
    const name = `${batch.name}${multipart ? ` - part ${batch.part}` : ''}.zip`;
    setError('');
    try {
      if (isNative) {
        setWorking(true);
        if (await saveNativeArchivePart(part.blob, name)) await confirmPart();
      } else {
        releaseDownload.current?.();
        releaseDownload.current = downloadFile(part.blob, name);
        setDownloaded(true);
      }
    } catch { setError('Could not download this ZIP. Please try again.'); }
    finally { setWorking(false); }
  };
  const remove = async () => {
    setWorking(true); setError(''); setMessage('');
    try {
      const ids = await pictureRepository.removeExported(exported);
      onRemoved(ids);
      setMessage(`Cleared ${ids.length} ${ids.length === 1 ? 'picture' : 'pictures'} from the gallery.`);
      setConfirmRemoval(false);
    } catch { setError('Could not remove exported pictures. Please try again.'); }
    finally { setWorking(false); }
  };
  return <div className="gallery-export">
    {!batch && <div className="gallery-export-options">
      <label>Pictures<select value={scope} disabled={busy} onChange={event => setScope(event.target.value)}>
        <option value="new">New or changed</option><option value="all">All pictures</option>
      </select></label>
      <label>PNG resolution<select value={dpi} disabled={busy} onChange={event => {
        const value = Number(event.target.value);
        setDpi(value);
        try { localStorage.setItem(preference, String(value)); } catch { /* Optional preference. */ }
      }}>{resolutions.map(value => <option key={value} value={value}>{value} DPI</option>)}</select></label>
    </div>}
    {progress && <div role="status">Preparing {progress.done} of {progress.total} pictures <progress value={progress.done} max={progress.total} /></div>}
    {multipart && batch && part && <p role="status">Part {batch.part} ready. {batch.offset + part.records.length} of {batch.pictures.length} pictures prepared.</p>}
    {progress ? <button className="go-button gallery-secondary" onClick={() => controller.current?.abort()}>Cancel export</button> : part ? <div className="gallery-export-actions">
      <button className="go-button" disabled={busy} onClick={() => void download()}><Download aria-hidden="true" />{isNative ? 'Save ZIP' : 'Download ZIP'}{multipart && batch && ` part ${batch.part}`}</button>
      {downloaded && <button className="go-button gallery-secondary" disabled={busy} onClick={() => void confirmPart()}>I saved this ZIP</button>}
    </div> : <button className="go-button" disabled={busy || !ledger || (!batch && selected.length === 0)} onClick={() => void generate()}>
      <Download aria-hidden="true" />
      {batch ? `Prepare ZIP part ${batch.part}` : selected.length ? `Export ${selected.length} ${selected.length === 1 ? 'picture' : 'pictures'}` : 'No pictures to export'}
    </button>}
    {message && <p role="status">{message}</p>}
    {error && <p role="alert">{error}</p>}
    {!batch && !!exported.length && <div className="gallery-export-cleanup">
      {confirmRemoval ? <>
        <p>Clear {exported.length} exported {exported.length === 1 ? 'picture' : 'pictures'} from the gallery? This permanently removes the editable copies from Studioodle. Your exported files stay where you saved them.</p>
        <div className="gallery-export-actions"><button className="go-button gallery-secondary" disabled={busy} onClick={() => setConfirmRemoval(false)}>Keep pictures</button>
          <button className="go-button gallery-secondary" disabled={busy} onClick={() => void remove()}>Clear {exported.length} from gallery</button></div>
      </> : <button className="go-button gallery-secondary" disabled={busy} onClick={() => setConfirmRemoval(true)}><ListChecks aria-hidden="true" />Clean up exported pictures ({exported.length})</button>}
    </div>}
  </div>;
}
