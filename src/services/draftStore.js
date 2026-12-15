const DB_NAME = 'oad-dormfeed';
const DB_VERSION = 1;
const STORE = 'rating-drafts';

let dbPromise = null;

function openDb() {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('IndexedDB is not available'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'userId' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      dbPromise = null;
      reject(request.error);
    };
  });

  return dbPromise;
}

function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result ?? null);
    request.onerror = () => reject(request.error);
  });
}

async function withStore(mode, fn) {
  const db = await openDb();
  const tx = db.transaction(STORE, mode);
  return requestResult(fn(tx.objectStore(STORE)));
}

function normalize(draft) {
  return {
    overall: Number(draft?.overall) || 0,
    cleanliness: Number(draft?.cleanliness) || 0,
    safety: Number(draft?.safety) || 0,
    facilities: Number(draft?.facilities) || 0,
    comment: String(draft?.comment || ''),
  };
}

export const draftStore = {
  async get(userId) {
    if (!userId) return null;
    try {
      const row = await withStore('readonly', (store) => store.get(userId));
      if (!row) return null;
      return normalize(row);
    } catch {
      return null;
    }
  },

  async save(userId, draft) {
    if (!userId) return;
    const record = {
      userId,
      ...normalize(draft),
      updatedAt: Date.now(),
    };
    try {
      await withStore('readwrite', (store) => store.put(record));
    } catch {
      /* keep the form usable if storage is blocked */
    }
  },

  async clear(userId) {
    if (!userId) return;
    try {
      await withStore('readwrite', (store) => store.delete(userId));
    } catch {
      /* ignore */
    }
  },
};

export function mergeDraft(base, draft) {
  if (!draft) return base;
  const pick = (key) => {
    const value = Number(draft[key]);
    if (value >= 1 && value <= 5) return value;
    return base?.[key] || 0;
  };

  return {
    ...(base || {}),
    overall: pick('overall'),
    cleanliness: pick('cleanliness'),
    safety: pick('safety'),
    facilities: pick('facilities'),
    comment: draft.comment ? draft.comment : base?.comment || '',
  };
}
