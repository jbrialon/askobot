import type { CommandCategory } from "../twitch/commands/types.ts";

export interface DiscordNotifications {
  guildId: string;
  channelId: string;
}

// Distance from the right and bottom of the screen, in % of the viewport (vw and vh)
export interface OverlayAnchor {
  right: number;
  bottom: number;
}

export interface ChannelOverlay {
  position: OverlayAnchor;
  lookAt: OverlayAnchor;
}

export type ChannelStatus = "pending" | "approved";

export interface Channel {
  twitchId: string;
  twitchLogin: string;
  status: ChannelStatus;
  maxChar: number;
  battletag: string | null;
  disabledCategories: CommandCategory[];
  discordGuilds: string[];
  discordNotifications: DiscordNotifications | null;
  overlay: ChannelOverlay | null; // null means the default position from the CSS
  createdAt: Date;
}

// Same thing as it comes out of Postgres, with snake_case columns
export interface ChannelRow {
  twitch_id: string;
  twitch_login: string;
  status: ChannelStatus;
  max_char: number;
  battletag: string | null;
  disabled_categories: CommandCategory[];
  discord_guilds: string[];
  discord_notifications: DiscordNotifications | null;
  overlay: ChannelOverlay | null;
  created_at: Date;
}
