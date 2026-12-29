import { resolveEventChannel } from "../dev-channel.ts";
import { log } from "../../log.ts";
import askOS from "../../core/askOS.ts";
import { getChannelData } from "../channel-data.ts";
import chatBot from "../chat-bot.ts";

const CLEAR_COUNT =
  'say clearly that they watched this many streams in a row without missing one (in French: "streams d\'affilée"), never give the number alone';

const LOYAL_TONE = "congratulate them warmly for their loyalty";
const SARCASTIC_TONE =
  "tease them with friendly sarcasm about how much time they spend here, like asking if they have a life outside this stream";

// Only sent when a viewer shares their streak in the chat
export async function handleWatchStreak(event: any) {
  const broadcasterLogin = event.broadcaster_user_login?.toLowerCase() || event.broadcaster_user_name?.toLowerCase();
  const channel = resolveEventChannel(broadcasterLogin);

  const viewer = event.chatter_user_name;
  const streakCount = event.watch_streak?.streak_count;
  const viewerMessage = event.message?.text;

  if (!channel) {
    console.error("[watch-streak] No broadcaster information in event:", event);
    return;
  }

  if (!viewer || !streakCount) {
    console.error("[watch-streak] No viewer or streak information in event:", event);
    return;
  }

  log.info({
    user: "EventSub",
    message: `Watch streak: ${viewer} watched ${streakCount} streams in a row`,
    channel,
  });

  // Only react to streaks of 50 streams or more
  if (streakCount < 50) {
    return;
  }

  const channelData = await getChannelData(channel);

  if (channelData?.isLive) {
    const messageDetails = viewerMessage ? `, with this message: "${viewerMessage}"` : "";

    const tone = Math.random() < 0.5 ? LOYAL_TONE : SARCASTIC_TONE;

    const response = await askOS.reactToEvent({
      channel,
      eventType: "a viewer shared their watch streak",
      eventData: `@${viewer} has watched ${streakCount} streams of ${channel} in a row${messageDetails}, ${CLEAR_COUNT}, and ${tone}`,
    });

    if (response?.message) {
      chatBot.say(channel, {
        message: response.message,
        emoji: "🔥",
      });
    }
  }
}
