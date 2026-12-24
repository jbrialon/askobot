import { Router, type Request, type Response } from "express";
import { z } from "zod";
import channelStore from "../channels/channel-store.ts";
import type { Channel, ChannelSettings } from "../channels/types.ts";
import { getManagedChannels, requireLogin } from "../auth/access.ts";
import { COMMAND_CATEGORIES } from "../twitch/commands/types.ts";

const router = Router();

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

function toSettings(channel: Channel): ChannelSettings {
  return {
    maxChar: channel.maxChar,
    battletag: channel.battletag,
    disabledCategories: channel.disabledCategories,
    overlayHidden: channel.overlayHidden,
  };
}

// The channel from the URL, only if the logged-in user manages it
function findManagedChannel(req: Request, res: Response): Channel | undefined {
  const channel = channelStore.findByLogin(req.params["channel"]);
  const managedLogins = getManagedChannels(req.session.twitchId!);

  if (!channel || !managedLogins.includes(channel.twitchLogin)) {
    res.status(403).json({ error: "Not your channel" });
    return undefined;
  }
  return channel;
}

router.get("/:channel", requireLogin, (req, res) => {
  const channel = findManagedChannel(req, res);
  if (!channel) return;

  res.json(toSettings(channel));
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
    res.json(toSettings(updatedChannel));
  } catch (error) {
    console.error("[Settings] Could not save the settings:", error);
    res.status(500).json({ error: "Could not save the settings" });
  }
});

export default router;
