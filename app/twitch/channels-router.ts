import { Router } from "express";
import { findChannel } from "./channels.ts";

const router = Router();

router.get("/:channel", (req, res) => {
  const channel = findChannel(req.params.channel);

  if (!channel) {
    res.status(404).json({ error: "Unknown channel" });
    return;
  }

  res.json({ channel: channel.twitchChannel });
});

export default router;
