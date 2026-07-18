/* ==========================================================================
   FINORA · db.js
   Camada de persistência — IndexedDB
   Exposta globalmente como: FinoraDB
   ========================================================================== */

(function () {
  'use strict';

  const DB_NAME = 'finora-db';
  const DB_VERSION = 1;
  const STORES = ['bills', 'planner', 'goals', 'incomes', 'history', 'profile'];

  let dbInstance = null;

  /* -------------------- Conexão -------------------- */

  function openDB() {
    if (dbInstance) return Promise.resolve(dbInstance);

    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        STORES.forEach((storeName) => {
          if (!db.objectStoreNames.contains(storeName)) {
            db.createObjectStore(storeName, { keyPath: 'id' });
          }
        });
      };

      request.onsuccess = (event) => {
        dbInstance = event.target.result;
        resolve(dbInstance);
      };

      request.onerror = (event) => {
        reject(event.target.error || new Error('Erro ao abrir o banco de dados.'));
      };
    });
  }

  function assertStore(store) {
    if (!STORES.includes(store)) {
      throw new Error(`Store inválida: ${store}`);
    }
  }

  /* -------------------- Operações genéricas -------------------- */

  function getAll(store) {
    assertStore(store);
    return openDB().then((db) => new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readonly');
      const req = tx.objectStore(store).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    }));
  }

  function get(store, id) {
    assertStore(store);
    return openDB().then((db) => new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readonly');
      const req = tx.objectStore(store).get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    }));
  }

  function put(store, item) {
    assertStore(store);
    if (!item || typeof item !== 'object') {
      return Promise.reject(new Error('Item inválido para persistência.'));
    }
    return openDB().then((db) => new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite');
      const req = tx.objectStore(store).put(item);
      req.onsuccess = () => resolve(item);
      req.onerror = () => reject(req.error);
    }));
  }

  function bulkPut(store, items) {
    assertStore(store);
    if (!Array.isArray(items)) {
      return Promise.reject(new Error('bulkPut espera um array de itens.'));
    }
    return openDB().then((db) => new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite');
      const os = tx.objectStore(store);
      items.forEach((item) => os.put(item));
      tx.oncomplete = () => resolve(items);
      tx.onerror = () => reject(tx.error);
    }));
  }

  function remove(store, id) {
    assertStore(store);
    return openDB().then((db) => new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite');
      const req = tx.objectStore(store).delete(id);
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error);
    }));
  }

  function clear(store) {
    assertStore(store);
    return openDB().then((db) => new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite');
      const req = tx.objectStore(store).clear();
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error);
    }));
  }

  function clearAll() {
    return Promise.all(STORES.map((s) => clear(s)));
  }

  function exportAll() {
    return Promise.all(STORES.map((s) => getAll(s))).then((results) => {
      const data = {};
      STORES.forEach((s, i) => { data[s] = results[i]; });
      data.exportedAt = new Date().toISOString();
      return data;
    });
  }

  function importAll(data) {
    if (!data || typeof data !== 'object') {
      return Promise.reject(new Error('Dados de importação inválidos.'));
    }
    const tasks = STORES
      .filter((s) => Array.isArray(data[s]))
      .map((s) => bulkPut(s, data[s]));
    return Promise.all(tasks);
  }

  /* -------------------- API pública -------------------- */

  window.FinoraDB = {
    STORES,
    openDB,
    getAll,
    get,
    put,
    bulkPut,
    remove,
    clear,
    clearAll,
    exportAll,
    importAll,
  };
})();
