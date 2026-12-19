import { Router } from "express";
import channelStore from "../channels/channel-store.ts";
import { commands } from "./commands/index.ts";

const router = Router();

router.get("/", (_req, res) => {
  const channels = channelStore.getChannels();

  res.json({
    channels: channels.map((channel) => channel.twitchLogin),
    commands: commands.map((command) => ({
      name: command.name,
      aliases: command.aliases ?? [],
      description: command.description,
      usage: command.usage,
      cooldown: command.cooldown ?? 0,
      channels: channels
        .filter((channel) => !channel.disabledCategories.includes(command.category))
        .map((channel) => channel.twitchLogin),
    })),
  });
});

export default router;
