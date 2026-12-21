/// <reference types="vite/client" />

declare const Temporal: typeof import('temporal-polyfill').Temporal;
declare namespace Temporal {
  export type PlainDate = import('temporal-polyfill').Temporal.PlainDate;
  export type ZonedDateTime = import('temporal-polyfill').Temporal.ZonedDateTime;
}

interface ImportMetaEnv {
  readonly VITE_FIREBASE_API_KEY: string;
  readonly VITE_FIREBASE_AUTH_DOMAIN: string;
  readonly VITE_FIREBASE_PROJECT_ID: string;
  readonly VITE_FIREBASE_STORAGE_BUCKET: string;
  readonly VITE_FIREBASE_MESSAGING_SENDER_ID: string;
  readonly VITE_FIREBASE_APP_ID: string;
  readonly VITE_USE_EMULATORS?: string;
  readonly VITE_API_URL?: string;
  readonly VITE_FIREBASE_VAPID_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
