/* ==========================================================================
   Kisan Khata (FarmLedger) — On-Device IndexedDB Local Storage Engine
   Stores all farm data locally on the customer's device (zero cloud by default).
   ========================================================================== */
(function (global) {
  'use strict';

  const KK = (global.KisanKhata = global.KisanKhata || {});

  const DB_NAME = 'KisanKhataLocalDB';
  const DB_VERSION = 1;
  const DEVICE_ID_KEY = 'kisan_khata_device_id_v2';

  let dbPromise = null;
  let writeQueue = Promise.resolve();

  function enqueueWrite(fn) {
    writeQueue = writeQueue.then(fn, fn);
    return writeQueue;
  }

  function generateDeviceId() {
    try {
      const existing = global.localStorage.getItem(DEVICE_ID_KEY);
      if (existing) return existing;
      const bytes = new Uint8Array(8);
      if (global.crypto && global.crypto.getRandomValues) {
        global.crypto.getRandomValues(bytes);
      } else {
        for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
      }
      const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      const id = `kk_dev_${hex}`;
      global.localStorage.setItem(DEVICE_ID_KEY, id);
      return id;
    } catch (_) {
      return 'kk_dev_local_fallback';
    }
  }

  function openDatabase() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (!global.indexedDB) {
        reject(new Error('IndexedDB is not supported in this browser.'));
        return;
      }

      const req = global.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta', { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains('crops')) {
          const cropStore = db.createObjectStore('crops', { keyPath: 'id' });
          cropStore.createIndex('season', 'season', { unique: false });
        }
        if (!db.objectStoreNames.contains('store_inventory')) {
          db.createObjectStore('store_inventory', { keyPath: 'name' });
        }
        if (!db.objectStoreNames.contains('transactions')) {
          const txStore = db.createObjectStore('transactions', { keyPath: 'id' });
          txStore.createIndex('cropId', 'cropId', { unique: false });
          txStore.createIndex('season', 'season', { unique: false });
          txStore.createIndex('type', 'type', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB.'));
    });
    return dbPromise;
  }

  function txPromise(tx) {
    return new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('IndexedDB transaction failed.'));
      tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted.'));
    });
  }

  function readAllFromStore(db, storeName) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }

  const localDb = {
    DB_NAME,
    DB_VERSION,
    deviceId: generateDeviceId(),
    available: Boolean(global.indexedDB),
    lastPersistAt: null,

    persistSnapshot(appState) {
      if (!this.available) return Promise.resolve(false);
      const snapshot = JSON.parse(JSON.stringify(appState));
      return enqueueWrite(async () => {
        try {
          const db = await openDatabase();
          const tx = db.transaction(['meta', 'crops', 'store_inventory', 'transactions'], 'readwrite');

          const metaStore = tx.objectStore('meta');
          metaStore.put({
            key: 'profile',
            deviceId: this.deviceId,
            farmerName: snapshot.farmerName,
            totalLandBigha: snapshot.totalLandBigha,
            selectedPeriod: snapshot.selectedPeriod,
            selectedCropId: snapshot.selectedCropId,
            updatedAt: new Date().toISOString()
          });

          const cropStore = tx.objectStore('crops');
          cropStore.clear();
          (snapshot.crops || []).forEach((c) => cropStore.put(c));

          const invStore = tx.objectStore('store_inventory');
          invStore.clear();
          Object.values(snapshot.store || {}).forEach((item) => invStore.put(item));

          const txStore = tx.objectStore('transactions');
          txStore.clear();
          (snapshot.transactions || []).forEach((t) => txStore.put(t));

          await txPromise(tx);
          this.lastPersistAt = new Date().toISOString();
          return true;
        } catch (err) {
          console.warn('IndexedDB persistSnapshot error:', err);
          return false;
        }
      });
    },

    async loadSnapshot() {
      if (!this.available) return null;
      try {
        const db = await openDatabase();
        const [metaRows, crops, invRows, transactions] = await Promise.all([
          readAllFromStore(db, 'meta'),
          readAllFromStore(db, 'crops'),
          readAllFromStore(db, 'store_inventory'),
          readAllFromStore(db, 'transactions')
        ]);

        const profile = metaRows.find((r) => r.key === 'profile');
        if (!profile && crops.length === 0 && transactions.length === 0) {
          return null;
        }

        const storeMap = {};
        invRows.forEach((item) => {
          storeMap[item.name] = item;
        });

        return {
          farmerName: profile ? profile.farmerName : 'My Farm',
          totalLandBigha: profile && profile.totalLandBigha !== undefined ? profile.totalLandBigha : 0,
          selectedPeriod: profile ? profile.selectedPeriod : 'Rabi 2026-27',
          selectedCropId: profile ? profile.selectedCropId : 'ALL',
          crops,
          store: storeMap,
          transactions
        };
      } catch (err) {
        console.warn('IndexedDB loadSnapshot error:', err);
        return null;
      }
    },

    clearAll() {
      if (!this.available) return Promise.resolve();
      return enqueueWrite(async () => {
        try {
          const db = await openDatabase();
          const tx = db.transaction(['meta', 'crops', 'store_inventory', 'transactions'], 'readwrite');
          tx.objectStore('meta').clear();
          tx.objectStore('crops').clear();
          tx.objectStore('store_inventory').clear();
          tx.objectStore('transactions').clear();
          await txPromise(tx);
        } catch (err) {
          console.warn('IndexedDB clearAll error:', err);
        }
      });
    },

    async getTableStats() {
      if (!this.available) {
        return {
          engine: 'localStorage fallback',
          available: false,
          counts: { meta: 0, crops: 0, store_inventory: 0, transactions: 0 }
        };
      }
      try {
        const db = await openDatabase();
        const [meta, crops, inv, txs] = await Promise.all([
          readAllFromStore(db, 'meta'),
          readAllFromStore(db, 'crops'),
          readAllFromStore(db, 'store_inventory'),
          readAllFromStore(db, 'transactions')
        ]);
        return {
          engine: `IndexedDB (${DB_NAME})`,
          available: true,
          counts: {
            meta: meta.length,
            crops: crops.length,
            store_inventory: inv.length,
            transactions: txs.length
          }
        };
      } catch (_) {
        return {
          engine: 'IndexedDB (initializing)',
          available: false,
          counts: { meta: 0, crops: 0, store_inventory: 0, transactions: 0 }
        };
      }
    }
  };

  KK.localDb = localDb;
})(window);
