import { useSyncExternalStore } from 'react';

const STORAGE_KEY = 'eisenhower.soundMuted';
const listeners = new Set<() => void>();

function read(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

let mutedState = typeof window !== 'undefined' ? read() : false;

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function toggleSoundMuted() {
  mutedState = !mutedState;
  try {
    window.localStorage.setItem(STORAGE_KEY, String(mutedState));
  } catch {
    // Ignore storage errors (private mode / blocked storage).
  }
  for (const cb of listeners) cb();
}

export function useSoundMuted(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => mutedState,
    () => false,
  );
}
