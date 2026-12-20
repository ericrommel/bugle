const DB_NAME = 'bugle-sounds';
/** Database used before the project was called Bugle. Copied into DB_NAME once, then deleted. */
const LEGACY_DB_NAME = 'splittimer-sounds';
const STORE = 'sounds';

let migration: Promise<void> | null = null;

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

async function openDb(): Promise<IDBDatabase> {
  await (migration ??= migrateLegacyDb());
  return openNamed(DB_NAME);
}

/** Copies custom sounds saved under the old name. Existing entries in the new library win. */
async function migrateLegacyDb(): Promise<void> {
  try {
    const known = await indexedDB.databases();
    if (!known.some((item) => item.name === LEGACY_DB_NAME)) return;
    const legacy = await openNamed(LEGACY_DB_NAME);
    let entries: Array<[IDBValidKey, unknown]> = [];
    try {
      entries = await readAll(legacy);
    } finally {
      legacy.close();
    }
    const current = await openNamed(DB_NAME);
    try {
      await transactionDone(current, 'readwrite', (store) => {
        for (const [key, value] of entries)
          store.add(value, key).onerror = (event) => {
            // add() fails when the key is already in the new library. Keep that copy.
            event.preventDefault();
            event.stopPropagation();
          };
      });
    } finally {
      current.close();
    }
    indexedDB.deleteDatabase(LEGACY_DB_NAME);
  } catch {
    // The old library stays in place and the copy is tried again next time.
    migration = null;
  }
}

function readAll(db: IDBDatabase): Promise<Array<[IDBValidKey, unknown]>> {
  return new Promise((resolve, reject) => {
    const entries: Array<[IDBValidKey, unknown]> = [];
    const tx = db.transaction(STORE, 'readonly');
    const request = tx.objectStore(STORE).openCursor();
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor) return;
      entries.push([cursor.key, cursor.value]);
      cursor.continue();
    };
    tx.oncomplete = () => resolve(entries);
    tx.onerror = () => reject(tx.error ?? new Error('Could not read the old sound library.'));
  });
}

function openNamed(name: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name, 1);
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
