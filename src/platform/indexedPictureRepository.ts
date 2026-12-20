import { abortTransaction, createAppDatabase } from './appDatabase';
import type { SavedPicture } from '../editor/savedPicture';
import { isSavedPicture, isPictureSummary } from '../editor/pictureValidation';
import { formatPictureTitle } from '../editor/pictureTitles';
import { pictureRevision, pictureSummary } from '../editor/pictureSummary';
import type { PictureSummary } from '../editor/pictureSummary';
import { thumbnailKeys } from './pictureThumbnails';

export type ExportedRevision = { id: string; revision: string };

/** Fresh region-library revision; metadata and artwork commit in one transaction. */
export function createIndexedPictureRepository(name = 'studioodle-library-v9') {
  const database = createAppDatabase(name);
  const transact = <T>(stores: string[], mode: IDBTransactionMode, operation: (tx: IDBTransaction) => IDBRequest<T>, signal?: AbortSignal) => database.request(stores, mode, operation, signal);
  return {
    async save(picture: SavedPicture) {
      if (!isSavedPicture(picture)) throw new Error('Invalid drawing; it was not saved.');
      await transact(['pictures', 'summaries', 'thumbnails'], 'readwrite', tx => {
        const previous = tx.objectStore('summaries').get(picture.id);
        previous.onsuccess = () => {
          try {
            const record = { ...picture, createdAt: previous.result?.createdAt ?? previous.result?.updatedAt ?? picture.createdAt ?? picture.updatedAt };
            if (previous.result?.updatedAt !== picture.updatedAt) tx.objectStore('thumbnails').delete(thumbnailKeys(picture.id));
            tx.objectStore('summaries').put(pictureSummary(record));
            tx.objectStore('pictures').put(record);
          } catch {
            // Synchronous write errors here occur after transaction setup.
            abortTransaction(tx);
          }
        };
        return previous;
      });
    },
    async delete(id: string) {
      await transact(['pictures', 'summaries', 'thumbnails', 'exports'], 'readwrite', tx => {
        tx.objectStore('summaries').delete(id);
        tx.objectStore('thumbnails').delete(thumbnailKeys(id));
        tx.objectStore('exports').delete(id);
        return tx.objectStore('pictures').delete(id);
      });
    },
    async exported(): Promise<ExportedRevision[]> {
      return transact(['exports'], 'readonly', tx => tx.objectStore('exports').getAll());
    },
    async markExported(records: ExportedRevision[]) {
      await database.transaction(['summaries', 'exports'], 'readwrite', tx => {
        for (const record of records) {
          const current = tx.objectStore('summaries').get(record.id);
          current.onsuccess = () => {
            if (current.result && pictureRevision(current.result) === record.revision) tx.objectStore('exports').put(record);
          };
        }
        return () => undefined;
      });
    },
    async removeExported(records: ExportedRevision[], hasPending: (id: string) => boolean) {
      return database.transaction(['pictures', 'summaries', 'thumbnails', 'exports'], 'readwrite', tx => {
        const removed: string[] = [];
        for (const record of records) {
          const exported = tx.objectStore('exports').get(record.id);
          const current = tx.objectStore('summaries').get(record.id);
          current.onsuccess = () => {
            if (!current.result || pictureRevision(current.result) !== record.revision || exported.result?.revision !== record.revision || hasPending(record.id)) return;
            tx.objectStore('pictures').delete(record.id);
            tx.objectStore('summaries').delete(record.id);
            tx.objectStore('thumbnails').delete(thumbnailKeys(record.id));
            tx.objectStore('exports').delete(record.id);
            removed.push(record.id);
          };
        }
        return () => removed;
      });
    },
    async list(): Promise<PictureSummary[]> {
      const records = await transact(['summaries'], 'readonly', tx => tx.objectStore('summaries').index('recent').getAll());
      return records.filter(isPictureSummary).map(pictureSummary).reverse();
    },
    async getSummary(id: string, signal?: AbortSignal): Promise<PictureSummary | undefined> {
      const record = await transact(['summaries'], 'readonly', tx => tx.objectStore('summaries').get(id), signal);
      return isPictureSummary(record) ? pictureSummary(record) : undefined;
    },
    async get(id: string, signal?: AbortSignal): Promise<SavedPicture | undefined> {
      const record: unknown = await transact(['pictures'], 'readonly', tx => tx.objectStore('pictures').get(id), signal);
      if (record === undefined) return;
      if (!isSavedPicture(record)) throw new Error('This drawing is invalid or unavailable.');
      return { ...record, title: formatPictureTitle(record.title) };
    },
  };
}
