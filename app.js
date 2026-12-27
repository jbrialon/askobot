import "dotenv/config";
import express from "express";
import path from "path";
import cors from "cors";
import http from "http";
import { fileURLToPath } from "url";

// Classes
import Socket from "./app/classes/socket.ts";
import voice from "./app/classes/voice.ts";

// Database
import { setupDatabase } from "./app/database/index.ts";
import interactionsRouter from "./app/database/interactions.ts";
import channelStore from "./app/channels/channel-store.ts";

// Twitch flow
import { initChannelData } from "./app/twitch/channel-data.ts";
import { oAuthTokenMiddleWare } from "./app/twitch/oauth-token-middleware.ts";
import eventSubRouter from "./app/twitch/eventsub-router.ts";
import { cleanupEventSubSubscriptions, startEventSubCheck } from "./app/twitch/eventsub-setup.ts";
import chatBot from "./app/twitch/chat-bot.ts";
import commandsRouter from "./app/twitch/commands-router.ts";
import channelsRouter from "./app/twitch/channels-router.ts";

// Dashboard login
import sessionMiddleware from "./app/auth/session.ts";
import authRouter from "./app/auth/auth-router.ts";
import { requireAdmin } from "./app/auth/access.ts";
import settingsRouter from "./app/settings/settings-router.ts";

// Discord
import discordBot from "./app/discord/discord-bot.ts";
import discordRouter from "./app/discord/discord-router.ts";
import { forgetServerEverywhere } from "./app/discord/discord-links.ts";
import { startPresenceRotation } from "./app/discord/presence.ts";

// Services
import askobot from "./app/services/askobot.ts";

// Utils
import { log } from "./app/log.ts";
import { scheduleCardImport } from "./app/battlegrounds/card-scheduler.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
// if project is running from dist/ or dev mode
const projectRoot = __dirname.endsWith("dist") ? path.join(__dirname, "..") : __dirname;

async function startServer() {
  await setupDatabase();
  await channelStore.load();
  channelStore.startAutoReload();
  chatBot.start();

  // init express server
  const app = express();

  // Route for EventSub webhooks, before express.json() because it needs the raw body
  app.use("/eventsub", eventSubRouter);

  app.use(express.json());

  app.set("trust proxy", 1);

  if (process.env["APP_ENV"] === "development") {
    app.use(
      cors({
        origin: "http://localhost:5173",
        credentials: true,
      }),
    );
  }

  // Route for the public list of chat commands
  app.use("/api/commands", commandsRouter);

  // Route to check if an overlay channel exists
  app.use("/api/channels", channelsRouter);

  // Route for consulting logged interactions
  app.use("/api/interactions", sessionMiddleware, requireAdmin, interactionsRouter);

  // Routes for the login
  app.use("/api/auth", sessionMiddleware, authRouter);

  // Routes for the streamer settings page
  app.use("/api/settings", sessionMiddleware, settingsRouter);

  // Routes for the Discord tab of the settings page
  app.use("/api/discord", sessionMiddleware, discordRouter);

  // Route for oAuth token
  app.post("/oauth-token", oAuthTokenMiddleWare);

  // Serve static files from the front-end build directory
  const distPath = path.join(projectRoot, "front", "dist");
  app.use(express.static(distPath));

  // Catch-all route is last to avoid intercepting API routes
  app.get("*", (req, res) => {
    res.sendFile(path.join(distPath, "index.html"));
  });

  const server = http.createServer(app);

  server.listen(process.env["APP_PORT"], () => {
    console.log(`Askobot Front End is running at ${process.env["APP_URL"]}`);
    startEventSubCheck();
  });

  // EventSub manual cleanup
  // await cleanupEventSubSubscriptions();

  // init Socket IO Server
  const socket = new Socket({ server, chatBot, voice, askobot, sessionMiddleware });

  // Wait for Discord bot to be ready, then log final success message
  discordBot.once("ready", async () => {
    await initChannelData();
    startPresenceRotation();
    log.success({
      user: "System",
      message: "🚀 Askowbot Launch success 🚀",
      channel: "system",
    });
    scheduleCardImport();
  });

  discordBot.on("guild-left", (guildId) => {
    forgetServerEverywhere(guildId).catch((error) => {
      console.error("[Discord] Could not forget the server:", error);
    });
  });

  // Discord never gets ready when bots are disabled, so the import starts right away
  if (process.env["DISABLE_BOTS"] === "true") {
    scheduleCardImport();
  }
}

// Safety net: a forgotten catch gets logged instead of stopping the bot on every channel
process.on("unhandledRejection", (reason) => {
  console.error("[App] Unhandled rejection:", reason);
});

// A failed start has to stop the app, so the container can restart it
startServer().catch((error) => {
  console.error("[App] Could not start:", error);
  process.exit(1);
});
