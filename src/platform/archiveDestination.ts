import { invoke } from '@tauri-apps/api/core';
import { isDesktop, isNative } from './desktop';

type ArchiveDestination = {
  write: (chunk: Uint8Array<ArrayBuffer>) => Promise<void>;
  finish: () => Promise<void>;
  abort: () => Promise<void>;
};

const browser = window as Window & {
  showSaveFilePicker?: (options: { suggestedName: string; types: { description: string; accept: Record<string, string[]> }[] }) => Promise<FileSystemFileHandle>;
};

const archiveChunkBytes = 256 * 1024;

async function openNativeArchive(name: string): Promise<ArchiveDestination | null> {
  const id = await invoke<number | null>('begin_archive', { name });
  if (id === null) return null;
  return {
    async write(chunk) {
      for (let start = 0; start < chunk.length; start += archiveChunkBytes) {
        await invoke('write_archive', { id, bytes: Array.from(chunk.subarray(start, start + archiveChunkBytes)) });
      }
    },
    finish: () => invoke('end_archive', { id, commit: true }),
    abort: () => invoke('end_archive', { id, commit: false }),
  };
}

// Undefined means use numbered downloads. Null means the user canceled.
export async function openArchiveDestination(name: string): Promise<ArchiveDestination | null | undefined> {
  if (isDesktop) return openNativeArchive(name);
  if (isNative || !browser.showSaveFilePicker) return;
  try {
    const file = await browser.showSaveFilePicker({ suggestedName: name, types: [{ description: 'ZIP archive', accept: { 'application/zip': ['.zip'] } }] });
    const stream = await file.createWritable();
    return { write: chunk => stream.write(chunk), finish: () => stream.close(), abort: () => stream.abort() };
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return null;
    if (error instanceof DOMException && (error.name === 'SecurityError' || error.name === 'NotSupportedError')) return;
    throw error;
  }
}

export async function saveNativeArchivePart(blob: Blob, name: string) {
  const destination = await openNativeArchive(name);
  if (!destination) return false;
  try {
    for (let offset = 0; offset < blob.size; offset += archiveChunkBytes) {
      await destination.write(new Uint8Array(await blob.slice(offset, offset + archiveChunkBytes).arrayBuffer()));
    }
    await destination.finish();
    return true;
  } catch (error) {
    await destination.abort().catch(() => {});
    throw error;
  }
}
