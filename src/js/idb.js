// Minimal IndexedDB helper for demo
const DB_NAME = 'learn-db';
const DB_VERSION = 2;
function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = e => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains('lessons')) db.createObjectStore('lessons', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('progress')) db.createObjectStore('progress', { autoIncrement: true });
      if (db.objectStoreNames.contains('outbox')) {
        db.deleteObjectStore('outbox');
      }
      db.createObjectStore('outbox', { keyPath: 'id', autoIncrement: true });
    };
    req.onsuccess = e => resolve(e.target.result);
    req.onerror = e => reject(e.target.error);
  });
}

async function saveLessons(lessons) {
  const db = await openDB();
  const tx = db.transaction('lessons', 'readwrite');
  for (const l of lessons) tx.objectStore('lessons').put(l);
  return new Promise(res => tx.oncomplete = () => res());
}

async function getAllLessons() {
  const db = await openDB();
  return new Promise((res, rej) => {
    const tx = db.transaction('lessons','readonly');
    const req = tx.objectStore('lessons').getAll();
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  });
}

async function addToOutbox(item) {
  const db = await openDB();
  const tx = db.transaction('outbox','readwrite');
  tx.objectStore('outbox').add(item);
  return new Promise(res => tx.oncomplete = () => res());
}

async function getOutbox() {
  const db = await openDB();
  return new Promise((res, rej) => {
    const tx = db.transaction('outbox','readonly');
    const req = tx.objectStore('outbox').getAll();
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  });
}

async function markOutboxSynced() {
  const db = await openDB();
  return new Promise((res, rej) => {
    const tx = db.transaction('outbox','readwrite');
    const store = tx.objectStore('outbox');
    const req = store.getAll();
    req.onsuccess = () => {
      const all = req.result;
      for (const item of all) {
        item.synced = true;
        store.put(item);
      }
    };
    tx.oncomplete = () => res();
  });
}
