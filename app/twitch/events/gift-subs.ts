import { resolveEventChannel } from "../dev-channel.ts";
import { log } from "../../log.ts";
import askOS from "../../core/askOS.ts";
import { getChannelData } from "../channel-data.ts";
import chatBot from "../chat-bot.ts";

// Sent once per gift whatever the number of subs in it
export async function handleGiftSubs(event: any) {
  const broadcasterLogin = event.broadcaster_user_login?.toLowerCase() || event.broadcaster_user_name?.toLowerCase();
  const channel = resolveEventChannel(broadcasterLogin);

  // An anonymous gift has no user name
  const gifter = event.user_name ? `@${event.user_name}` : "An anonymous viewer";
  const total = event.total;
  const cumulativeTotal = event.cumulative_total;

  if (!channel) {
    console.error("[gift-subs] No broadcaster information in event:", event);
    return;
  }

  if (!total) {
    console.error("[gift-subs] No number of subs in event:", event);
    return;
  }

  log.info({
    user: "EventSub",
    message: `Gift subscription: ${gifter} gifted ${total}`,
    channel,
  });

  // Only react to gifts of 20 subs or more
  if (total < 20) {
    return;
  }

  const channelData = await getChannelData(channel);

  if (channelData?.isLive) {
    // Missing when the viewer doesn't share it
    const cumulativeDetails = cumulativeTotal ? ` (${cumulativeTotal} in total since the beginning)` : "";

    const response = await askOS.reactToEvent({
      channel,
      eventType: "a viewer gifted subscriptions to the community",
      eventData: `${gifter} has just gifted ${total} subs to the community of ${channel}${cumulativeDetails}, thank them sincerely for this huge generosity, with a touch of humor`,
    });

    if (response?.message) {
      chatBot.say(channel, {
        message: response.message,
        emoji: "🎁",
      });
    }
  }
}
