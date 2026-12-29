import "dotenv/config";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { afterEach, beforeEach, it, mock } from "node:test";
import { setImmediate as nextTick } from "node:timers/promises";

process.env["DISABLE_BOTS"] = "true";
process.env["APP_ENV"] = "development";

const { default: channelStore } = await import("../channels/channel-store.ts");
const { default: discordBot } = await import("../discord/discord-bot.ts");
const { default: chatBot } = await import("../twitch/chat-bot.ts");
const { default: askOS } = await import("../core/askOS.ts");
const { apiClient } = await import("../twitch/auth-clients.ts");
const { eventSubMiddleware } = await import("../twitch/eventsub-middleware.ts");

const STREAM = { viewers: 3, startDate: new Date(), getThumbnailUrl: () => "https://example.com/live.jpg" };

let streamAnswers: unknown[] = [];
let aiFails = false;
let messageCount = 0;
let discordSay = mock.fn(async (..._args: any[]) => true);

beforeEach(() => {
  mock.timers.enable({ apis: ["setTimeout"] });
  streamAnswers = [STREAM];
  aiFails = false;
  discordSay = mock.fn(async (..._args: any[]) => true);
  discordBot.say = discordSay;

  channelStore.channels = [
    {
      twitchId: "1",
      twitchLogin: "first",
      status: "approved",
      maxChar: 300,
      battletag: null,
      disabledCategories: [],
      discordGuilds: [],
      discordNotifications: { guildId: "100", channelId: "201" },
      overlay: null,
      overlayHidden: false,
      createdAt: new Date(),
    },
  ];

  mock.method(chatBot, "say", () => {});
  mock.method(askOS, "reactToEvent", async () => {
    if (aiFails) throw new Error("Mistral is down");
    return { message: "AI announcement", emotion: "", animation: "" };
  });
  mock.method(apiClient.users, "getUserByName", async () => ({
    id: "1",
    displayName: "First",
    description: "",
    profilePictureUrl: "https://example.com/first.png",
    getStream: async () => (streamAnswers.length > 1 ? streamAnswers.shift() : streamAnswers[0]),
  }));
  mock.method(apiClient.channels, "getChannelInfoById", async () => ({ title: "My stream", gameId: "", gameName: "" }));
});

afterEach(() => {
  mock.timers.reset();
  mock.restoreAll();
});

function sendStreamOnline(messageId = `message-${messageCount++}`, login = "first") {
  const event = {
    subscription: { type: "stream.online" },
    event: { broadcaster_user_login: login, broadcaster_user_name: login, started_at: "now" },
  };
  const body = Buffer.from(JSON.stringify(event));
  const signature = crypto
    .createHmac("sha256", process.env["TWITCH_EVENTSUB_SECRET"]!)
    .update(`${messageId}now${body}`)
    .digest("hex");
  const headers = {
    "twitch-eventsub-message-id": messageId,
    "twitch-eventsub-message-timestamp": "now",
    "twitch-eventsub-message-signature": `sha256=${signature}`,
    "twitch-eventsub-message-type": "notification",
  };
  const statuses: number[] = [];
  const response = {
    status(code: number) {
      statuses.push(code);
      return response;
    },
    send: () => response,
  };
  return { statuses, done: eventSubMiddleware({ headers, body } as never, response as never) };
}

// Moves the fake clock forward until the work is over
async function finish(work: Promise<void>) {
  let isDone = false;
  work.finally(() => (isDone = true));
  for (let step = 0; step < 20 && !isDone; step++) {
    await nextTick();
    mock.timers.tick(10 * 1000);
  }
  assert.ok(isDone);
}

it("answers Twitch before doing the work", async () => {
  const { statuses, done } = sendStreamOnline();
  assert.deepEqual(statuses, [204]);
  assert.equal(discordSay.mock.callCount(), 0);

  await finish(done);
  assert.equal(discordSay.mock.callCount(), 1);
});

it("waits for a stream that Twitch doesn't list yet, and announces it once", async () => {
  streamAnswers = [null, null, STREAM];
  await finish(sendStreamOnline().done);

  assert.equal(discordSay.mock.callCount(), 1);
  const embed = discordSay.mock.calls[0]!.arguments[3][0].toJSON();
  assert.equal(embed.title, "My stream");
  assert.match(embed.image.url, /live\.jpg/);
});

it("adds a button that opens the stream", async () => {
  await finish(sendStreamOnline().done);
  const [button] = discordSay.mock.calls[0]!.arguments[5][0].toJSON().components;
  assert.equal(button.label, "Regarder le live");
  assert.equal(button.url, "https://www.twitch.tv/first");
});

it("still announces the stream when Twitch never lists it", async () => {
  streamAnswers = [null];
  await finish(sendStreamOnline().done);
  assert.equal(discordSay.mock.callCount(), 1);
});

it("still announces a new channel when the whole Twitch API is down", async () => {
  // Never fetched before, so there is no title or avatar to show
  channelStore.channels[0]!.twitchLogin = "newcomer";
  mock.method(apiClient.users, "getUserByName", async () => {
    throw new Error("Twitch is down");
  });
  await finish(sendStreamOnline(undefined, "newcomer").done);
  assert.equal(discordSay.mock.callCount(), 1);
  assert.equal(discordSay.mock.calls[0]!.arguments[3][0].toJSON().title, "newcomer");
});

it("announces with a plain sentence when the AI is down", async () => {
  aiFails = true;
  await finish(sendStreamOnline().done);
  assert.equal(discordSay.mock.calls[0]!.arguments[2], "First est en live !");
});

it("ignores the same event sent twice", async () => {
  await finish(sendStreamOnline("same-id").done);
  await finish(sendStreamOnline("same-id").done);
  assert.equal(discordSay.mock.callCount(), 1);
});
