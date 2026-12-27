import type { CommandCategory } from "../twitch/commands/types.ts";

export interface DiscordNotifications {
  guildId: string;
  channelId: string | null;
  announceLive?: boolean;
  roleId?: string | null;
}

// Distance from the right and bottom of the screen, in % of the viewport (vw and vh)
export interface OverlayAnchor {
  right: number;
  bottom: number;
}

export interface ChannelOverlay {
  position: OverlayAnchor;
  lookAt: OverlayAnchor;
  scale?: number | undefined;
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
  overlayHidden: boolean;
  createdAt: Date;
}

export type ChannelSettings = Pick<Channel, "maxChar" | "battletag" | "disabledCategories" | "overlayHidden">;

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
  overlay_hidden: boolean;
  created_at: Date;
}
