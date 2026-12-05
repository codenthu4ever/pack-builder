import { defaultState, sanitizeState, type AppState } from './state';

export const STORAGE_KEY = 'pack-builder:v1';

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

/** Get localStorage if the browser allows it, otherwise null. */
function getStorage(): StorageLike | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage ?? null;
  } catch {
    // Some browsers throw on access when storage is blocked (e.g. file:// with strict settings).
    return null;
  }
}

/** Load the saved state, or defaults if there is none or it cannot be read. */
export function loadState(storage: StorageLike | null = getStorage()): AppState {
  if (!storage) return defaultState();
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    return sanitizeState(JSON.parse(raw));
  } catch {
    return defaultState();
  }
}

/** Save the state. Returns false if storage is unavailable or full. */
export function saveState(state: AppState, storage: StorageLike | null = getStorage()): boolean {
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}
