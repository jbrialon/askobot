import "dotenv/config";
import type { HelixEventSubSubscription, HelixEventSubSubscriptionStatus } from "@twurple/api";
import { apiClient } from "./auth-clients.ts";
import { log } from "../log.ts";
import channelStore from "../channels/channel-store.ts";

const WEBHOOK_URL = `${process.env["APP_URL"]}/eventsub`;
const WEBHOOK_SECRET = process.env["TWITCH_EVENTSUB_SECRET"];

if (!WEBHOOK_SECRET) {
  throw new Error("TWITCH_EVENTSUB_SECRET environment variable must be set");
}

const CHECK_INTERVAL = 6 * 60 * 60 * 1000;

const ACTIVE_STATUSES: HelixEventSubSubscriptionStatus[] = ["enabled", "webhook_callback_verification_pending"];

// One subscription for the whole app: Twitch tells us when any streamer removes Askobot from their connections
async function setupRevokeSubscription(activeSubscriptions: HelixEventSubSubscription[]) {
  const alreadyExists = activeSubscriptions.some((subscription) => subscription.type === "user.authorization.revoke");
  if (alreadyExists) return;

  await apiClient.eventSub.subscribeToUserAuthorizationRevokeEvents(process.env["TWITCH_CLIENT_ID"]!, {
    method: "webhook",
    callback: WEBHOOK_URL,
    secret: WEBHOOK_SECRET!,
  });
  console.log("Created subscription: user.authorization.revoke");
}

export async function setupEventSubSubscriptions() {
  try {
    // Every page, a single call only returns the first 100 subscriptions
    const allSubscriptions = await apiClient.eventSub.getSubscriptionsPaginated().getAll();
    const activeSubscriptions = allSubscriptions.filter((subscription) => ACTIVE_STATUSES.includes(subscription.status));
    const deadSubscriptions = allSubscriptions.filter((subscription) => !ACTIVE_STATUSES.includes(subscription.status));
    console.log(`Found ${activeSubscriptions.length} active and ${deadSubscriptions.length} dead EventSub subscriptions`);

    // Dead ones go away, so a streamer who comes back gets new subscriptions instead of the revoked ones
    for (const subscription of deadSubscriptions) {
      await apiClient.eventSub.deleteSubscription(subscription.id).catch((error) => {
        console.error(`Failed to delete dead subscription ${subscription.type} (${subscription.status}):`, error.message);
      });
    }

    try {
      await setupRevokeSubscription(activeSubscriptions);
    } catch (error: any) {
      console.error("Failed to create the user.authorization.revoke subscription:", error.message);
    }

    for (const channel of channelStore.getChannels()) {
      const channelName = channel.twitchLogin;
      const broadcasterId = channel.twitchId;

      try {
        console.log(`Setting up EventSub subscriptions for ${channelName} (${broadcasterId})`);

        const subscriptionTypes = [
          { type: "channel.follow", version: "2" },
          { type: "channel.subscribe", version: "1" },
          { type: "channel.subscription.gift", version: "1" },
          { type: "channel.subscription.message", version: "1" },
          { type: "channel.cheer", version: "1" },
          { type: "channel.raid", version: "1" },
          { type: "channel.chat.notification", version: "1" },
          { type: "stream.online", version: "1" },
          { type: "stream.offline", version: "1" },
          { type: "channel.update", version: "2" },
          { type: "channel.channel_points_custom_reward_redemption.add", version: "1" },
          { type: "channel.channel_points_custom_reward_redemption.update", version: "1" },
        ];

        for (const subscription of subscriptionTypes) {
          const existingSubscription = activeSubscriptions.find((sub) => {
            if (sub.type !== subscription.type) return false;
            if (subscription.type === "channel.raid") {
              return sub.condition["to_broadcaster_user_id"] === broadcasterId;
            }
            return sub.condition["broadcaster_user_id"] === broadcasterId;
          });

          if (existingSubscription) {
            console.log(`Subscription already exists: ${subscription.type} for ${channelName}`);
            continue;
          }

          try {
            // Create the subscription
            let condition: any = { broadcaster_user_id: broadcasterId };

            // Special conditions for different subscription types
            if (subscription.type === "channel.follow") {
              condition.moderator_user_id = broadcasterId;
            } else if (subscription.type === "channel.raid") {
              condition = { to_broadcaster_user_id: broadcasterId };
            } else if (subscription.type === "channel.chat.notification") {
              condition.user_id = process.env["TWITCH_BOT_ID"];
            }

            const result = await apiClient.eventSub.createSubscription(subscription.type, subscription.version, condition, {
              method: "webhook",
              callback: WEBHOOK_URL,
              secret: WEBHOOK_SECRET!,
            });

            log.info({
              user: "EventSub",
              message: `Created subscription: ${subscription.type} for channel ${channelName}`,
              channel: channelName,
            });

            console.log(`Created subscription: ${subscription.type} for channel ${channelName} (ID: ${result.id})`);
          } catch (error: any) {
            console.error(`Failed to create subscription ${subscription.type} for channel ${channelName}:`, error.message);
          }
        }
      } catch (error: any) {
        console.error(`Failed to setup subscriptions for ${channelName}:`, error.message);
      }
    }

    console.log("EventSub subscription setup completed");
  } catch (error) {
    console.error("Failed to setup EventSub subscriptions:", error);
    throw error;
  }
}

// Brings back subscriptions Twitch revoked while the app was down and couldn't be told
export function startEventSubCheck() {
  // Development shares the Twitch app with production, so it must not touch its subscriptions
  if (process.env["APP_ENV"] === "development") return;

  const check = () => {
    setupEventSubSubscriptions().catch((error) => {
      console.error("[EventSub] Subscription check failed:", error);
    });
  };

  check();
  setInterval(check, CHECK_INTERVAL);
}

export async function cleanupEventSubSubscriptions() {
  try {
    const subscriptions = await apiClient.eventSub.getSubscriptions();
    console.log(`Found ${subscriptions.data.length} EventSub subscriptions to cleanup`);

    for (const subscription of subscriptions.data) {
      try {
        await apiClient.eventSub.deleteSubscription(subscription.id);
        console.log(`Deleted subscription: ${subscription.type} (ID: ${subscription.id})`);
      } catch (error: any) {
        console.error(`Failed to delete subscription ${subscription.id}:`, error.message);
      }
    }

    console.log("EventSub subscription cleanup completed");
  } catch (error) {
    console.error("Failed to cleanup EventSub subscriptions:", error);
  }
}
