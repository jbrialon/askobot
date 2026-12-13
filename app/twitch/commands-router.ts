import { Router } from "express";
import config from "../../config.js";
import { commands } from "./commands/index.ts";

const router = Router();

router.get("/", (_req, res) => {
  const channels = config.channels.map((channel) => channel.twitchChannel);

  res.json({
    channels,
    commands: commands.map((command) => ({
      name: command.name,
      aliases: command.aliases ?? [],
      description: command.description,
      usage: command.usage,
      cooldown: command.cooldown ?? 0,
      channels: channels.filter((channel) => !command.excludedChannels?.includes(channel)),
    })),
  });
});

export default router;
