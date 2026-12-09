import { BlobReader, BlobWriter, ZipWriter } from '@zip.js/zip.js';
import { pictureRepository } from './pictures';
import { pictureFile } from './pictureOutput';
import { pictureRevision } from '../editor/pictureSummary';
import type { PictureSummary } from '../editor/pictureSummary';
import { exportDimensions } from '../editor/exportResolution';
import type { ExportedRevision } from '../platform/indexedPictureRepository';

const partLimit = 256 * 1024 * 1024;
const partEntries = 250;

export async function writeGalleryArchive(
  pictures: PictureSummary[], start: number, dpi: number, stream: WritableStream<Uint8Array<ArrayBuffer>> | undefined,
  signal: AbortSignal, onProgress: (number: number) => void,
): Promise<{ blob?: Blob; records: ExportedRevision[] }> {
  const blobWriter = stream ? undefined : new BlobWriter('application/zip');
  const writer = new ZipWriter(stream ?? blobWriter!, { level: 0, zip64: !!stream, useWebWorkers: false });
  const records: ExportedRevision[] = [];
  let bytes = 0;
  try {
    for (let index = start; index < pictures.length; index++) {
      signal.throwIfAborted();
      if (!stream && records.length >= partEntries) break;
      const summary = pictures[index]!;
      const picture = await pictureRepository.get(summary.id, signal);
      if (!picture || pictureRevision(picture) !== pictureRevision(summary)) throw Error('The gallery changed. Close export and try again.');
      if (!exportDimensions(picture, dpi).fits) throw Error(`“${picture.title}” is too large at ${dpi} DPI. Choose a lower resolution.`);
      const png = await pictureFile(picture, 'png', dpi);
      signal.throwIfAborted();
      if (!stream && bytes + png.size > partLimit) {
        if (records.length) break;
        throw Error(`“${picture.title}” is too large for this download. Choose a lower resolution.`);
      }
      const title = (picture.title ?? '').replace(/[^a-z0-9 _-]/gi, '').trim().slice(0, 80) || 'Picture';
      await writer.add(`${String(index + 1).padStart(String(pictures.length).length, '0')} - ${title}.png`, new BlobReader(png), { signal });
      bytes += png.size;
      records.push({ id: picture.id, revision: pictureRevision(picture) });
      onProgress(index + 1);
    }
    await writer.close();
    signal.throwIfAborted();
    return { blob: await blobWriter?.getData(), records };
  } catch (error) {
    await writer.close().catch(() => {});
    throw error;
  }
}
