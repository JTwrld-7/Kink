'use strict';

// Browser-local story media storage. Stories are automatically removed once
// their 24-hour lifetime ends; media never enters account preference sync.
(() => {
  const DATABASE = 'kink-nudes-stories';
  const VERSION = 1;
  const STORE = 'stories';
  const LIFETIME_MS = 24 * 60 * 60 * 1000;
  let databasePromise;

  function openDatabase() {
    if (!('indexedDB' in window)) return Promise.reject(new Error('This browser does not support private story storage.'));
    if (databasePromise) return databasePromise;
    databasePromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DATABASE, VERSION);
      request.onupgradeneeded = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains(STORE)) {
          const store = database.createObjectStore(STORE, { keyPath: 'id' });
          store.createIndex('expiresAt', 'expiresAt', { unique: false });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => { databasePromise = null; reject(new Error('Private story storage could not be opened.')); };
      request.onblocked = () => { databasePromise = null; reject(new Error('Close other KINK tabs to update private story storage.')); };
    });
    return databasePromise;
  }

  async function list() {
    const database = await openDatabase();
    return new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE, 'readwrite');
      const store = transaction.objectStore(STORE);
      const request = store.getAll();
      let active = [];
      request.onsuccess = () => {
        const now = Date.now();
        active = request.result.filter(story => Number(story.expiresAt) > now);
        for (const story of request.result) {
          if (!(Number(story.expiresAt) > now)) store.delete(story.id);
        }
        active.sort((a, b) => Number(a.createdAt) - Number(b.createdAt));
      };
      request.onerror = () => reject(new Error('Stories could not be loaded.'));
      transaction.oncomplete = () => resolve(active);
      transaction.onerror = () => reject(new Error('Stories could not be loaded.'));
      transaction.onabort = () => reject(new Error('Stories could not be loaded.'));
    });
  }

  async function save(story) {
    const database = await openDatabase();
    const createdAt = Number(story.createdAt) || Date.now();
    const record = {
      id: String(story.id),
      image: String(story.image || ''),
      copy: String(story.copy || '').slice(0, 240),
      createdAt,
      expiresAt: createdAt + LIFETIME_MS,
      own: true
    };
    if (!record.image.startsWith('data:image/')) throw new Error('Choose a valid image for your story.');
    return new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE, 'readwrite');
      transaction.objectStore(STORE).put(record);
      transaction.oncomplete = () => resolve(record);
      transaction.onerror = () => reject(new Error('This story could not be saved on this device.'));
      transaction.onabort = () => reject(new Error('This story could not be saved on this device.'));
    });
  }

  async function remove(id) {
    const database = await openDatabase();
    return new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE, 'readwrite');
      transaction.objectStore(STORE).delete(String(id));
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(new Error('The expired story could not be removed.'));
      transaction.onabort = () => reject(new Error('The expired story could not be removed.'));
    });
  }

  window.NudesStoryStorage = Object.freeze({ lifetimeMs: LIFETIME_MS, list, save, remove });
})();
