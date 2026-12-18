import { log } from "../../log.ts";
import askOS from "../../core/askOS.ts";
import chatBot from "../chat-bot.ts";
import { setStreamOffline } from "../channel-data.ts";
import config from "../../../config.js";
import { endSessionRank, describeSessionRank } from "../../battlegrounds/session-rank.ts";

const EVENT_STREAM_OFFLINE = "stream.offline";

export async function handleStreamOffline(event: any) {
  const broadcasterLogin = event.broadcaster_user_login.toLowerCase() || event.broadcaster_user_name?.toLowerCase();
  const channel = broadcasterLogin === "testbroadcaster" ? "askowbol" : broadcasterLogin;

  if (!channel) {
    console.error("[stream-offline] No broadcaster information in event:", event);
    return;
  }

  // Update channel data with stream offline status
  setStreamOffline(channel);

  log.info({
    user: "EventSub",
    message: `Stream offline: ${event.broadcaster_user_name}`,
    channel: channel,
  });

  await sendSessionRecap(channel, event.broadcaster_user_name || channel);
}

/**
 * Posts a sarcastic recap of the streamer's rank over the session, if it was on the leaderboard at the start
 */
async function sendSessionRecap(channel: string, streamerName: string) {
  const channelConfig = config.channels.find((channelEntry) => channelEntry.twitchChannel === channel);
  if (!channelConfig?.battletag) return;

  try {
    const sessionRank = await endSessionRank(channel, channelConfig.battletag);
    // Same rating means no Battlegrounds game this stream, nothing to recap
    if (!sessionRank || sessionRank.start.rating === sessionRank.end.rating) return;

    const response = await askOS.reactToEvent({
      channel,
      eventType: EVENT_STREAM_OFFLINE,
      eventData: `${streamerName} just ended the stream. Battlegrounds EU solo session recap: ${describeSessionRank(sessionRank)}. Make a short sarcastic comment about this session, using these exact numbers`,
      platform: "twitch",
    });

    if (response?.message) {
      chatBot.say(channel, { message: response.message, emoji: "📼" });
    }
  } catch (error) {
    console.error("[stream-offline] Session recap failed:", error);
  }
}
