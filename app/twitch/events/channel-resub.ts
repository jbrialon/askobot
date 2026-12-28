import { resolveEventChannel } from "../dev-channel.ts";
import { log } from "../../log.ts";
import askOS from "../../core/askOS.ts";
import { getChannelData } from "../channel-data.ts";
import chatBot from "../chat-bot.ts";

// Only sent when a viewer shares their resub in the chat
export async function handleChannelResub(event: any) {
  const broadcasterLogin = event.broadcaster_user_login?.toLowerCase() || event.broadcaster_user_name?.toLowerCase();
  const channel = resolveEventChannel(broadcasterLogin);

  const viewer = event.user_name;
  const months = event.cumulative_months;
  const viewerMessage = event.message?.text;

  if (!channel) {
    console.error("[channel-resub] No broadcaster information in event:", event);
    return;
  }

  if (!viewer || !months) {
    console.error("[channel-resub] No viewer or months information in event:", event);
    return;
  }

  log.info({
    user: "EventSub",
    message: `Resub: ${viewer} (${months} months)`,
    channel,
  });

  // Only react to viewers subscribed for 50 months or more
  if (months < 50) {
    return;
  }

  const channelData = await getChannelData(channel);

  if (channelData?.isLive) {
    const messageDetails = viewerMessage ? `, with this message: "${viewerMessage}"` : "";

    const response = await askOS.reactToEvent({
      channel,
      eventType: "a viewer renewed their subscription",
      eventData: `@${viewer} has been subscribed to ${channel} for ${months} months in total${messageDetails}, thank them for their loyalty`,
    });

    if (response?.message) {
      chatBot.say(channel, {
        message: response.message,
        emoji: "💕",
      });
    }
  }
}
