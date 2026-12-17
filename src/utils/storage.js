const DB_NAME = 'reality-soundtrack-studio'
const DB_VERSION = 1
const STORE_NAME = 'tracks'
const LEGACY_STORAGE_KEY = 'reality-soundtrack-gallery'

function openDB() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB not supported'))
      return
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' })
        store.createIndex('timestamp', 'timestamp', { unique: false })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function migrateLegacyTracks(db) {
  try {
    const raw = localStorage.getItem(LEGACY_STORAGE_KEY)
    if (!raw) return
    const legacy = JSON.parse(raw)
    if (Array.isArray(legacy) && legacy.length > 0) {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      const store = tx.objectStore(STORE_NAME)
      for (const track of legacy) {
        if (track && track.id) {
          store.put({
            model: 'lyria-3-clip-preview',
            ...track,
          })
        }
      }
      await new Promise((res, rej) => {
        tx.oncomplete = res
        tx.onerror = () => rej(tx.error)
      })
    }
    localStorage.removeItem(LEGACY_STORAGE_KEY)
  } catch {
    // Ignore legacy migration errors
  }
}

export async function loadAllTracks() {
  try {
    const db = await openDB()
    await migrateLegacyTracks(db)
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const store = tx.objectStore(STORE_NAME)
      const req = store.getAll()
      req.onsuccess = () => {
        const items = req.result || []
        items.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
        resolve(items)
      }
      req.onerror = () => reject(req.error)
    })
  } catch {
    return []
  }
}

export async function saveTrackToDB(track) {
  try {
    const db = await openDB()
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      tx.objectStore(STORE_NAME).put(track)
      tx.oncomplete = resolve
      tx.onerror = () => reject(tx.error)
    })
  } catch (err) {
    console.warn('Could not persist track to IndexedDB:', err)
  }
}

export async function deleteTrackFromDB(id) {
  try {
    const db = await openDB()
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      tx.objectStore(STORE_NAME).delete(id)
      tx.oncomplete = resolve
      tx.onerror = () => reject(tx.error)
    })
  } catch (err) {
    console.warn('Could not delete track from IndexedDB:', err)
  }
}
