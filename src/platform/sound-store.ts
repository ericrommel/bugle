const DB_NAME = 'splittimer-sounds';
const STORE = 'sounds';

export async function saveCustomSound(id: string, bytes: ArrayBuffer): Promise<void> {
  const db = await openDb();
  try {
    await transactionDone(db, 'readwrite', (store) => store.put(bytes, id));
  } finally {
    db.close();
  }
}

export async function loadCustomSound(id: string): Promise<ArrayBuffer | null> {
  const db = await openDb();
  try {
    const result = await requestResult<ArrayBuffer | undefined>(db, (store) => store.get(id));
    return result ?? null;
  } finally {
    db.close();
  }
}

export async function deleteCustomSound(id: string): Promise<void> {
  const db = await openDb();
  try {
    await transactionDone(db, 'readwrite', (store) => store.delete(id));
  } finally {
    db.close();
  }
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Could not open the sound library.'));
  });
}

function transactionDone(
  db: IDBDatabase,
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    run(tx.objectStore(STORE));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Could not update the sound library.'));
  });
}

function requestResult<T>(
  db: IDBDatabase,
  run: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const request = run(tx.objectStore(STORE));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Could not read the sound library.'));
  });
}
