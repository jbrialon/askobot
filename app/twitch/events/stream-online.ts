import { resolveEventChannel } from "../dev-channel.ts";
import { log } from "../../log.ts";
import askOS from "../../core/askOS.ts";
import chatBot from "../chat-bot.ts";
import { setStreamOnline, type ChannelData } from "../channel-data.ts";
import discordBot from "../../discord/discord-bot.ts";
import { EmbedBuilder } from "discord.js";
import channelStore from "../../channels/channel-store.ts";
import { saveStartRank } from "../../battlegrounds/session-rank.ts";

const EVENT_STREAM_ONLINE = "stream.online";

/**
 * Handles the stream.online EventSub notification when a broadcaster goes live.
 *
 * @param event - EventSub stream.online event payload containing broadcaster information
 */
export async function handleStreamOnline(event: any) {
  // Extract broadcaster login, handling test events from Twitch CLI
  const broadcasterLogin = event.broadcaster_user_login.toLowerCase() || event.broadcaster_user_name?.toLowerCase();
  const channel = resolveEventChannel(broadcasterLogin);

  if (!channel) {
    console.error("[stream-online] No broadcaster information in event:", event);
    return;
  }

  // Update channel data with stream online status
  const channelData = await setStreamOnline(channel);
  const channelConfig = channelStore.findByLogin(channel);

  // Not awaited: the leaderboard search can be slow, the live message shouldn't wait for it
  if (channelConfig?.battletag) {
    saveStartRank(channel, channelConfig.battletag).catch((error) => {
      console.error("[stream-online] Start rank lookup failed:", error);
    });
  }

  log.info({
    user: "EventSub",
    message: `Stream online: ${event.broadcaster_user_name} at ${event.started_at}`,
    channel: channel,
  });

  // A failed chat message doesn't cancel the Discord announcement
  try {
    await sendChatMessage(channel);
  } catch (error) {
    console.error("[stream-online] Chat message failed:", error);
  }

  // Send Discord notification with AskOS-generated message if configured for this channel
  const notifications = channelConfig?.discordNotifications;
  if (notifications?.channelId && notifications.announceLive !== false) {
    await sendDiscordNotification(channel, notifications.guildId, notifications.channelId, notifications.roleId ?? null, channelData);
  }
}

async function sendChatMessage(channel: string) {
  const response = await askOS.reactToEvent({
    channel,
    eventType: EVENT_STREAM_ONLINE,
    eventData: `generate a system like message that the live has started and you are recording the session data, mimic the sound of a cassette recorder that starts recording, in French say "cassette" and never "tape"`,
    platform: "twitch",
  });

  if (response?.message) {
    chatBot.say(channel, { message: response.message, emoji: "🚨" });
  }
}

async function writeAnnouncement(channel: string, channelData: ChannelData): Promise<string> {
  try {
    const { message } = await askOS.reactToEvent({
      channel,
      eventType: EVENT_STREAM_ONLINE,
      eventData: buildEventData(channelData),
      platform: "twitch",
    });
    return message;
  } catch (error) {
    console.error("[stream-online] AI announcement failed:", error);
    return `${channelData.displayName} est en live !`;
  }
}

/**
 * Sends a Discord notification when a stream goes live.
 *
 * @param channel - Twitch channel name (lowercase)
 * @param guildId - Discord server of the notification
 * @param channelId - Discord channel of the notification
 * @param roleId - Discord role to mention, or null
 */
async function sendDiscordNotification(
  channel: string,
  guildId: string,
  channelId: string,
  roleId: string | null,
  channelData: ChannelData,
) {
  if (!channelData) {
    console.error(`[stream-online] Channel data not found for ${channel}`);
    return;
  }

  const message = await writeAnnouncement(channel, channelData);

  // Create Discord embed with stream information and send notification
  const embed = buildDiscordEmbed(channel, channelData);
  const sent = await discordBot.say(guildId, channelId, message, [embed], roleId);
  if (!sent) {
    log.error({ user: "EventSub", message: "Live announcement not sent on Discord", channel });
  }
}

/**
 * Builds the event context string for AskOS to generate an appropriate stream announcement.
 *
 * @param channelData - Channel information including display name, game/category, and stream details
 * @returns Prompt string instructing AskOS how to announce the stream
 */
function buildEventData(channelData: ChannelData): string {
  const { displayName, gameName, isGame } = channelData;
  const contentType = isGame ? "game" : "category";

  return isGame
    ? `${displayName} has started the twitch live on the ${contentType} ${gameName}, give us a lot of details including spoils about the played game and encourage us to go see the live`
    : `${displayName} has started the twitch live and is doing ${gameName}, give us details about this streaming content`;
}

/**
 * build Discord Embed
 */

function buildDiscordEmbed(channel: string, channelData: ChannelData): EmbedBuilder {
  const { displayName, profilePictureUrl, title, gameName, gameThumbnail, thumbnail, isGame } = channelData;
  const twitchUrl = `https://www.twitch.tv/${channel}`;

  const embed = new EmbedBuilder()
    .setAuthor(
      profilePictureUrl ? { name: displayName, iconURL: profilePictureUrl, url: twitchUrl } : { name: displayName, url: twitchUrl },
    )
    .setTitle(title || displayName)
    .setURL(twitchUrl)
    .setColor("#9146FF")
    .setThumbnail(gameThumbnail || null)
    .setImage(thumbnail || null)
    .setFooter({
      text: "Twitch",
      iconURL: "https://www.twitch.tv/favicon.ico",
    })
    .setTimestamp();

  if (gameName) {
    embed.addFields({ name: isGame ? "Jeu" : "Catégorie", value: gameName, inline: false });
  }
  return embed;
}
