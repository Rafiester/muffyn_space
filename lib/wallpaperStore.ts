// Local-only, immutable keys. Wait for transaction completion before publishing a key.
export async function wallpaperStore(key: string, action: 'read' | 'delete' | Blob): Promise<Blob | undefined> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('muffyn-media', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('wallpapers');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
  try {
    return await new Promise<Blob | undefined>((resolve, reject) => {
      const tx = db.transaction('wallpapers', action === 'read' ? 'readonly' : 'readwrite');
      const store = tx.objectStore('wallpapers');
      const result = action === 'read' ? store.get(key) : action === 'delete' ? store.delete(key) : store.put(action, key);
      tx.oncomplete = () => resolve(result.result instanceof Blob ? result.result : undefined);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
