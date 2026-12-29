import "dotenv/config";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { after, before, beforeEach, describe, it } from "node:test";
import express from "express";
import type { Channel, DiscordNotifications } from "../channels/types.ts";

process.env["DISABLE_BOTS"] = "true";
process.env["DISCORD_CLIENT_ID"] ??= "client-id";
process.env["DISCORD_TOKEN"] ??= "token";

const { default: channelStore } = await import("../channels/channel-store.ts");
const { default: discordBot } = await import("../discord/discord-bot.ts");
const { default: discordRouter } = await import("../discord/discord-router.ts");
const { getChannelData, updateChannelData } = await import("../twitch/channel-data.ts");
const { forgetServerEverywhere, linkServer, unlinkServer } = await import("../discord/discord-links.ts");

const SERVER = "100";
let leftServers: string[] = [];

function createChannel(twitchId: string, twitchLogin: string): Channel {
  return {
    twitchId,
    twitchLogin,
    status: "approved",
    maxChar: 300,
    battletag: null,
    disabledCategories: [],
    discordGuilds: [],
    discordNotifications: null,
    overlay: null,
    overlayHidden: false,
    createdAt: new Date(),
  };
}

function findChannel(twitchId: string): Channel {
  const channel = channelStore.findById(twitchId);
  assert.ok(channel);
  return channel;
}

// Nothing is written in the database or sent to Discord
channelStore.updateDiscord = async (twitchId: string, guilds: string[], notifications: DiscordNotifications | null) => {
  const channel = findChannel(twitchId);
  channel.discordGuilds = guilds;
  channel.discordNotifications = notifications;
  return channel;
};
discordBot.leaveServer = async (guildId: string) => {
  leftServers.push(guildId);
};
discordBot.getServer = async (guildId: string) => ({
  id: guildId,
  name: "Test server",
  iconUrl: null,
  addedAt: null,
  channels: [{ id: "201", name: "annonces" }],
  roles: [{ id: "301", name: "@Live" }],
});

beforeEach(() => {
  leftServers = [];
  channelStore.channels = [createChannel("1", "first"), createChannel("2", "second")];
});

describe("Discord links", () => {
  it("gives the server to the first streamer only", async () => {
    await linkServer(findChannel("1"), SERVER);
    await linkServer(findChannel("2"), SERVER);

    assert.deepEqual(findChannel("1").discordGuilds, [SERVER]);
    assert.deepEqual(findChannel("2").discordGuilds, []);
    assert.equal(findChannel("2").discordNotifications?.guildId, SERVER);
    assert.equal(channelStore.findByDiscordGuild(SERVER)?.twitchLogin, "first");
  });

  it("keeps the settings when the same server is added again", async () => {
    findChannel("1").discordNotifications = { guildId: SERVER, channelId: "201" };
    await linkServer(findChannel("1"), SERVER);

    assert.equal(findChannel("1").discordNotifications?.channelId, "201");
  });

  it("hands the server over, then leaves it with the last streamer", async () => {
    await linkServer(findChannel("1"), SERVER);
    await linkServer(findChannel("2"), SERVER);

    await unlinkServer(findChannel("1"));
    assert.deepEqual(leftServers, []);
    assert.equal(channelStore.findByDiscordGuild(SERVER)?.twitchLogin, "second");

    await unlinkServer(findChannel("2"));
    assert.deepEqual(leftServers, [SERVER]);
  });

  it("forgets the server for everyone when the bot is kicked", async () => {
    await linkServer(findChannel("1"), SERVER);
    await linkServer(findChannel("2"), SERVER);
    await forgetServerEverywhere(SERVER);

    for (const channel of channelStore.getAll()) {
      assert.deepEqual(channel.discordGuilds, []);
      assert.equal(channel.discordNotifications, null);
    }
  });
});

describe("Discord routes", () => {
  const realFetch = globalThis.fetch;
  let session: Record<string, unknown> = {};
  let baseUrl = "";
  let server: ReturnType<express.Express["listen"]>;

  before(async () => {
    const app = express();
    app.use(express.json());
    app.use((req, _res, next) => {
      Object.assign(req, { session });
      next();
    });
    app.use("/api/discord", discordRouter);
    server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    baseUrl = `http://localhost:${(server.address() as AddressInfo).port}/api/discord`;

    globalThis.fetch = async (input, options) => {
      if (String(input).startsWith("https://discord.com")) return Response.json({ guild: { id: SERVER } });
      return realFetch(input, options);
    };
  });

  beforeEach(() => {
    session = { twitchId: "1", save: (callback: () => void) => callback() };
  });

  after(() => {
    globalThis.fetch = realFetch;
    server.close();
  });

  async function getRedirect(path: string): Promise<string> {
    const response = await fetch(`${baseUrl}${path}`, { redirect: "manual" });
    return response.headers.get("location") ?? "";
  }

  async function connect(): Promise<string> {
    const authorizeUrl = new URL(await getRedirect("/first/connect"));
    assert.equal(authorizeUrl.searchParams.get("permissions"), "19456");
    return authorizeUrl.searchParams.get("state") ?? "";
  }

  it("links the server Discord gives, not the one in the URL, and only once per state", async () => {
    const state = await connect();
    const callback = `/callback?code=abc&guild_id=999&state=${state}`;

    assert.equal(await getRedirect(callback), "/settings#discord");
    assert.deepEqual(findChannel("1").discordGuilds, [SERVER]);
    assert.equal(await getRedirect(callback), "/settings?error=discord-failed#discord");
  });

  it("refuses a wrong state and handles a cancelled request", async () => {
    await connect();
    assert.equal(await getRedirect("/callback?code=abc&state=wrong"), "/settings?error=discord-failed#discord");

    const state = await connect();
    assert.equal(await getRedirect(`/callback?error=access_denied&state=${state}`), "/settings?error=discord-denied#discord");
    assert.deepEqual(findChannel("1").discordGuilds, []);
  });

  it("only accepts channels of the linked server and channels the user manages", async () => {
    await linkServer(findChannel("1"), SERVER);
    const save = (login: string, channelId: string) =>
      fetch(`${baseUrl}/${login}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channelId, announceLive: true, roleId: null }),
      });

    assert.equal((await save("first", "999")).status, 400);
    assert.equal((await save("second", "201")).status, 403);
    assert.equal((await save("first", "201")).status, 200);
    assert.equal(findChannel("1").discordNotifications?.channelId, "201");
  });

  it("sends the live alert as a test, without notifying the role", async (context) => {
    updateChannelData("first", { title: "My stream" });
    findChannel("1").discordNotifications = { guildId: SERVER, channelId: "201", roleId: "301" };
    const { APP_ENV, APP_URL } = process.env;
    context.after(() => Object.assign(process.env, { APP_ENV, APP_URL }));
    Object.assign(process.env, { APP_ENV: "production", APP_URL: "https://askobot.test" });
    const say = context.mock.method(discordBot, "say", async (..._args: any[]) => true);

    const response = await fetch(`${baseUrl}/first/test`, { method: "POST" });
    assert.equal(response.status, 200);

    const [guildId, channelId, , embeds, roleId, components] = say.mock.calls[0]!.arguments;
    assert.deepEqual([guildId, channelId, roleId], [SERVER, "201", null]);
    assert.equal(embeds[0].toJSON().title, "My stream");
    assert.equal(embeds[0].toJSON().image.url, "https://askobot.test/discord-test-preview.png");
    assert.equal((await getChannelData("first"))?.thumbnail, undefined);
    assert.equal(components[0].toJSON().components[0].url, "https://www.twitch.tv/first");
  });
});
