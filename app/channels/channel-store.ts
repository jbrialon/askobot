import { dbPool } from "../database/index.ts";
import type { Channel, ChannelOverlay, ChannelRow, ChannelSettings, ChannelStatus, DiscordNotifications } from "./types.ts";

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
    overlayHidden: row.overlay_hidden,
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

  getPending(): Channel[] {
    return this.channels.filter((channel) => channel.status === "pending");
  }

  getAll(): Channel[] {
    return this.channels;
  }

  // Pending channels included, for the sign-up and removal flows
  findById(twitchId: string): Channel | undefined {
    return this.channels.find((channel) => channel.twitchId === twitchId);
  }

  // Creates the channel as approved, or only refreshes its login if it already exists, so a pending channel stays pending
  async save(twitchId: string, twitchLogin: string): Promise<Channel> {
    const { rows } = await dbPool.query<ChannelRow>(
      `INSERT INTO channels (twitch_id, twitch_login, status) VALUES ($1, $2, 'approved')
       ON CONFLICT (twitch_id) DO UPDATE SET twitch_login = EXCLUDED.twitch_login
       RETURNING *`,
      [twitchId, twitchLogin.toLowerCase()],
    );
    return this.replaceInCache(rows[0]!);
  }

  async setStatus(twitchId: string, status: ChannelStatus): Promise<Channel | undefined> {
    const { rows } = await dbPool.query<ChannelRow>("UPDATE channels SET status = $2 WHERE twitch_id = $1 RETURNING *", [twitchId, status]);
    const row = rows[0];
    return row ? this.replaceInCache(row) : undefined;
  }

  async updateSettings(twitchId: string, settings: ChannelSettings): Promise<Channel | undefined> {
    const { rows } = await dbPool.query<ChannelRow>(
      `UPDATE channels SET max_char = $2, battletag = $3, disabled_categories = $4, overlay_hidden = $5
       WHERE twitch_id = $1 RETURNING *`,
      [twitchId, settings.maxChar, settings.battletag, settings.disabledCategories, settings.overlayHidden],
    );
    const row = rows[0];
    return row ? this.replaceInCache(row) : undefined;
  }

  // null goes back to the default placement
  async updateOverlay(twitchId: string, overlay: ChannelOverlay | null): Promise<Channel | undefined> {
    const { rows } = await dbPool.query<ChannelRow>("UPDATE channels SET overlay = $2 WHERE twitch_id = $1 RETURNING *", [twitchId, overlay]);
    const row = rows[0];
    return row ? this.replaceInCache(row) : undefined;
  }

  async updateDiscord(twitchId: string, guilds: string[], notifications: DiscordNotifications | null): Promise<Channel | undefined> {
    const { rows } = await dbPool.query<ChannelRow>(
      "UPDATE channels SET discord_guilds = $2, discord_notifications = $3 WHERE twitch_id = $1 RETURNING *",
      [twitchId, guilds, notifications],
    );
    const row = rows[0];
    return row ? this.replaceInCache(row) : undefined;
  }

  // Deletes the channel and everything it said, both or nothing
  async remove(twitchId: string): Promise<Channel | undefined> {
    const client = await dbPool.connect();

    try {
      await client.query("BEGIN");
      const { rows } = await client.query<ChannelRow>("DELETE FROM channels WHERE twitch_id = $1 RETURNING *", [twitchId]);
      const row = rows[0];

      if (row) {
        await client.query("DELETE FROM interactions WHERE channel = $1", [row.twitch_login]);
      }
      await client.query("COMMIT");

      this.channels = this.channels.filter((channel) => channel.twitchId !== twitchId);
      return row ? toChannel(row) : undefined;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  private replaceInCache(row: ChannelRow): Channel {
    const channel = toChannel(row);
    const otherChannels = this.channels.filter((existingChannel) => existingChannel.twitchId !== channel.twitchId);
    this.channels = otherChannels.concat(channel);
    return channel;
  }
}

export default new ChannelStore();
