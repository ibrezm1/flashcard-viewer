import type { SrsStats } from './srs';
import type { AnkiCard, AnkiDeck } from './ankiParser';

const KEY_THEME = 'anki_theme';
const KEY_SOUND = 'anki_sound_enabled';
const PREFIX_CARD_STATS = 'anki_srs_stats_';

// ----------------------------------------------------
// Local Storage Settings & SRS Progress
// ----------------------------------------------------

export function getStoredTheme(): 'dark' | 'light' {
  const stored = localStorage.getItem(KEY_THEME);
  return stored === 'light' ? 'light' : 'dark'; // Dark is default
}

export function setStoredTheme(theme: 'dark' | 'light') {
  localStorage.setItem(KEY_THEME, theme);
}

export function getStoredSoundEnabled(): boolean {
  const stored = localStorage.getItem(KEY_SOUND);
  return stored !== 'false'; // True is default
}

export function setStoredSoundEnabled(enabled: boolean) {
  localStorage.setItem(KEY_SOUND, enabled.toString());
}

export function getCardSrsStats(cardId: number): SrsStats | null {
  const data = localStorage.getItem(`${PREFIX_CARD_STATS}${cardId}`);
  if (!data) return null;
  try {
    return JSON.parse(data) as SrsStats;
  } catch {
    return null;
  }
}

export function saveCardSrsStats(cardId: number, stats: SrsStats) {
  localStorage.setItem(`${PREFIX_CARD_STATS}${cardId}`, JSON.stringify(stats));
}

export function resetCardsProgress(cardIds: number[]) {
  cardIds.forEach(id => {
    localStorage.removeItem(`${PREFIX_CARD_STATS}${id}`);
  });
}

// ----------------------------------------------------
// IndexedDB for Uploaded Custom Decks & Media Blobs
// ----------------------------------------------------

const DB_NAME = 'AnkiViewerDatabase';
const DB_VERSION = 1;
const STORE_DECKS = 'custom_decks';

interface DBDeckRecord {
  id: number;
  name: string;
  cards: AnkiCard[];
  tags: string[];
  mediaBlobs: Record<string, Blob>; // Store actual blobs in IndexedDB
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_DECKS)) {
        db.createObjectStore(STORE_DECKS, { keyPath: 'id' });
      }
    };
  });
}

/**
 * Saves a custom parsed deck and its media blobs to IndexedDB.
 */
export async function saveCustomDeck(deck: AnkiDeck, mediaUrls: Record<string, string>): Promise<void> {
  const db = await openDB();
  
  // Convert object URLs back into Blobs so we can save them in IndexedDB
  const mediaBlobs: Record<string, Blob> = {};
  
  for (const [filename, url] of Object.entries(mediaUrls)) {
    try {
      const res = await fetch(url);
      const blob = await res.blob();
      mediaBlobs[filename] = blob;
    } catch (err) {
      console.error(`Failed to fetch and store blob for media filename: ${filename}`, err);
    }
  }

  const record: DBDeckRecord = {
    id: deck.id,
    name: deck.name,
    cards: deck.cards,
    tags: deck.tags,
    mediaBlobs
  };

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_DECKS, 'readwrite');
    const store = transaction.objectStore(STORE_DECKS);
    const request = store.put(record);

    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

/**
 * Loads all custom decks stored in IndexedDB and recreates browser Object URLs for their media blobs.
 */
export async function loadCustomDecks(): Promise<Array<{ deck: AnkiDeck; mediaUrls: Record<string, string> }>> {
  const db = await openDB();
  
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_DECKS, 'readonly');
    const store = transaction.objectStore(STORE_DECKS);
    const request = store.getAll();

    request.onsuccess = () => {
      const records = request.result as DBDeckRecord[];
      
      const decks = records.map(record => {
        const mediaUrls: Record<string, string> = {};
        
        // Recreate temporary browser Object URLs for each stored media blob
        if (record.mediaBlobs) {
          for (const [filename, blob] of Object.entries(record.mediaBlobs)) {
            mediaUrls[filename] = URL.createObjectURL(blob);
          }
        }

        const deck: AnkiDeck = {
          id: record.id,
          name: record.name,
          cards: record.cards,
          tags: record.tags
        };

        return { deck, mediaUrls };
      });

      resolve(decks);
    };

    request.onerror = () => reject(request.error);
  });
}

/**
 * Delete a custom deck from IndexedDB
 */
export async function deleteCustomDeck(deckId: number): Promise<void> {
  const db = await openDB();
  
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_DECKS, 'readwrite');
    const store = transaction.objectStore(STORE_DECKS);
    const request = store.delete(deckId);

    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}
