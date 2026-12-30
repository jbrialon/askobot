import { resolveEventChannel } from "../dev-channel.ts";
import { log } from "../../log.ts";
import askOS from "../../core/askOS.ts";
import chatBot from "../chat-bot.ts";
import { setStreamOffline } from "../channel-data.ts";
import channelStore from "../../channels/channel-store.ts";
import { endSessionRank, describeSessionRank } from "../../battlegrounds/session-rank.ts";

const EVENT_STREAM_OFFLINE = "stream.offline";

export async function handleStreamOffline(event: any) {
  const broadcasterLogin = event.broadcaster_user_login.toLowerCase() || event.broadcaster_user_name?.toLowerCase();
  const channel = resolveEventChannel(broadcasterLogin);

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

  await sendEndMessage(channel, event.broadcaster_user_name || channel);
}

async function sendEndMessage(channel: string, streamerName: string) {
  const sessionRecap = await getSessionRecap(channel);
  const eventData = sessionRecap
    ? `${streamerName} just ended the stream. First announce that the live is over, then add a short sarcastic comment to ${streamerName} about their Battlegrounds EU solo session. ${streamerName} played these games, not you: never talk about yourself, your capabilities or an AI. Use these exact numbers: ${sessionRecap}`
    : `${streamerName} just ended the stream. Generate a system like message that the live is over and the session recording is saved, mimic the sound of a cassette recorder that stops, in French say "cassette" and never "tape"`;

  try {
    const response = await askOS.reactToEvent({
      channel,
      eventType: EVENT_STREAM_OFFLINE,
      eventData,
      platform: "twitch",
    });

    if (response?.message) {
      chatBot.say(channel, { message: response.message, emoji: "📼" });
    }
  } catch (error) {
    console.error("[stream-offline] End message failed:", error);
  }
}

async function getSessionRecap(channel: string): Promise<string | null> {
  const channelConfig = channelStore.findByLogin(channel);
  if (!channelConfig?.battletag) return null;

  try {
    const sessionRank = await endSessionRank(channel, channelConfig.battletag);
    // Same rating means no Battlegrounds game this stream, nothing to recap
    if (!sessionRank || sessionRank.start.rating === sessionRank.end.rating) return null;
    return describeSessionRank(sessionRank);
  } catch (error) {
    // The end of the live is still announced without the recap
    console.error("[stream-offline] Session recap failed:", error);
    return null;
  }
}
