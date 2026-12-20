import channelStore from "./channel-store.ts";
import type { Channel, ChannelStatus } from "./types.ts";
import chatBot from "../twitch/chat-bot.ts";
import { setupEventSubSubscriptions } from "../twitch/eventsub-setup.ts";
import { log } from "../log.ts";

// Called after the Twitch OAuth: a new streamer gets Askobot right away, a channel set to pending stays pending
export async function requestChannel(twitchId: string, twitchLogin: string): Promise<ChannelStatus> {
  const previousChannel = channelStore.findById(twitchId);
  const channel = await channelStore.save(twitchId, twitchLogin);

  if (channel.status === "pending") {
    return channel.status;
  }

  if (!previousChannel) {
    log.info({
      user: "<:askobot:1417924303755935754> New Channel <:askobot:1417924303755935754>",
      message: `**${channel.twitchLogin}** added Askobot to their Twitch Channel`,
      channel: channel.twitchLogin,
    });
    chatBot.addChannel(channel.twitchLogin);
  }

  // The streamer renamed their channel, so the bot moves to the new chat
  if (previousChannel && previousChannel.twitchLogin !== channel.twitchLogin) {
    chatBot.removeChannel(previousChannel.twitchLogin);
    chatBot.addChannel(channel.twitchLogin);
  }

  await setupEventSubSubscriptions();
  return channel.status;
}

export async function approveChannel(twitchId: string): Promise<Channel | undefined> {
  const channel = await channelStore.setStatus(twitchId, "approved");
  if (!channel) return undefined;

  chatBot.addChannel(channel.twitchLogin);
  await setupEventSubSubscriptions();
  log.success({ user: "Channels", message: `${channel.twitchLogin} approved`, channel: channel.twitchLogin });
  return channel;
}

// The row stays, but the bot leaves the chat and ignores the channel's events until it's approved again
export async function suspendChannel(twitchId: string): Promise<Channel | undefined> {
  const channel = await channelStore.setStatus(twitchId, "pending");
  if (!channel) return undefined;

  chatBot.removeChannel(channel.twitchLogin);
  log.warn({ user: "Channels", message: `${channel.twitchLogin} set back to pending`, channel: channel.twitchLogin });
  return channel;
}

// Start from scratch: the row, its interactions, and the bot leaves the chat
export async function removeChannel(twitchId: string, reason: string): Promise<Channel | undefined> {
  const channel = await channelStore.remove(twitchId);
  if (!channel) return undefined;

  if (channel.status === "approved") {
    chatBot.removeChannel(channel.twitchLogin);
  }
  log.warn({ user: "Channels", message: `${channel.twitchLogin} removed (${reason})`, channel: channel.twitchLogin });
  return channel;
}
