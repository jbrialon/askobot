import { Router } from "express";
import channelStore from "../channels/channel-store.ts";

const router = Router();

router.get("/:channel", (req, res) => {
  const channel = channelStore.findByLogin(req.params.channel);

  if (!channel) {
    res.status(404).json({ error: "Unknown channel" });
    return;
  }

  // Public route, so only what the overlay needs
  res.json({
    channel: channel.twitchLogin,
    overlay: channel.overlay,
    overlayHidden: channel.overlayHidden,
  });
});

export default router;
