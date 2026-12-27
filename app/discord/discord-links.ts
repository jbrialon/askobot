import channelStore from "../channels/channel-store.ts";
import type { Channel } from "../channels/types.ts";
import discordBot from "./discord-bot.ts";
import type { DiscordLink, DiscordSettings } from "./types.ts";

// The server shown in the settings: the one with the announcements, or the first one linked
function getGuildId(channel: Channel): string | undefined {
  return channel.discordNotifications?.guildId ?? channel.discordGuilds[0];
}

function usesGuild(channel: Channel, guildId: string): boolean {
  return channel.discordNotifications?.guildId === guildId || channel.discordGuilds.includes(guildId);
}

function findOwner(guildId: string): Channel | undefined {
  return channelStore.getAll().find((channel) => channel.discordGuilds.includes(guildId));
}

export async function getLink(channel: Channel): Promise<DiscordLink | null> {
  const guildId = getGuildId(channel);
  if (!guildId) return null;

  const server = await discordBot.getServer(guildId);
  if (!server) return null;

  const notifications = channel.discordNotifications;
  return {
    server,
    settings: {
      channelId: notifications?.channelId ?? null,
      announceLive: notifications?.announceLive ?? true,
      roleId: notifications?.roleId ?? null,
    },
  };
}

// Only one streamer owns a server, /askobot answers there with the owner's settings
export async function linkServer(channel: Channel, guildId: string): Promise<void> {
  const guilds = findOwner(guildId) ? channel.discordGuilds : channel.discordGuilds.concat(guildId);
  const notifications =
    channel.discordNotifications?.guildId === guildId ? channel.discordNotifications : { guildId, channelId: null };

  await channelStore.updateDiscord(channel.twitchId, guilds, notifications);
}

export async function saveLinkSettings(channel: Channel, guildId: string, settings: DiscordSettings): Promise<Channel | undefined> {
  return channelStore.updateDiscord(channel.twitchId, channel.discordGuilds, {
    guildId,
    channelId: settings.channelId,
    announceLive: settings.announceLive,
    roleId: settings.roleId,
  });
}

async function forgetServer(channel: Channel, guildId: string): Promise<void> {
  const guilds = channel.discordGuilds.filter((linkedGuildId) => linkedGuildId !== guildId);
  const notifications = channel.discordNotifications?.guildId === guildId ? null : channel.discordNotifications;

  await channelStore.updateDiscord(channel.twitchId, guilds, notifications);
}

export async function unlinkServer(channel: Channel): Promise<void> {
  const guildId = getGuildId(channel);
  if (!guildId) return;

  await forgetServer(channel, guildId);

  const otherChannel = channelStore.getAll().find((candidate) => usesGuild(candidate, guildId));
  if (!otherChannel) {
    await discordBot.leaveServer(guildId);
    return;
  }
  // The server goes to another streamer who still uses it
  if (!findOwner(guildId)) {
    await channelStore.updateDiscord(
      otherChannel.twitchId,
      otherChannel.discordGuilds.concat(guildId),
      otherChannel.discordNotifications,
    );
  }
}

// When the bot is kicked from a server
export async function forgetServerEverywhere(guildId: string): Promise<void> {
  const channels = channelStore.getAll().filter((channel) => usesGuild(channel, guildId));
  for (const channel of channels) {
    await forgetServer(channel, guildId);
  }
}
