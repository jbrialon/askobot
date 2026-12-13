/// <reference types="vite/client" />

// Replaced at build time by the `define` option in vite.config.ts
declare const APP_URL: string;
declare const APP_CLIENT_ID: string;

// Only exists when the page runs inside an OBS browser source
interface Window {
  obsstudio?: object;
}
