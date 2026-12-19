import { dbPool } from "../database/index.ts";
import type { Channel, ChannelRow } from "./types.ts";

const RELOAD_INTERVAL = 5 * 60 * 1000;

function toChannel(row: ChannelRow): Channel {
  return {
    twitchId: row.twitch_id,
    twitchLogin: row.twitch_login,
    status: row.status,
    maxChar: row.max_char,
    battletag: row.battletag,
    disabledCategories: row.disabled_categories,
    discordGuilds: row.discord_guilds,
    discordNotifications: row.discord_notifications,
    overlay: row.overlay,
    createdAt: row.created_at,
  };
}

// Keeps every channel in memory so the bot never waits for the database to read a setting
class ChannelStore {
  channels: Channel[] = [];
  reloadTimer: NodeJS.Timeout | null = null;

  async load(): Promise<void> {
    const { rows } = await dbPool.query<ChannelRow>("SELECT * FROM channels ORDER BY created_at");
    this.channels = rows.map(toChannel);
  }

  // The app is never restarted, so changes made by hand in the database show up after a few minutes
  startAutoReload(): void {
    if (this.reloadTimer) return;

    this.reloadTimer = setInterval(() => {
      this.load().catch((error) => {
        console.error("[ChannelStore] Reload failed, keeping the previous channels:", error);
      });
    }, RELOAD_INTERVAL);
  }

  // Pending channels are left out until they're approved
  getChannels(): Channel[] {
    return this.channels.filter((channel) => channel.status === "approved");
  }

  getLogins(): string[] {
    return this.getChannels().map((channel) => channel.twitchLogin);
  }

  // Twitch logins are lowercase, but a channel name can come from a URL typed in any case
  findByLogin(login: unknown): Channel | undefined {
    if (typeof login !== "string") return undefined;

    const lowercaseLogin = login.toLowerCase();
    return this.getChannels().find((channel) => channel.twitchLogin === lowercaseLogin);
  }

  findByDiscordGuild(guildId: string): Channel | undefined {
    return this.getChannels().find((channel) => channel.discordGuilds.includes(guildId));
  }
}

export default new ChannelStore();
