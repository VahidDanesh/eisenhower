import { describe, expect, it } from 'vitest';
import { readFirebaseConfig, shouldUseEmulators } from './firebase';

describe('firebase config helpers', () => {
  it('reads VITE_FIREBASE_* keys from env', () => {
    const config = readFirebaseConfig({
      VITE_FIREBASE_API_KEY: 'key',
      VITE_FIREBASE_AUTH_DOMAIN: 'app.firebaseapp.com',
      VITE_FIREBASE_PROJECT_ID: 'proj',
      VITE_FIREBASE_STORAGE_BUCKET: 'proj.firebasestorage.app',
      VITE_FIREBASE_MESSAGING_SENDER_ID: '123',
      VITE_FIREBASE_APP_ID: '1:123:web:abc',
    });

    expect(config).toEqual({
      apiKey: 'key',
      authDomain: 'app.firebaseapp.com',
      projectId: 'proj',
      storageBucket: 'proj.firebasestorage.app',
      messagingSenderId: '123',
      appId: '1:123:web:abc',
    });
  });

  it('connects to emulators in dev unless explicitly disabled', () => {
    expect(shouldUseEmulators({ DEV: true })).toBe(true);
    expect(shouldUseEmulators({ DEV: true, VITE_USE_EMULATORS: 'true' })).toBe(true);
    expect(shouldUseEmulators({ DEV: true, VITE_USE_EMULATORS: 'false' })).toBe(false);
    expect(shouldUseEmulators({ DEV: false })).toBe(false);
  });
});
