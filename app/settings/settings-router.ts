import { Router } from "express";
import { z } from "zod";
import { approveChannel, removeChannel, suspendChannel } from "../channels/channel-lifecycle.ts";
import channelStore from "../channels/channel-store.ts";
import type { Channel, ChannelSettings } from "../channels/types.ts";
import patchRouter from "../battlegrounds/patch-router.ts";
import { findManagedChannel, requireAdmin, requireLogin } from "../auth/access.ts";
import { playExample, sendOverlaySettings } from "../classes/socket.ts";
import { apiClient } from "../twitch/auth-clients.ts";
import { COMMAND_CATEGORIES } from "../twitch/commands/types.ts";

const router = Router();

// Use twurple api to get twitch avatars
async function fetchAvatars(twitchIds: string[]): Promise<Map<string, string>> {
  try {
    const users = await apiClient.users.getUsersByIds(twitchIds);
    return new Map(users.map((user) => [user.id, user.profilePictureUrl]));
  } catch (error) {
    console.error("[Settings] Could not fetch the Twitch avatars:", error);
    return new Map();
  }
}

// Every channel, pending ones included, for the admin list
router.get("/admin/channels", requireLogin, requireAdmin, async (_req, res) => {
  const channels = channelStore.getAll();
  const avatars = await fetchAvatars(channels.map((channel) => channel.twitchId));

  res.json(
    channels.map((channel) => ({
      twitchId: channel.twitchId,
      login: channel.twitchLogin,
      avatarUrl: avatars.get(channel.twitchId) ?? null,
      createdAt: channel.createdAt,
      status: channel.status,
      battlegrounds: !channel.disabledCategories.includes("battlegrounds"),
      discord: channel.discordNotifications !== null || channel.discordGuilds.length > 0,
      maxChar: channel.maxChar,
      battletag: channel.battletag,
    })),
  );
});

const statusSchema = z.object({
  status: z.enum(["pending", "approved"]),
});

// Pending = blocked
router.put("/admin/channels/:twitchId/status", requireLogin, requireAdmin, async (req, res) => {
  const parsed = statusSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid status", issues: parsed.error.issues });
    return;
  }

  const twitchId = String(req.params["twitchId"]);

  try {
    const updatedChannel = parsed.data.status === "approved" ? await approveChannel(twitchId) : await suspendChannel(twitchId);
    if (!updatedChannel) {
      res.status(404).json({ error: "Unknown channel" });
      return;
    }
    res.json({ status: updatedChannel.status });
  } catch (error) {
    console.error("[Settings] Could not change the channel status:", error);
    res.status(500).json({ error: "Could not change the status" });
  }
});

router.delete("/admin/channels/:twitchId", requireLogin, requireAdmin, async (req, res) => {
  try {
    const channel = await removeChannel(String(req.params["twitchId"]), "removed from the admin");
    if (!channel) {
      res.status(404).json({ error: "Unknown channel" });
      return;
    }
    res.status(204).end();
  } catch (error) {
    console.error("[Settings] Could not remove the channel:", error);
    res.status(500).json({ error: "Could not remove the channel" });
  }
});

router.use("/admin/patch", requireLogin, requireAdmin, patchRouter);

const settingsSchema = z.object({
  maxChar: z.number().int().min(50).max(500),
  battletag: z
    .string()
    .trim()
    .max(32)
    .transform((battletag) => battletag || null)
    .nullable(),
  disabledCategories: z.array(z.enum(COMMAND_CATEGORIES)).transform((categories) => Array.from(new Set(categories))),
  overlayHidden: z.boolean(),
});

const anchorSchema = z.object({
  right: z.number().min(0).max(100),
  bottom: z.number().min(0).max(100),
});

const placementSchema = z.object({
  overlay: z
    .object({
      position: anchorSchema,
      lookAt: anchorSchema,
      scale: z.number().min(0.5).max(2).optional(),
    })
    .nullable(),
});

function toSettings(channel: Channel): ChannelSettings {
  return {
    maxChar: channel.maxChar,
    battletag: channel.battletag,
    disabledCategories: channel.disabledCategories,
    overlayHidden: channel.overlayHidden,
  };
}

router.get("/:channel", requireLogin, async (req, res) => {
  const channel = findManagedChannel(req, res);
  if (!channel) return;

  const avatars = await fetchAvatars([channel.twitchId]);
  res.json(Object.assign(toSettings(channel), { avatarUrl: avatars.get(channel.twitchId) ?? null }));
});

router.put("/:channel", requireLogin, async (req, res) => {
  const channel = findManagedChannel(req, res);
  if (!channel) return;

  const parsed = settingsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid settings", issues: parsed.error.issues });
    return;
  }

  try {
    const updatedChannel = await channelStore.updateSettings(channel.twitchId, parsed.data);
    if (!updatedChannel) {
      res.status(404).json({ error: "Unknown channel" });
      return;
    }
    sendOverlaySettings(updatedChannel);
    res.json(toSettings(updatedChannel));
  } catch (error) {
    console.error("[Settings] Could not save the settings:", error);
    res.status(500).json({ error: "Could not save the settings" });
  }
});

router.put("/:channel/placement", requireLogin, async (req, res) => {
  const channel = findManagedChannel(req, res);
  if (!channel) return;

  const parsed = placementSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid placement", issues: parsed.error.issues });
    return;
  }

  try {
    const updatedChannel = await channelStore.updateOverlay(channel.twitchId, parsed.data.overlay);
    if (!updatedChannel) {
      res.status(404).json({ error: "Unknown channel" });
      return;
    }
    sendOverlaySettings(updatedChannel);
    res.json({ overlay: updatedChannel.overlay });
  } catch (error) {
    console.error("[Settings] Could not save the placement:", error);
    res.status(500).json({ error: "Could not save the placement" });
  }
});

// Plays the example interaction on the overlays opened in OBS
router.post("/:channel/example", requireLogin, (req, res) => {
  const channel = findManagedChannel(req, res);
  if (!channel) return;

  res.json({ sent: playExample(channel.twitchLogin) });
});

export default router;
