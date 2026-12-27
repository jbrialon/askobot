import "dotenv/config";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { after, before, beforeEach, describe, it } from "node:test";
import express from "express";
import type { Channel, ChannelStatus } from "../channels/types.ts";

const ADMIN_ID = "admin";

process.env["DISABLE_BOTS"] = "true";
process.env["DISCORD_CLIENT_ID"] ??= "client-id";
process.env["DISCORD_TOKEN"] ??= "token";
process.env["TWITCH_EVENTSUB_SECRET"] ??= "secret";
process.env["ADMIN_TWITCH_ID"] = ADMIN_ID;

const { default: channelStore } = await import("../channels/channel-store.ts");
const { default: chatBot } = await import("../twitch/chat-bot.ts");
const { apiClient } = await import("../twitch/auth-clients.ts");
const { default: settingsRouter } = await import("../settings/settings-router.ts");

let joinedChats: string[] = [];
let leftChats: string[] = [];
let createdSubscriptions: string[] = [];
let isTwitchDown = false;
let sessionTwitchId = ADMIN_ID;

function createChannel(twitchId: string, twitchLogin: string, status: ChannelStatus): Channel {
  return {
    twitchId,
    twitchLogin,
    status,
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

// Nothing is written in the database or sent to Twitch
channelStore.setStatus = async (twitchId: string, status: ChannelStatus) => {
  const channel = channelStore.findById(twitchId);
  if (channel) channel.status = status;
  return channel;
};
channelStore.remove = async (twitchId: string) => {
  const removedChannel = channelStore.findById(twitchId);
  channelStore.channels = channelStore.channels.filter((channel) => channel.twitchId !== twitchId);
  return removedChannel;
};
chatBot.addChannel = (login: string) => {
  joinedChats.push(login);
};
chatBot.removeChannel = (login: string) => {
  leftChats.push(login);
};
const fakeEventSub = {
  getSubscriptionsPaginated: () => ({
    getAll: async () => {
      if (isTwitchDown) throw new Error("Twitch is down");
      return [];
    },
  }),
  subscribeToUserAuthorizationRevokeEvents: async () => undefined,
  createSubscription: async (type: string) => {
    createdSubscriptions.push(type);
    return { id: type };
  },
};
Object.defineProperty(apiClient, "eventSub", { value: fakeEventSub });

describe("Admin channel actions", () => {
  let server: ReturnType<express.Express["listen"]>;
  let baseUrl = "";

  before(async () => {
    const app = express();
    app.use(express.json());
    app.use((req, _res, next) => {
      req.session = { twitchId: sessionTwitchId } as typeof req.session;
      next();
    });
    app.use(settingsRouter);
    server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    baseUrl = `http://localhost:${(server.address() as AddressInfo).port}/admin/channels`;
  });

  after(() => server.close());

  beforeEach(() => {
    joinedChats = [];
    leftChats = [];
    createdSubscriptions = [];
    isTwitchDown = false;
    sessionTwitchId = ADMIN_ID;
    channelStore.channels = [createChannel("1", "first", "approved")];
  });

  function putStatus(twitchId: string, status: string): Promise<Response> {
    return fetch(`${baseUrl}/${twitchId}/status`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
  }

  it("blocks the last channel, then lets the admin approve it again", async () => {
    assert.equal((await putStatus("1", "pending")).status, 200);
    assert.equal(channelStore.findById("1")?.status, "pending");
    assert.deepEqual(leftChats, ["first"]);

    assert.equal((await putStatus("1", "approved")).status, 200);
    assert.equal(channelStore.findById("1")?.status, "approved");
    assert.deepEqual(joinedChats, ["first"]);
  });

  it("sets up EventSub on the second try when Twitch was down", async () => {
    channelStore.channels = [createChannel("1", "first", "pending")];
    isTwitchDown = true;
    assert.equal((await putStatus("1", "approved")).status, 500);
    assert.equal(createdSubscriptions.length, 0);

    isTwitchDown = false;
    assert.equal((await putStatus("1", "approved")).status, 200);
    assert.ok(createdSubscriptions.includes("stream.online"));
  });

  it("deletes a channel", async () => {
    assert.equal((await fetch(`${baseUrl}/1`, { method: "DELETE" })).status, 204);
    assert.equal(channelStore.findById("1"), undefined);
    assert.deepEqual(leftChats, ["first"]);
  });

  it("refuses an unknown status or channel", async () => {
    assert.equal((await putStatus("1", "banned")).status, 400);
    assert.equal((await putStatus("999", "pending")).status, 404);
    assert.equal((await fetch(`${baseUrl}/999`, { method: "DELETE" })).status, 404);
  });

  it("refuses a streamer who isn't the admin", async () => {
    sessionTwitchId = "1";
    assert.equal((await putStatus("1", "pending")).status, 403);
    assert.equal((await fetch(`${baseUrl}/1`, { method: "DELETE" })).status, 403);
    assert.equal(channelStore.findById("1")?.status, "approved");
  });
});
