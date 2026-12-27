import "dotenv/config";
import assert from "node:assert/strict";
import { it, mock } from "node:test";
import { setImmediate as nextTick } from "node:timers/promises";
import { Events } from "discord.js";

process.env["DISABLE_BOTS"] = "true";
process.env["APP_ENV"] = "development";
process.env["DEV_CHANNEL"] = "first";

const { dbPool } = await import("../database/index.ts");
const { default: discordBot } = await import("../discord/discord-bot.ts");
const { default: chatBot } = await import("../twitch/chat-bot.ts");
const { apiClient } = await import("../twitch/auth-clients.ts");
const { getChannelData } = await import("../twitch/channel-data.ts");
const { handleChannelUpdate } = await import("../twitch/events/channel-update.ts");

// The test runner fails a test when a rejection or an error event is left unhandled

it("survives a lost database connection", () => {
  assert.doesNotThrow(() => dbPool.emit("error", new Error("terminating connection"), {} as never));
});

it("survives a Discord client error", () => {
  assert.doesNotThrow(() => discordBot["client"].emit(Events.Error, new Error("socket closed")));
});

it("survives a Discord interaction that expired", async () => {
  const reply = mock.fn(async () => {
    throw new Error("Unknown interaction");
  });
  await discordBot["handleInteraction"]({ isChatInputCommand: () => true, commandName: "askobot", reply });

  // The command answers first, then the error message
  assert.equal(reply.mock.callCount(), 2);
});

it("survives a Twitch chat that can't be joined", async () => {
  const join = mock.method(chatBot["chatClient"], "join", async () => {
    throw new Error("Did not receive a reply to join");
  });
  chatBot.addChannel("first");
  await nextTick();

  assert.equal(join.mock.callCount(), 1);
});

it("keeps the new title when the game image can't be fetched", async () => {
  const getGame = mock.method(apiClient.games, "getGameById", async () => {
    throw new Error("Twitch is down");
  });
  await handleChannelUpdate({
    broadcaster_user_login: "first",
    broadcaster_user_name: "First",
    title: "New title",
    category_name: "Chess",
    category_id: "743",
  });

  assert.equal(getGame.mock.callCount(), 1);
  assert.equal((await getChannelData("first"))?.title, "New title");
});
