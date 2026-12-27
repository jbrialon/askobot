export interface DiscordOption {
  id: string;
  name: string;
}

export interface DiscordServer {
  id: string;
  name: string;
  iconUrl: string | null;
  addedAt: string | null;
  channels: DiscordOption[];
  roles: DiscordOption[];
}

export interface DiscordSettings {
  channelId: string | null;
  announceLive: boolean;
  roleId: string | null;
}

export interface DiscordLink {
  server: DiscordServer;
  settings: DiscordSettings;
}
