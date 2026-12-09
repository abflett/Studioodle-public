export const appDatabaseName = 'studioodle-library-v9';
export function abortTransaction(tx: IDBTransaction) { try { tx.abort(); } catch { /* It may already be aborted/finished. */ } }

/** Shared schema; existing picture/document transactions remain atomic. */
export function createAppDatabase(name = appDatabaseName) {
  function transaction<T>(stores: string[], mode: IDBTransactionMode, operation: (tx: IDBTransaction) => () => T, signal?: AbortSignal): Promise<T> {
    return new Promise((resolve, reject) => {
      let db: IDBDatabase | undefined, tx: IDBTransaction | undefined, done = false;
      const finish = (error?: unknown, result?: T) => {
        signal?.removeEventListener('abort', abort); db?.close();
        if (done) return; done = true;
        if (error) reject(error); else resolve(result!);
      };
      const abort = () => { try { tx?.abort(); } catch { /* Already finished. */ } finish(signal?.reason ?? new DOMException('Storage request cancelled', 'AbortError')); };
      if (signal?.aborted) { abort(); return; }
      signal?.addEventListener('abort', abort, { once: true });
      const opening = indexedDB.open(name, 4);
      opening.onupgradeneeded = event => {
        const db = opening.result;
        if (!db.objectStoreNames.contains('pictures')) db.createObjectStore('pictures', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('summaries')) db.createObjectStore('summaries', { keyPath: 'id' }).createIndex('recent', ['updatedAt', 'id']);
        if (!db.objectStoreNames.contains('pages')) db.createObjectStore('pages', { keyPath: 'id' });
        // Previews are disposable; preserve every drawing/page while replacing
        // the old single-size cache with independently readable size variants.
        if (event.oldVersion < 3 && db.objectStoreNames.contains('thumbnails')) db.deleteObjectStore('thumbnails');
        if (!db.objectStoreNames.contains('thumbnails')) db.createObjectStore('thumbnails', { keyPath: ['id', 'tier'] });
        if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta');
        if (!db.objectStoreNames.contains('exports')) db.createObjectStore('exports', { keyPath: 'id' });
      };
      opening.onerror = () => finish(opening.error);
      opening.onblocked = () => finish(Error('Storage upgrade is blocked by another window. Close older Studioodle windows and retry.'));
      opening.onsuccess = () => {
        db = opening.result;
        if (done) { db.close(); return; }
        db.onversionchange = () => db?.close();
        try {
          tx = db.transaction(stores, mode);
          const result = operation(tx);
          tx.oncomplete = () => { try { finish(undefined, result()); } catch (error) { finish(error); } };
          tx.onabort = () => finish(tx?.error ?? Error('Storage transaction failed.'));
          tx.onerror = () => {};
        } catch (error) { try { tx?.abort(); } catch { /* Already finished. */ } finish(error); }
      };
    });
  }
  return { transaction, request<T>(stores: string[], mode: IDBTransactionMode, operation: (tx: IDBTransaction) => IDBRequest<T>, signal?: AbortSignal) {
    return transaction(stores, mode, tx => { const request = operation(tx); return () => request.result; }, signal);
  } };
}
