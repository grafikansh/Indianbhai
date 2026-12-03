import { BUILTIN_CHARACTERS, DEFAULT_SETTINGS } from './rules';
import { CharacterPreset, GameSettings, WeaponId } from './types';

const SETTINGS_KEY = 'indianbhai_settings_v1';
const CUSTOM_CHARS_KEY = 'indianbhai_custom_chars_v1';
const ACTIVE_CHAR_KEY = 'indianbhai_active_char_v1';
const MONEY_KEY = 'indianbhai_money_v1';
const OWNED_WEAPONS_KEY = 'indianbhai_owned_weapons_v1';

const DB_NAME = 'indianbhai_fbx_store';
const STORE_NAME = 'fbx_files';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveFbxBuffer(key: string, buffer: ArrayBuffer): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(buffer, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {}
}

export async function loadFbxBuffer(key: string): Promise<ArrayBuffer | null> {
  try {
    const db = await openDb();
    const res = await new Promise<ArrayBuffer | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve((req.result as ArrayBuffer) || null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return res;
  } catch {
    return null;
  }
}

export async function deleteFbxBuffer(key: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {}
}

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      controls: {
        ...DEFAULT_SETTINGS.controls,
        ...(parsed.controls || {}),
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {}
}

export function loadCustomCharacters(): CharacterPreset[] {
  try {
    const raw = localStorage.getItem(CUSTOM_CHARS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomCharacters(list: CharacterPreset[]): void {
  try {
    localStorage.setItem(CUSTOM_CHARS_KEY, JSON.stringify(list));
  } catch {}
}

export function loadActiveCharacterId(): string {
  try {
    return localStorage.getItem(ACTIVE_CHAR_KEY) || BUILTIN_CHARACTERS[0].id;
  } catch {
    return BUILTIN_CHARACTERS[0].id;
  }
}

export function saveActiveCharacterId(id: string): void {
  try {
    localStorage.setItem(ACTIVE_CHAR_KEY, id);
  } catch {}
}

export function loadMoney(): number {
  try {
    const raw = localStorage.getItem(MONEY_KEY);
    if (!raw) return 300;
    const val = parseInt(raw, 10);
    return Number.isFinite(val) && val >= 0 ? val : 300;
  } catch {
    return 300;
  }
}

export function saveMoney(amount: number): void {
  try {
    localStorage.setItem(MONEY_KEY, String(Math.max(0, Math.round(amount))));
  } catch {}
}

export function loadOwnedWeapons(): WeaponId[] {
  try {
    const raw = localStorage.getItem(OWNED_WEAPONS_KEY);
    if (!raw) return ['fists'];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : ['fists'];
  } catch {
    return ['fists'];
  }
}

export function saveOwnedWeapons(list: WeaponId[]): void {
  try {
    localStorage.setItem(OWNED_WEAPONS_KEY, JSON.stringify(list));
  } catch {}
}
