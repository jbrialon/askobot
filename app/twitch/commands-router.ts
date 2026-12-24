import { Router } from "express";
import { commands } from "./commands/index.ts";

const router = Router();

router.get("/", (_req, res) => {
  res.json({
    commands: commands.map((command) => ({
      name: command.name,
      aliases: command.aliases ?? [],
      description: command.description,
      usage: command.usage,
      cooldown: command.cooldown ?? 0,
    })),
  });
});

export default router;
