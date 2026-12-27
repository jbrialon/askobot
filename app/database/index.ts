import { Pool } from "pg";
import type { IntentClassification, AskOSResponse } from "../core/types.ts";

export const dbPool = new Pool();

dbPool.on("error", (error) => {
  console.error("[Database] Idle connection lost:", error.message);
});

export async function setupDatabase() {
  await dbPool.query(`
    CREATE TABLE IF NOT EXISTS interactions (
    id SERIAL PRIMARY KEY,
    created_at TIMESTAMP DEFAULT NOW(),
    type VARCHAR(10),
    platform VARCHAR(10),
    channel VARCHAR(255),
    message TEXT,
    event_type VARCHAR(100),
    event_data TEXT,
    intent JSONB,
    response JSONB);
  `);

  await dbPool.query(`
    CREATE TABLE IF NOT EXISTS channels (
    twitch_id TEXT PRIMARY KEY,
    twitch_login TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved')),
    max_char INTEGER NOT NULL DEFAULT 300,
    battletag TEXT,
    disabled_categories TEXT[] NOT NULL DEFAULT '{}',
    discord_guilds TEXT[] NOT NULL DEFAULT '{}',
    discord_notifications JSONB,
    overlay JSONB,
    overlay_hidden BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW());
  `);

  await dbPool.query(`
    CREATE TABLE IF NOT EXISTS session (
    sid VARCHAR PRIMARY KEY,
    sess JSON NOT NULL,
    expire TIMESTAMP(6) NOT NULL);
  `);
  await dbPool.query(`CREATE INDEX IF NOT EXISTS session_expire_index ON session (expire);`);

  console.log("[Database] Setup complete");
}

interface LogInteractionParams {
  type: "chat" | "event";
  platform: "twitch" | "discord";
  channel: string;
  message?: string;
  eventType?: string;
  eventData?: string;
  intent?: IntentClassification;
  response: AskOSResponse;
}

export function logInteraction(params: LogInteractionParams): void {
  dbPool
    .query(
      `INSERT INTO interactions (type, platform, channel, message, event_type, event_data, intent, response)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        params.type,
        params.platform,
        params.channel,
        params.message ?? null,
        params.eventType ?? null,
        params.eventData ?? null,
        params.intent ? JSON.stringify(params.intent) : null,
        JSON.stringify(params.response),
      ],
    )
    .catch((error) => console.error("[Database] Failed to log interaction:", error));
}
