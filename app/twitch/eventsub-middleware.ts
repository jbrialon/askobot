import type { Request, Response } from "express";
import { log } from "../log.ts";
import crypto from "crypto";

import { handleStreamOnline } from "./events/stream-online.ts";
import { handleStreamOffline } from "./events/stream-offline.ts";
import { handleChannelPointReward } from "./events/channel-point-reward.ts";
import { handleChannelUpdate } from "./events/channel-update.ts";
import { handleChannelRaid } from "./events/channel-raid.ts";
import { handleChannelResub } from "./events/channel-resub.ts";
import { handleGiftSubs } from "./events/gift-subs.ts";
import { handleModiversary } from "./events/modiversary.ts";
import { handleWatchStreak } from "./events/watch-streak.ts";
import { resolveEventChannel } from "./dev-channel.ts";
import { setupEventSubSubscriptions } from "./eventsub-setup.ts";
import { retry } from "../utils/utils.ts";
import channelStore from "../channels/channel-store.ts";
import { handleRevokedAuthorization } from "../channels/channel-lifecycle.ts";

interface EventSubEvent {
  subscription: {
    id: string;
    type: string;
    status?: string;
    version: string;
    condition: any;
    transport: {
      method: string;
      callback: string;
    };
    created_at: string;
  };
  event?: any;
  challenge?: string;
}

// https://dev.twitch.tv/docs/eventsub "Handling duplicate events"
// Track processed messages to prevent duplicate event handling
const processedMessageIds = new Set<string>();
const MESSAGE_ID_EXPIRY = 10 * 60 * 1000; // 10 minutes

const REVOKE_ATTEMPTS = 3;
const REVOKE_RETRY_DELAY = 10 * 1000;

function isFromTwitch(req: Request): boolean {
  const signature = req.headers["twitch-eventsub-message-signature"];
  if (!Buffer.isBuffer(req.body) || typeof signature !== "string") return false;

  const expectedSignature = crypto
    .createHmac("sha256", process.env["TWITCH_EVENTSUB_SECRET"]!)
    .update(`${req.headers["twitch-eventsub-message-id"]}${req.headers["twitch-eventsub-message-timestamp"]}`)
    .update(req.body)
    .digest("hex");

  const expected = Buffer.from(`sha256=${expectedSignature}`);
  const provided = Buffer.from(signature);
  // timingSafeEqual throws when the lengths are different
  return expected.length === provided.length && crypto.timingSafeEqual(expected, provided);
}

export async function eventSubMiddleware(req: Request, res: Response) {
  try {
    const messageId = req.headers["twitch-eventsub-message-id"] as string;
    const messageType = req.headers["twitch-eventsub-message-type"] as string;

    if (!isFromTwitch(req)) {
      console.error("EventSub signature verification failed");
      res.status(403).send("Forbidden");
      return;
    }

    const eventData = JSON.parse(req.body.toString("utf8")) as EventSubEvent;

    console.log(`EventSub ${messageType} received:`, {
      messageId,
      messageType,
      subscriptionType: eventData.subscription?.type,
      subscriptionId: eventData.subscription?.id,
    });

    // Check for duplicate messages (since Twitch can send the same event multiple times)
    if (messageType === "notification" && processedMessageIds.has(messageId)) {
      console.log(`Duplicate EventSub message ignored: ${messageId}`);
      res.status(204).send();
      return;
    }

    // Handle webhook verification challenge
    if (messageType === "webhook_callback_verification") {
      console.log("EventSub webhook verification challenge received");
      res.status(200).send(eventData.challenge);
      return;
    }

    // Handle subscription revocation
    if (messageType === "revocation") {
      res.status(204).send();
      await handleRevokedSubscription(eventData.subscription);
      return;
    }

    // Handle notification events
    if (messageType === "notification") {
      console.log("EventSub notification received:", {
        type: eventData.subscription.type,
        event: eventData.event,
      });

      // Mark this message as processed
      processedMessageIds.add(messageId);

      // Auto-delete old message ID after 10 minutes
      setTimeout(() => {
        processedMessageIds.delete(messageId);
      }, MESSAGE_ID_EXPIRY);

      res.status(204).send();
      await processNotification(eventData);
      return;
    }

    console.warn("Unknown EventSub message type:", messageType);
    res.status(204).send();
  } catch (error) {
    console.error("Error processing EventSub webhook:", error);
    res.status(500).send("Internal Server Error");
  }
}

async function processNotification(eventData: EventSubEvent) {
  try {
    await handleEventSubNotification(eventData);
  } catch (error) {
    console.error(`[EventSub] ${eventData.subscription.type} failed:`, error);
    log.error({
      user: "EventSub",
      message: `${eventData.subscription.type} failed: ${error instanceof Error ? error.message : String(error)}`,
      channel: eventData.event?.broadcaster_user_login ?? "system",
    });
  }
}

async function handleRevokedSubscription(subscription: EventSubEvent["subscription"]) {
  log.warn({
    user: "EventSub",
    message: `Subscription revoked: ${subscription.type} (${subscription.status})`,
    channel: subscription.condition?.broadcaster_user_id ?? "system",
  });

  // The other reasons come from the streamer or Twitch, creating it again would be refused
  if (subscription.status !== "notification_failures_exceeded") return;

  try {
    await setupEventSubSubscriptions();
  } catch (error) {
    console.error("[EventSub] Could not create the revoked subscription again:", error);
  }
}

async function handleEventSubNotification(eventData: EventSubEvent) {
  const subscriptionType = eventData.subscription.type;
  const event = eventData.event;
  const channel = event?.broadcaster_user_name || event?.broadcaster_user_login;

  // Twitch keeps sending events for a channel set back to pending, they're ignored until it's approved again
  const broadcasterLogin = event?.broadcaster_user_login ?? event?.to_broadcaster_user_login;
  if (broadcasterLogin && !channelStore.findByLogin(resolveEventChannel(broadcasterLogin.toLowerCase()))) {
    console.log(`[EventSub] Ignored ${subscriptionType}, ${broadcasterLogin} is not an approved channel`);
    return;
  }

  switch (subscriptionType) {
    case "channel.follow":
      log.info({
        user: "EventSub",
        message: `Follow: ${event?.user_name}`,
        channel: channel,
      });
      break;

    case "channel.subscribe":
      log.info({
        user: "EventSub",
        message: `Subscribe: ${event?.user_name}`,
        channel: channel,
      });
      break;

    case "channel.subscription.message":
      await handleChannelResub(event);
      break;

    case "channel.subscription.gift":
      await handleGiftSubs(event);
      break;

    case "channel.cheer":
      log.info({
        user: "EventSub",
        message: `Cheer: ${event?.user_name} cheered ${event?.bits} bits`,
        channel: channel,
      });
      break;

    case "channel.raid":
      await handleChannelRaid(event);
      break;

    case "channel.chat.notification":
      if (event?.notice_type === "watch_streak") {
        await handleWatchStreak(event);
      } else if (event?.notice_type === "modiversary") {
        await handleModiversary(event);
      }
      break;

    case "stream.online":
      await handleStreamOnline(event);
      break;

    case "stream.offline":
      await handleStreamOffline(event);
      break;

    case "channel.update":
      await handleChannelUpdate(event);
      break;

    case "channel.channel_points_custom_reward_redemption.add":
      await handleChannelPointReward(event);
      break;

    case "user.authorization.revoke":
      await retry(() => handleRevokedAuthorization(event.user_id), REVOKE_ATTEMPTS, REVOKE_RETRY_DELAY);
      break;

    case "channel.channel_points_custom_reward_redemption.update":
      log.info({
        user: "EventSub",
        message: `Reward update: ${event?.user_name} - ${event?.reward?.title} (${event?.status})`,
        channel: channel,
      });
      break;

    default:
      log.info({
        user: "EventSub",
        message: `Unhandled notification type: ${subscriptionType}`,
        channel: channel,
      });
      break;
  }
}
