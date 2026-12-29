import { randomBytes } from "node:crypto";
import { Router, type Request, type RequestHandler, type Response } from "express";
import { z } from "zod";
import { findManagedChannel, getManagedChannels, requireLogin } from "../auth/access.ts";
import channelStore from "../channels/channel-store.ts";
import type { Channel } from "../channels/types.ts";
import { getChannelData, type ChannelData } from "../twitch/channel-data.ts";
import { getLink, linkServer, saveLinkSettings, unlinkServer } from "./discord-links.ts";
import { fetchAddedGuildId, getAuthorizeUrl } from "./discord-oauth.ts";
import { sendLiveAlert } from "./live-alert.ts";

const router = Router();

const discordSettingsSchema = z.object({
  channelId: z.string().nullable(),
  announceLive: z.boolean(),
  roleId: z.string().nullable(),
});

// Discord downloads the image itself, so it can't come from localhost
function withTestPreview(channelData: ChannelData): ChannelData {
  if (process.env["APP_ENV"] === "development") return channelData;
  return { ...channelData, thumbnail: `${process.env["APP_URL"]}/discord-test-preview.png` };
}

type ChannelHandler = (req: Request, res: Response, channel: Channel) => Promise<void>;

function withChannel(handler: ChannelHandler): RequestHandler {
  return async (req, res) => {
    const channel = findManagedChannel(req, res);
    if (!channel) return;

    try {
      await handler(req, res, channel);
    } catch (error) {
      console.error("[Discord] Request failed:", error);
      res.status(500).json({ error: "Discord request failed" });
    }
  };
}

function redirectWithError(res: Response, error: "discord-denied" | "discord-failed"): void {
  res.redirect(`/settings?error=${error}#discord`);
}

router.get("/callback", async (req, res) => {
  const { code, state, error } = req.query;
  const request = req.session.discordRequest;

  delete req.session.discordRequest;

  if (!request || state !== request.state) {
    redirectWithError(res, "discord-failed");
    return;
  }
  if (error) {
    redirectWithError(res, "discord-denied");
    return;
  }

  const channel = channelStore.findByLogin(request.channel);
  const managedLogins = req.session.twitchId ? getManagedChannels(req.session.twitchId) : [];
  if (typeof code !== "string" || !channel || !managedLogins.includes(channel.twitchLogin)) {
    redirectWithError(res, "discord-failed");
    return;
  }

  try {
    await linkServer(channel, await fetchAddedGuildId(code));
    res.redirect("/settings#discord");
  } catch (linkError) {
    console.error("[Discord] Could not link the server:", linkError);
    redirectWithError(res, "discord-failed");
  }
});

router.get(
  "/:channel",
  requireLogin,
  withChannel(async (_req, res, channel) => {
    res.json({ link: await getLink(channel) });
  }),
);

router.get(
  "/:channel/connect",
  requireLogin,
  withChannel(async (req, res, channel) => {
    const state = randomBytes(32).toString("hex");
    req.session.discordRequest = { state, channel: channel.twitchLogin };

    req.session.save((saveError) => {
      if (saveError) {
        console.error("[Discord] Could not save the session:", saveError);
        redirectWithError(res, "discord-failed");
        return;
      }
      res.redirect(getAuthorizeUrl(state));
    });
  }),
);

router.put(
  "/:channel",
  requireLogin,
  withChannel(async (req, res, channel) => {
    const parsed = discordSettingsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid settings", issues: parsed.error.issues });
      return;
    }

    const link = await getLink(channel);
    if (!link) {
      res.status(404).json({ error: "No Discord server" });
      return;
    }

    const { channelId, roleId } = parsed.data;
    const hasChannel = channelId === null || link.server.channels.some((textChannel) => textChannel.id === channelId);
    const hasRole = roleId === null || link.server.roles.some((role) => role.id === roleId);
    if (!hasChannel || !hasRole) {
      res.status(400).json({ error: "Unknown Discord channel or role" });
      return;
    }

    await saveLinkSettings(channel, link.server.id, parsed.data);
    res.json({ link: { server: link.server, settings: parsed.data } });
  }),
);

router.delete(
  "/:channel",
  requireLogin,
  withChannel(async (_req, res, channel) => {
    await unlinkServer(channel);
    res.json({ ok: true });
  }),
);

router.post(
  "/:channel/test",
  requireLogin,
  withChannel(async (_req, res, channel) => {
    const notifications = channel.discordNotifications;
    if (!notifications?.channelId) {
      res.status(400).json({ error: "No Discord channel selected" });
      return;
    }

    const channelData = await getChannelData(channel.twitchLogin);
    if (!channelData) {
      res.status(502).json({ error: "Twitch data not available" });
      return;
    }

    const message = `<:askobot:1417924303755935754> Test réussi ! Voici à quoi ressembleront les annonces de live de ${channelData.displayName}.`;
    const sent = await sendLiveAlert(notifications.guildId, notifications.channelId, message, withTestPreview(channelData));
    if (!sent) {
      res.status(502).json({ error: "Discord refused the message" });
      return;
    }
    res.json({ sent });
  }),
);

export default router;
