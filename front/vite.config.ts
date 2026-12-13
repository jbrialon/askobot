import { fileURLToPath, URL } from "node:url";

import { defineConfig, loadEnv } from "vite";
import vue from "@vitejs/plugin-vue";

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // The .env file lives at the root of the repo, shared with the backend
  const rootEnv = loadEnv(mode, fileURLToPath(new URL("..", import.meta.url)), "");

  return {
    plugins: [vue()],
    server: {
      // In dev, /api calls go to the Express backend, like they do in production
      proxy: {
        "/api": `http://localhost:${rootEnv.APP_PORT}`,
        "/socket.io": {
          target: `http://localhost:${rootEnv.APP_PORT}`,
          ws: true,
        },
      },
    },
    resolve: {
      alias: {
        "@": fileURLToPath(new URL("./src", import.meta.url)),
      },
    },
    define: {
      APP_CLIENT_ID: JSON.stringify(rootEnv.TWITCH_CLIENT_ID),
      APP_URL: JSON.stringify(rootEnv.APP_URL),
    },
  };
});
