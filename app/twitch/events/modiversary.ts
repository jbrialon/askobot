import { resolveEventChannel } from "../dev-channel.ts";
import { log } from "../../log.ts";
import askOS from "../../core/askOS.ts";
import { getChannelData } from "../channel-data.ts";
import chatBot from "../chat-bot.ts";

export async function handleModiversary(event: any) {
  const broadcasterLogin = event.broadcaster_user_login?.toLowerCase() || event.broadcaster_user_name?.toLowerCase();
  const channel = resolveEventChannel(broadcasterLogin);

  const moderator = event.chatter_user_name;
  const months = event.modiversary?.months;
  const moderatorMessage = event.message?.text;

  if (!channel) {
    console.error("[modiversary] No broadcaster information in event:", event);
    return;
  }

  if (!moderator || !months) {
    console.error("[modiversary] No moderator or months information in event:", event);
    return;
  }

  log.info({
    user: "EventSub",
    message: `Modiversary: ${moderator} (${months} months)`,
    channel,
  });

  const channelData = await getChannelData(channel);

  if (channelData?.isLive) {
    const messageDetails = moderatorMessage ? `, with this message: "${moderatorMessage}"` : "";

    const response = await askOS.reactToEvent({
      channel,
      eventType: "a moderator celebrates their anniversary as a moderator",
      eventData: `@${moderator} has been a moderator of ${channel} for ${months} months${messageDetails}, thank them for their work with friendly sarcasm, like being surprised that a robot hasn't replaced them yet`,
    });

    if (response?.message) {
      chatBot.say(channel, {
        message: response.message,
        emoji: "🛡️",
      });
    }
  }
}
